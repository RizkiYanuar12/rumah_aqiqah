'use client'

import { useMemo, useState } from 'react'
import { fmtRp, tanggalWib } from '@/lib/utils/format'
import {
  STATUS_KAS_MASUK,
  barisPenjualanMasuk,
  daftarBucket,
  daftarTagihanBelumDibayar,
  hitungArusKas,
  hitungTagihanBelumDibayar,
  hitungTotal,
  kunciPeriode,
  labelBucket,
  marginPersen,
  num,
  persen,
  tanggal,
} from '@/lib/laporan'
import type {
  BranchDetailRow,
  CoaOpt,
  ExpenseRow,
  LokasiOpt,
  PaketRow,
  PembayaranKasRow,
  Periode,
} from '@/lib/laporan'
import { PieChart, Receipt, Star, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'

export type LaporanTab = 'ringkasan' | 'penagihan' | 'cabang' | 'paket' | 'labaRugi'

export type LaporanBranchProps = {
  initialRows: BranchDetailRow[]
  expenses: ExpenseRow[]
  lokasi: LokasiOpt[]
  error: string | null
  namaUser: string
  role: string
  statusMap: Record<string, string>
  paketRows: PaketRow[]
  coa: CoaOpt[]
  kasMasuk: PembayaranKasRow[]
  lokasiOrder: Record<string, string | null>
  lokasiTerikat?: string
  cabangAwal?: string
  onCabangChange?: (value: string) => void
}

export function useLaporanBranch({
  initialRows,
  expenses,
  lokasi,
  statusMap,
  paketRows,
  coa,
  kasMasuk,
  lokasiOrder,
  role,
  cabangAwal,
  onCabangChange,
}: LaporanBranchProps) {
  const [dari, setDari] = useState('')
  const [sampai, setSampai] = useState('')
  const [cabangLokal, setCabangLokal] = useState('')
  const cabang = role === 'finance' ? '' : (cabangAwal ?? cabangLokal)
  const setCabang = (value: string) => {
    setCabangLokal(value)
    onCabangChange?.(value)
  }
  const [periode, setPeriode] = useState<Periode>('bulan')
  const [hal, setHal] = useState(1)
  const [tab, setTab] = useState<LaporanTab>('ringkasan')

  // Baris laporan: non-BATAL, pembayaran LUNAS, dan tanggal kirim sudah tiba.
  const barisLaporan = useMemo(() => {
    const hariIni = tanggalWib()
    return initialRows.filter(
      (r) =>
        statusMap[String(r.id_pesanan)] !== 'BATAL' && barisPenjualanMasuk(r, hariIni),
    )
  }, [initialRows, statusMap])

  // rows = laporan (lunas + terkirim); rowsTagihan = semua non-BATAL untuk
  // tab Penagihan, yang memang menampilkan order belum lunas.
  const { rows, rowsTagihan } = useMemo(() => {
    const setLaporan = new Set(barisLaporan)
    const laporan: BranchDetailRow[] = []
    const penagihan: BranchDetailRow[] = []
    for (const r of initialRows) {
      if (statusMap[String(r.id_pesanan)] === 'BATAL') continue
      const tgl = tanggal(r.tanggal_transaksi)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && r.id_lokasi !== cabang) continue
      penagihan.push(r)
      if (setLaporan.has(r)) laporan.push(r)
    }
    return { rows: laporan, rowsTagihan: penagihan }
  }, [initialRows, statusMap, barisLaporan, dari, sampai, cabang])

  const total = useMemo(() => hitungTotal(rows), [rows])

  const totalPengeluaran = useMemo(() => {
    return expenses.reduce((sum, e) => {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (dari && tgl < dari) return sum
      if (sampai && tgl > sampai) return sum
      if (cabang && e.id_lokasi !== cabang) return sum
      return sum + num(e.amount)
    }, 0)
  }, [expenses, dari, sampai, cabang])

  const labaKotor = total.akrual - total.hpp
  const labaBersih = labaKotor - totalPengeluaran

  const namaLokasi = useMemo(() => new Map(lokasi.map((l) => [l.id_lokasi, l.nama])), [lokasi])

  const perCabang = useMemo(() => {
    const grup = new Map<string, BranchDetailRow[]>()
    for (const r of rows) {
      const k = r.id_lokasi ?? '—'
      const isi = grup.get(k)
      if (isi) isi.push(r)
      else grup.set(k, [r])
    }
    return [...grup.entries()]
      .map(([id, list]) => {
        const t = hitungTotal(list)
        const keluar = expenses.reduce((sum, e) => {
          if (e.id_lokasi !== id) return sum
          const tgl = tanggal(e.tanggal_pengeluaran)
          if (dari && tgl < dari) return sum
          if (sampai && tgl > sampai) return sum
          return sum + num(e.amount)
        }, 0)
        return {
          id,
          nama: list[0]?.nama_cabang ?? namaLokasi.get(id) ?? id,
          order: t.order,
          akrual: t.akrual,
          hpp: t.hpp,
          labaKotor: t.akrual - t.hpp,
          piutang: t.piutang,
          keluar,
          labaBersih: t.akrual - t.hpp - keluar,
        }
      })
      .sort((a, b) => b.akrual - a.akrual)
  }, [rows, expenses, dari, sampai, namaLokasi])

  const maksAkrual = perCabang.reduce((m, c) => Math.max(m, c.akrual), 0)
  const maksLaba = perCabang.reduce((m, c) => Math.max(m, c.labaBersih), 0)

  const namaCoaMap = useMemo(() => new Map(coa.map((c) => [c.id, c.nama_coa])), [coa])

  const biayaOperasional = useMemo(() => {
    const grup = new Map<string, number>()
    for (const e of expenses) {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && e.id_lokasi !== cabang) continue
      const nama = e.coa_id ? (namaCoaMap.get(e.coa_id) ?? 'COA tidak dikenal') : 'Tanpa COA'
      grup.set(nama, (grup.get(nama) ?? 0) + num(e.amount))
    }
    return [...grup.entries()]
      .map(([nama, nilai]) => ({ nama, nilai }))
      .filter((b) => b.nilai > 0)
      .sort((a, b) => b.nilai - a.nilai)
  }, [expenses, dari, sampai, cabang, namaCoaMap])

  const labaRugi = useMemo(() => {
    const grup = new Map<
      string,
      { nama: string; pendapatan: number; hpp: number; pengeluaran: number }
    >()
    const ensure = (key: string, nama: string) => {
      let g = grup.get(key)
      if (!g) {
        g = { nama, pendapatan: 0, hpp: 0, pengeluaran: 0 }
        grup.set(key, g)
      }
      return g
    }
    for (const r of rows) {
      const key = r.nama_coa ?? r.kode_coa ?? 'Tanpa COA'
      const g = ensure(key, key)
      g.pendapatan += num(r.total_transaksi)
      g.hpp += num(r.total_hpp)
    }
    for (const e of expenses) {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && e.id_lokasi !== cabang) continue
      const nama = e.coa_id ? (namaCoaMap.get(e.coa_id) ?? 'COA tidak dikenal') : 'Tanpa COA'
      const g = ensure(nama, nama)
      g.pengeluaran += num(e.amount)
    }
    return [...grup.values()]
      .map((g) => ({
        ...g,
        labaKotor: g.pendapatan - g.hpp,
        labaBersih: g.pendapatan - g.hpp - g.pengeluaran,
      }))
      .sort((a, b) => b.pendapatan - a.pendapatan || b.pengeluaran - a.pengeluaran)
  }, [rows, expenses, dari, sampai, cabang, namaCoaMap])

  const perPaket = useMemo(() => {
    const grup = new Map<string, { dibeli: number; qty: number; pendapatan: number }>()
    for (const p of paketRows) {
      const tgl = tanggal(p.tanggal_transaksi)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && p.id_lokasi !== cabang) continue
      const nama = p.nama_item || 'Tanpa nama'
      const isi = grup.get(nama) ?? { dibeli: 0, qty: 0, pendapatan: 0 }
      isi.dibeli += 1
      isi.qty += num(p.qty)
      isi.pendapatan += num(p.qty) * num(p.harga_satuan)
      grup.set(nama, isi)
    }
    const list = [...grup.entries()]
      .map(([nama, v]) => ({ nama, ...v }))
      .sort((a, b) => b.dibeli - a.dibeli || b.pendapatan - a.pendapatan)
    return {
      list,
      total: list.reduce((s, p) => s + p.pendapatan, 0),
      maks: list.reduce((m, p) => Math.max(m, p.dibeli), 0),
    }
  }, [paketRows, dari, sampai, cabang])

  // Periode sama sebelum rentang terpilih (untuk catatan % perubahan).
  const periodeLalu = useMemo(() => {
    if (!dari) return null
    const awal = new Date(`${dari}T00:00:00Z`)
    const akhir = sampai ? new Date(`${sampai}T00:00:00Z`) : new Date(`${dari}T00:00:00Z`)
    const panjang = Math.max(1, Math.round((akhir.getTime() - awal.getTime()) / 86400000) + 1)
    const pAwal = new Date(awal)
    pAwal.setUTCDate(pAwal.getUTCDate() - panjang)
    const pAkhir = new Date(awal)
    pAkhir.setUTCDate(pAkhir.getUTCDate() - 1)
    return { dari: pAwal.toISOString().slice(0, 10), sampai: pAkhir.toISOString().slice(0, 10) }
  }, [dari, sampai])

  const totalLalu = useMemo(() => {
    if (!periodeLalu) return null
    return hitungTotal(
      barisLaporan.filter((r) => {
        const tgl = tanggal(r.tanggal_transaksi)
        return tgl >= periodeLalu.dari && tgl <= periodeLalu.sampai && (!cabang || r.id_lokasi === cabang)
      }),
    )
  }, [barisLaporan, periodeLalu, cabang])

  const pengeluaranLalu = useMemo(() => {
    if (!periodeLalu) return null
    return expenses.reduce((sum, e) => {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (tgl < periodeLalu.dari || tgl > periodeLalu.sampai) return sum
      if (cabang && e.id_lokasi !== cabang) return sum
      return sum + num(e.amount)
    }, 0)
  }, [expenses, periodeLalu, cabang])

  const akrualLaluCabang = useMemo(() => {
    const map = new Map<string, number>()
    if (!periodeLalu) return map
    const grup = new Map<string, BranchDetailRow[]>()
    for (const r of barisLaporan) {
      const tgl = tanggal(r.tanggal_transaksi)
      if (tgl < periodeLalu.dari || tgl > periodeLalu.sampai) continue
      if (cabang && r.id_lokasi !== cabang) continue
      const k = r.id_lokasi ?? '—'
      const isi = grup.get(k)
      if (isi) isi.push(r)
      else grup.set(k, [r])
    }
    for (const [k, list] of grup) map.set(k, hitungTotal(list).akrual)
    return map
  }, [barisLaporan, periodeLalu, cabang])

  const catatan = (sekarang: number, lalu: number | null) => {
    if (lalu == null) return { teks: 'Isi tanggal untuk membandingkan', naik: null as boolean | null }
    return persen(sekarang, lalu)
  }

  const catatanLaba = (nilai: number, lalu: number | null, label: string) => {
    const c = catatan(nilai, lalu)
    return role === 'finance'
      ? { ...c, teks: `${marginPersen(nilai, total.akrual)} ${label} · ${c.teks}` }
      : c
  }

  const kartu: { label: string; nilai: number; icon: LucideIcon; catatan: { teks: string; naik: boolean | null } }[] = [
    { label: 'Pendapatan', nilai: total.akrual, icon: TrendingUp, catatan: catatan(total.akrual, totalLalu?.akrual ?? null) },
    { label: 'Realisasi Pembayaran', nilai: total.realisasi, icon: Wallet, catatan: { teks: `Piutang ${fmtRp(total.piutang)}`, naik: null } },
    { label: 'Total HPP', nilai: total.hpp, icon: PieChart, catatan: catatan(total.hpp, totalLalu?.hpp ?? null) },
    { label: 'Pengeluaran Operasional', nilai: totalPengeluaran, icon: Receipt, catatan: { teks: 'Periode terfilter', naik: null } },
    { label: 'Laba Kotor', nilai: labaKotor, icon: TrendingUp, catatan: catatanLaba(labaKotor, totalLalu ? totalLalu.akrual - totalLalu.hpp : null, 'margin kotor') },
    {
      label: 'Laba Bersih',
      nilai: labaBersih,
      icon: Star,
      catatan: catatanLaba(labaBersih, totalLalu ? totalLalu.akrual - totalLalu.hpp - (pengeluaranLalu ?? 0) : null, 'margin bersih'),
    },
  ]

  const dataArusKas = useMemo(
    () =>
      hitungArusKas({
        pembayaran: kasMasuk,
        expenses,
        lokasiOrder,
        cabang,
        periode,
        akhir: sampai || tanggalWib(),
      }),
    [kasMasuk, expenses, lokasiOrder, cabang, periode, sampai],
  )

  const tagihan = useMemo(
    () => hitungTagihanBelumDibayar(rowsTagihan, statusMap, tanggalWib()),
    [rowsTagihan, statusMap],
  )

  const tagihanOrders = useMemo(
    () => daftarTagihanBelumDibayar(rowsTagihan, statusMap, tanggalWib()),
    [rowsTagihan, statusMap],
  )

  const pelunasan = useMemo(() => {
    const awal = daftarBucket('hari', tanggalWib())[0]
    let count = 0
    let nominal = 0
    for (const p of kasMasuk) {
      if (p.jenis_transaksi !== 'PAYMENT') continue
      if (!p.status_payment || !STATUS_KAS_MASUK.has(p.status_payment)) continue
      if (cabang && lokasiOrder[p.order_id] !== cabang) continue
      if (tanggal(p.paid_at ?? p.created_at) < awal) continue
      count += 1
      nominal += num(p.total_bayar)
    }
    return { count, nominal }
  }, [kasMasuk, cabang, lokasiOrder])

  const dataGrafik = useMemo(() => {
    const buckets = daftarBucket(periode, sampai || tanggalWib())
    const setBucket = new Set(buckets)
    const perOrder = new Map<string, number>()
    for (const r of rows) {
      const b = kunciPeriode(r.tanggal_transaksi, periode)
      if (!setBucket.has(b)) continue
      const k = `${r.id_pesanan}|${b}`
      if (!perOrder.has(k)) perOrder.set(k, num(r.nominal_total))
    }
    const perBucket = new Map<string, number>()
    for (const [k, v] of perOrder) {
      const b = k.split('|')[1]
      perBucket.set(b, (perBucket.get(b) ?? 0) + v)
    }
    return buckets.map((key) => ({
      key,
      label: labelBucket(key, periode).label,
      nilai: perBucket.get(key) ?? 0,
    }))
  }, [rows, sampai, periode])

  const labaRugiSeries = useMemo(() => {
    const buckets = new Set(dataGrafik.map((d) => d.key))
    const hpp = new Map<string, number>()
    for (const r of rows) {
      const b = kunciPeriode(r.tanggal_transaksi, periode)
      if (!buckets.has(b)) continue
      hpp.set(b, (hpp.get(b) ?? 0) + num(r.total_hpp))
    }
    const beban = new Map<string, number>()
    for (const e of expenses) {
      if (cabang && e.id_lokasi !== cabang) continue
      const b = kunciPeriode(e.tanggal_pengeluaran, periode)
      if (!buckets.has(b)) continue
      beban.set(b, (beban.get(b) ?? 0) + num(e.amount))
    }
    return dataGrafik.map((d) => {
      const biaya = (hpp.get(d.key) ?? 0) + (beban.get(d.key) ?? 0)
      return { key: d.key, label: d.label, pemasukan: d.nilai, biaya, net: d.nilai - biaya }
    })
  }, [dataGrafik, rows, expenses, periode, cabang])

  const insight = useMemo(() => {
    const tertinggi = dataGrafik.reduce(
      (a, d) => (d.nilai > a.nilai ? d : a),
      { key: '', label: '', nilai: 0 },
    )
    const perProduk = new Map<string, number>()
    for (const r of rows) {
      const n = r.nama_produk ?? 'Lainnya'
      perProduk.set(n, (perProduk.get(n) ?? 0) + num(r.qty))
    }
    const [produk, qty] = [...perProduk.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['—', 0]
    const cabangAktif = new Set(rows.map((r) => r.id_lokasi)).size
    return { tertinggi, produk, qty, cabangAktif, cabangTotal: lokasi.length }
  }, [dataGrafik, rows, lokasi])

  const terurut = useMemo(() => {
    const dasar = role === 'finance' ? rows.filter((r) => num(r.nominal_bayar) > 0) : rows
    return [...dasar].sort((a, b) => {
      const tgl = String(b.tanggal_transaksi ?? '').localeCompare(String(a.tanggal_transaksi ?? ''))
      if (tgl) return tgl
      const order = Number(b.id_pesanan ?? 0) - Number(a.id_pesanan ?? 0)
      if (order) return order
      return String(a.nama_produk ?? '').localeCompare(String(b.nama_produk ?? ''))
    })
  }, [rows, role])
  const perHalaman = 5
  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman))
  const halAktif = Math.min(hal, totalHal)
  const halRows = terurut.slice((halAktif - 1) * perHalaman, halAktif * perHalaman)

  const semuaTabs = [
    { v: 'ringkasan', l: 'Ringkasan' },
    { v: 'penagihan', l: 'Penagihan' },
    { v: 'cabang', l: 'Per Cabang' },
    { v: 'paket', l: 'Paket Terlaris' },
    { v: 'labaRugi', l: 'Laba Rugi (COA)' },
  ] as const
  const TABS =
    role === 'finance'
      ? semuaTabs.filter((t) => t.v !== 'cabang' && t.v !== 'paket')
      : role === 'branch_manager'
        ? semuaTabs.filter((t) => t.v !== 'penagihan' && t.v !== 'cabang')
        : semuaTabs.filter((t) => t.v !== 'penagihan')

  return {
    dari,
    setDari,
    sampai,
    setSampai,
    cabang,
    setCabang,
    periode,
    setPeriode,
    hal,
    setHal,
    tab,
    setTab,
    namaLokasi,
    perCabang,
    akrualLaluCabang,
    maksAkrual,
    maksLaba,
    labaRugi,
    perPaket,
    kartu,
    dataArusKas,
    tagihan,
    tagihanOrders,
    pelunasan,
    biayaOperasional,
    labaRugiSeries,
    dataGrafik,
    insight,
    terurut,
    perHalaman,
    totalHal,
    halAktif,
    halRows,
    TABS,
  }
}
