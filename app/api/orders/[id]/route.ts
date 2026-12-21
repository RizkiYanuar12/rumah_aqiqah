import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { updateOrderBayarH1, updateOrderRincian } from '@/lib/orders/update'
import { parseRincianInput } from '@/lib/orders/parse'
import { hariWIB, sudahH1 } from '@/lib/closing'

const TERMINAL = ['BATAL']
// SEO + CSO + BM (BM sesuai akses yang sama dengan status). Status tidak tersentuh (tetap via PATCH /status oleh CSO/BM).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['seo', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const admin = createAdminClient()
  const { data: order, error: eGet } = await admin
    .from('orders')
    .select('id_pesanan,status,closer_id,id_lokasi,jadwal_kirim,stok_dilepas_at')
    .eq('id_pesanan', id)
    .single()
  if (eGet || !order) return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 })
  if (TERMINAL.includes(order.status ?? '')) {
    return NextResponse.json({ error: 'Pesanan batal tidak bisa diubah' }, { status: 400 })
  }
  // SEO: hanya order buatannya. CSO: siapa pun di lokasinya.
  if (auth.role === 'seo' && order.closer_id !== auth.userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (auth.role === 'cso' && auth.idLokasi && order.id_lokasi !== auth.idLokasi) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const kunci = sudahH1(order.jadwal_kirim)
  if (kunci && order.stok_dilepas_at != null) {
    return NextResponse.json(
      { error: 'Stok sudah dilepas; pembayaran & jadwal tidak bisa diubah.' },
      { status: 400 },
    )
  }

  const body = await req.json().catch(() => null)
  const rincian = parseRincianInput(body)
  const jadwalKirim: string | undefined = body?.jadwal_kirim
  const waktu_tiba: string | undefined = body?.waktu_tiba ?? body?.jadwal_kirim
  if (!jadwalKirim || isNaN(+new Date(jadwalKirim)) || !waktu_tiba || isNaN(+new Date(waktu_tiba))) {
    return NextResponse.json({ error: 'Jadwal kirim wajib diisi' }, { status: 400 })
  }
  if (+new Date(waktu_tiba) < +new Date(jadwalKirim)) {
    return NextResponse.json(
      { error: 'Jadwal tiba tidak boleh sebelum jadwal kirim', field: 'tiba' },
      { status: 400 },
    )
  }
  if (rincian.waktu_penyembelihan && hariWIB(jadwalKirim) < hariWIB(rincian.waktu_penyembelihan)) {
    return NextResponse.json(
      { error: 'Tanggal kirim tidak boleh sebelum tanggal penyembelihan', field: 'kirim' },
      { status: 400 },
    )
  }

  const input = {
    paket_id: body?.paket_id,
    qty: Number(body?.qty ?? 1),
    olahan_daging: body?.olahan_daging,
    olahan_jeroan: body?.olahan_jeroan,
    olahan_tumis: typeof body?.olahan_tumis === 'string' ? body.olahan_tumis : undefined,
    olahan_ayam: typeof body?.olahan_ayam === 'string' ? body.olahan_ayam : undefined,
    olahan_telur: typeof body?.olahan_telur === 'string' ? body.olahan_telur : undefined,
    addons: rincian.addons,
    inventory: rincian.inventory,
    hpp_overrides: rincian.hpp_overrides,
    pilihan_komponen: rincian.pilihan_komponen,
    komponen_custom: rincian.komponen_custom,
    porsi_custom: rincian.porsi_custom,
    jenis_hewan: rincian.jenis_hewan,
    tipe_pembayaran: body?.tipe_pembayaran,
    metode_pembayaran: body?.metode_pembayaran,
    diskon: Number(body?.diskon ?? 0),
    jarak_kirim_hewan: rincian.jarak_kirim_hewan,
    ongkir_nominal_hewan: rincian.ongkir_nominal_hewan,
    jarak_kirim_dekorasi: rincian.jarak_kirim_dekorasi,
    waktu_penyembelihan: rincian.waktu_penyembelihan,
    jadwal_kirim: jadwalKirim,
    waktu_tiba,
  }
  const result = kunci
    ? await updateOrderBayarH1(admin, Number(id), input)
    : await updateOrderRincian(admin, Number(id), input)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })

  return NextResponse.json({ order_id: result.order_id, harga_final: result.harga_final, warnings: result.warnings ?? [] })
}
