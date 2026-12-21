import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

type AddonErr = { ok: false; error: string; status: number; arsip_id?: string; arsip_nama?: string }
export type AddonResult = { ok: true } | AddonErr
export type AddonBaru = { ok: true; id: string } | AddonErr

export type AddonInput = {
  nama_produk: string
  harga_jual: number
  hpp: number
  deskripsi?: string | null
}

export type AddonPatch = Partial<AddonInput> & {
  is_active?: boolean
  pulihkan?: boolean
  arsipkan?: boolean
}

const angkaValid = (n: number) => Number.isFinite(n) && n >= 0
const gagal = (error: string, status = 400): AddonResult => ({ ok: false, error, status })

// Unique (lokasi, nama_produk) untuk baris non-arsip → pesan yang ramah.
const pesanDb = (msg: string) =>
  msg.includes('duplicate key') ? 'Add-on dengan nama ini sudah ada di cabang.' : msg

const arsipAda = (a: { id: string; nama_produk: string }): AddonErr => ({
  ok: false,
  error: 'ADDON_ARSIP_ADA',
  status: 409,
  arsip_id: a.id,
  arsip_nama: a.nama_produk,
})

// Cari baris bernama sama di cabang ini (case-insensitive). hanyaArsip=true
// mencari baris arsip, false mencari baris aktif.
async function cariBernama(
  admin: SupabaseClient,
  lokasi: string,
  nama: string,
  hanyaArsip: boolean,
  kecualiId?: string,
): Promise<{ id: string; nama_produk: string } | null> {
  let q = admin.from('additional_upgrade').select('id,nama_produk').eq('lokasi', lokasi)
  q = hanyaArsip ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null)
  const { data } = await q
  const target = nama.trim().toLowerCase()
  return (
    (data ?? []).find(
      (r) => r.id !== kecualiId && String(r.nama_produk ?? '').trim().toLowerCase() === target,
    ) ?? null
  )
}

export async function tambahAddon(
  admin: SupabaseClient,
  lokasi: string | undefined,
  input: AddonInput,
): Promise<AddonBaru> {
  if (!lokasi) return { ok: false, error: 'Akun belum punya lokasi', status: 400 }
  const nama = input.nama_produk?.trim()
  if (!nama) return { ok: false, error: 'Nama add-on wajib diisi', status: 400 }
  if (!angkaValid(input.harga_jual)) return { ok: false, error: 'Harga jual harus angka ≥ 0', status: 400 }
  if (!angkaValid(input.hpp)) return { ok: false, error: 'HPP harus angka ≥ 0', status: 400 }

  // Cegah duplikat tanpa sadar: nama yang sudah diarsipkan harus dipulihkan.
  const arsip = await cariBernama(admin, lokasi, nama, true)
  if (arsip) return arsipAda(arsip)

  const id = crypto.randomUUID()
  const { error } = await admin.from('additional_upgrade').insert({
    id,
    lokasi,
    nama_produk: nama,
    harga_jual: input.harga_jual,
    hpp: input.hpp,
    deskripsi: input.deskripsi?.trim() || null,
    is_active: true,
  })
  if (error) return { ok: false, error: pesanDb(error.message), status: 500 }
  return { ok: true, id }
}

export async function ubahAddon(
  admin: SupabaseClient,
  lokasi: string | undefined,
  id: string,
  patch: AddonPatch,
): Promise<AddonResult> {
  if (!lokasi) return gagal('Akun belum punya lokasi')
  if (!id) return gagal('Add-on tidak valid')

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  let namaEfektif: string | null = null
  if (patch.nama_produk !== undefined) {
    const nama = patch.nama_produk.trim()
    if (!nama) return gagal('Nama add-on wajib diisi')
    const arsip = await cariBernama(admin, lokasi, nama, true, id)
    if (arsip) return arsipAda(arsip)
    update.nama_produk = nama
    namaEfektif = nama
  }
  if (patch.harga_jual !== undefined) {
    if (!angkaValid(patch.harga_jual)) return gagal('Harga jual harus angka ≥ 0')
    update.harga_jual = patch.harga_jual
  }
  if (patch.hpp !== undefined) {
    if (!angkaValid(patch.hpp)) return gagal('HPP harus angka ≥ 0')
    update.hpp = patch.hpp
  }
  if (patch.deskripsi !== undefined) update.deskripsi = patch.deskripsi?.trim() || null

  if (patch.pulihkan) {
    const { data: row } = await admin
      .from('additional_upgrade')
      .select('nama_produk')
      .eq('id', id)
      .eq('lokasi', lokasi)
      .maybeSingle()
    if (!row) return gagal('Add-on tidak ditemukan di cabang ini', 404)
    const nama = namaEfektif ?? String(row.nama_produk ?? '')
    const aktif = await cariBernama(admin, lokasi, nama, false, id)
    if (aktif) {
      return gagal(
        `Sudah ada add-on aktif bernama "${aktif.nama_produk}". Ubah namanya dulu sebelum memulihkan.`,
        409,
      )
    }
    update.deleted_at = null
    update.is_active = true
  } else if (patch.arsipkan) {
    update.deleted_at = new Date().toISOString()
    update.is_active = false
  } else if (patch.is_active !== undefined) {
    update.is_active = Boolean(patch.is_active)
  }
  if (Object.keys(update).length === 1) return gagal('Tidak ada perubahan')

  const { data, error } = await admin
    .from('additional_upgrade')
    .update(update)
    .eq('id', id)
    .eq('lokasi', lokasi)
    .select('id')
  if (error) return gagal(pesanDb(error.message), 500)
  if (!data?.length) return gagal('Add-on tidak ditemukan di cabang ini', 404)
  return { ok: true }
}

// Hapus permanen master. Referensi di order_lines sengaja dibiarkan utuh
// (FK sudah dilepas oleh migrasi_addon_hapus_permanen.sql).
export async function hapusAddon(
  admin: SupabaseClient,
  lokasi: string | undefined,
  id: string,
): Promise<AddonResult> {
  if (!lokasi) return gagal('Akun belum punya lokasi')
  if (!id) return gagal('Add-on tidak valid')

  const { data: master, error: errMaster } = await admin
    .from('additional_upgrade')
    .select('nama_produk')
    .eq('id', id)
    .eq('lokasi', lokasi)
    .maybeSingle()
  if (errMaster) return gagal(errMaster.message, 500)
  if (!master) return gagal('Add-on tidak ditemukan di cabang ini', 404)

  const { data: lines, error: errLines } = await admin
    .from('order_lines')
    .select('order_id,additional_upgrade_id,id_paket,kategori')
    .or(`additional_upgrade_id.eq.${id},id_paket.eq.${id}`)
  if (errLines) return gagal(errLines.message, 500)
  const orderIds = [
    ...new Set(
      (lines ?? [])
        .filter(
          (l) =>
            String(l.additional_upgrade_id ?? '') === id ||
            (String(l.kategori ?? '') !== 'PAKET' && String(l.id_paket ?? '') === id),
        )
        .map((l) => Number(l.order_id))
        .filter((n) => Number.isFinite(n)),
    ),
  ]
  if (orderIds.length) {
    const { data: orders, error: errOrders } = await admin
      .from('orders')
      .select('id_pesanan,status,closing(nama_customer)')
      .in('id_pesanan', orderIds)
    if (errOrders) return gagal(errOrders.message, 500)
    const aktif = (orders ?? []).filter(
      (o) => !['SELESAI', 'BATAL'].includes(String(o.status ?? '')),
    )
    if (aktif.length) {
      const nama = [
        ...new Set(
          aktif.map((o) => {
            const c = Array.isArray(o.closing) ? o.closing[0] : o.closing
            const cust = String(
              (c as { nama_customer?: string | null } | null)?.nama_customer ?? '',
            ).trim()
            return cust || `pesanan #${o.id_pesanan}`
          }),
        ),
      ]
      return gagal(
        `Add-on ${String(master.nama_produk ?? '')} tidak bisa dihapus karena masih digunakan pada pesanan ${nama.join(', ')}`,
        409,
      )
    }
  }

  const { data, error } = await admin
    .from('additional_upgrade')
    .delete()
    .eq('id', id)
    .eq('lokasi', lokasi)
    .select('id')
  if (error) {
    if (error.code === '23503') {
      return gagal(
        'Add-on masih direferensikan order. Jalankan migrasi_addon_hapus_permanen.sql atau arsipkan saja.',
        409,
      )
    }
    return gagal(error.message, 500)
  }
  if (!data?.length) return gagal('Add-on tidak ditemukan di cabang ini', 404)
  return { ok: true }
}
