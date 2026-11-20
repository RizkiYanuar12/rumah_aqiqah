import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveRincian } from './resolve'
import { insertRincian } from './persist'
import type { EditRincianIn, OrderResult } from './types'

// Semua validasi lolos dulu sebelum ada baris yang dihapus.
export async function updateOrderRincian(
  admin: SupabaseClient,
  order_id: number,
  input: EditRincianIn,
): Promise<OrderResult> {
  const fail = (error: string, status = 400): OrderResult => ({ ok: false, error, status })

  const { data: order } = await admin.from('orders').select('id_lokasi,tanggal_transaksi,closing_id').eq('id_pesanan', order_id).single()
  // Validasi selisih vs stok yang sudah dipegang SEBELUM baris lama dihapus:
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
  const ids = (baris ?? []).map((b) => b.id_baris)
  const allowedAddonIds = new Set<string>()
  for (const b of baris ?? []) {
    const idAddon = b.additional_upgrade_id ?? b.id_paket
    if (b.kategori !== 'PAKET' && idAddon) allowedAddonIds.add(idAddon)
  }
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
  const { paketMaster: paket, harga_final } = resolved.r
  if (ids.length) {
    await admin.from('order_items').delete().eq('order_id', order_id)
    await admin.from('order_olahan').delete().in('id_baris', ids)
    await admin.from('order_line_components').delete().in('id_baris', ids)
    const { error: eDel } = await admin.from('order_lines').delete().eq('order_id', order_id)
    if (eDel) return fail(eDel.message, 500)
  }

  const eRincian = await insertRincian(admin, order_id, input.qty, resolved.r)
  if (eRincian) return fail(eRincian, 500)

  const { error: eUp } = await admin
    .from('orders')
    .update({
      paket_id: paket.id,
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
    })
    .eq('id_pesanan', order_id)
  if (eUp) return fail(eUp.message, 500)

  return { ok: true, order_id, harga_final, warnings: resolved.r.warnings }
}
