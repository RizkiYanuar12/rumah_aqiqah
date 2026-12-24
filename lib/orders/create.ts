import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveRincian } from './resolve'
import { insertRincian, cleanupOrder } from './persist'
import { OrderDetailIn, OrderResult } from './types'

// Buat order. Stok tidak dipotong saat order dibuat: order_items hanya menjadi
// cadangan (lihat v_stok_tersedia). Pengeluaran nyata terjadi saat order LUNAS
// dan memasuki H-1 dari jadwal kirim oleh cron /api/cron/lepas-stok.
// resolveRincian tetap cek stok tersedia dulu agar error ramah di form.
export async function createOrderFromDetail(admin: SupabaseClient, input: OrderDetailIn): Promise<OrderResult> {  const fail = (error: string, status = 400): OrderResult => ({ ok: false, error, status })

  const now = new Date().toISOString()
  const tgl = input.tanggal_transaksi && !isNaN(+new Date(input.tanggal_transaksi))
    ? new Date(input.tanggal_transaksi).toISOString()
    : now
  const resolved = await resolveRincian(admin, input, input.idLokasi, true, undefined, undefined, tgl)
  if (!resolved.ok) return fail(resolved.error)
  const { paketMaster, harga_final } = resolved.r

  const { data: inserted, error: eOrder } = await admin.from('orders').insert({
    closing_id: input.closing_id,
    paket_id: paketMaster.id,
    closer_id: input.userId,
    closer_master_id: input.closerMasterId,
    closer_nama: input.closerNama,
    perusahaan: 'ANA',
    varian: 'aqiqah',
    tanggal_transaksi: tgl,
    waktu_penyembelihan: input.waktu_penyembelihan ?? null,
    metode_pembayaran: input.metode_pembayaran,
    tipe_pembayaran: input.tipe_pembayaran,
    qty: input.qty,
    jadwal_kirim: input.jadwal_kirim,
    waktu_tiba: input.waktu_tiba,
    diskon: input.diskon,
    jarak_kirim_hewan: input.jarak_kirim_hewan ?? null,
    jarak_kirim_dekorasi: input.jarak_kirim_dekorasi ?? null,
    harga_final,
    status: 'BELUM DIPROSES',
    created_at: now,
    id_lokasi: input.idLokasi,
  }).select('id_pesanan').single()
  if (eOrder || !inserted) return fail(eOrder?.message ?? 'insert order gagal', 500)
  const id_pesanan = Number(inserted.id_pesanan)

  const eRincian = await insertRincian(admin, id_pesanan, input.qty, resolved.r)
  if (eRincian) {
    await cleanupOrder(admin, id_pesanan)
    return fail(eRincian, 500)
  }

  return { ok: true, order_id: id_pesanan, harga_final, warnings: resolved.r.warnings }
}
