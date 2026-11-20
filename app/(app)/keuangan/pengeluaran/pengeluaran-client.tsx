'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, Wallet } from 'lucide-react'
import { fmtDate, fmtRp, tanggalWib } from '@/lib/utils/format'

export type PengeluaranRow = {
  id_expense: string
  id_lokasi: string
  coa_id: string | null
  amount: number | string | null
  description: string | null
  tanggal_pengeluaran: string | null
  id_po: string | null
  id_po_masak: string | number | null
}

export type CoaOpt = { id: string; kode_coa: string | null; nama_coa: string }

const inputCls =
  'h-10 w-full rounded-lg border border-input bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

export default function PengeluaranClient({
  rows,
  lokasi,
  coa,
  error,
  role,
  lokasiSesi,
}: {
  rows: PengeluaranRow[]
  lokasi: { id_lokasi: string; nama: string }[]
  coa: CoaOpt[]
  error: string | null
  role: string
  lokasiSesi?: string
}) {
  const router = useRouter()
  const kunciLokasi = role === 'cso' ? (lokasiSesi ?? 'BDG-RAYA') : null
  const [tanggal, setTanggal] = useState(tanggalWib())
  const [idLokasi, setIdLokasi] = useState(kunciLokasi ?? '')
  const [coaId, setCoaId] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [hapus, setHapus] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [filterCabang, setFilterCabang] = useState('')

  const namaLokasi = useMemo(() => new Map(lokasi.map((l) => [l.id_lokasi, l.nama])), [lokasi])
  const namaCoa = useMemo(
    () => new Map(coa.map((c) => [c.id, `${c.kode_coa ?? ''} · ${c.nama_coa}`])),
    [coa],
  )

  const terfilter = useMemo(
    () => (filterCabang ? rows.filter((r) => r.id_lokasi === filterCabang) : rows),
    [rows, filterCabang],
  )
  const totalTampil = terfilter.reduce((s, r) => s + Number(r.amount ?? 0), 0)

  async function simpan(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setPesan(null)
    const res = await fetch('/api/pengeluaran', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tanggal_pengeluaran: tanggal,
        id_lokasi: idLokasi,
        coa_id: coaId,
        amount: Number(amount),
        description,
      }),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) {
      setPesan(json?.error ?? 'Gagal menyimpan pengeluaran')
      return
    }
    setAmount('')
    setDescription('')
    setPesan('Pengeluaran tersimpan')
    router.refresh()
  }

  async function hapusBaris(id: string) {
    setHapus(id)
    setPesan(null)
    const res = await fetch('/api/pengeluaran', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    const json = await res.json().catch(() => ({}))
    setHapus(null)
    if (!res.ok) {
      setPesan(json?.error ?? 'Gagal menghapus pengeluaran')
      return
    }
    router.refresh()
  }

  return (
    <div className="mx-auto w-full max-w-300 space-y-5">
      <header>
        <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">
          Pengeluaran Operasional
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Catat biaya operasional cabang (sewa, gaji, listrik, transport, dll.) agar laba bersih laporan akurat.
          Pembelian hewan dari PO tercatat otomatis dan tidak diubah dari sini.
        </p>
      </header>

      {(error || pesan) && (
        <p
          role="alert"
          className={`rounded-lg border px-3 py-2 text-sm ${
            error ? 'border-red-300 bg-red-50 text-red-700' : 'border-emerald-300 bg-emerald-50 text-emerald-700'
          }`}
        >
          {error ? `Gagal memuat data: ${error}` : pesan}
        </p>
      )}

      <form
        onSubmit={simpan}
        className="rounded-2xl border border-brand/10 bg-white p-4"
        aria-label="Form pengeluaran operasional"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="lg:col-span-1">
            <span className="mb-1 block text-xs text-muted-foreground">Tanggal</span>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className={inputCls}
            />
          </label>
          <label>
            <span className="mb-1 block text-xs text-muted-foreground">Cabang</span>
            <select
              required
              value={idLokasi}
              onChange={(e) => setIdLokasi(e.target.value)}
              disabled={Boolean(kunciLokasi)}
              className={`${inputCls} disabled:bg-muted disabled:text-muted-foreground`}
            >
              <option value="">Pilih cabang</option>
              {lokasi.map((l) => (
                <option key={l.id_lokasi} value={l.id_lokasi}>
                  {l.nama}
                </option>
              ))}
            </select>
          </label>
          <label className="lg:col-span-2">
            <span className="mb-1 block text-xs text-muted-foreground">Akun COA</span>
            <select required value={coaId} onChange={(e) => setCoaId(e.target.value)} className={inputCls}>
              <option value="">Pilih COA</option>
              {coa.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.kode_coa ? `${c.kode_coa} · ${c.nama_coa}` : c.nama_coa}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs text-muted-foreground">Nominal (Rp)</span>
            <input
              type="number"
              required
              min={1}
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className={inputCls}
            />
          </label>
          <label className="sm:col-span-2 lg:col-span-4">
            <span className="mb-1 block text-xs text-muted-foreground">Keterangan</span>
            <input
              type="text"
              required
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: sewa ruko November"
              className={inputCls}
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <Wallet size={16} aria-hidden />
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-end justify-between gap-3">
        {role !== 'cso' && (
          <label className="min-w-56">
            <span className="mb-1 block text-xs text-muted-foreground">Filter cabang</span>
            <select
              value={filterCabang}
              onChange={(e) => setFilterCabang(e.target.value)}
              className={inputCls}
            >
              <option value="">Semua cabang</option>
              {lokasi.map((l) => (
                <option key={l.id_lokasi} value={l.id_lokasi}>
                  {l.nama}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="text-sm text-muted-foreground">
          Total tampil: <span className="font-semibold text-maroon tabular-nums">{fmtRp(totalTampil)}</span>
        </p>
      </div>

      {terfilter.length ? (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Cabang</th>
                <th className="px-4 py-3 font-semibold">COA</th>
                <th className="px-4 py-3 font-semibold">Keterangan</th>
                <th className="px-4 py-3 text-right font-semibold">Nominal</th>
                <th className="px-4 py-3 font-semibold">Sumber</th>
                {role !== 'cso' && <th className="px-4 py-3 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {terfilter.map((r) => (
                <tr key={r.id_expense} className="border-b last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{fmtDate(r.tanggal_pengeluaran)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{namaLokasi.get(r.id_lokasi) ?? r.id_lokasi}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {r.coa_id ? (namaCoa.get(r.coa_id) ?? '—') : '—'}
                  </td>
                  <td className="px-4 py-3">{r.description || '—'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    {fmtRp(Number(r.amount ?? 0))}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        r.id_po || r.id_po_masak
                          ? 'border-slate-200 bg-slate-100 text-slate-600'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {r.id_po ? 'PO Hewan' : r.id_po_masak ? 'PO Masak' : 'Manual'}
                    </span>
                  </td>
                  {role !== 'cso' && (
                    <td className="px-4 py-3 text-right">
                      {r.id_po || r.id_po_masak ? (
                        <span className="text-xs text-muted-foreground">via PO</span>
                      ) : (
                        <button
                          type="button"
                          disabled={hapus === r.id_expense}
                          onClick={() => hapusBaris(r.id_expense)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
                        >
                          <Trash2 className="size-4" aria-hidden />
                          {hapus === r.id_expense ? 'Menghapus…' : 'Hapus'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border bg-white px-4 py-10 text-center">
          <p className="text-lg font-medium">Belum ada pengeluaran</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Catat pengeluaran operasional pertama lewat form di atas.
          </p>
        </div>
      )}
    </div>
  )
}
