import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { HargaJualGridRow, HppKomponenOpt, HppKomposisiRow, HppPaket, AlternatifOpt, HppPriceView, HppPriceRow } from './hpp-types'
import { validasiBarisGrid, pilihHargaHpp, tanggalAcuan } from './hpp-types'

// Helper pure tinggal di hpp-types.ts (client-safe); re-export supaya impor server lama tetap jalan.
export { tanggalAcuan, normKategori, pilihHargaHpp, pilihHargaJualUnit, pilihHargaJualRow, hitungHargaJualKomponen, jarakKenaOngkir, BATAS_ONGKIR_KM, kmKelebihanDekorasi, BATAS_ONGKIR_DEKORASI_KM } from './hpp-types'
export type { HppPriceRow } from './hpp-types'

export type HppResult = { ok: true } | { ok: false; error: string; status: number }

const fail = (error: string, status = 400): HppResult => ({ ok: false, error, status })


export async function listHargaJualGrid(admin: SupabaseClient, idLokasi?: string): Promise<HargaJualGridRow[]> {
  if (!idLokasi) return []
  const { data } = await admin
    .from('harga_jual_komponen')
    .select('hpp_components_id,tipe,porsi,harga_jual,berlaku_mulai,berlaku_sampai')
    .eq('id_lokasi', idLokasi)
    .order('tipe')
    .order('porsi')
    .order('berlaku_mulai')
  return ((data ?? []) as HargaJualGridRow[]).map((r) => ({
    ...r,
    porsi: Number(r.porsi),
    harga_jual: Number(r.harga_jual),
  }))
}

// Semua baris harga master satu lokasi (HPP satuan per komponen+periode).
export async function listHppPrice(admin: SupabaseClient, idLokasi?: string): Promise<HppPriceView[]> {
  if (!idLokasi) return []
  const { data } = await admin
    .from('hpp_components_price')
    .select('hpp_components_id,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
    .eq('id_lokasi', idLokasi)
    .order('hpp_components_id')
    .order('berlaku_mulai')
  return ((data ?? []) as HppPriceView[]).map((r) => ({
    ...r,
    hpp_satuan: Number(r.hpp_satuan),
    harga_jual: r.harga_jual == null ? null : Number(r.harga_jual),
  }))
}

export async function listHppKomponen(admin: SupabaseClient): Promise<HppKomponenOpt[]> {
  const { data } = await admin
    .from('komponen')
    .select('id,nama_komponen,kategori')
    .eq('is_active', true)
    .order('kategori')
    .order('nama_komponen')
  return (data ?? []) as HppKomponenOpt[]
}

// Rute B: anggota grup alternatif (aktif) — bahan selector pilihan komponen saat order.
export async function listAlternatif(admin: SupabaseClient): Promise<AlternatifOpt[]> {
  const { data } = await admin
    .from('komponen')
    .select('id,nama_komponen,alternatif_grup')
    .eq('is_active', true)
    .not('alternatif_grup', 'is', null)
  return (data ?? []) as AlternatifOpt[]
}

async function bacaKomposisi(
  admin: SupabaseClient,
  idPaket: string,
  idLokasi: string | undefined,
  tanggal: string,
): Promise<HppKomposisiRow[]> {
  const { data: komposisi } = await admin
    .from('paket_hpp_komponen')
    .select('hpp_components_id,qty')
    .eq('id_paket', idPaket)
  if (!komposisi?.length) return []

  const ids = [...new Set(komposisi.map((k) => k.hpp_components_id as string))]
  const [{ data: komponen }, { data: harga }] = await Promise.all([
    admin.from('komponen').select('id,nama_komponen,kategori').in('id', ids),
    idLokasi
      ? admin
          .from('hpp_components_price')
          .select('hpp_components_id,hpp_satuan,berlaku_mulai,berlaku_sampai')
          .eq('id_lokasi', idLokasi)
          .in('hpp_components_id', ids)
      : Promise.resolve({ data: [] as HppPriceRow[] }),
  ])

  return komposisi
    .map((k) => {
      const m = (komponen ?? []).find((x) => x.id === k.hpp_components_id)
      return {
        hpp_components_id: k.hpp_components_id as string,
        nama_komponen: (m?.nama_komponen ?? 'Komponen') as string,
        kategori: (m?.kategori ?? 'LAINNYA') as string,
        qty: Number(k.qty) || 0,
        hpp_satuan: pilihHargaHpp(harga as HppPriceRow[] | null, k.hpp_components_id as string, tanggal),
      }
    })
    .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama_komponen.localeCompare(b.nama_komponen))
}

export async function listHppKomposisi(
  admin: SupabaseClient,
  idPaket: string,
  idLokasi?: string,
  tanggal = tanggalAcuan(),
): Promise<HppKomposisiRow[]> {
  return bacaKomposisi(admin, idPaket, idLokasi, tanggal)
}

// Semua komposisi HPP sekaligus untuk form order (hindari query per paket).
export async function listHppPaket(
  admin: SupabaseClient,
  idLokasi?: string,
  tanggal = tanggalAcuan(),
): Promise<HppPaket[]> {
  const { data: komposisi } = await admin
    .from('paket_hpp_komponen')
    .select('id_paket,hpp_components_id,qty')
  if (!komposisi?.length) return []

  const ids = [...new Set(komposisi.map((k) => k.hpp_components_id as string))]
  const [{ data: komponen }, { data: harga }] = await Promise.all([
    admin.from('komponen').select('id,nama_komponen,kategori').in('id', ids),
    idLokasi
      ? admin
          .from('hpp_components_price')
          .select('hpp_components_id,hpp_satuan,berlaku_mulai,berlaku_sampai')
          .eq('id_lokasi', idLokasi)
          .in('hpp_components_id', ids)
      : Promise.resolve({ data: [] as HppPriceRow[] }),
  ])

  const perPaket = new Map<string, HppKomposisiRow[]>()
  for (const k of komposisi) {
    const idPaket = k.id_paket as string
    const m = (komponen ?? []).find((x) => x.id === k.hpp_components_id)
    const row: HppKomposisiRow = {
      hpp_components_id: k.hpp_components_id as string,
      nama_komponen: (m?.nama_komponen ?? 'Komponen') as string,
      kategori: (m?.kategori ?? 'LAINNYA') as string,
      qty: Number(k.qty) || 0,
      hpp_satuan: pilihHargaHpp(harga as HppPriceRow[] | null, k.hpp_components_id as string, tanggal),
    }
    const rows = perPaket.get(idPaket) ?? []
    rows.push(row)
    perPaket.set(idPaket, rows)
  }
  return [...perPaket.entries()].map(([id_paket, rows]) => ({
    id_paket,
    rows: rows.sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama_komponen.localeCompare(b.nama_komponen)),
  }))
}

async function cekPaket(admin: SupabaseClient, idPaket: string): Promise<boolean> {
  const { data } = await admin.from('paket').select('id,kategori').eq('id', idPaket).maybeSingle()
  return Boolean(data && data.kategori === 'PAKET')
}

export async function addHppKomposisi(
  admin: SupabaseClient,
  input: { id_paket?: string; hpp_components_id?: string; qty?: number },
): Promise<HppResult> {
  if (!input.id_paket || !input.hpp_components_id) return fail('Paket dan komponen wajib dipilih')
  if (!Number.isFinite(input.qty) || Number(input.qty) <= 0) return fail('Qty harus lebih dari 0')
  if (!(await cekPaket(admin, input.id_paket))) return fail('Paket tidak ditemukan', 404)

  const { data: komponen } = await admin
    .from('komponen')
    .select('id')
    .eq('id', input.hpp_components_id)
    .eq('is_active', true)
    .maybeSingle()
  if (!komponen) return fail('Komponen tidak ditemukan / tidak aktif')

  const { data: dup } = await admin
    .from('paket_hpp_komponen')
    .select('id')
    .eq('id_paket', input.id_paket)
    .eq('hpp_components_id', input.hpp_components_id)
    .maybeSingle()
  if (dup) return fail('Komponen ini sudah ada di paket (ubah qty saja)')

  const { error } = await admin.from('paket_hpp_komponen').insert({
    id_paket: input.id_paket,
    hpp_components_id: input.hpp_components_id,
    qty: input.qty,
  })
  if (error) return fail(error.message, 500)
  return { ok: true }
}

export async function updateHppKomposisiQty(
  admin: SupabaseClient,
  input: { id_paket?: string; hpp_components_id?: string; qty?: number },
): Promise<HppResult> {
  if (!input.id_paket || !input.hpp_components_id) return fail('Paket dan komponen wajib dipilih')
  if (!Number.isFinite(input.qty) || Number(input.qty) <= 0) return fail('Qty harus lebih dari 0')

  const { data, error } = await admin
    .from('paket_hpp_komponen')
    .update({ qty: input.qty })
    .eq('id_paket', input.id_paket)
    .eq('hpp_components_id', input.hpp_components_id)
    .select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Komponen tidak ada di paket', 404)
  return { ok: true }
}

export async function deleteHppKomposisi(
  admin: SupabaseClient,
  key: { id_paket?: string; hpp_components_id?: string },
): Promise<HppResult> {
  if (!key.id_paket || !key.hpp_components_id) return fail('Paket dan komponen wajib dipilih')

  const { data, error } = await admin
    .from('paket_hpp_komponen')
    .delete()
    .eq('id_paket', key.id_paket)
    .eq('hpp_components_id', key.hpp_components_id)
    .select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Komponen tidak ada di paket', 404)
  return { ok: true }
}

// Harga baru berlaku mulai tanggal tersebut; harga lama tetap jadi riwayat.
export async function setHppPrice(
  admin: SupabaseClient,
  input: {
    hpp_components_id?: string
    id_lokasi?: string
    hpp_satuan?: number
    harga_jual?: number
    berlaku_mulai?: string
  },
): Promise<HppResult> {
  const { hpp_components_id, id_lokasi, berlaku_mulai } = input
  if (!hpp_components_id || !id_lokasi) return fail('Komponen dan lokasi wajib diisi')
  if (!Number.isFinite(input.hpp_satuan) || Number(input.hpp_satuan) < 0) {
    return fail('Harga HPP tidak valid')
  }
  if (input.harga_jual != null && (!Number.isFinite(input.harga_jual) || input.harga_jual < 0)) {
    return fail('Harga jual tidak valid')
  }
  if (!berlaku_mulai || !/^\d{4}-\d{2}-\d{2}$/.test(berlaku_mulai)) {
    return fail('Tanggal berlaku tidak valid')
  }

  const [{ data: komponen }, { data: lokasi }] = await Promise.all([
    admin.from('komponen').select('id').eq('id', hpp_components_id).maybeSingle(),
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
  ])
  if (!komponen) return fail('Komponen tidak ditemukan', 404)
  if (!lokasi) return fail('Lokasi tidak ditemukan', 404)

  const { data: ada } = await admin
    .from('hpp_components_price')
    .select('id')
    .eq('hpp_components_id', hpp_components_id)
    .eq('id_lokasi', id_lokasi)
    .eq('berlaku_mulai', berlaku_mulai)
    .maybeSingle()

  const nilai: { hpp_satuan: number; harga_jual?: number } = { hpp_satuan: Number(input.hpp_satuan) }
  if (input.harga_jual != null) nilai.harga_jual = Number(input.harga_jual)

  const { error } = ada
    ? await admin
        .from('hpp_components_price')
        .update(nilai)
        .eq('id', ada.id)
    : await admin.from('hpp_components_price').insert({
        hpp_components_id,
        id_lokasi,
        berlaku_mulai,
        ...nilai,
      })
  if (error) return fail(error.message, 500)
  return { ok: true }
}

async function cekKomponenLokasi(
  admin: SupabaseClient,
  hpp_components_id: string,
  id_lokasi: string,
): Promise<string | null> {
  const [{ data: komponen }, { data: lokasi }] = await Promise.all([
    admin.from('komponen').select('id').eq('id', hpp_components_id).maybeSingle(),
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
  ])
  if (!komponen) return 'Komponen tidak ditemukan'
  if (!lokasi) return 'Lokasi tidak ditemukan'
  return null
}

// Grid harga jual komponen. Upsert per (komponen, lokasi, tipe, porsi, berlaku_mulai).
export async function setHargaJual(
  admin: SupabaseClient,
  input: {
    hpp_components_id?: string
    id_lokasi?: string
    tipe?: string
    porsi?: number
    harga_jual?: number
    berlaku_mulai?: string
    berlaku_sampai?: string | null
  },
): Promise<HppResult> {
  const v = validasiBarisGrid(input)
  if ('error' in v) return fail(v.error)
  const { hpp_components_id, id_lokasi } = input
  if (!hpp_components_id || !id_lokasi) return fail('Komponen dan lokasi wajib diisi')
  const gagal = await cekKomponenLokasi(admin, hpp_components_id, id_lokasi)
  if (gagal) return fail(gagal, 404)

  const { data: ada } = await admin
    .from('harga_jual_komponen')
    .select('id')
    .eq('hpp_components_id', hpp_components_id)
    .eq('id_lokasi', id_lokasi)
    .eq('tipe', v.nilai.tipe)
    .eq('porsi', v.nilai.porsi)
    .eq('berlaku_mulai', v.nilai.berlaku_mulai)
    .maybeSingle()

  const { error } = ada
    ? await admin
        .from('harga_jual_komponen')
        .update({ harga_jual: v.nilai.harga_jual, berlaku_sampai: v.nilai.berlaku_sampai })
        .eq('id', ada.id)
    : await admin.from('harga_jual_komponen').insert({ hpp_components_id, id_lokasi, ...v.nilai })
  if (error) return fail(error.message, 500)
  return { ok: true }
}

// Ubah baris grid termasuk kunci uniknya (tipe/porsi/berlaku_mulai): cari id baris
// berdasar kunci lama lalu update semua kolom by id.
export async function ubahHargaJual(
  admin: SupabaseClient,
  input: {
    hpp_components_id?: string
    id_lokasi?: string
    kunci_lama?: { tipe?: string; porsi?: number; berlaku_mulai?: string }
    tipe?: string
    porsi?: number
    harga_jual?: number
    berlaku_mulai?: string
    berlaku_sampai?: string | null
  },
): Promise<HppResult> {
  const v = validasiBarisGrid(input)
  if ('error' in v) return fail(v.error)
  const { hpp_components_id, id_lokasi } = input
  if (!hpp_components_id || !id_lokasi) return fail('Komponen dan lokasi wajib diisi')
  const gagal = await cekKomponenLokasi(admin, hpp_components_id, id_lokasi)
  if (gagal) return fail(gagal, 404)

  const lama = input.kunci_lama
  const { data: ada } = await admin
    .from('harga_jual_komponen')
    .select('id')
    .eq('hpp_components_id', hpp_components_id)
    .eq('id_lokasi', id_lokasi)
    .eq('tipe', String(lama?.tipe ?? v.nilai.tipe).trim().toUpperCase())
    .eq('porsi', Number(lama?.porsi ?? v.nilai.porsi))
    .eq('berlaku_mulai', String(lama?.berlaku_mulai ?? v.nilai.berlaku_mulai))
    .maybeSingle()
  if (!ada) return fail('Baris harga tidak ditemukan', 404)

  const { error } = await admin.from('harga_jual_komponen').update({ ...v.nilai }).eq('id', ada.id)
  if (error) {
    return fail(
      error.code === '23505' ? 'Kombinasi komponen, tipe, porsi, dan tanggal mulai sudah ada' : error.message,
      500,
    )
  }
  return { ok: true }
}

export async function deleteHargaJual(
  admin: SupabaseClient,
  key: {
    hpp_components_id?: string
    id_lokasi?: string
    tipe?: string
    porsi?: number
    berlaku_mulai?: string
  },
): Promise<HppResult> {
  const { hpp_components_id, id_lokasi, tipe, berlaku_mulai } = key
  if (!hpp_components_id || !id_lokasi || !tipe || !berlaku_mulai) return fail('Baris harga tidak lengkap')
  if (!Number.isInteger(key.porsi) || Number(key.porsi) < 1) return fail('Porsi tidak valid')

  const { data, error } = await admin
    .from('harga_jual_komponen')
    .delete()
    .eq('hpp_components_id', hpp_components_id)
    .eq('id_lokasi', id_lokasi)
    .eq('tipe', tipe.trim().toUpperCase())
    .eq('porsi', Number(key.porsi))
    .eq('berlaku_mulai', berlaku_mulai)
    .select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Baris harga tidak ditemukan', 404)
  return { ok: true }
}
