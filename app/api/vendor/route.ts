import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { KONFIG_PO, KONFIG_PO_LAINNYA, type JenisPo } from '@/lib/po-konfigurasi'

// GET /api/vendor?jenis=hewan|masak|dekorasi|fotografer|lainnya&kantor=BDG-RAYA
// kantor opsional (UI tidak memakainya); daftar vendor sesuai jenis PO.
// jenis=lainnya menampilkan SEMUA vendor agar staf bebas memilih; orderId hanya
// dipakai untuk memvalidasi akses order.
export async function GET(req: Request) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const url = new URL(req.url)
  const jenis = url.searchParams.get('jenis')
  const lainnya = jenis === 'lainnya'
  if (!jenis || (!lainnya && !(jenis in KONFIG_PO))) {
    return NextResponse.json({ error: 'Jenis PO tidak valid' }, { status: 400 })
  }

  const kantor = url.searchParams.get('kantor')?.trim()
  const orderParam = lainnya ? url.searchParams.get('orderId') : null
  const orderId = orderParam ? Number(orderParam) : null
  if (orderParam && (!orderId || !Number.isInteger(orderId))) {
    return NextResponse.json({ error: 'Order tidak valid' }, { status: 400 })
  }
  let q = createAdminClient()
    .from(lainnya ? KONFIG_PO_LAINNYA.tabelVendor : KONFIG_PO[jenis as JenisPo].tabelVendor)
    .select('id,nama,privileges')
    .order('nama')
  if (!lainnya) q = q.contains('privileges', [KONFIG_PO[jenis as JenisPo].privilege])
  if (kantor) q = q.eq('kantor', kantor)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (lainnya && orderId && Number.isInteger(orderId)) {
    const { data: order, error: errOrder } = await createAdminClient()
      .from('orders')
      .select('id_lokasi')
      .eq('id_pesanan', orderId)
      .maybeSingle()
    if (errOrder) return NextResponse.json({ error: errOrder.message }, { status: 500 })
    if (!order) return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 })
    if (auth.idLokasi && order.id_lokasi !== auth.idLokasi) {
      return NextResponse.json({ error: 'Akses order ditolak' }, { status: 403 })
    }
  }

  const items = (data ?? []).map((r) => ({
    id: Number(r.id),
    nama: String(r.nama ?? ''),
    ...(lainnya ? { privileges: (r as { privileges?: string[] | null }).privileges ?? [] } : {}),
  }))

  return NextResponse.json({ items })
}
