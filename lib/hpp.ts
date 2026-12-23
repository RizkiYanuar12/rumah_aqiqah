import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { HargaJualGridRow, HppKomponenOpt, HppKomposisiRow, HppPaket, AlternatifOpt, HppPriceView, HppPriceRow } from './hpp-types'
import { normKategori, validasiBarisGrid, tanggalAcuan, pilihAksiHpp, tanggalSebelum, pilihHargaHppKomponen, pilihHppBerikut, adalahJenisKambing, jenisHewanTampilan, kategoriHargaPerUnit, type HppPeriode, type KategoriKomponen } from './hpp-types'

export { tanggalAcuan } from './hpp-types'

export type HppFail = { ok: false; error: string; status: number }
export type HppResult = { ok: true } | HppFail

const fail = (error: string, status = 400): HppFail => ({ ok: false, error, status })


export async function listHargaJualGrid(admin: SupabaseClient, idLokasi?: string): Promise<HargaJualGridRow[]> {
  if (!idLokasi) return []
  const { data } = await admin
    .from('harga_jual_komponen')
    .select('hpp_components_id,jenis,tipe,porsi,harga_jual,berlaku_mulai,berlaku_sampai')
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
    .select('hpp_components_id,jenis,tipe,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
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
    .select('id,nama_komponen,kategori,po_privilege')
    .eq('is_active', true)
    .order('kategori')
    .order('nama_komponen')
  return (data ?? []) as HppKomponenOpt[]
}

export async function listKategoriKomponen(admin: SupabaseClient): Promise<KategoriKomponen[]> {
  const { data } = await admin
    .from('kategori_komponen')
    .select('kode,nama_komponen,coa_id')
    .eq('is_active', true)
    .order('kode')
  return (data ?? []) as KategoriKomponen[]
}

// Grup alternatif yang masih dipakai (NGEMIX). HEWAN cukup dipilih lewat `jenis`.
export async function listAlternatif(admin: SupabaseClient): Promise<AlternatifOpt[]> {
  const { data } = await admin
    .from('komponen')
    .select('id,nama_komponen,alternatif_grup')
    .eq('is_active', true)
    .not('alternatif_grup', 'is', null)
  return (data ?? []) as AlternatifOpt[]
}

// Daftar jenis hewan diambil dari data harga, bukan hardcoded.
export async function listJenisHewan(admin: SupabaseClient, idLokasi?: string): Promise<string[]> {
  if (!idLokasi) return []
  const { data: komponen } = await admin
    .from('komponen')
    .select('id')
    .eq('kategori', 'HEWAN')
    .eq('is_active', true)
  const ids = (komponen ?? []).map((k) => k.id as string)
  if (!ids.length) return []
  const { data } = await admin
    .from('harga_jual_komponen')
    .select('jenis')
    .eq('id_lokasi', idLokasi)
    .in('hpp_components_id', ids)
  return [...new Set((data ?? []).map((r) => String(r.jenis ?? '')).filter(Boolean))].sort()
}

export async function listHppKomposisi(
  admin: SupabaseClient,
  idPaket: string,
  idLokasi?: string,
  tanggal = tanggalAcuan(),
): Promise<HppKomposisiRow[]> {
  const semua = await listHppPaket(admin, idLokasi, tanggal)
  return semua.find((p) => p.id_paket === idPaket)?.rows ?? []
}

// Semua komposisi HPP sekaligus untuk form order (hindari query per paket).
export async function listHppPaket(
  admin: SupabaseClient,
  idLokasi?: string,
  tanggal = tanggalAcuan(),
): Promise<HppPaket[]> {
  const { data: komposisi } = await admin
    .from('paket_hpp_komponen')
    .select('id,id_paket,hpp_components_id,qty,jenis,tipe')
  if (!komposisi?.length) return []

  const ids = [...new Set(komposisi.map((k) => k.hpp_components_id as string))]
  const idPaketList = [...new Set(komposisi.map((k) => k.id_paket as string))]
  const [{ data: komponen }, { data: paket }, { data: harga }] = await Promise.all([
    admin.from('komponen').select('id,nama_komponen,kategori').in('id', ids),
    admin.from('paket').select('id,tipe,jenis').in('id', idPaketList),
    idLokasi
      ? admin
          .from('hpp_components_price')
          .select('hpp_components_id,jenis,tipe,hpp_satuan,berlaku_mulai,berlaku_sampai')
          .eq('id_lokasi', idLokasi)
          .in('hpp_components_id', ids)
      : Promise.resolve({ data: [] as HppPriceRow[] }),
  ])

  const paketById = new Map((paket ?? []).map((p) => [p.id as string, p]))
  const perPaket = new Map<string, HppKomposisiRow[]>()
  for (const k of komposisi) {
    const idPaket = k.id_paket as string
    const m = (komponen ?? []).find((x) => x.id === k.hpp_components_id)
    const info = paketById.get(idPaket)
    const kategori = (m?.kategori ?? 'LAINNYA') as string
    const idKomponen = k.hpp_components_id as string
    const tipePaket = String(info?.tipe ?? '').trim()
    // Varian baris komposisi menang; selain itu paket dipakai sebagai fallback.
    const jenis =
      kategori === 'HEWAN'
        ? String(k.jenis ?? '').trim() || jenisHewanTampilan(info?.jenis, harga as HppPriceRow[] | null, idKomponen)
        : ''
    const butuhTipe = kategori === 'HEWAN' || kategori === 'MASAKAN'
    const tipe = butuhTipe ? String(k.tipe ?? '').trim() || tipePaket : tipePaket
    const hppAktif = pilihHargaHppKomponen(harga as HppPriceRow[] | null, idKomponen, tanggal, kategori, jenis, tipe)
    const berikut =
      hppAktif > 0 ? null : pilihHppBerikut(harga as HppPriceRow[] | null, idKomponen, tanggal, kategori, jenis, tipe)
    const row: HppKomposisiRow = {
      id: k.id as string,
      hpp_components_id: idKomponen,
      nama_komponen: (m?.nama_komponen ?? 'Komponen') as string,
      kategori,
      jenis,
      tipe,
      qty: Number(k.qty) || 0,
      hpp_satuan: hppAktif > 0 ? hppAktif : (berikut?.hpp_satuan ?? 0),
      belum_berlaku: !hppAktif && !!berikut,
      berlaku_mulai: berikut?.berlaku_mulai ?? null,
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
  input: { id_paket?: string; hpp_components_id?: string; qty?: number; jenis?: string; tipe?: string },
): Promise<HppResult> {
  if (!input.id_paket || !input.hpp_components_id) return fail('Paket dan komponen wajib dipilih')
  if (!Number.isFinite(input.qty) || Number(input.qty) <= 0) return fail('Qty harus lebih dari 0')
  if (!(await cekPaket(admin, input.id_paket))) return fail('Paket tidak ditemukan', 404)

  const { data: komponen } = await admin
    .from('komponen')
    .select('id,kategori')
    .eq('id', input.hpp_components_id)
    .eq('is_active', true)
    .maybeSingle()
  if (!komponen) return fail('Komponen tidak ditemukan / tidak aktif')

  const katKomponen = normKategori((komponen as { kategori?: string }).kategori)
  const isHewan = katKomponen === 'HEWAN'
  const isMasak = katKomponen === 'MASAKAN'
  const jenis = isHewan ? String(input.jenis ?? '').trim() : ''
  const tipe = isHewan || isMasak ? String(input.tipe ?? '').trim() : ''
  if (isHewan && !adalahJenisKambing(jenis)) return fail('Jenis hewan wajib dipilih (Betina/Jantan)')
  if ((isHewan || isMasak) && !tipe) return fail('Tipe komponen wajib dipilih')

  const { data: dup } = await admin
    .from('paket_hpp_komponen')
    .select('id')
    .eq('id_paket', input.id_paket)
    .eq('hpp_components_id', input.hpp_components_id)
    .eq('jenis', jenis)
    .eq('tipe', tipe)
    .maybeSingle()
  if (dup) return fail('Varian komponen ini sudah ada di paket (ubah qty saja)')

  const { error } = await admin.from('paket_hpp_komponen').insert({
    id_paket: input.id_paket,
    hpp_components_id: input.hpp_components_id,
    qty: input.qty,
    jenis,
    tipe,
  })
  if (error) return fail(error.message, 500)
  return { ok: true }
}

export async function updateHppKomposisiQty(
  admin: SupabaseClient,
  input: { id?: string; id_paket?: string; hpp_components_id?: string; qty?: number },
): Promise<HppResult> {
  if (!Number.isFinite(input.qty) || Number(input.qty) <= 0) return fail('Qty harus lebih dari 0')
  if (!input.id && (!input.id_paket || !input.hpp_components_id)) {
    return fail('Baris komposisi tidak dikenali')
  }

  let qb = admin.from('paket_hpp_komponen').update({ qty: input.qty })
  qb = input.id
    ? qb.eq('id', input.id)
    : qb.eq('id_paket', input.id_paket!).eq('hpp_components_id', input.hpp_components_id!)
  const { data, error } = await qb.select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Komponen tidak ada di paket', 404)
  return { ok: true }
}

export async function deleteHppKomposisi(
  admin: SupabaseClient,
  key: { id?: string; id_paket?: string; hpp_components_id?: string },
): Promise<HppResult> {
  if (!key.id && (!key.id_paket || !key.hpp_components_id)) {
    return fail('Baris komposisi tidak dikenali')
  }

  let qb = admin.from('paket_hpp_komponen').delete()
  qb = key.id
    ? qb.eq('id', key.id)
    : qb.eq('id_paket', key.id_paket!).eq('hpp_components_id', key.hpp_components_id!)
  const { data, error } = await qb.select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Komponen tidak ada di paket', 404)
  return { ok: true }
}

// Harga baru berlaku mulai tanggal tersebut; harga lama tetap jadi riwayat.
export async function setHppPrice(
  admin: SupabaseClient,
  input: {
    hpp_components_id?: string
    jenis?: string
    tipe?: string
    id_lokasi?: string
    hpp_satuan?: number
    harga_jual?: number
    berlaku_mulai?: string
    berlaku_sampai?: string | null
  },
): Promise<HppResult> {
  const { hpp_components_id, id_lokasi, berlaku_mulai } = input
  const jenis = String(input.jenis ?? '').trim()
  const tipe = String(input.tipe ?? '').trim()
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
  const hasSampai = input.berlaku_sampai !== undefined
  const sampai = input.berlaku_sampai || null
  if (sampai && !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) {
    return fail('Tanggal berakhir tidak valid')
  }
  if (sampai && sampai < berlaku_mulai) {
    return fail('Tanggal berakhir tidak boleh sebelum berlaku mulai')
  }

  const [{ data: komponen }, { data: lokasi }] = await Promise.all([
    admin.from('komponen').select('id').eq('id', hpp_components_id).maybeSingle(),
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
  ])
  if (!komponen) return fail('Komponen tidak ditemukan', 404)
  if (!lokasi) return fail('Lokasi tidak ditemukan', 404)

  const { data: periode, error: errPeriode } = await admin
    .from('hpp_components_price')
    .select('id,berlaku_mulai,berlaku_sampai')
    .eq('hpp_components_id', hpp_components_id)
    .eq('jenis', jenis)
    .eq('tipe', tipe)
    .eq('id_lokasi', id_lokasi)
  if (errPeriode) return fail(errPeriode.message, 500)

  const nilai: { hpp_satuan: number; harga_jual?: number } = { hpp_satuan: Number(input.hpp_satuan) }
  if (input.harga_jual != null) nilai.harga_jual = Number(input.harga_jual)

  const aksi = pilihAksiHpp((periode ?? []) as HppPeriode[], berlaku_mulai)
  if (aksi.aksi === 'update') {
    for (const idPotong of aksi.potong) {
      const { error } = await admin
        .from('hpp_components_price')
        .update({ berlaku_sampai: tanggalSebelum(berlaku_mulai) })
        .eq('id', idPotong)
      if (error) return fail(error.message, 500)
    }
    const lama = ((periode ?? []) as HppPeriode[]).find((r) => r.id === aksi.id)
    const { error } = await admin
      .from('hpp_components_price')
      .update({ ...nilai, berlaku_mulai, berlaku_sampai: hasSampai ? sampai : (lama?.berlaku_sampai ?? null) })
      .eq('id', aksi.id)
    if (error) return fail(error.message, 500)
    return { ok: true }
  }
  if (aksi.aksi === 'tutup-insert') {
    const { error } = await admin
      .from('hpp_components_price')
      .update({ berlaku_sampai: aksi.tutupSampai })
      .eq('id', aksi.tutupId)
    if (error) return fail(error.message, 500)
  }
  const { error } = await admin.from('hpp_components_price').insert({
    hpp_components_id,
    jenis,
    tipe,
    id_lokasi,
    berlaku_mulai,
    berlaku_sampai: hasSampai ? sampai : null,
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
    jenis?: string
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
    .eq('jenis', v.nilai.jenis)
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
    jenis?: string
    id_lokasi?: string
    kunci_lama?: { jenis?: string; tipe?: string; porsi?: number; berlaku_mulai?: string }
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
    .eq('jenis', String(lama?.jenis ?? v.nilai.jenis).trim())
    .eq('id_lokasi', id_lokasi)
    .eq('tipe', String(lama?.tipe ?? v.nilai.tipe).trim().toUpperCase())
    .eq('porsi', Number(lama?.porsi ?? v.nilai.porsi))
    .eq('berlaku_mulai', String(lama?.berlaku_mulai ?? v.nilai.berlaku_mulai))
    .maybeSingle()
  if (!ada) return fail('Baris harga tidak ditemukan', 404)

  const { error } = await admin.from('harga_jual_komponen').update({ ...v.nilai }).eq('id', ada.id)
  if (error) {
    return fail(
      error.code === '23505' ? 'Kombinasi komponen, jenis, tipe, porsi, dan tanggal mulai sudah ada' : error.message,
      500,
    )
  }
  return { ok: true }
}

export async function deleteHargaJual(
  admin: SupabaseClient,
  key: {
    hpp_components_id?: string
    jenis?: string
    id_lokasi?: string
    tipe?: string
    porsi?: number
    berlaku_mulai?: string
  },
): Promise<HppResult> {
  const { hpp_components_id, id_lokasi, tipe, berlaku_mulai } = key
  const jenis = String(key.jenis ?? '').trim()
  if (!hpp_components_id || !id_lokasi || !tipe || !berlaku_mulai) return fail('Baris harga tidak lengkap')
  if (!Number.isInteger(key.porsi) || Number(key.porsi) < 1) return fail('Porsi tidak valid')

  const { data, error } = await admin
    .from('harga_jual_komponen')
    .delete()
    .eq('hpp_components_id', hpp_components_id)
    .eq('jenis', jenis)
    .eq('id_lokasi', id_lokasi)
    .eq('tipe', tipe.trim().toUpperCase())
    .eq('porsi', Number(key.porsi))
    .eq('berlaku_mulai', berlaku_mulai)
    .select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Baris harga tidak ditemukan', 404)
  return { ok: true }
}

// Buat komponen master baru + HPP (hpp_components_price) + harga jual (harga_jual_komponen
// grid untuk HEWAN/MASAKAN/NASI BOX, atau kolom harga_jual di hpp_components_price untuk kategori lain).
export async function createKomponenHarga(
  admin: SupabaseClient,
  input: {
    nama_komponen?: string
    kategori?: string
    po_privilege?: string | null
    id_lokasi?: string
    jenis?: string
    tipe?: string
    porsi?: number
    hpp_satuan?: number
    harga_jual?: number
    berlaku_mulai?: string
    berlaku_sampai?: string | null
  },
): Promise<{ ok: true; id: string } | { ok: false; error: string; status: number }> {
  const nama = String(input.nama_komponen ?? '').trim()
  const kategori = String(input.kategori ?? '').trim().toUpperCase()
  const poPrivilege = String(input.po_privilege ?? '').trim()
  const idLokasi = String(input.id_lokasi ?? '').trim()
  if (!nama) return fail('Nama komponen wajib diisi')
  if (!kategori) return fail('Kategori komponen wajib dipilih')
  if (poPrivilege) {
    const { data: vendors, error } = await admin.from('vendor').select('privileges')
    if (error) return fail(error.message, 500)
    const tersedia = new Set(
      ((vendors ?? []) as { privileges: string[] | null }[])
        .flatMap((v) => v.privileges ?? [])
    )
    if (!tersedia.has(poPrivilege)) return fail('Privilege PO tidak tersedia pada vendor')
  }
  if (!idLokasi) return fail('Lokasi wajib dipilih')
  if (!Number.isFinite(input.hpp_satuan) || Number(input.hpp_satuan) < 0) {
    return fail('HPP satuan tidak valid')
  }
  if (!Number.isFinite(input.harga_jual) || Number(input.harga_jual) < 0) {
    return fail('Harga jual tidak valid')
  }
  if (!input.berlaku_mulai || !/^\d{4}-\d{2}-\d{2}$/.test(input.berlaku_mulai)) {
    return fail('Tanggal berlaku mulai tidak valid')
  }
  const sampai = input.berlaku_sampai || null
  if (sampai && !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) {
    return fail('Tanggal berakhir tidak valid')
  }
  if (sampai && sampai < input.berlaku_mulai) {
    return fail('Tanggal berakhir tidak boleh sebelum berlaku mulai')
  }

  const katNorm = normKategori(kategori)
  const unit = kategoriHargaPerUnit(katNorm)
  let gridNilai: ReturnType<typeof validasiBarisGrid> | null = null
  if (!unit) {
    gridNilai = validasiBarisGrid({
      jenis: input.jenis ?? '',
      tipe: input.tipe,
      porsi: input.porsi,
      harga_jual: input.harga_jual,
      berlaku_mulai: input.berlaku_mulai,
      berlaku_sampai: sampai,
    })
    if ('error' in gridNilai) return fail(gridNilai.error)
  }

  const [{ data: existingList }, { data: lokasi }] = await Promise.all([
    admin.from('komponen').select('id,nama_komponen').eq('is_active', true),
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', idLokasi).maybeSingle(),
  ])
  if (!lokasi) return fail('Lokasi tidak ditemukan', 404)
  if ((existingList ?? []).some((k) => String(k.nama_komponen ?? '').trim().toLowerCase() === nama.toLowerCase())) {
    return fail(`Komponen "${nama}" sudah terdaftar di katalog`)
  }

  const { data: katRow } = await admin
    .from('kategori_komponen')
    .select('coa_id')
    .eq('kode', kategori)
    .maybeSingle()
  let coaId = (katRow?.coa_id as string | null | undefined) ?? null
  if (!coaId) {
    const { data: coaFallback } = await admin
      .from('coa')
      .select('id')
      .eq('nama_coa', 'Pendapatan Lain-lain')
      .maybeSingle()
    coaId = coaFallback?.id ?? null
  }

  const { data: baru, error: errKomp } = await admin
    .from('komponen')
    .insert({
      nama_komponen: nama,
      kategori,
      po_privilege: poPrivilege || null,
      is_active: true,
      coa_id: coaId,
      alternatif_grup: null,
    })
    .select('id')
    .single()
  if (errKomp || !baru) return fail(errKomp?.message ?? 'Gagal menyimpan master komponen', 500)

  const tipeHpp = unit ? '' : (gridNilai && 'nilai' in gridNilai ? gridNilai.nilai.tipe : '')
  const jenisHpp = unit ? '' : (gridNilai && 'nilai' in gridNilai ? gridNilai.nilai.jenis : '')

  const { error: errHpp } = await admin.from('hpp_components_price').insert({
    hpp_components_id: baru.id,
    jenis: jenisHpp,
    tipe: tipeHpp,
    id_lokasi: idLokasi,
    hpp_satuan: Number(input.hpp_satuan),
    ...(unit ? { harga_jual: Number(input.harga_jual) } : {}),
    berlaku_mulai: input.berlaku_mulai,
    berlaku_sampai: sampai,
  })
  if (errHpp) {
    await admin.from('komponen').delete().eq('id', baru.id)
    return fail(errHpp.message, 500)
  }

  if (!unit && gridNilai && 'nilai' in gridNilai) {
    const { error: errJual } = await admin.from('harga_jual_komponen').insert({
      hpp_components_id: baru.id,
      id_lokasi: idLokasi,
      ...gridNilai.nilai,
    })
    if (errJual) {
      await admin.from('komponen').delete().eq('id', baru.id)
      return fail(errJual.message, 500)
    }
  }

  return { ok: true, id: baru.id as string }
}

// Arsipkan komponen katalog (is_active=false); harga dan order historis tetap ada.
export async function arsipkanKomponenHarga(
  admin: SupabaseClient,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const komponenId = String(id ?? '').trim()
  if (!komponenId) return fail('ID komponen wajib diisi')

  const { data: komponen, error: errKomponen } = await admin
    .from('komponen')
    .select('id,is_active')
    .eq('id', komponenId)
    .maybeSingle()
  if (errKomponen) return fail(errKomponen.message, 500)
  if (!komponen) return fail('Komponen tidak ditemukan', 404)
  if (!komponen.is_active) return { ok: true }

  const { count, error: errResep } = await admin
    .from('paket_hpp_komponen')
    .select('id', { count: 'exact', head: true })
    .eq('hpp_components_id', komponenId)
  if (errResep) return fail(errResep.message, 500)
  if ((count ?? 0) > 0) {
    return fail('Komponen masih dipakai di resep paket. Hapus dari resep paket dulu.', 409)
  }

  const { error } = await admin
    .from('komponen')
    .update({ is_active: false })
    .eq('id', komponenId)
    .eq('is_active', true)
  if (error) return fail(error.message, 500)
  return { ok: true }
}

// Hapus fisik komponen + harga turunannya. Ditolak bila masih dipakai resep
// atau order historis (snapshot order_line_components tidak boleh diubah).
export async function hapusKomponenHarga(
  admin: SupabaseClient,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const komponenId = String(id ?? '').trim()
  if (!komponenId) return fail('ID komponen wajib diisi')

  const { data: komponen, error: errKomponen } = await admin
    .from('komponen')
    .select('id')
    .eq('id', komponenId)
    .maybeSingle()
  if (errKomponen) return fail(errKomponen.message, 500)
  if (!komponen) return fail('Komponen tidak ditemukan', 404)

  const [{ count: dipakaiResep, error: errResep }, { count: dipakaiOrder, error: errOrder }] =
    await Promise.all([
      admin
        .from('paket_hpp_komponen')
        .select('id', { count: 'exact', head: true })
        .eq('hpp_components_id', komponenId),
      admin
        .from('order_line_components')
        .select('id', { count: 'exact', head: true })
        .eq('hpp_components_id', komponenId),
    ])
  if (errResep) return fail(errResep.message, 500)
  if (errOrder) return fail(errOrder.message, 500)
  if ((dipakaiResep ?? 0) > 0) {
    return fail('Komponen masih dipakai di resep paket. Hapus dari resep paket dulu.', 409)
  }
  if ((dipakaiOrder ?? 0) > 0) {
    return fail(
      'Komponen pernah dipakai di order historis sehingga tidak bisa dihapus permanen. Arsipkan saja.',
      409,
    )
  }

  for (const tabel of ['hpp_components_price', 'harga_jual_komponen'] as const) {
    const { error } = await admin.from(tabel).delete().eq('hpp_components_id', komponenId)
    if (error) return fail(error.message, 500)
  }
  const { data, error } = await admin.from('komponen').delete().eq('id', komponenId).select('id')
  if (error) return fail(error.message, 500)
  if (!data?.length) return fail('Komponen tidak ditemukan', 404)
  return { ok: true }
}
