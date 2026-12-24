import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export type VendorMasterRow = {
  id: number
  nama: string
  email: string | null
  kantor: string | null
  privileges: string[]
}

export type VendorInput = {
  nama: string
  email?: string | null
  privileges: string[]
}

export type VendorPatch = Partial<VendorInput>

type Err = { ok: false; error: string; status: number }
export type VendorResult = { ok: true } | Err
export type VendorBaru = { ok: true; id: number } | Err

const gagal = (error: string, status = 400): Err => ({ ok: false, error, status })
const pesanDb = (msg: string) =>
  msg.includes('duplicate key') || msg.includes('vendor_identitas_uniq')
    ? 'Vendor dengan nama dan email ini sudah ada di cabang.'
    : msg.includes('foreign key constraint')
      ? 'Vendor masih direferensikan PO. Jalankan migrasi_vendor_snapshot_po.sql terlebih dahulu.'
      : msg

async function privilegeAktif(admin: SupabaseClient): Promise<Set<string>> {
  const { data } = await admin.from('vendor_privilege').select('kode').eq('is_active', true)
  return new Set((data ?? []).map((r) => String(r.kode)))
}

async function validasi(
  admin: SupabaseClient,
  input: VendorInput,
  cekPrivilege: boolean,
): Promise<{ nama: string; email: string | null; privileges: string[] } | Err> {
  const nama = input.nama?.trim()
  if (!nama) return gagal('Nama vendor wajib diisi')
  const email = input.email?.trim() || null
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return gagal('Format email tidak valid')
  }
  const privileges = [...new Set((input.privileges ?? []).map((p) => String(p).trim()))].filter(Boolean)
  if (!privileges.length) return gagal('Vendor wajib punya minimal satu privilege')
  if (cekPrivilege) {
    const aktif = await privilegeAktif(admin)
    const tidakDikenal = privileges.filter((p) => !aktif.has(p))
    if (tidakDikenal.length) return gagal(`Privilege tidak dikenal/nonaktif: ${tidakDikenal.join(', ')}`)
  }
  return { nama, email, privileges }
}

export async function listVendorMaster(admin: SupabaseClient, kantor: string | undefined) {
  const [vendor, privilege] = await Promise.all([
    kantor
      ? admin
          .from('vendor')
          .select('id,nama,email,kantor,privileges')
          .eq('kantor', kantor)
          .order('nama')
      : Promise.resolve({ data: [], error: null }),
    admin.from('vendor_privilege').select('kode,nama,is_khusus').eq('is_active', true).order('kode'),
  ])
  if (vendor.error) throw new Error(vendor.error.message)
  if (privilege.error) throw new Error(privilege.error.message)
  return {
    items: (vendor.data ?? []) as VendorMasterRow[],
    privileges: (privilege.data ?? []) as { kode: string; nama: string; is_khusus: boolean }[],
  }
}

export async function tambahVendor(
  admin: SupabaseClient,
  kantor: string | undefined,
  input: VendorInput,
): Promise<VendorBaru> {
  if (!kantor) return gagal('Akun belum punya lokasi')
  const v = await validasi(admin, input, true)
  if ('ok' in v) return v
  const { data, error } = await admin
    .from('vendor')
    .insert({ nama: v.nama, email: v.email, kantor, privileges: v.privileges })
    .select('id')
    .maybeSingle()
  if (error) return gagal(pesanDb(error.message), 500)
  return { ok: true, id: Number(data?.id) }
}

export async function ubahVendor(
  admin: SupabaseClient,
  kantor: string | undefined,
  id: number,
  patch: VendorPatch,
): Promise<VendorResult> {
  if (!kantor) return gagal('Akun belum punya lokasi')
  if (!Number.isInteger(id) || id <= 0) return gagal('Vendor tidak valid')
  const ada = await admin.from('vendor').select('id,nama,email,privileges').eq('id', id).eq('kantor', kantor).maybeSingle()
  if (ada.error) return gagal(ada.error.message, 500)
  if (!ada.data) return gagal('Vendor tidak ditemukan di cabang ini', 404)

  const v = await validasi(
    admin,
    {
      nama: patch.nama ?? String(ada.data.nama ?? ''),
      email: patch.email !== undefined ? patch.email : (ada.data.email as string | null),
      privileges: patch.privileges ?? ((ada.data.privileges as string[] | null) ?? []),
    },
    patch.privileges !== undefined,
  )
  if ('ok' in v) return v

  const { error } = await admin
    .from('vendor')
    .update({ nama: v.nama, email: v.email, privileges: v.privileges })
    .eq('id', id)
    .eq('kantor', kantor)
  if (error) return gagal(pesanDb(error.message), 500)
  return { ok: true }
}

// Snapshot defensif sebelum hapus: PO yang masih merujuk vendor ini
// tetap menyimpan nama vendor setelah FK di-set NULL oleh ON DELETE SET NULL.
async function simpanSnapshotVendor(admin: SupabaseClient, id: number, nama: string) {
  await Promise.all([
    admin.from('po_hewan').update({ nama_vendor: nama }).eq('id_vendor', id).is('nama_vendor', null),
    admin.from('po_masak').update({ nama_vendor: nama }).eq('id_vendor', id).is('nama_vendor', null),
    admin.from('po_lainnya').update({ nama_vendor: nama }).eq('id_vendor', id).is('nama_vendor', null),
  ])
}

export async function hapusVendor(
  admin: SupabaseClient,
  kantor: string | undefined,
  id: number,
): Promise<VendorResult> {
  if (!kantor) return gagal('Akun belum punya lokasi')
  if (!Number.isInteger(id) || id <= 0) return gagal('Vendor tidak valid')
  const { data: vendor, error: errCari } = await admin
    .from('vendor')
    .select('nama')
    .eq('id', id)
    .eq('kantor', kantor)
    .maybeSingle()
  if (errCari) return gagal(errCari.message, 500)
  if (!vendor) return gagal('Vendor tidak ditemukan di cabang ini', 404)

  await simpanSnapshotVendor(admin, id, String(vendor.nama ?? ''))
  const { data, error } = await admin
    .from('vendor')
    .delete()
    .eq('id', id)
    .eq('kantor', kantor)
    .select('id')
  if (error) return gagal(pesanDb(error.message), 500)
  if (!data?.length) return gagal('Vendor tidak ditemukan di cabang ini', 404)
  return { ok: true }
}
