'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AddonSection,
  BayarSection,
  InventorySection,
  OlahanSection,
  OrderSummary,
  PaketSection,
  GOLD_BTN,
  labelKomponenPilihan,
  type InventoryRow,
  type OlahanOpt,
  type PaketOpt,
  type BomPaket,
  type GrupPilihan,
  type SummaryLine,
} from './order-sections'
import { METODE_PEMBAYARAN } from '@/lib/orders/status'
import {
  adalahJenisKambing,
  adalahOngkirHewan,
  kategoriBisnisKomponen,
  hargaOngkirHewan,
  tanggalAcuan,
  hitungHargaJualKomponen,
  jarakKenaOngkir,
  jenisKambingEfektif,
  kmKelebihanDekorasi,
  normKategori,
  pilihHargaHpp,
  pilihHargaJualUnit,
  type AlternatifOpt,
  type HargaJualGridRow,
  type HppKomponenOpt,
  type HppPaket,
  type HppPriceView,
} from '@/lib/hpp-types'
import { useDraftState } from '@/hooks/use-draft'
import { terapkanPilihan } from '@/lib/orders/pilihan'
import { fmtRp } from '@/lib/utils/format'

// jenis/tipe = varian per baris; kosong berarti ikut varian level order.
export type KomponenCustomValue = { hpp_components_id: string; qty: number; jenis?: string; tipe?: string }

export type OrderFormValues = {
  paketId: string
  qty: number
  dagingId: string
  jeroanId: string
  tumisId: string
  ayamId: string
  telurId: string
  addonQty: Record<string, number>
  invRows: InventoryRow[]
  // Rute B: grup alternatif tersisa (NGEMIX) → id komponen terpilih.
  pilihan: Record<string, string>
  // Jenis hewan (Betina/Jantan) untuk komponen HEWAN generik.
  jenisHewan: string
  // Custom: daftar komponen eksplisit (qty integer per paket) menggantikan komposisi.
  komponenCustom: KomponenCustomValue[]
  porsiCustom: number
  tipe: 'TUNAI' | 'CICILAN'
  metode: string
  diskon: number
  jadwalKirim: string
  waktuTiba: string
  jarakKirimHewan: string
  hargaKirimHewan: number
  jarakKirimDekorasi: string
  tanggalTransaksi: string
  tanggalPenyembelihan: string
}

// Pesan validasi per kolom: kunci = nama field.
export type FieldErrors = Record<string, string>

const STEPS = [
  { key: 'customer', label: 'Customer', optional: false },
  { key: 'paket', label: 'Paket', optional: false },
  { key: 'olahan', label: 'Olahan', optional: false },
  { key: 'addon', label: 'Add-on', optional: true },
  { key: 'inventory', label: 'Tambahan', optional: true },
  { key: 'bayar', label: 'Bayar & jadwal', optional: false },
] as const

type StepKey = (typeof STEPS)[number]['key']

const FIELD_TARGET: Record<string, string> = {
  nama: 'nama',
  no_hp: 'nohp',
  alamat: 'alamat',
  kota: 'cabang',
  jenis_customer: 'jenisCustomer',
  sumber: 'sumberInformasi',
  kemitraan: 'kemitraan',
  closer: 'closer',
  email: 'email',
  paket: 'step-paket',
  daging: 'step-olahan',
  jeroan: 'step-olahan',
  tumis: 'step-olahan',
  ayam: 'step-olahan',
  telur: 'step-olahan',
  kirim: 'kirim',
  tiba: 'tiba',
  penyembelihan: 'tanggal-penyembelihan',
  jarak: 'jarak',
  jarakDekorasi: 'jarak-dekorasi',
  tanggal: 'tgl',
  metode: 'metode',
}

// Field anak disimpan sebagai `anak.{i}.{field}`; petakan ke id input yang sesuai.
const ANAK_SUFFIX: Record<string, string> = {
  nama_anak: 'nama',
  jenis_kelamin: 'jekel',
  tanggal_lahir: 'lahir',
  tempat_lahir: 'tempat',
  nama_ayah: 'ayah',
  nama_ibu: 'ibu',
}

function targetError(key: string): string | undefined {
  if (FIELD_TARGET[key]) return FIELD_TARGET[key]
  const m = /^anak\.(\d+)\.(.+)$/.exec(key)
  const suffix = m ? ANAK_SUFFIX[m[2]] : undefined
  return m && suffix ? `anak-${m[1]}-${suffix}` : undefined
}

// Satu form untuk tambah closing + ubah pesanan. Yang beda (kartu customer,
// validasi ekstra, fetch, redirect) milik wrapper via props.
export default function OrderForm({
  title,
  subtitle,
  banner,
  customerCard,
  reviewCustomer,
  customerComplete = false,
  paket,
  olahan,
  resep,
  hpp,
  alternatif,
  komponenMaster = [],
  gridHarga = [],
  hppPrice = [],
  initial,
  showTanggal,
  draftPrefix,
  validateExtra,
  onFieldErrors,
  submitLabel,
  onSubmit,
  readOnlyOrder = false,
  hideSubmit = false,
  bayarEditable = false,
  minKirim,
  minPenyembelihan,
}: {
  title: string
  subtitle: string
  banner?: ReactNode
  customerCard: ReactNode
  reviewCustomer?: ReactNode
  customerComplete?: boolean
  paket: PaketOpt[]
  olahan: OlahanOpt[]
  resep?: BomPaket[]
  hpp?: HppPaket[]
  alternatif?: AlternatifOpt[]
  komponenMaster?: HppKomponenOpt[]
  gridHarga?: HargaJualGridRow[]
  hppPrice?: HppPriceView[]
  initial: OrderFormValues
  showTanggal: boolean
  draftPrefix?: string | null
  validateExtra?: (v: OrderFormValues) => FieldErrors
  onFieldErrors?: (errs: FieldErrors) => void
  submitLabel: string
  onSubmit: (v: OrderFormValues) => Promise<string | null>
  readOnlyOrder?: boolean
  hideSubmit?: boolean
  bayarEditable?: boolean
  minKirim?: string
  minPenyembelihan?: string
}) {
  const utama = useMemo(() => paket.filter((p) => p.kategori === 'PAKET'), [paket])
  const addons = useMemo(() => paket.filter((p) => p.kategori !== 'PAKET'), [paket])
  const daging = useMemo(() => olahan.filter((o) => o.kategori === 'OLAHAN_DAGING'), [olahan])
  const jeroan = useMemo(() => olahan.filter((o) => o.kategori === 'OLAHAN_TULANG_JEROAN'), [olahan])
  const tumis = useMemo(() => olahan.filter((o) => o.kategori === 'OLAHAN_TUMIS'), [olahan])
  const ayam = useMemo(() => olahan.filter((o) => o.kategori === 'OLAHAN_AYAM'), [olahan])
  const telur = useMemo(() => olahan.filter((o) => o.kategori === 'OLAHAN_TELUR'), [olahan])

  const d = (field: string) => (draftPrefix ? `${draftPrefix}:${field}` : null)
  const [paketId, setPaketId] = useDraftState(d('paketId'), initial.paketId)
  const handlePaketChange = (id: string) => {
    if (id !== paketId) {
      const next = utama.find((p) => p.id === id)
      const nextNama = (next?.nama_paket ?? '').trim().toUpperCase()
      const nextSultana = nextNama === 'PAKET SULTANA'
      const nextNgemix = nextNama === 'PAKET NGE-MIX'
      setKomponenCustom([])
      setPorsiCustom(Number(next?.porsi) || 1)
      setPilihan({})
      // Bersihkan olahan tak-layak saat ganti paket.
      if (nextSultana) setTumisId('') // OLAHAN_TUMIS tak layak PAKET SULTANA
      if (!(nextNgemix || nextSultana)) setAyamId('')
      if (!nextNgemix) setTelurId('')
    }
    setPaketId(id)
  }
  const [qty, setQty] = useDraftState(d('qty'), initial.qty)
  const [dagingId, setDagingId] = useDraftState(d('dagingId'), initial.dagingId)
  const [jeroanId, setJeroanId] = useDraftState(d('jeroanId'), initial.jeroanId)
  const [tumisId, setTumisId] = useDraftState(d('tumisId'), initial.tumisId)
  const [ayamId, setAyamId] = useDraftState(d('ayamId'), initial.ayamId)
  const [telurId, setTelurId] = useDraftState(d('telurId'), initial.telurId)
  const [addonQty, setAddonQty] = useDraftState<Record<string, number>>(d('addonQty'), initial.addonQty)
  const [invRows, setInvRows] = useDraftState<InventoryRow[]>(d('invRows'), initial.invRows)
  const [pilihan, setPilihan] = useDraftState<Record<string, string>>(d('pilihan'), initial.pilihan)
  const [jenisHewan, setJenisHewan] = useDraftState(d('jenisHewan'), initial.jenisHewan)
  const [komponenCustom, setKomponenCustom] = useDraftState<KomponenCustomValue[]>(
    d('komponenCustom'),
    initial.komponenCustom,
  )
  const [porsiCustom, setPorsiCustom] = useDraftState(d('porsiCustom'), initial.porsiCustom)
  const [tipe, setTipe] = useDraftState<'TUNAI' | 'CICILAN'>(d('tipe'), initial.tipe)
  const [metode, setMetode] = useDraftState(d('metode'), initial.metode || METODE_PEMBAYARAN[0])
  const [diskon, setDiskon] = useDraftState(d('diskon'), initial.diskon)
  const [jadwalKirim, setJadwalKirim] = useDraftState(d('waktuKirim'), initial.jadwalKirim)
  const [waktuTiba, setWaktuTiba] = useDraftState(d('waktuTiba'), initial.waktuTiba)
  const [jarakKirimHewan, setJarakKirimHewan] = useDraftState(d('jarakKirimHewan'), initial.jarakKirimHewan)
  const [hargaKirimHewan, setHargaKirimHewan] = useDraftState(d('hargaKirimHewan'), initial.hargaKirimHewan)
  const [jarakKirimDekorasi, setJarakKirimDekorasi] = useDraftState(
    d('jarakKirimDekorasi'),
    initial.jarakKirimDekorasi,
  )
  const [tanggalTransaksi, setTanggalTransaksi] = useDraftState(d('tanggalTransaksi'), initial.tanggalTransaksi)
  const [tanggalPenyembelihan, setTanggalPenyembelihan] = useDraftState(
    d('tanggalPenyembelihan'),
    initial.tanggalPenyembelihan ?? '',
  )
  const [ongkirOpen, setOngkirOpen] = useState(false)
  const [ongkirInput, setOngkirInput] = useState(
    initial.hargaKirimHewan > 0 ? String(initial.hargaKirimHewan) : '',
  )
  const [ongkirErr, setOngkirErr] = useState<string | null>(null)

  const bukaOngkir = useCallback(() => {
    setOngkirInput(hargaKirimHewan > 0 ? String(hargaKirimHewan) : '')
    setOngkirErr(null)
    setOngkirOpen(true)
  }, [hargaKirimHewan])

  const konfirmasiOngkir = useCallback(() => {
    const n = Number(String(ongkirInput).replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0) {
      setOngkirErr('Nominal ongkir wajib diisi (minimal Rp1)')
      return
    }
    setHargaKirimHewan(n)
    setOngkirErr(null)
    setOngkirOpen(false)
  }, [ongkirInput, setHargaKirimHewan])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [summaryDismissed, setSummaryDismissed] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [activeStep, setActiveStep] = useState<StepKey>('customer')
  const sectionRefs = useRef<Partial<Record<StepKey, HTMLDivElement | null>>>({})

  // Pesan per kolom hilang begitu field-nya diperbaiki.
  function clearErr(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const chosen = utama.find((p) => p.id === paketId)
  // Kelayakan olahan berdasarkan nama paket (uppercase, trim). Sesuai requirement kelayakan.
  const paketNamaNorm = (chosen?.nama_paket ?? '').trim().toUpperCase()
  const isSultana = paketNamaNorm === 'PAKET SULTANA'
  const isNgemix = paketNamaNorm === 'PAKET NGE-MIX'
  const tumisEligible = !isSultana // OLAHAN_TUMIS: semua paket kecuali PAKET SULTANA
  const rapiJenis = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '')
  const jenisHewanOptions = useMemo(() => {
    const ids = new Set(
      komponenMaster.filter((k) => normKategori(k.kategori) === 'HEWAN').map((k) => k.id),
    )
    return [
      ...new Set(
        gridHarga
          .filter((r) => ids.has(r.hpp_components_id))
          .map((r) => rapiJenis(String(r.jenis ?? '')))
          .filter(Boolean),
      ),
    ].sort()
  }, [komponenMaster, gridHarga])
  // Tipe varian yang benar-benar punya baris harga jual di grid cabang ini.
  const tipeOpsi = useMemo(
    () => [...new Set(gridHarga.map((r) => String(r.tipe ?? '').trim()).filter(Boolean))].sort(),
    [gridHarga],
  )
  // Opsi tambah varian di dialog custom: "Hewan · Betina A" dst.
  // Komponen unit & Nasi Box tanpa varian (Nasi Box memakai porsi).
  const varianOpsi = useMemo(() => {
    const jenisList = jenisHewanOptions.length ? jenisHewanOptions : ['']
    const tipeList = tipeOpsi.length ? tipeOpsi : ['']
    const hasil: { kategori: string; label: string; value: string }[] = []
    for (const k of komponenMaster) {
      const kat = normKategori(k.kategori)
      if (kat === 'HEWAN') {
        for (const j of jenisList)
          for (const t of tipeList)
            hasil.push({
              kategori: k.kategori,
              label: [j, t].filter(Boolean).join(' ') || k.nama_komponen,
              value: `${k.id}|${j}|${t}`,
            })
      } else if (kat === 'MASAKAN') {
        for (const t of tipeList)
          hasil.push({ kategori: k.kategori, label: t || k.nama_komponen, value: `${k.id}||${t}` })
      } else {
        hasil.push({ kategori: k.kategori, label: k.nama_komponen, value: k.id })
      }
    }
    return hasil
  }, [komponenMaster, jenisHewanOptions, tipeOpsi])
  // 'baby boy'/'baby girl' adalah label anak, bukan jenis kambing.
  // Paket tanpa jenis (mis. Prasmanan Tipe C) memakai opsi pertama yang tersedia.
  const jenisHewanEfektif = jenisKambingEfektif(chosen?.jenis, jenisHewan || jenisHewanOptions[0])
  const tipeEfektif = chosen?.tipe || tipeOpsi[0] || ''
  const hppRows = useMemo(
    () => hpp?.find((h) => h.id_paket === paketId)?.rows ?? [],
    [hpp, paketId],
  )
  // Rute B: grup alternatif yang relevan untuk paket terpilih.
  // HEWAN-* hanya untuk paket jenis-null (jenis terkunci = pilihan tersembunyi),
  // NGEMIX selalu tampil bila komposisinya punya grup itu.
  const grupById = useMemo(() => new Map((alternatif ?? []).map((a) => [a.id, a.alternatif_grup])), [alternatif])
  const grupPilihan = useMemo<GrupPilihan[]>(() => {
    if (!chosen) return []
    const grups = new Set<string>()
    for (const r of hppRows) {
      const g = grupById.get(r.hpp_components_id)
      if (g) grups.add(g)
    }
    const byGrup = new Map<string, { id: string; label: string }[]>()
    for (const a of alternatif ?? []) {
      if (!grups.has(a.alternatif_grup)) continue
      const list = byGrup.get(a.alternatif_grup) ?? []
      list.push({ id: a.id, label: labelKomponenPilihan(a.nama_komponen, a.alternatif_grup) })
      byGrup.set(a.alternatif_grup, list)
    }
    return [...grups]
      .filter((g) => (g === 'NGEMIX' || chosen.jenis == null) && (byGrup.get(g)?.length ?? 0) > 1)
      .map((g) => ({
        grup: g,
        judul: g === 'NGEMIX' ? 'Isi box Nge-Mix' : 'Jenis hewan',
        opsional: byGrup.get(g) ?? [],
      }))
  }, [chosen, alternatif, hppRows, grupById])
  const pilihanAktif = useMemo(() => {
    const out: Record<string, string> = {}
    for (const g of grupPilihan) {
      const def = hppRows.find((r) => grupById.get(r.hpp_components_id) === g.grup)?.hpp_components_id
      out[g.grup] = pilihan[g.grup] || def || ''
    }
    return out
  }, [grupPilihan, pilihan, hppRows, grupById])
  const pilihanLabel = useMemo(() => {
    const parts: string[] = []
    for (const g of grupPilihan) {
      const def = hppRows.find((r) => grupById.get(r.hpp_components_id) === g.grup)?.hpp_components_id
      const aktif = pilihanAktif[g.grup]
      if (!aktif || !def || aktif === def) continue
      const o = g.opsional.find((x) => x.id === aktif)
      if (o) parts.push(`${g.judul}: ${o.label}`)
    }
    return parts.join(' · ')
  }, [grupPilihan, pilihanAktif, hppRows, grupById])

  // Custom: harga per komponen dihitung dengan rumus server (hitungHargaJualKomponen).
  const komponenById = useMemo(
    () => new Map(komponenMaster.map((k) => [k.id, k])),
    [komponenMaster],
  )
  // Kelayakan olahan Ayam/Telur ditentukan radio `Isi box Nge-Mix` (grup NGEMIX) yang sudah ada.
  const ngemixBoxNama = komponenById.get(pilihanAktif['NGEMIX'] ?? '')?.nama_komponen ?? ''
  const ngemixAyamSelected = /ngemix\s+ayam/i.test(ngemixBoxNama)
  const ngemixTelurSelected = /ngemix\s+telur/i.test(ngemixBoxNama)
  const ayamEligible = isSultana || (isNgemix && ngemixAyamSelected) // OLAHAN_AYAM
  const telurEligible = isNgemix && ngemixTelurSelected // OLAHAN_TELUR
  const ayamWajib = ayamEligible
  const telurWajib = telurEligible
  const tanggalHarga = tanggalAcuan(tanggalTransaksi || undefined)
  // Preview HPP harus ikut pilihan gender/box (swap yang sama dengan server).
  const hppRowsAktif = useMemo(() => {
    const dipilih = Object.values(pilihanAktif).filter(Boolean)
    const hasil = terapkanPilihan(
      hppRows.map((r) => ({ hpp_components_id: r.hpp_components_id, qty: r.qty })),
      (alternatif ?? []).map((a) => ({ id: a.id, alternatif_grup: a.alternatif_grup })),
      dipilih,
    )
    if (!hasil.ok) return hppRows
    return hppRows.map((r, i) => {
      const baru = hasil.komposisi[i]?.hpp_components_id ?? r.hpp_components_id
      const kategori = komponenById.get(baru)?.kategori ?? ''
      const hpp =
        normKategori(kategori) === 'HEWAN'
          ? pilihHargaHpp(hppPrice, baru, tanggalHarga, jenisHewanEfektif, tipeEfektif)
          : baru === r.hpp_components_id
            ? r.hpp_satuan
            : pilihHargaHpp(hppPrice, baru, tanggalHarga)
      if (baru === r.hpp_components_id && hpp === r.hpp_satuan) return r
      return {
        ...r,
        hpp_components_id: baru,
        nama_komponen: (alternatif ?? []).find((a) => a.id === baru)?.nama_komponen ?? r.nama_komponen,
        hpp_satuan: hpp,
      }
    })
  }, [hppRows, pilihanAktif, alternatif, hppPrice, tanggalHarga, komponenById, jenisHewanEfektif, tipeEfektif])
  const hitungCustom = (id: string, porsi: number, jenis = '', tipe = '') => {
    const k = komponenById.get(id)
    if (!k) return { ok: false as const, harga: 0, error: 'Komponen tidak ditemukan' }
    const hasil = hitungHargaJualKomponen({
      hpp_components_id: id,
      kategori: k.kategori,
      jenis: normKategori(k.kategori) === 'HEWAN' ? jenis || jenisHewanEfektif : '',
      tipe: tipe || tipeEfektif,
      porsi: Math.max(1, Math.floor(porsi) || 1),
      hargaKomponen: hppPrice,
      grid: gridHarga,
      tanggal: tanggalHarga,
    })
    return hasil.ok
      ? { ok: true as const, harga: hasil.harga_satuan, error: undefined }
      : { ok: false as const, harga: 0, error: hasil.error }
  }
  const customAktif = komponenCustom.length > 0
  const customLines = komponenCustom.map((c) => {
    const h = hitungCustom(c.hpp_components_id, porsiCustom, c.jenis ?? '', c.tipe ?? '')
    return {
      id: c.hpp_components_id,
      nama: komponenById.get(c.hpp_components_id)?.nama_komponen ?? 'Komponen',
      qty: c.qty,
      jenis: c.jenis ?? '',
      tipe: c.tipe ?? '',
      harga: h.harga,
      ok: h.ok,
      error: h.error,
    }
  })
  const customTotal = customLines.reduce((s, l) => s + l.harga * l.qty, 0)
  const hppCustomRows = customAktif
    ? customLines.map((l) => ({
        hpp_components_id: l.id,
        nama_komponen: l.nama,
        qty: l.qty,
        hpp_satuan:
          normKategori(komponenById.get(l.id)?.kategori) === 'HEWAN'
            ? pilihHargaHpp(hppPrice, l.id, tanggalHarga, l.jenis || jenisHewanEfektif, l.tipe || tipeEfektif)
            : pilihHargaHpp(hppPrice, l.id, tanggalHarga),
        harga_satuan: l.harga,
        jenis: l.jenis,
        tipe: l.tipe,
      }))
    : []

  const jarakHewanAngka = Number(String(jarakKirimHewan).replace(',', '.'))
  const jarakHewanKm = Number.isFinite(jarakHewanAngka) ? jarakHewanAngka : 0
  const ongkirKomponen = komponenMaster.find(
    (k) => kategoriBisnisKomponen(k.kategori, k.nama_komponen) === 'ONGKIR' && adalahOngkirHewan(k.nama_komponen),
  )
  const ongkirHarga = ongkirKomponen ? pilihHargaJualUnit(hppPrice, ongkirKomponen.id, tanggalHarga) : 0
  const ongkirSudahAda = customAktif
    ? komponenCustom.some((c) => adalahOngkirHewan(komponenById.get(c.hpp_components_id)?.nama_komponen))
    : hppRows.some((r) => adalahOngkirHewan(komponenById.get(r.hpp_components_id)?.nama_komponen))
  const ongkir = ongkirSudahAda ? 0 : hargaOngkirHewan(hargaKirimHewan, jarakHewanKm, ongkirHarga)

  // Ongkir dekorasi terpisah: gratis ≤ 10 km, kelebihan km × tarif master.
  const jarakDekorasiAngka = Number(String(jarakKirimDekorasi).replace(',', '.'))
  const jarakDekorasiKm = Number.isFinite(jarakDekorasiAngka) ? jarakDekorasiAngka : 0
  const kelebihanDekorasiKm = kmKelebihanDekorasi(jarakDekorasiKm)
  const dekorasiAda = customAktif
    ? komponenCustom.some((c) => kategoriBisnisKomponen(komponenById.get(c.hpp_components_id)?.kategori, komponenById.get(c.hpp_components_id)?.nama_komponen) === 'DEKORASI')
    : hppRows.some((r) => kategoriBisnisKomponen(komponenById.get(r.hpp_components_id)?.kategori, komponenById.get(r.hpp_components_id)?.nama_komponen) === 'DEKORASI')
  const ongkirDekorasiKomponen = komponenMaster.find(
    (k) => kategoriBisnisKomponen(k.kategori, k.nama_komponen) === 'ONGKIR' && k.nama_komponen === 'Ongkir Dekorasi',
  )
  const ongkirDekorasiHarga = ongkirDekorasiKomponen
    ? pilihHargaJualUnit(hppPrice, ongkirDekorasiKomponen.id, tanggalHarga)
    : 0
  const ongkirDekorasiSudahAda = customAktif
    ? komponenCustom.some((c) => komponenById.get(c.hpp_components_id)?.nama_komponen === 'Ongkir Dekorasi')
    : hppRows.some((r) => komponenById.get(r.hpp_components_id)?.nama_komponen === 'Ongkir Dekorasi')
  const ongkirDekorasi =
    kelebihanDekorasiKm != null && dekorasiAda && !ongkirDekorasiSudahAda
      ? kelebihanDekorasiKm * ongkirDekorasiHarga
      : 0

  const totals = (() => {
    const base = customAktif ? customTotal * qty : chosen ? Number(chosen.harga) * qty : 0
    const addonLines: SummaryLine[] = addons
      .filter((a) => (addonQty[a.id] ?? 0) > 0)
      .map((a) => ({ id: a.id, nama: a.nama_paket, qty: addonQty[a.id], harga: Number(a.harga) }))
    const addonTotal = addonLines.reduce((s, l) => s + l.harga * l.qty, 0)
    const invLines: SummaryLine[] = invRows.map((r) => ({
      id: r.sku,
      nama: r.nama_barang,
      qty: r.qty,
      harga: Number(r.harga),
      satuan: r.satuan,
    }))
    const invTotal = invLines.reduce((s, l) => s + l.harga * l.qty, 0)
    const total = Math.max(
      0,
      base + addonTotal + invTotal + ongkir + ongkirDekorasi - (Number(diskon) || 0),
    )
    return { base, addonLines, addonTotal, invLines, invTotal, ongkir, ongkirDekorasi, total }
  })()

  function setAddon(id: string, d: number) {
    setAddonQty((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + d)
      const copy = { ...prev }
      if (!next) delete copy[id]
      else copy[id] = next
      return copy
    })
  }

  function setAddonAbs(id: string, n: number) {
    setAddonQty((prev) => {
      const copy = { ...prev }
      if (!n) delete copy[id]
      else copy[id] = n
      return copy
    })
  }

  const dagingNama = daging.find((o) => o.id_olahan === dagingId)?.nama_olahan
  const jeroanNama = jeroan.find((o) => o.id_olahan === jeroanId)?.nama_olahan
  const tumisNama = olahan.find((o) => o.id_olahan === tumisId)?.nama_olahan
  const ayamNama = ayam.find((o) => o.id_olahan === ayamId)?.nama_olahan
  const telurNama = telur.find((o) => o.id_olahan === telurId)?.nama_olahan
  const addonCount = Object.values(addonQty).reduce((s, n) => s + n, 0)
  const invCount = invRows.reduce((s, r) => s + r.qty, 0)
  const stepDone: Record<StepKey, boolean> = {
    customer: customerComplete,
    paket: Boolean(paketId),
    olahan: Boolean(
      dagingId && jeroanId && (!tumisEligible || tumisId) && (!ayamWajib || ayamId) && (!telurWajib || telurId),
    ),
    addon: addonCount > 0,
    inventory: invCount > 0,
    bayar: Boolean(metode && jadwalKirim && waktuTiba && (!showTanggal || tanggalTransaksi)),
  }

  useEffect(() => {
    const onScroll = () => {
      let current: StepKey = 'customer'
      for (const s of STEPS) {
        const el = sectionRefs.current[s.key]
        if (el && el.getBoundingClientRect().top <= 140) current = s.key
      }
      setActiveStep(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  function goToStep(key: StepKey) {
    setActiveStep(key)
    const el = sectionRefs.current[key]
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el.focus({ preventScroll: true })
  }

  function values(): OrderFormValues {
    return {
      paketId,
      qty,
      dagingId,
      jeroanId,
      tumisId,
      telurId,
      ayamId,
      addonQty,
      invRows,
      pilihan,
      jenisHewan: jenisHewanEfektif,
      komponenCustom,
      porsiCustom,
      tipe,
      metode,
      diskon,
      jadwalKirim,
      waktuTiba,
      jarakKirimHewan,
      hargaKirimHewan,
      jarakKirimDekorasi,
      tanggalTransaksi,
      tanggalPenyembelihan,
    }
  }

  // Validasi milik OrderForm (paket, olahan, jadwal, metode) -> pesan per kolom.
  function ownErrors(): FieldErrors {
    const e: FieldErrors = {}
    if (!paketId) e.paket = 'Pilih paket utama dulu'
    if (!dagingId) e.daging = 'Pilih olahan daging'
    if (!jeroanId) e.jeroan = 'Pilih tulang/jeroan'
    if (tumisEligible && !tumisId) e.tumis = 'Pilih tumis'
    if (ayamWajib && !ayamId) e.ayam = 'Pilih olahan ayam'
    if (telurWajib && !telurId) e.telur = 'Pilih olahan telur'
    if (!jadwalKirim) e.kirim = 'Isi jadwal kirim'
    else if (minKirim && jadwalKirim < minKirim) e.kirim = 'Jadwal kirim harus setelah sekarang'
    if (!waktuTiba) e.tiba = 'Isi jadwal tiba'
    else if (jadwalKirim.length >= 16 && waktuTiba < jadwalKirim.slice(11, 16)) {
      e.tiba = 'Jadwal tiba tidak boleh sebelum jadwal kirim'
    }
    if (tanggalPenyembelihan && minPenyembelihan && tanggalPenyembelihan < minPenyembelihan) {
      e.penyembelihan = 'Tanggal penyembelihan tidak boleh sebelum hari ini'
    }
    if (tanggalPenyembelihan && jadwalKirim && jadwalKirim.slice(0, 10) < tanggalPenyembelihan) {
      e.kirim = 'Tanggal kirim tidak boleh sebelum tanggal penyembelihan'
    }
    if (jarakKirimHewan.trim() && (!Number.isFinite(jarakHewanAngka) || jarakHewanAngka < 0)) {
      e.jarak = 'Jarak kirim hewan tidak valid'
    }
    if (jarakKirimDekorasi.trim() && (!Number.isFinite(jarakDekorasiAngka) || jarakDekorasiAngka < 0)) {
      e.jarakDekorasi = 'Jarak kirim dekorasi tidak valid'
    }
    if (showTanggal && (!tanggalTransaksi || isNaN(+new Date(tanggalTransaksi)))) {
      e.tanggal = 'Isi tanggal transaksi'
    }
    if (!(METODE_PEMBAYARAN as readonly string[]).includes(metode)) {
      e.metode = 'Pilih metode pembayaran'
    }
    if (customAktif) {
      if (!Number.isInteger(porsiCustom) || porsiCustom < 1) e.paket = 'Porsi custom harus bilangan bulat ≥ 1'
      else if (customLines.some((l) => !Number.isInteger(l.qty) || l.qty < 1)) {
        e.paket = 'Qty komponen custom harus bilangan bulat ≥ 1'
      } else if (customLines.some((l) => !l.ok)) {
        e.paket = 'Ada komponen custom yang belum punya harga jual'
      }
    }
    return e
  }

  function focusFirstError(errs: FieldErrors) {
    for (const key of Object.keys(errs)) {
      const id = targetError(key)
      if (!id) continue
      const el = document.getElementById(id)
      if (!el) continue
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => {
        if (el instanceof HTMLElement) el.focus({ preventScroll: true })
      }, 250)
      return
    }
    // Tidak ada target spesifik: arahkan ke ringkasan error agar pesan tetap terlihat.
    const ringkasan = document.getElementById('ringkasan-error')
    if (!ringkasan) return
    ringkasan.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => ringkasan.focus({ preventScroll: true }), 250)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (saving || hideSubmit) return
    setError(null)
    const errs: FieldErrors = {
      ...(validateExtra?.(values()) ?? {}),
      ...(readOnlyOrder && !bayarEditable ? {} : ownErrors()),
    }
    if (Object.keys(errs).length) {
      setFieldErrors(errs)
      setSummaryDismissed(false)
      onFieldErrors?.(errs)
      focusFirstError(errs)
      return
    }
    setFieldErrors({})
    onFieldErrors?.({})
    setReviewOpen(true)
  }

  async function doSubmit() {
    if (saving) return
    setReviewOpen(false)
    setSaving(true)
    setError(null)
    try {
      const err = await onSubmit(values())
      if (err) setError(err)
    } catch {
      setError('Jaringan bermasalah, coba lagi')
    } finally {
      setSaving(false)
    }
  }

  const errorEntries = Object.entries(fieldErrors)

  return (
    <form
      onSubmit={submit}
      onChangeCapture={() => setSummaryDismissed(true)}
      noValidate
      className="mx-auto w-full max-w-5xl space-y-5 pb-28 lg:pb-0"
    >
      <div>
        <h1 className="text-3xl font-semibold text-maroon">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>

      {banner}

      <nav
        aria-label="Langkah pengisian"
        className="sticky top-0 z-20 rounded-xl border bg-background/95 p-2 shadow-sm backdrop-blur supports-backdrop-filter:bg-background/80"
      >
        <ol className="flex gap-1 overflow-x-auto">
          {STEPS.map((s, i) => {
            const active = activeStep === s.key
            const done = stepDone[s.key]
            return (
              <li key={s.key} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => goToStep(s.key)}
                  aria-current={active ? 'step' : undefined}
                  aria-label={`Langkah ${i + 1}: ${s.label}${s.optional ? ' (opsional)' : ''}`}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                    active ? 'bg-brand/10 text-maroon' : 'text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                      done
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : active
                          ? 'border-brand bg-brand text-white'
                          : 'border-input bg-background'
                    }`}
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  <span className="hidden min-w-0 truncate sm:inline">{s.label}</span>
                  {s.optional && active && (
                    <span className="hidden text-[10px] text-muted-foreground lg:inline">opsional</span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="mt-1 px-1 text-[11px] font-medium text-maroon sm:hidden">
          Langkah {STEPS.findIndex((s) => s.key === activeStep) + 1}:{' '}
          {STEPS.find((s) => s.key === activeStep)?.label}
        </p>
      </nav>

      {errorEntries.length > 0 && !summaryDismissed && (
        <div id="ringkasan-error" role="alert" tabIndex={-1} className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 outline-none">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">Periksa {errorEntries.length} kolom</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {errorEntries.slice(0, 4).map(([key, msg]) => (
                  <li key={key}>{msg}</li>
                ))}
              </ul>
              {errorEntries.length > 4 && (
                <p className="mt-1 text-xs">+{errorEntries.length - 4} lainnya</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSummaryDismissed(true)}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <div
            id="step-customer"
            data-step="customer"
            ref={(el) => {
              sectionRefs.current.customer = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            {customerCard}
          </div>

          <fieldset disabled={readOnlyOrder} className="m-0 min-w-0 space-y-5 border-0 p-0">
          <div
            id="step-paket"
            data-step="paket"
            ref={(el) => {
              sectionRefs.current.paket = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            <PaketSection
              utama={utama}
              value={paketId}
              onChange={(id) => {
                handlePaketChange(id)
                clearErr('paket')
              }}
              resep={resep}
              qty={qty}
              onQty={setQty}
              hpp={hppRowsAktif}
              hppSemua={hpp}
              hppCustom={hppCustomRows}
              grupPilihan={grupPilihan}
              pilihan={pilihanAktif}
              onPilihan={(grup, id) => {
                setPilihan((prev) => ({ ...prev, [grup]: id }))
                if (grup === 'NGEMIX') {
                  // radio `Isi Box Nge-Mix` menentukan olahan Ayam/Telur; kosongkan sisi tak-layak
                  const nama = komponenById.get(id)?.nama_komponen ?? ''
                  if (/ngemix\s+ayam/i.test(nama)) setTelurId('')
                  else if (/ngemix\s+telur/i.test(nama)) setAyamId('')
                  clearErr('ayam')
                  clearErr('telur')
                }
              }}
              jenisHewan={jenisHewanEfektif}
              onJenisHewan={setJenisHewan}
              jenisHewanOptions={adalahJenisKambing(chosen?.jenis) ? [] : jenisHewanOptions}
              custom={{
                aktif: customAktif,
                porsi: porsiCustom,
                lines: customLines,
                semua: komponenMaster.map((k) => ({ id: k.id, nama: k.nama_komponen, kategori: k.kategori })),
                varianOpsi,
                tipeOpsi,
                jenisOpsi: jenisHewanOptions,
                tipeDefault: tipeEfektif,
                jenisDefault: jenisHewanEfektif,
                hitung: hitungCustom,
                onSimpan: (lines, porsi) => {
                  setKomponenCustom(lines)
                  setPorsiCustom(porsi)
                  clearErr('paket')
                },
                onReset: () => {
                  setKomponenCustom([])
                  setPorsiCustom(Number(chosen?.porsi) || 1)
                },
              }}
              error={fieldErrors.paket}
            />
          </div>

          <div
            id="step-olahan"
            data-step="olahan"
            ref={(el) => {
              sectionRefs.current.olahan = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            <OlahanSection
              daging={daging}
              jeroan={jeroan}
              tumis={tumisEligible ? tumis : []}
              ayam={ayamEligible ? ayam : []}
              telur={telurEligible ? telur : []}
              dagingId={dagingId}
              jeroanId={jeroanId}
              tumisId={tumisId}
              ayamId={ayamId}
              telurId={telurId}
              onDaging={(id) => {
                setDagingId(id)
                clearErr('daging')
              }}
              onJeroan={(id) => {
                setJeroanId(id)
                clearErr('jeroan')
              }}
              onTumis={(id) => {
                setTumisId(id)
                clearErr('tumis')
              }}
              onAyam={(id) => {
                setAyamId(id)
                clearErr('ayam')
              }}
              onTelur={(id) => {
                setTelurId(id)
                clearErr('telur')
              }}
              errorDaging={fieldErrors.daging}
              errorJeroan={fieldErrors.jeroan}
              errorTumis={fieldErrors.tumis}
              errorAyam={fieldErrors.ayam}
              errorTelur={fieldErrors.telur}
            />
          </div>

          <div
            id="step-addon"
            data-step="addon"
            ref={(el) => {
              sectionRefs.current.addon = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            <AddonSection addons={addons} qty={addonQty} onStep={setAddon} onSet={setAddonAbs} />
          </div>

          <div
            id="step-inventory"
            data-step="inventory"
            ref={(el) => {
              sectionRefs.current.inventory = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            <InventorySection rows={invRows} onRows={setInvRows} />
          </div>
          </fieldset>

          <div
            id="step-bayar"
            data-step="bayar"
            ref={(el) => {
              sectionRefs.current.bayar = el
            }}
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            <BayarSection
              tipe={tipe}
              onTipe={setTipe}
              diskon={diskon}
              onDiskon={setDiskon}
              jadwalKirim={jadwalKirim}
              onJadwalKirim={(v) => {
                setJadwalKirim(v)
                clearErr('kirim')
              }}
              metode={metode}
              onMetode={(v) => {
                setMetode(v)
                clearErr('metode')
              }}
              metodeOptions={METODE_PEMBAYARAN}
              tanggalTransaksi={showTanggal ? tanggalTransaksi : undefined}
              onTanggalTransaksi={
                showTanggal
                  ? (v) => {
                      setTanggalTransaksi(v)
                      clearErr('tanggal')
                    }
                  : undefined
              }
              tanggalPenyembelihan={tanggalPenyembelihan}
              onTanggalPenyembelihan={setTanggalPenyembelihan}
              waktuTiba={waktuTiba}
              onWaktuTiba={(v) => {
                setWaktuTiba(v)
                clearErr('tiba')
              }}
              jarakKirimHewan={jarakKirimHewan}
              onJarakHewan={(v) => {
                const baru = Number(String(v).replace(',', '.'))
                const baruKm = Number.isFinite(baru) ? baru : 0
                setJarakKirimHewan(v)
                clearErr('jarak')
                if (!jarakKenaOngkir(jarakHewanKm) && jarakKenaOngkir(baruKm)) bukaOngkir()
              }}
              ongkir={totals.ongkir}
              ongkirBelumDiset={
                jarakKenaOngkir(jarakHewanKm) && !ongkirHarga && !ongkirSudahAda && !(hargaKirimHewan > 0)
              }
              onBukaOngkir={bukaOngkir}
              jarakKirimDekorasi={jarakKirimDekorasi}
              onJarakDekorasi={(v) => {
                setJarakKirimDekorasi(v)
                clearErr('jarakDekorasi')
              }}
              ongkirDekorasi={totals.ongkirDekorasi}
              ongkirDekorasiBelumDiset={
                kelebihanDekorasiKm != null && dekorasiAda && !ongkirDekorasiHarga && !ongkirDekorasiSudahAda
              }
              tampilDekorasi={dekorasiAda}
              errorMetode={fieldErrors.metode}
              errorTanggal={fieldErrors.tanggal}
              errorKirim={fieldErrors.kirim}
              errorTiba={fieldErrors.tiba}
              errorPenyembelihan={fieldErrors.penyembelihan}
              errorJarak={fieldErrors.jarak}
              errorJarakDekorasi={fieldErrors.jarakDekorasi}
              disabled={readOnlyOrder && !bayarEditable}
              minKirim={minKirim}
              minPenyembelihan={minPenyembelihan}
            />
          </div>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          <OrderSummary
            paketNama={chosen?.nama_paket ?? ''}
            pilihanLabel={
              customAktif ? `Custom · ${customLines.length} komponen · ${porsiCustom} porsi` : pilihanLabel || undefined
            }
            qty={qty}
            hargaPaket={customAktif ? customTotal : chosen ? Number(chosen.harga) : 0}
            dagingNama={dagingNama}
            jeroanNama={jeroanNama}
            tumisNama={tumisNama}
            ayamNama={ayamNama}
            telurNama={telurNama}
            addonLines={totals.addonLines}
            invLines={totals.invLines}
            base={totals.base}
            addonTotal={totals.addonTotal}
            invTotal={totals.invTotal}
            ongkir={totals.ongkir}
            jarakKm={jarakHewanKm}
            ongkirDekorasi={totals.ongkirDekorasi}
            jarakDekorasiKm={jarakDekorasiKm}
            diskon={Number(diskon) || 0}
            total={totals.total}
            tipe={tipe}
            metode={metode}
            jadwalKirim={jadwalKirim}
            waktuTiba={waktuTiba}
            error={error}
            saving={saving}
            submitLabel={submitLabel}
            showSubmit={!hideSubmit}
          />
        </aside>
      </div>

      {!hideSubmit && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-3 py-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">Total</p>
              <p className="truncate text-lg font-semibold text-brand tabular-nums">{fmtRp(totals.total)}</p>
            </div>
            <Button type="submit" disabled={saving} className={`${GOLD_BTN} h-11 px-5 text-sm`}>
              <span className="sm:hidden">{saving ? 'Menyimpan…' : 'Simpan'}</span>
              <span className="hidden sm:inline">{saving ? 'Menyimpan…' : submitLabel}</span>
            </Button>
          </div>
        </div>
      )}

      <Dialog.Root open={reviewOpen} onOpenChange={setReviewOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-background shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
              <div className="min-w-0">
                <Dialog.Title className="text-xl font-semibold text-maroon">
                  Periksa sebelum simpan
                </Dialog.Title>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pastikan data customer, paket, dan jadwal sudah benar.
                </p>
              </div>
              <Dialog.Close
                type="button"
                aria-label="Tutup"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              {reviewCustomer && (
                <section>
                  <h3 className="text-sm font-medium text-muted-foreground">Customer</h3>
                  <div className="mt-1 rounded-lg border bg-muted/20 p-3">{reviewCustomer}</div>
                </section>
              )}

              <OrderSummary
                paketNama={chosen?.nama_paket ?? ''}
                qty={qty}
                hargaPaket={customAktif ? customTotal : chosen ? Number(chosen.harga) : 0}
                dagingNama={dagingNama}
                jeroanNama={jeroanNama}
                tumisNama={tumisNama}
                ayamNama={ayamNama}
                telurNama={telurNama}
                addonLines={totals.addonLines}
                invLines={totals.invLines}
                base={totals.base}
                addonTotal={totals.addonTotal}
                invTotal={totals.invTotal}
                ongkir={totals.ongkir}
                jarakKm={jarakHewanKm}
                ongkirDekorasi={totals.ongkirDekorasi}
                jarakDekorasiKm={jarakDekorasiKm}
                diskon={Number(diskon) || 0}
                total={totals.total}
                tipe={tipe}
                metode={metode}
                jadwalKirim={jadwalKirim}
                waktuTiba={waktuTiba}
                error={error}
                saving={saving}
                submitLabel={submitLabel}
                showSubmit={false}
              />
            </div>

            <div className="flex flex-col gap-2 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end">
              <Dialog.Close
                type="button"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-input bg-background px-4 text-[15px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                Kembali
              </Dialog.Close>
              <Button
                type="button"
                onClick={() => void doSubmit()}
                disabled={saving}
                className={`${GOLD_BTN} h-10 px-5`}
              >
                {saving ? 'Menyimpan…' : 'Konfirmasi Simpan'}
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root
        open={ongkirOpen}
        onOpenChange={setOngkirOpen}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="text-xl font-semibold text-maroon">Nominal ongkir hewan</Dialog.Title>
              <Dialog.Close
                type="button"
                aria-label="Tutup"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Jarak kirim {jarakHewanKm} km melewati batas 15 km. Isi nominal ongkir yang dipakai.
            </p>
            {ongkirHarga > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">Tarif otomatis: {fmtRp(ongkirHarga)}</p>
            )}
            <div className="mt-4 grid gap-1.5">
              <Label htmlFor="ongkir-manual">Nominal ongkir (Rp)</Label>
              <Input
                id="ongkir-manual"
                type="number"
                min={1}
                step="1000"
                inputMode="numeric"
                value={ongkirInput}
                aria-invalid={!!ongkirErr}
                aria-describedby={ongkirErr ? 'err-ongkir-manual' : undefined}
                onChange={(e) => {
                  setOngkirInput(e.target.value)
                  setOngkirErr(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    konfirmasiOngkir()
                  }
                }}
              />
              {ongkirErr && <p id="err-ongkir-manual" className="text-sm text-red-600">{ongkirErr}</p>}
            </div>
            <div className="mt-5 flex justify-end">
              <Button type="button" onClick={konfirmasiOngkir} className={`${GOLD_BTN} h-10 px-5`}>
                Pakai nominal
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </form>
  )
}
