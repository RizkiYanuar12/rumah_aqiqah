import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listResep } from '@/lib/resep'
import { listAlternatif, listHargaJualGrid, listHppKomponen, listHppPaket, listHppPrice } from '@/lib/hpp'
import { ADDON_KATEGORI, listAdditionalUpgrade } from '@/lib/orders/addons'
import { listKemitraan, listSumberInformasi } from '@/lib/sumber-informasi'
import { mapHargaPaket } from '@/lib/harga-paket'
import FormClosingBaru from './form-closing-baru'

export default async function TambahClosingPage({
  searchParams,
}: {
  searchParams?: Promise<{ lokasi?: string }>
}) {
  const { idLokasi, role } = await requireRole(['seo', 'cso', 'branch_manager'])

  console.info('[closing/tambah] lokasi dari sesi:', {
    role,
    idLokasi: idLokasi ?? null,
  })
  const admin = createAdminClient()
  const { data: cabangRows } = await admin
    .from('lokasi')
    .select('id_lokasi,nama')
    .eq('jenis', 'CABANG')
    .eq('is_active', true)
    .order('nama')
  const daftarCabang = cabangRows ?? []

  // SEO boleh closing untuk cabang mana pun; CSO/BM terkunci ke cabang akunnya.
  const bebasPilih = role === 'seo'
  const sp = (await searchParams) ?? {}
  const cabangValid = (kode?: string) =>
    Boolean(kode && daftarCabang.some((c) => c.id_lokasi === kode))
  const lokasiEfektif = bebasPilih
    ? cabangValid(sp.lokasi)
      ? sp.lokasi
      : cabangValid(idLokasi)
        ? idLokasi
        : undefined
    : cabangValid(idLokasi)
      ? idLokasi
      : undefined

  const [{ data: paket }, { data: olahan }, grupResep, addonsMaster, sumberInformasi, kemitraan, hpp, alternatif, komponenMaster, gridHarga, hppPrice, { data: agen }] =
    await Promise.all([
      admin
        .from('paket')
        .select('id,nama_paket,tipe,porsi,anak,jenis,kategori,deskripsi')
        .eq('is_active', true)
        .eq('kategori', 'PAKET')
        .order('kategori'),
      admin
        .from('olahan')
        .select('id_olahan,nama_olahan,kategori')
        .eq('is_active', true)
        .order('nama_olahan'),
      listResep(admin, lokasiEfektif),
      listAdditionalUpgrade(admin, true, lokasiEfektif),
      listSumberInformasi(admin),
      listKemitraan(admin),
      listHppPaket(admin, lokasiEfektif),
      listAlternatif(admin),
      listHppKomponen(admin),
      listHargaJualGrid(admin, lokasiEfektif),
      listHppPrice(admin, lokasiEfektif),
      admin.from('agent').select('id,nama,email,privileges,kantor,lokasi(nama)').eq('is_active', true).order('nama'),
    ])
  const closerOptions = (agen ?? [])
    .filter((a) => a.kantor === lokasiEfektif || (!a.kantor && String(a.privileges).toUpperCase() === 'SEO'))
    .map((a) => ({
      id: String(a.id),
      peran: String(a.privileges),
      nama: String(a.nama),
      email: String(a.email ?? ''),
      kantorNama: String((Array.isArray(a.lokasi) ? a.lokasi[0] : a.lokasi)?.nama ?? (String(a.privileges).toUpperCase() === 'SEO' ? 'Lintas cabang' : '')),
    }))
  const paketRows = paket ?? []
  const hargaMap = lokasiEfektif
    ? await mapHargaPaket(admin, lokasiEfektif, paketRows.map((p) => p.id))
    : new Map<string, number>()
  const paketDenganHarga = paketRows.map((p) => ({ ...p, harga: hargaMap.get(p.id) ?? 0 }))
  const addons = addonsMaster.map((a) => ({
    id: a.id,
    nama_paket: a.nama_produk,
    tipe: null,
    porsi: null,
    anak: null,
    jenis: null,
    harga: a.harga_jual,
    kategori: ADDON_KATEGORI,
    deskripsi: null,
  }))
  const resep = (grupResep ?? []).map((g) => ({
    id_paket: g.id_paket,
    rows: g.rows.map((r) => ({
      sku: r.sku,
      nama: r.nama_barang,
      basis: r.basis,
      satuan: r.satuan,
      stock: lokasiEfektif ? r.stock : null,
    })),
  }))
  return (
    <FormClosingBaru
      paket={[...paketDenganHarga, ...addons]}
      olahan={olahan ?? []}
      resep={resep}
      hpp={hpp}
      alternatif={alternatif}
      komponenMaster={komponenMaster}
      gridHarga={gridHarga}
      hppPrice={hppPrice}
      sumberInformasi={sumberInformasi}
      kemitraan={kemitraan}
      closerOptions={closerOptions}
      cabang={daftarCabang}
      lokasiAktif={lokasiEfektif}
      bebasPilih={bebasPilih}
      tanpaLokasi={!bebasPilih && !lokasiEfektif}
    />
  )
}
