import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { pratinjauPo, simpanPo, ubahStatusPo } from '@/lib/po'

async function cekAkses(id: string) {
  const orderId = Number(id)
  if (!Number.isInteger(orderId)) return { error: 'Order tidak valid', status: 400 as const }

  const admin = createAdminClient()
  const { data: order } = await admin
    .from('orders')
    .select('id_pesanan')
    .eq('id_pesanan', orderId)
    .maybeSingle()
  if (!order) return { error: 'Order tidak ditemukan', status: 404 as const }
  return { admin, orderId }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const scope = await cekAkses(id)
  if ('error' in scope) return NextResponse.json({ error: scope.error }, { status: scope.status })

  const hasil = await pratinjauPo('fotografer', scope.admin, scope.orderId)
  if (!hasil) return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 })
  return NextResponse.json(hasil)
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const scope = await cekAkses(id)
  if ('error' in scope) return NextResponse.json({ error: scope.error }, { status: scope.status })

  const body = await req.json().catch(() => null)
  const idVendor = Number(body?.nama_vendor)
  if (!Number.isInteger(idVendor) || idVendor <= 0) {
    return NextResponse.json({ error: 'Vendor wajib dipilih' }, { status: 400 })
  }

  const hasil = await simpanPo(
    'fotografer',
    scope.admin,
    scope.orderId,
    {
      nama_vendor: idVendor,
      rekening: typeof body.rekening === 'string' ? body.rekening : null,
      keterangan: body?.keterangan,
    },
    auth.userId,
  )
  if (hasil.error) return NextResponse.json({ error: hasil.error }, { status: 400 })
  return NextResponse.json({ po: hasil.po })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const scope = await cekAkses(id)
  if ('error' in scope) return NextResponse.json({ error: scope.error }, { status: scope.status })

  const body = await req.json().catch(() => null)
  if (body?.status !== 'PAID' && body?.status !== 'UNPAID') {
    return NextResponse.json({ error: 'Status harus PAID atau UNPAID' }, { status: 400 })
  }

  const hasil = await ubahStatusPo('fotografer', scope.admin, scope.orderId, body.status, auth.userId)
  if (hasil.error) return NextResponse.json({ error: hasil.error }, { status: hasil.code ?? 500 })
  return NextResponse.json({ po: hasil.po })
}
