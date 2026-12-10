'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtDate, fmtNum, fmtRp } from '@/lib/utils/format'
import { BATAS_MUTASI, ringkas, type KategoriPergerakan } from '@/lib/inventory/pergerakan-kategori'
import type { PergerakanRow } from '@/lib/inventory/pergerakan'

const HALAMAN = 20

const KATEGORI: { v: 'SEMUA' | KategoriPergerakan; l: string }[] = [
  { v: 'SEMUA', l: 'Semua' },
  { v: 'KE_ORDER', l: 'Ke order' },
  { v: 'TRANSFER_KELUAR', l: 'Transfer keluar' },
  { v: 'DITERIMA_CABANG', l: 'Diterima cabang' },
  { v: 'KEMBALI_PUSAT', l: 'Stok kembali PUSAT' },
  { v: 'PEMBATALAN', l: 'Pembatalan' },
  { v: 'TANPA_REFERENSI', l: 'Tanpa referensi' },
]

const LABEL_KATEGORI: Record<KategoriPergerakan, string> = {
  KE_ORDER: 'Ke order',
  TRANSFER_KELUAR: 'Transfer keluar',
  DITERIMA_CABANG: 'Diterima cabang',
  KEMBALI_PUSAT: 'Stok kembali PUSAT',
  PEMBATALAN: 'Pembatalan',
  TANPA_REFERENSI: 'Tanpa referensi',
}

const PILL_KATEGORI: Record<KategoriPergerakan, string> = {
  KE_ORDER: 'border-brand/40 bg-brand/5 text-brand',
  TRANSFER_KELUAR: 'border-emas/70 bg-emas/15 text-maroon',
  DITERIMA_CABANG: 'border-teal-300 bg-teal-50 text-teal-700',
  KEMBALI_PUSAT: 'border-green-300 bg-green-50 text-green-700',
  PEMBATALAN: 'border-input bg-muted text-muted-foreground',
  TANPA_REFERENSI: 'border-red-300 bg-red-50 text-red-700',
}

const PILL_BAYAR: Record<string, string> = {
  LUNAS: 'border-emerald-700 bg-emerald-700 text-white',
  ON_PROGRESS: 'border-emas bg-emas text-maroon',
  BELUM_BAYAR: 'border-brand/50 bg-white text-brand',
}

export default function DaftarPergerakan({
  rows,
  idLokasi,
  mode = 'lengkap',
}: {
  rows: PergerakanRow[]
  idLokasi: string
  mode?: 'lengkap' | 'transfer'
}) {
  const transfer = mode === 'transfer'
  const judul = transfer ? 'Transfer Barang · PUSAT → Cabang' : `Pergerakan Barang · ${idLokasi}`
  const kategoriTampil = transfer
    ? KATEGORI.filter(
        (k) =>
          k.v === 'SEMUA' ||
          k.v === 'TRANSFER_KELUAR' ||
          k.v === 'DITERIMA_CABANG' ||
          k.v === 'KEMBALI_PUSAT',
      )
    : KATEGORI
  const [kategori, setKategori] = useState<'SEMUA' | KategoriPergerakan>('SEMUA')
  const [cari, setCari] = useState('')
  const [halaman, setHalaman] = useState(1)

  const ringkasan = useMemo(() => ringkas(rows), [rows])
  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return rows.filter((r) => {
      if (kategori !== 'SEMUA' && r.kategori !== kategori) return false
      if (!q) return true
      return [
        r.namaBarang,
        r.sku,
        r.keterangan,
        r.orderId,
        r.namaCustomer,
        r.batchId,
        r.dariLokasi,
        r.keLokasi,
        r.labelBayar,
        r.statusPengajuan,
      ]
        .map((v) => String(v ?? '').toLowerCase())
        .some((v) => v.includes(q))
    })
  }, [rows, kategori, cari])

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / HALAMAN))
  const halamanAman = Math.min(halaman, totalHalaman)
  const tampil = tersaring.slice((halamanAman - 1) * HALAMAN, halamanAman * HALAMAN)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-maroon">{judul}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {transfer
              ? 'Mutasi stok dari pengajuan restock: PUSAT mengirim, cabang menerima.'
              : 'Stok fisik keluar saat order LUNAS dan H-1; sebelum itu order hanya menahan stok.'}
          </p>
        </div>
      </div>

      {rows.length >= BATAS_MUTASI && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          Menampilkan maksimal {fmtNum(BATAS_MUTASI)} pergerakan terbaru. Persempit filter untuk
          melihat data lain.
        </div>
      )}

      <div className={`grid grid-cols-2 gap-3 ${transfer ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {(transfer
          ? [
              { label: 'Transfer keluar', value: fmtNum(ringkasan.qtyTransferKeluar) },
              { label: 'Diterima cabang', value: fmtNum(ringkasan.qtyDiterimaCabang) },
              { label: 'Stok kembali PUSAT', value: fmtNum(ringkasan.qtyKembaliPusat) },
            ]
          : [
              { label: 'Ke order', value: fmtNum(ringkasan.qtyKeOrder) },
              { label: 'Transfer keluar', value: fmtNum(ringkasan.qtyTransferKeluar) },
              { label: 'Diterima cabang', value: fmtNum(ringkasan.qtyDiterimaCabang) },
              {
                label: 'Stok kembali',
                value: fmtNum(ringkasan.qtyKembaliPusat + ringkasan.qtyPembatalan),
              },
            ]
        ).map((s) => (
          <Card key={s.label} className="py-0">
            <CardContent className="p-4">
              <p className="text-xs tracking-wide text-muted-foreground uppercase">{s.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {!transfer && ringkasan.tanpaReferensi > 0 && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          Ada {ringkasan.tanpaReferensi} baris pengeluaran lama tanpa referensi order, tujuan, atau batch.
          Baris ini tidak bisa dilacak lebih lanjut dari data saat ini.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {kategoriTampil.map((k) => (
          <button
            key={k.v}
            type="button"
            onClick={() => {
              setKategori(k.v)
              setHalaman(1)
            }}
            aria-pressed={kategori === k.v}
            className={`inline-flex h-9 items-center rounded-full border px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
              kategori === k.v
                ? 'border-brand bg-brand font-semibold text-white'
                : 'border-input hover:bg-muted'
            }`}
          >
            {k.l}
          </button>
        ))}
        <input
          type="search"
          value={cari}
          onChange={(e) => {
            setCari(e.target.value)
            setHalaman(1)
          }}
          placeholder={transfer ? 'Cari barang, batch, atau lokasi…' : 'Cari barang, order, customer, batch…'}
          aria-label="Cari pergerakan barang"
          className="h-9 min-w-64 flex-1 rounded-lg border border-input bg-background px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
        />
      </div>

      {tampil.length ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className={`w-full ${transfer ? 'min-w-[720px]' : 'min-w-[1040px]'} text-sm`}>
            <thead className="bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">Tanggal</th>
                <th className="px-3 py-2 font-semibold">Kategori</th>
                <th className="px-3 py-2 font-semibold">Barang</th>
                <th className="px-3 py-2 text-right font-semibold">Qty</th>
                <th className="px-3 py-2 font-semibold">Dari</th>
                <th className="px-3 py-2 font-semibold">{transfer ? 'Ke' : 'Ke / Order'}</th>
                {!transfer && <th className="px-3 py-2 font-semibold">Pembayaran</th>}
                {!transfer && <th className="px-3 py-2 font-semibold">Rilis</th>}
                <th className="px-3 py-2 font-semibold">Keterangan</th>
                <th className="px-3 py-2 text-right font-semibold">HPP satuan</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tampil.map((r) => (
                <tr key={r.id} className="align-top hover:bg-muted/20">
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{fmtDate(r.tanggal)}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${PILL_KATEGORI[r.kategori]}`}
                    >
                      {LABEL_KATEGORI[r.kategori]}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium">{r.namaBarang}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{r.sku}</p>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtNum(r.qty)}</td>
                  <td className="px-3 py-2">{r.dariLokasi}</td>
                  <td className="px-3 py-2">
                    {!transfer && r.orderId != null ? (
                      <Link
                        href={`/orders/${r.orderId}/ubah`}
                        className="font-medium text-brand underline-offset-2 hover:underline"
                        aria-label={`Buka order ${r.orderId}`}
                      >
                        #{r.orderId}
                      </Link>
                    ) : (
                      (r.keLokasi ?? '—')
                    )}
                  </td>
                  {!transfer && (
                    <td className="px-3 py-2">
                      {r.labelBayar ? (
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            PILL_BAYAR[r.statusBayar ?? ''] ?? 'border-input'
                          }`}
                        >
                          {r.labelBayar}
                        </span>
                      ) : (
                        '—'
                      )}
                      {r.statusPengajuan && (
                        <p className="mt-1 text-xs text-muted-foreground">{r.statusPengajuan}</p>
                      )}
                    </td>
                  )}
                  {!transfer && (
                    <td className="px-3 py-2">
                      {r.stokDilepasAt ? (
                        <span className="inline-flex rounded-full border border-green-300 bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
                          Sudah rilis
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-input px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                          Belum rilis
                        </span>
                      )}
                      {r.stokRilisError && (
                        <p className="mt-1 text-xs text-red-700">{r.stokRilisError}</p>
                      )}
                      {r.stokDilepasAt && (
                        <p className="mt-1 text-xs text-muted-foreground">{fmtDate(r.stokDilepasAt)}</p>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2 text-muted-foreground">
                    {r.keterangan}
                    {transfer && r.statusPengajuan && (
                      <p className="mt-1 text-xs text-muted-foreground">{r.statusPengajuan}</p>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtRp(r.hppSatuan)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Belum ada pergerakan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Coba ubah filter atau kata kunci pencarian.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Menampilkan {tersaring.length ? (halamanAman - 1) * HALAMAN + 1 : 0}–
          {Math.min(halamanAman * HALAMAN, tersaring.length)} dari {tersaring.length} pergerakan
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setHalaman((h) => Math.max(1, h - 1))}
            disabled={halamanAman === 1}
            aria-label="Halaman sebelumnya"
            className="grid h-8 w-8 place-items-center rounded-lg border hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setHalaman(n)}
              aria-current={halamanAman === n ? 'page' : undefined}
              className={`grid h-8 min-w-8 place-items-center rounded-lg border px-2 tabular-nums ${
                halamanAman === n ? 'bg-brand font-semibold text-white' : 'hover:bg-muted'
              }`}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
            disabled={halamanAman === totalHalaman}
            aria-label="Halaman berikutnya"
            className="grid h-8 w-8 place-items-center rounded-lg border hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}
