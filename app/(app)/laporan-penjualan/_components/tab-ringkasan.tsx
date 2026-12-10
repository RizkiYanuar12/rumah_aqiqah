import Link from 'next/link'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtDate, fmtNum, fmtRp } from '@/lib/utils/format'
import { STATUS_STYLE, hppSatuanLaporan, num } from '@/lib/laporan'
import type { ArusKasBucket, BranchDetailRow, Periode, TagihanRingkas } from '@/lib/laporan'
import { ArrowRight, Package, Store, TrendingUp, type LucideIcon } from 'lucide-react'
import GrafikArusKas from './grafik-arus-kas'
import GrafikBiayaOperasional from './grafik-biaya-operasional'
import GrafikPendapatan from './grafik-pendapatan'

type KartuRingkasan = {
  label: string
  nilai: number
  icon: LucideIcon
  catatan: { teks: string; naik: boolean | null }
}

type Insight = {
  tertinggi: { key: string; label: string; nilai: number }
  produk: string
  qty: number
  cabangAktif: number
  cabangTotal: number
}

export default function TabRingkasan({
  kartu,
  role,
  statusMap,
  periode,
  setPeriode,
  setHal,
  dataArusKas,
  tagihan,
  biayaOperasional,
  labaRugiSeries,
  dataGrafik,
  insight,
  terurut,
  halRows,
  namaLokasi,
  perHalaman,
  totalHal,
  halAktif,
}: {
  kartu: KartuRingkasan[]
  role: string
  statusMap: Record<string, string>
  periode: Periode
  setPeriode: (p: Periode) => void
  setHal: (n: number) => void
  dataArusKas: ArusKasBucket[]
  tagihan: TagihanRingkas
  biayaOperasional: { nama: string; nilai: number }[]
  labaRugiSeries: { key: string; label: string; pemasukan: number; biaya: number; net: number }[]
  dataGrafik: { key: string; label: string; nilai: number }[]
  insight: Insight
  terurut: BranchDetailRow[]
  halRows: BranchDetailRow[]
  namaLokasi: Map<string, string>
  perHalaman: number
  totalHal: number
  halAktif: number
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-2xl border border-brand/10 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(k.nilai)}
                </p>
                <p
                  className={`mt-1 text-xs ${
                    k.catatan.naik == null
                      ? 'text-muted-foreground'
                      : k.catatan.naik
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }`}
                >
                  {k.catatan.teks}
                </p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <k.icon size={18} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {role === 'finance' ? (
        <div className="space-y-4">
          <Card className="py-0">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <div>
                <h2 className="text-lg font-semibold text-brand">Arus Kas</h2>
                <p className="text-xs text-muted-foreground">
                  Kas masuk dan kas keluar per periode; garis = selisih (masuk − keluar).
                </p>
              </div>
              <select
                value={periode}
                onChange={(e) => setPeriode(e.target.value as Periode)}
                aria-label="Periode grafik"
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <option value="hari">Harian</option>
                <option value="bulan">Bulanan</option>
                <option value="kuartal">Kuartal</option>
                <option value="tahun">Tahunan</option>
              </select>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-emerald-500" /> Kas masuk
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: 'var(--brand)' }} /> Kas keluar
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4" style={{ background: 'var(--emas)' }} /> Bersih (masuk − keluar)
                </span>
              </div>
              <GrafikArusKas data={dataArusKas} />
            </CardContent>
          </Card>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card className="py-0">
              <CardHeader className="px-4 pt-4">
                <h2 className="text-lg font-semibold text-brand">Biaya Operasional</h2>
                <p className="text-xs text-muted-foreground">
                  Komposisi pengeluaran per akun COA pada periode terpilih.
                </p>
              </CardHeader>
              <CardContent className="p-4">
                <GrafikBiayaOperasional data={biayaOperasional} />
              </CardContent>
            </Card>

            <Card className="py-0">
              <CardHeader className="px-4 pt-4">
                <h2 className="text-lg font-semibold text-brand">Laba Rugi</h2>
                <p className="text-xs text-muted-foreground">
                  Pemasukan akrual, biaya HPP + operasional, dan laba bersih per periode.
                </p>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-emerald-500" /> Pemasukan
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: '#38bdf8' }} /> Biaya
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4" style={{ background: 'var(--emas)' }} /> Laba bersih
                  </span>
                </div>
                <GrafikArusKas
                  data={labaRugiSeries.map((d) => ({
                    key: d.key,
                    label: d.label,
                    judul: d.label,
                    masuk: d.pemasukan,
                    keluar: d.biaya,
                    bersih: d.net,
                  }))}
                  labelMasuk="Pemasukan"
                  labelKeluar="Biaya"
                  labelBersih="Laba bersih"
                  warnaKeluar="#38bdf8"
                  ariaLabel="Grafik laba rugi: pemasukan, biaya, dan laba bersih"
                  judul="Laba rugi per periode: pemasukan, biaya, dan laba bersih"
                />
              </CardContent>
            </Card>
          </div>

          <Card className="py-0">
            <CardHeader className="px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Tagihan Pelanggan</h2>
              <p className="text-xs text-muted-foreground">
                Order belum lunas (non-BATAL). Jatuh tempo memakai proksi tanggal kirim.
              </p>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-brand/10 bg-white p-4">
                <p className="text-sm text-muted-foreground">Belum dibayar</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(tagihan.belumNominal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{fmtNum(tagihan.belumCount)} order</p>
              </div>
              <div className="rounded-2xl border border-brand/10 bg-white p-4">
                <p className="text-sm text-muted-foreground">Jatuh tempo (proksi tanggal kirim)</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(tagihan.tempoNominal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{fmtNum(tagihan.tempoCount)} order</p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Card className="py-0 lg:col-span-2">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Tren Pendapatan</h2>
              <select
                value={periode}
                onChange={(e) => setPeriode(e.target.value as Periode)}
                aria-label="Periode grafik"
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <option value="hari">Harian</option>
                <option value="bulan">Bulanan</option>
                <option value="kuartal">Kuartal</option>
                <option value="tahun">Tahunan</option>
              </select>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <GrafikPendapatan data={dataGrafik} />
            </CardContent>
          </Card>

          <Card className="py-0 lg:col-span-1">
            <CardHeader className="px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Insight Operasional</h2>
            </CardHeader>
            <CardContent className="space-y-4 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <TrendingUp size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Pendapatan tertinggi</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.tertinggi.nilai > 0
                      ? `${insight.tertinggi.label} · ${fmtRp(insight.tertinggi.nilai)}`
                      : 'Belum ada data'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <Package size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Produk terlaris</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.produk} ({fmtNum(insight.qty)})
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <Store size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Cabang aktif</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.cabangTotal > 0 && insight.cabangAktif >= insight.cabangTotal
                      ? 'Semua cabang beroperasi normal'
                      : `${insight.cabangAktif} dari ${insight.cabangTotal} cabang beroperasi`}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {terurut.length ? (
        <Card className="py-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
            <h2 className="text-lg font-semibold text-brand">Transaksi Terbaru</h2>
            <Link
              href="/laporan-penjualan/detail"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
            >
              Lihat semua <ArrowRight size={14} />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-105 overflow-auto">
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
                      <tr key={`${r.id_pesanan}-${r.id_baris}-${r.kode_coa ?? ''}-${i}`} className="border-b odd:bg-muted/20 hover:bg-muted/50">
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
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={halAktif <= 1}
                  onClick={() => setHal(halAktif - 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  ‹
                </button>
                {[...Array(totalHal).keys()].map((i) => (
                  <button
                    key={i + 1}
                    type="button"
                    onClick={() => setHal(i + 1)}
                    className={`h-8 w-8 rounded-lg text-sm ${
                      halAktif === i + 1
                        ? 'bg-brand font-semibold text-white'
                        : 'border hover:bg-muted'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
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
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Belum ada data laporan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Data muncul setelah ada order dan pembayaran pada periode terpilih.
            </p>
          </CardContent>
        </Card>
      )}
    </>
  )
}
