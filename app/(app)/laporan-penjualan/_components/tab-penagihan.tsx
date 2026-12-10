'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtDate, fmtNum, fmtRp } from '@/lib/utils/format'
import type { TagihanOrder, TagihanRingkas } from '@/lib/laporan'

const PER_HALAMAN = 10

export default function TabPenagihan({
  tagihan,
  tagihanOrders,
  pelunasan,
  namaLokasi,
}: {
  tagihan: TagihanRingkas
  tagihanOrders: TagihanOrder[]
  pelunasan: { count: number; nominal: number }
  namaLokasi: Map<string, string>
}) {
  const [hal, setHal] = useState(1)
  const totalHal = Math.max(1, Math.ceil(tagihanOrders.length / PER_HALAMAN))
  const halAktif = Math.min(hal, totalHal)
  const halRows = tagihanOrders.slice((halAktif - 1) * PER_HALAMAN, halAktif * PER_HALAMAN)

  const kartu = [
    {
      label: 'Penagihan belum dibayar',
      nilai: tagihan.belumNominal,
      jumlah: `${fmtNum(tagihan.belumCount)} order`,
      icon: Clock3,
      warna: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Telat bayar',
      nilai: tagihan.tempoNominal,
      jumlah: `${fmtNum(tagihan.tempoCount)} order`,
      icon: AlertTriangle,
      warna: 'bg-red-50 text-red-700',
    },
    {
      label: 'Pelunasan 30 hari',
      nilai: pelunasan.nominal,
      jumlah: `${fmtNum(pelunasan.count)} pembayaran`,
      icon: CheckCircle2,
      warna: 'bg-emerald-50 text-emerald-700',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-2xl border border-brand/10 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(k.nilai)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{k.jumlah}</p>
              </div>
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${k.warna}`}>
                <k.icon size={18} />
              </span>
            </div>
          </div>
        ))}
      </div>

      <Card className="py-0">
        <CardHeader className="px-4 pt-4">
          <h2 className="text-lg font-semibold text-brand">Daftar Penagihan</h2>
          <p className="text-xs text-muted-foreground">
            Order belum lunas (non-BATAL). Jatuh tempo memakai proksi tanggal kirim.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {halRows.length ? (
            <>
              <div className="overflow-auto">
                <table className="w-full text-left text-[13px] tabular-nums">
                  <thead className="bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                    <tr className="border-b">
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tanggal</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">No.</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Pelanggan</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tgl. jatuh tempo</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Status</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Sisa tagihan</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Total</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tag</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {halRows.map((r) => (
                      <tr key={r.id_pesanan} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.tanggal_transaksi)}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">{r.id_pesanan}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{r.nama_customer ?? '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.tanggal_kirim)}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${
                              r.status === 'Telat bayar'
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(r.sisa_bayar)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(r.nominal_total)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{namaLokasi.get(r.id_lokasi) ?? r.id_lokasi}</td>
                        <td className="px-3 py-2.5">
                          <Link
                            href={`/orders/${r.id_pesanan}/ubah`}
                            className="inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium hover:bg-muted"
                          >
                            Lihat
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-sm text-muted-foreground">
                <span>
                  Menampilkan {(halAktif - 1) * PER_HALAMAN + 1}–
                  {(halAktif - 1) * PER_HALAMAN + halRows.length} dari {tagihanOrders.length} order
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
                        halAktif === i + 1 ? 'bg-brand font-semibold text-white' : 'border hover:bg-muted'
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
            </>
          ) : (
            <div className="px-4 py-10 text-center">
              <p className="text-lg font-medium">Tidak ada tagihan</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Semua order pada periode ini sudah lunas.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
