import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveRincian } from './resolve'
import { buildRincianRows, type RincianRows } from './persist'
import type { EditRincianIn, OrderResult } from './types'

const PESAN_KUNCI =
  'Paket dan komposisi tidak bisa diubah setelah H-1. Pembayaran & jadwal bisa diubah sebelum stok dilepas; data customer dan anak masih bisa diubah.'
const PESAN_ISI =
  'Paket dan komposisi terkunci sejak H-1. Kembalikan perubahan tersebut, atau batalkan order lalu buat order baru.'

type Row = Record<string, unknown>

const teks = (v: unknown) => String(v ?? '')
const angka = (v: unknown) => Number(v ?? 0)
const tanda = (rows: Row[]) => JSON.stringify(rows.map((r) => JSON.stringify(r)).sort())

async function muatKonteksEdit(admin: SupabaseClient, order_id: number) {
  const { data: order } = await admin
    .from('orders')
    .select('id_lokasi,tanggal_transaksi,closing_id,paket_id,qty,status,stok_dilepas_at')
    .eq('id_pesanan', order_id)
    .single()
  const { data: oldItems } = await admin.from('order_items').select('sku,qty').eq('order_id', order_id)
  const oldHeld = new Map<string, number>()
  for (const it of oldItems ?? []) {
    if (!it.sku) continue
    oldHeld.set(it.sku, (oldHeld.get(it.sku) ?? 0) + Number(it.qty))
  }
  const { data: baris } = await admin
    .from('order_lines')
    .select('id_baris,id_paket,additional_upgrade_id,kategori')
    .eq('order_id', order_id)
  const allowedAddonIds = new Set<string>()
  for (const b of baris ?? []) {
    const idAddon = b.additional_upgrade_id ?? b.id_paket
    if (b.kategori !== 'PAKET' && idAddon) allowedAddonIds.add(idAddon)
  }
  return { order, oldHeld, allowedAddonIds, baris }
}

async function rincianIntakt(
  admin: SupabaseClient,
  order_id: number,
  rows: RincianRows,
  barisLama: { id_baris: string | number; kategori: string | null }[] | null,
): Promise<boolean> {
  const idsLama = (barisLama ?? []).map((b) => String(b.id_baris))
  const ongkirLama = new Set(
    (barisLama ?? []).filter((b) => b.kategori === 'Ongkos Kirim').map((b) => String(b.id_baris)),
  )
  const ongkirBaru = new Set(
    rows.lines.filter((l) => l.kategori === 'Ongkos Kirim').map((l) => teks(l.id_baris)),
  )

  const { data: barisDb } = await admin
    .from('order_lines')
    .select('id_baris,kategori,jenis_baris,id_paket,additional_upgrade_id,sku,nama_item,qty,harga_satuan,hpp_satuan')
    .eq('order_id', order_id)
  const { data: komponenDb } = idsLama.length
    ? await admin
        .from('order_line_components')
        .select('id_baris,hpp_components_id,nama_komponen,kategori_komponen,qty,harga_satuan,hpp_satuan,jenis')
        .in('id_baris', idsLama)
    : { data: [] as Row[] }
  const { data: itemDb } = await admin
    .from('order_items')
    .select('sku,qty,hpp_snapshot')
    .eq('order_id', order_id)
  const { data: olahanDb } = idsLama.length
    ? await admin.from('order_olahan').select('id_olahan,nama_olahan,kategori').in('id_baris', idsLama)
    : { data: [] as Row[] }

  const barisLamaNorm = (barisDb ?? [])
    .filter((b) => b.kategori !== 'Ongkos Kirim')
    .map((b) => ({
      jenis: teks(b.jenis_baris),
      paket: teks(b.id_paket),
      addon: teks(b.additional_upgrade_id),
      sku: teks(b.sku),
      nama: teks(b.nama_item),
      kategori: teks(b.kategori),
      qty: angka(b.qty),
      jual: angka(b.harga_satuan),
      hpp: angka(b.hpp_satuan),
    }))
  const barisBaruNorm = rows.lines
    .filter((l) => l.kategori !== 'Ongkos Kirim')
    .map((l) => ({
      jenis: teks(l.jenis_baris),
      paket: teks(l.id_paket),
      addon: teks(l.additional_upgrade_id),
      sku: teks(l.sku),
      nama: teks(l.nama_item),
      kategori: teks(l.kategori),
      qty: angka(l.qty),
      jual: angka(l.harga_satuan),
      hpp: angka(l.hpp_satuan),
    }))

  const komponenNorm = (list: Row[], ongkirIds: Set<string>) =>
    list
      .filter((k) => !ongkirIds.has(teks(k.id_baris)))
      .map((k) => ({
        id: teks(k.hpp_components_id),
        nama: teks(k.nama_komponen),
        kategori: teks(k.kategori_komponen),
        qty: angka(k.qty),
        jual: angka(k.harga_satuan),
        hpp: angka(k.hpp_satuan),
        jenis: teks(k.jenis),
      }))
  const itemNorm = (list: Row[]) =>
    list.map((i) => ({ sku: teks(i.sku), qty: angka(i.qty), hpp: angka(i.hpp_snapshot) }))
  const olahanNorm = (list: Row[]) =>
    list.map((o) => ({ id: teks(o.id_olahan), nama: teks(o.nama_olahan), kategori: teks(o.kategori) }))

  return (
    tanda(barisLamaNorm) === tanda(barisBaruNorm) &&
    tanda(komponenNorm((komponenDb ?? []) as Row[], ongkirLama)) ===
      tanda(komponenNorm(rows.components, ongkirBaru)) &&
    tanda(itemNorm((itemDb ?? []) as Row[])) === tanda(itemNorm(rows.items)) &&
    tanda(olahanNorm((olahanDb ?? []) as Row[])) === tanda(olahanNorm(rows.olahan))
  )
}

function p_order(input: EditRincianIn, harga_final: number) {
  return {
    paket_id: input.paket_id,
    qty: input.qty,
    metode_pembayaran: input.metode_pembayaran,
    tipe_pembayaran: input.tipe_pembayaran,
    diskon: input.diskon,
    jarak_kirim_hewan: input.jarak_kirim_hewan ?? null,
    jarak_kirim_dekorasi: input.jarak_kirim_dekorasi ?? null,
    waktu_penyembelihan: input.waktu_penyembelihan ?? null,
    harga_final,
    waktu_kirim: input.waktu_kirim,
    waktu_tiba: input.waktu_tiba,
  }
}

function pesanRpc(pesan: string, fail: (e: string, s?: number) => OrderResult): OrderResult {
  if (pesan.includes('ERR_BAYAR_KURANG')) return fail(pesan.replace(/^ERR_BAYAR_KURANG:\s*/, ''), 400)
  if (pesan.includes('ERR_BAYAR_H1')) return fail('Paket/qty tidak bisa diubah setelah H-1.', 400)
  if (pesan.includes('ERR_JADWAL_TERLEPAS')) return fail('Stok sudah dilepas; pembayaran & jadwal tidak bisa diubah.', 400)
  if (pesan.includes('ERR_JADWAL_BATAL')) return fail('Pesanan batal tidak bisa diubah', 400)
  if (pesan.includes('ERR_JADWAL_INVALID')) {
    return fail('Jadwal tidak valid: kirim setelah sekarang, tiba tidak sebelum kirim, penyembelihan tidak sebelum hari ini.', 400)
  }
  if (pesan.includes('ERR_KUNCI_H1')) return fail(PESAN_KUNCI, 400)
  return fail(pesan, 500)
}

// Semua validasi lolos dulu; hapus + tulis + update order dijalankan satu RPC
// agar atomik (tidak ada rincian lama yang hilang bila insert gagal).
export async function updateOrderRincian(
  admin: SupabaseClient,
  order_id: number,
  input: EditRincianIn,
): Promise<OrderResult> {
  const fail = (error: string, status = 400): OrderResult => ({ ok: false, error, status })
  const { order, oldHeld, allowedAddonIds } = await muatKonteksEdit(admin, order_id)
  const resolved = await resolveRincian(
    admin,
    { ...input, closing_id: (order as { closing_id?: number | null } | null)?.closing_id ?? null },
    (order as { id_lokasi?: string } | null)?.id_lokasi,
    true,
    oldHeld,
    allowedAddonIds,
    (order as { tanggal_transaksi?: string } | null)?.tanggal_transaksi,
  )
  if (!resolved.ok) return fail(resolved.error)
  const { harga_final } = resolved.r

  const rows = await buildRincianRows(admin, order_id, input.qty, resolved.r)
  const { data, error } = await admin.rpc('ubah_order_rincian', {
    p_order_id: order_id,
    p_order: p_order(input, harga_final),
    p_lines: rows.lines,
    p_components: rows.components,
    p_items: rows.items,
    p_olahan: rows.olahan,
  })
  if (error) return pesanRpc(error.message || 'Gagal menyimpan perubahan', fail)

  const hasil = data as { harga_final?: number } | null
  return {
    ok: true,
    order_id,
    harga_final: Number(hasil?.harga_final ?? harga_final),
    warnings: resolved.r.warnings,
  }
}

// Jalur H-1: field Pembayaran & jadwal boleh berubah, rincian paket tidak.
export async function updateOrderBayarH1(
  admin: SupabaseClient,
  order_id: number,
  input: EditRincianIn,
): Promise<OrderResult> {
  const fail = (error: string, status = 400): OrderResult => ({ ok: false, error, status })
  const { order, oldHeld, allowedAddonIds, baris } = await muatKonteksEdit(admin, order_id)
  if (!order) return fail('Order tidak ditemukan', 404)
  if (order.status === 'BATAL') return fail('Pesanan batal tidak bisa diubah', 400)
  if (order.stok_dilepas_at) {
    return fail('Stok sudah dilepas; pembayaran & jadwal tidak bisa diubah.', 400)
  }

  const resolved = await resolveRincian(
    admin,
    { ...input, closing_id: order.closing_id ?? null },
    order.id_lokasi ?? undefined,
    true,
    oldHeld,
    allowedAddonIds,
    order.tanggal_transaksi ?? undefined,
  )
  if (!resolved.ok) return fail(resolved.error)
  const { paketMaster: paket, harga_final } = resolved.r
  if (teks(paket.id) !== teks(order.paket_id) || angka(input.qty) !== angka(order.qty)) {
    return fail(PESAN_ISI, 400)
  }

  const rows = await buildRincianRows(admin, order_id, input.qty, resolved.r)
  if (!(await rincianIntakt(admin, order_id, rows, baris))) return fail(PESAN_ISI, 400)

  const { data: tagihan } = await admin
    .from('v_status_pembayaran_order')
    .select('total_terbayar')
    .eq('id_pesanan', order_id)
    .maybeSingle()
  const terbayar = angka(tagihan?.total_terbayar)
  if (harga_final < terbayar) {
    return fail(`Total baru ${harga_final} lebih kecil dari pembayaran masuk ${terbayar}. Perlu refund/penyesuaian manual.`, 400)
  }

  const { data, error } = await admin.rpc('ubah_order_bayar_h1', {
    p_order_id: order_id,
    p_order: p_order(input, harga_final),
    p_lines: rows.lines,
    p_components: rows.components,
    p_items: rows.items,
    p_olahan: rows.olahan,
  })
  if (error) return pesanRpc(error.message || 'Gagal menyimpan pembayaran & jadwal', fail)

  const hasil = data as { harga_final?: number } | null
  return {
    ok: true,
    order_id,
    harga_final: Number(hasil?.harga_final ?? harga_final),
    warnings: resolved.r.warnings,
  }
}
