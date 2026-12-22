import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { pratinjauPoLainnya, simpanPoLainnya, ubahStatusPoLainnya } from '@/lib/po-lainnya'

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

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const scope = await cekAkses(id)
  if ('error' in scope) return NextResponse.json({ error: scope.error }, { status: scope.status })

  const vendorParam = new URL(req.url).searchParams.get('vendor')
  const vendor = vendorParam ? Number(vendorParam) : undefined
  const hasil = await pratinjauPoLainnya(
    scope.admin,
    scope.orderId,
    Number.isInteger(vendor) ? vendor : undefined,
  )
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
  const idVendor = Number(body?.id_vendor)
  if (!Number.isInteger(idVendor) || idVendor <= 0) {
    return NextResponse.json({ error: 'Vendor wajib dipilih' }, { status: 400 })
  }
  const idBaris = Array.isArray(body?.id_baris)
    ? (body.id_baris as unknown[]).filter((x): x is string => typeof x === 'string')
    : []

  const hasil = await simpanPoLainnya(
    scope.admin,
    scope.orderId,
    {
      id_vendor: idVendor,
      id_baris: idBaris,
      harga: body?.harga,
      keterangan: body?.keterangan,
      label: typeof body?.label === 'string' ? body.label : undefined,
    },
    auth.userId,
  )
  if (hasil.error) return NextResponse.json({ error: hasil.error }, { status: hasil.code ?? 400 })
  if (hasil.deleted) return NextResponse.json({ deleted: true })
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
  const idVendor = Number(body?.id_vendor)
  if (!Number.isInteger(idVendor) || idVendor <= 0) {
    return NextResponse.json({ error: 'Vendor wajib dipilih' }, { status: 400 })
  }

  const hasil = await ubahStatusPoLainnya(
    scope.admin,
    scope.orderId,
    idVendor,
    body.status,
    auth.userId,
  )
  if (hasil.error) return NextResponse.json({ error: hasil.error }, { status: hasil.code ?? 500 })
  return NextResponse.json({ po: hasil.po })
}
