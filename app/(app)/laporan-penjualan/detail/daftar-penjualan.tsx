'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtDate, fmtNum, fmtRp, tanggalWib } from '@/lib/utils/format'
import {
  STATUS_STYLE,
  barisPenjualanMasuk,
  csvCell,
  hppSatuanLaporan,
  num,
  tanggal,
  type BranchDetailRow,
  type LokasiOpt,
} from '@/lib/laporan'
import { Download } from 'lucide-react'
import { useLokasiParam } from '@/lib/use-lokasi-param'

const filterCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

// ponytail: filter + pagination di client atas seluruh baris view (20/halaman).
//   ceiling: ≤ 2.000 baris view per query.
//   upgrade: bila count(baris view) > 2.000 atau p95 render tabel > 2 detik
//            → pindah filter + pagination ke server (LIMIT/OFFSET di SQL/RPC).
const perHalaman = 20

export default function DaftarPenjualan({
  initialRows,
  lokasi,
  statusMap,
  role,
  lokasiTerikat,
  error,
}: {
  initialRows: BranchDetailRow[]
  lokasi: LokasiOpt[]
  statusMap: Record<string, string>
  role: string
  lokasiTerikat?: string
  error: string | null
}) {
  const [lokasiParam, setLokasiParam] = useLokasiParam()
  const [cabangLokal, setCabangLokal] = useState('')
  const cabang =
    role === 'finance'
      ? ''
      : role === 'branch_operation'
        ? (lokasi.some((lok) => lok.id_lokasi === lokasiParam)
            ? lokasiParam
            : (lokasi[0]?.id_lokasi ?? ''))
        : role === 'branch_manager'
          ? (lokasiTerikat ?? '')
          : cabangLokal
  const setCabang = (value: string) => {
    setCabangLokal(value)
    if (role === 'branch_operation') setLokasiParam(value)
  }
  const [produk, setProduk] = useState('')
  const [cari, setCari] = useState('')
  const [hal, setHal] = useState(1)

  const namaLokasi = useMemo(() => new Map(lokasi.map((l) => [l.id_lokasi, l.nama])), [lokasi])

  // Sama dengan laporan: non-BATAL, LUNAS, dan tanggal kirim sudah tiba.
  const barisLaporan = useMemo(() => {
    const hariIni = tanggalWib()
    return initialRows.filter(
      (r) =>
        statusMap[String(r.id_pesanan)] !== 'BATAL' && barisPenjualanMasuk(r, hariIni),
    )
  }, [initialRows, statusMap])

  const produkOpts = useMemo(
    () =>
      [...new Set(barisLaporan.map((r) => r.nama_produk).filter((v): v is string => Boolean(v)))].sort(
        (a, b) => a.localeCompare(b, 'id'),
      ),
    [barisLaporan],
  )

  const terurut = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return barisLaporan
      .filter((r) => {
        if (cabang && r.id_lokasi !== cabang) return false
        if (produk && r.nama_produk !== produk) return false
        if (!q) return true
        return [r.id_pesanan, r.nama_customer, r.no_hp, r.nama_produk].some((v) =>
          String(v ?? '').toLowerCase().includes(q),
        )
      })
      .sort((a, b) => {
        const tgl = String(b.tanggal_transaksi ?? '').localeCompare(String(a.tanggal_transaksi ?? ''))
        if (tgl) return tgl
        const order = Number(b.id_pesanan ?? 0) - Number(a.id_pesanan ?? 0)
        if (order) return order
        return String(a.nama_produk ?? '').localeCompare(String(b.nama_produk ?? ''))
      })
  }, [barisLaporan, cabang, produk, cari])

  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman))
  const halAktif = Math.min(hal, totalHal)
  const halRows = terurut.slice((halAktif - 1) * perHalaman, halAktif * perHalaman)

  function ubahFilter(fn: () => void) {
    fn()
    setHal(1)
  }

  function unduhCsv() {
    const header = [
      'ID Order',
      'Cabang',
      'Customer',
      'Telpon',
      'Kategori Transaksi',
      'Tanggal Input',
      'Tanggal Transaksi',
      'Tanggal Kirim',
      'Nama Produk',
      'COA',
      'Produk Kategori',
      'Diskon',
      'Nominal Total',
      'Nominal Bayar',
      'Jenis Pembayaran',
      'Status Pembayaran',
      'Tipe Pembayaran',
      'SIC',
      'Kategori SIC',
      'Harga Jual',
      'Qty',
      'Total Transaksi',
      'HPP Satuan',
      'Total HPP',
    ]
    const baris = terurut.map((r) =>
      [
        r.id_pesanan,
        r.nama_cabang ?? r.id_lokasi,
        r.nama_customer ?? '',
        r.no_hp ?? '',
        r.varian ?? 'Aqiqah',
        tanggal(r.tanggal_input),
        tanggal(r.tanggal_transaksi),
        tanggal(r.tanggal_kirim),
        r.nama_produk ?? '',
        r.nama_coa ?? r.kode_coa ?? '',
        r.produk_kategori ?? '',
        num(r.diskon),
        num(r.nominal_total),
        num(r.nominal_bayar),
        r.tipe_pembayaran ?? '',
        r.status_bayar ?? '',
        r.metode_pembayaran ?? '',
        r.sumber_informasi ?? '',
        r.kategori_sic ?? '',
        num(r.harga_produk),
        num(r.qty),
        num(r.total_transaksi),
        hppSatuanLaporan(r),
        num(r.total_hpp),
      ].map(csvCell),
    )
    const csv = '\uFEFF' + [header.map(csvCell), ...baris].map((b) => b.join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `detail-penjualan-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="py-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <div>
          <h1 className="text-lg font-semibold text-brand">Detail Penjualan</h1>
          <p className="text-xs text-muted-foreground">
            Seluruh baris transaksi penjualan. Filter cabang, produk, atau cari transaksi.
          </p>
        </div>
        <button
          type="button"
          onClick={unduhCsv}
          disabled={!terurut.length}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
        >
          <Download size={16} /> Unduh CSV
        </button>
      </CardHeader>

      <CardContent className="p-0">
        <div className="flex flex-wrap gap-2 border-b px-4 py-3">
          {role !== 'finance' && role !== 'branch_manager' && (
            <select
              value={cabang}
              onChange={(e) => ubahFilter(() => setCabang(e.target.value))}
              className={`${filterCls} min-w-44`}
              aria-label="Filter cabang"
            >
              {role !== 'branch_operation' && <option value="">Semua cabang</option>}
              {lokasi.map((l) => (
                <option key={l.id_lokasi} value={l.id_lokasi}>
                  {l.nama}
                </option>
              ))}
            </select>
          )}

          <select
            value={produk}
            onChange={(e) => ubahFilter(() => setProduk(e.target.value))}
            className={`${filterCls} min-w-44`}
            aria-label="Filter nama produk"
          >
            <option value="">Semua produk</option>
            {produkOpts.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={cari}
            onChange={(e) => ubahFilter(() => setCari(e.target.value))}
            placeholder="Cari ID order, customer, atau no. HP"
            className={`${filterCls} min-w-56 flex-1`}
            aria-label="Cari transaksi"
          />
        </div>

        {error && <p className="px-4 py-3 text-sm text-red-600">Gagal memuat data: {error}</p>}

        {terurut.length ? (
          <>
            <div className="overflow-auto">
              <table className="w-full text-left text-[13px] tabular-nums">
                <thead className="sticky top-0 z-10 bg-card">
                  <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tanggal</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">ID Order</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Cabang</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Customer</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Produk</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Qty</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Harga Jual</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP Satuan</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Total HPP</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {halRows.map((r, i) => {
                    const status =
                      role === 'finance' || role === 'branch_operation'
                        ? r.status_bayar ?? '—'
                        : statusMap[r.id_pesanan]
                    return (
                      <tr
                        key={`${r.id_pesanan}-${r.id_baris}-${r.kode_coa ?? ''}-${i}`}
                        className="border-b odd:bg-muted/20 hover:bg-muted/50"
                      >
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.tanggal_transaksi)}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">{r.id_pesanan}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {r.nama_cabang ?? namaLokasi.get(r.id_lokasi) ?? r.id_lokasi}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{r.nama_customer ?? '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{r.nama_produk ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(num(r.qty))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.harga_produk))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {fmtRp(hppSatuanLaporan(r))}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.total_transaksi))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.total_hpp))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {fmtRp(num(r.total_transaksi) - num(r.total_hpp))}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${
                              STATUS_STYLE[status] ?? 'border-input bg-muted text-muted-foreground'
                            }`}
                          >
                            {status ?? '—'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-sm text-muted-foreground">
              <span>
                Menampilkan {halRows.length ? (halAktif - 1) * perHalaman + 1 : 0}–
                {(halAktif - 1) * perHalaman + halRows.length} dari {terurut.length} transaksi
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={halAktif <= 1}
                  onClick={() => setHal(halAktif - 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  ‹
                </button>
                <span>
                  Halaman {halAktif} dari {totalHal}
                </span>
                <button
                  type="button"
                  disabled={halAktif >= totalHal}
                  onClick={() => setHal(halAktif + 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  ›
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Belum ada data penjualan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Data muncul setelah ada order dan pembayaran, atau ubah filter pencarian.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
