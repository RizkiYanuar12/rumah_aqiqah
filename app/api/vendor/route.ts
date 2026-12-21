import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { KONFIG_PO, KONFIG_PO_LAINNYA, type JenisPo } from '@/lib/po-konfigurasi'
import { kategoriBisnisKomponen } from '@/lib/hpp-types'

// GET /api/vendor?jenis=hewan|masak|dekorasi|fotografer|lainnya&kantor=BDG-RAYA
// kantor opsional (UI tidak memakainya); daftar vendor sesuai jenis PO.
// jenis=lainnya menampilkan vendor umum; vendor PO khusus ikut bila privilege-nya
// dibutuhkan komponen order (termasuk ongkir) pada orderId yang dikirim.
// Response juga membawa `khusus` (daftar privilege khusus) agar UI bisa menyaring
// vendor berdasarkan item yang dicentang tanpa query ulang.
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

  const privilegeDibutuhkan = new Set<string>()
  if (lainnya && orderId && Number.isInteger(orderId)) {
    const admin = createAdminClient()
    const { data: order, error: errOrder } = await admin
      .from('orders')
      .select('id_lokasi,jadwal_kirim')
      .eq('id_pesanan', orderId)
      .maybeSingle()
    if (errOrder) return NextResponse.json({ error: errOrder.message }, { status: 500 })
    if (!order) return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 })
    if (auth.idLokasi && order.id_lokasi !== auth.idLokasi) {
      return NextResponse.json({ error: 'Akses order ditolak' }, { status: 403 })
    }
    if (order.jadwal_kirim) privilegeDibutuhkan.add('PENGANTARAN')
    const { data: lines, error: errLines } = await admin
      .from('order_lines')
      .select('id_baris')
      .eq('order_id', orderId)
    if (errLines) return NextResponse.json({ error: errLines.message }, { status: 500 })
    const ids = (lines ?? []).map((r) => String(r.id_baris))
    if (ids.length) {
      const { data: komponen, error: errKomponen } = await admin
        .from('order_line_components')
        .select('nama_komponen,kategori_komponen,komponen!inner(po_privilege)')
        .in('id_baris', ids)
      if (errKomponen) return NextResponse.json({ error: errKomponen.message }, { status: 500 })
      for (const row of komponen ?? []) {
        const master = Array.isArray(row.komponen) ? row.komponen[0] : row.komponen
        const kategori = kategoriBisnisKomponen(
          String(row.kategori_komponen ?? ''),
          String(row.nama_komponen ?? ''),
        )
        const privilege =
          String((master as { po_privilege?: string | null } | null)?.po_privilege ?? '').trim() ||
          (kategori === 'DEKORASI' || kategori === 'FOTOGRAFER' || kategori === 'BIDAN' ? kategori : '')
        if (privilege) privilegeDibutuhkan.add(privilege)
      }
    }
  }

  const { data: khususData } = await createAdminClient()
    .from('vendor_privilege')
    .select('kode')
    .eq('is_khusus', true)
    .eq('is_active', true)
  const vendorKhusus = new Set<string>((khususData ?? []).map((r) => String(r.kode)))
  const items = (data ?? [])
    .filter((r) => {
      if (!lainnya) return true
      const privileges = (r as { privileges?: string[] | null }).privileges ?? []
      const khusus = privileges.filter((privilege) => vendorKhusus.has(privilege))
      return !khusus.length || khusus.some((privilege) => privilegeDibutuhkan.has(privilege))
    })
    .map((r) => ({
      id: Number(r.id),
      nama: String(r.nama ?? ''),
      ...(lainnya ? { privileges: (r as { privileges?: string[] | null }).privileges ?? [] } : {}),
    }))

  return NextResponse.json({ items, khusus: [...vendorKhusus] })
}
