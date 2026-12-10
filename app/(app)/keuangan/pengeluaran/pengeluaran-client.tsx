'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, RefreshCw, Trash2, Wallet, X } from 'lucide-react'
import { useLokasiParam } from '@/lib/use-lokasi-param'
import { fmtDate, fmtRp, tanggalWib } from '@/lib/utils/format'

export type PengeluaranRow = {
  id_expense: string
  id_lokasi: string
  coa_id: string | null
  amount: number | string | null
  description: string | null
  tanggal_pengeluaran: string | null
  created_by?: string | null
  id_po: string | null
  id_po_masak: string | number | null
  id_po_fotografer?: string | number | null
  id_po_dekorasi?: string | number | null
  jurnal_sync_status?: string | null
  jurnal_sync_error?: string | null
  jurnal_id?: string | null
  jurnal_synced_at?: string | null
  updated_at?: string | null
}

export type CoaOpt = { id: string; kode_coa: string | null; nama_coa: string }

const inputCls =
  'h-10 w-full rounded-lg border border-input bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

function isPo(r: PengeluaranRow) {
  return Boolean(r.id_po || r.id_po_masak || r.id_po_fotografer || r.id_po_dekorasi)
}

function syncLabel(s?: string | null) {
  if (s === 'SYNCED') return 'Terkirim Jurnal'
  if (s === 'FAILED') return 'Gagal sync'
  if (s === 'SKIPPED') return 'Belum disync'
  return 'Menunggu sync'
}

function syncCls(s?: string | null) {
  if (s === 'SYNCED') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (s === 'FAILED') return 'border-red-200 bg-red-50 text-red-700'
  if (s === 'SKIPPED') return 'border-slate-200 bg-slate-100 text-slate-600'
  return 'border-amber-200 bg-amber-50 text-amber-700'
}

export default function PengeluaranClient({
  rows,
  lokasi,
  coa,
  error,
  role,
  lokasiSesi,
  userId,
}: {
  rows: PengeluaranRow[]
  lokasi: { id_lokasi: string; nama: string }[]
  coa: CoaOpt[]
  error: string | null
  role: string
  lokasiSesi?: string
  userId: string
}) {
  const router = useRouter()
  const kunciLokasi = role === 'cso' || role === 'branch_manager' ? (lokasiSesi ?? '') : null
  const [editId, setEditId] = useState<string | null>(null)
  const [tanggal, setTanggal] = useState(tanggalWib())
  const [idLokasi, setIdLokasi] = useState(kunciLokasi ?? '')
  const [coaId, setCoaId] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [hapus, setHapus] = useState<string | null>(null)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [filterLokal, setFilterLokal] = useState('')
  const [lokasiParam, setLokasiParam] = useLokasiParam()
  const filterCabang = role === 'finance' ? lokasiParam : filterLokal
  const setFilterCabang = (value: string) => {
    setFilterLokal(value)
    if (role === 'finance') setLokasiParam(value)
  }

  const namaLokasi = useMemo(() => new Map(lokasi.map((l) => [l.id_lokasi, l.nama])), [lokasi])
  const namaCoa = useMemo(
    () => new Map(coa.map((c) => [c.id, `${c.kode_coa ?? ''} - ${c.nama_coa}`])),
    [coa],
  )

  const terfilter = useMemo(
    () => (filterCabang ? rows.filter((r) => r.id_lokasi === filterCabang) : rows),
    [rows, filterCabang],
  )
  const totalTampil = terfilter.reduce((s, r) => s + Number(r.amount ?? 0), 0)

  function resetForm() {
    setEditId(null)
    setTanggal(tanggalWib())
    setIdLokasi(kunciLokasi ?? '')
    setCoaId('')
    setAmount('')
    setDescription('')
  }

  function mulaiEdit(r: PengeluaranRow) {
    setEditId(r.id_expense)
    setTanggal(r.tanggal_pengeluaran?.slice(0, 10) ?? tanggalWib())
    setIdLokasi(r.id_lokasi)
    setCoaId(r.coa_id ?? '')
    setAmount(String(Number(r.amount ?? 0)))
    setDescription(r.description ?? '')
    setPesan(null)
  }

  function bolehKelola(r: PengeluaranRow) {
    if (isPo(r)) return false
    if (role === 'finance') return true
    return r.created_by === userId
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setPesan(null)
    const res = await fetch('/api/pengeluaran', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editId ? { id: editId } : {}),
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
    resetForm()
    setPesan(editId ? 'Pengeluaran diperbarui' : 'Pengeluaran tersimpan')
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
    if (editId === id) resetForm()
    router.refresh()
  }

  async function syncUlang(id: string) {
    setSyncing(id)
    setPesan(null)
    const res = await fetch('/api/pengeluaran/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    const json = await res.json().catch(() => ({}))
    setSyncing(null)
    if (!res.ok) {
      setPesan(json?.error ?? 'Gagal memicu sync')
      return
    }
    setPesan('Sync Jurnal.id dicoba ulang')
    router.refresh()
  }

  return (
    <div className="mx-auto w-full max-w-300 space-y-5">
      <header>
        <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">
          Pengeluaran Operasional
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Catat biaya operasional cabang (listrik, sewa, gaji, transport, dll.). Pengeluaran manual disimpan
          lokal lalu dicoba sinkron ke Jurnal.id secara realtime.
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
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-maroon">{editId ? 'Edit pengeluaran' : 'Catat pengeluaran'}</p>
          {editId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-maroon">
              <X size={14} aria-hidden /> Batal edit
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="lg:col-span-1">
            <span className="mb-1 block text-xs text-muted-foreground">Tanggal</span>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={inputCls} />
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
                <option key={l.id_lokasi} value={l.id_lokasi}>{l.nama}</option>
              ))}
            </select>
          </label>
          <label className="lg:col-span-2">
            <span className="mb-1 block text-xs text-muted-foreground">Akun COA</span>
            <select required value={coaId} onChange={(e) => setCoaId(e.target.value)} className={inputCls}>
              <option value="">Pilih COA</option>
              {coa.map((c) => (
                <option key={c.id} value={c.id}>{c.kode_coa ? `${c.kode_coa} - ${c.nama_coa}` : c.nama_coa}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs text-muted-foreground">Nominal (Rp)</span>
            <input type="number" required min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={inputCls} />
          </label>
          <label className="sm:col-span-2 lg:col-span-4">
            <span className="mb-1 block text-xs text-muted-foreground">Keterangan</span>
            <input type="text" required maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Contoh: listrik November" className={inputCls} />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={saving} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50">
              <Wallet size={16} aria-hidden />
              {saving ? 'Menyimpan...' : editId ? 'Simpan perubahan' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-end justify-between gap-3">
        {role === 'finance' && (
          <label className="min-w-56">
            <span className="mb-1 block text-xs text-muted-foreground">Filter cabang</span>
            <select value={filterCabang} onChange={(e) => setFilterCabang(e.target.value)} className={inputCls}>
              <option value="">Semua cabang</option>
              {lokasi.map((l) => (
                <option key={l.id_lokasi} value={l.id_lokasi}>{l.nama}</option>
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
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Cabang</th>
                <th className="px-4 py-3 font-semibold">COA</th>
                <th className="px-4 py-3 font-semibold">Keterangan</th>
                <th className="px-4 py-3 text-right font-semibold">Nominal</th>
                <th className="px-4 py-3 font-semibold">Sumber</th>
                <th className="px-4 py-3 font-semibold">Jurnal</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {terfilter.map((r) => {
                const po = isPo(r)
                const kelola = bolehKelola(r)
                const synced = r.jurnal_sync_status === 'SYNCED'
                return (
                  <tr key={r.id_expense} className="border-b last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">{fmtDate(r.tanggal_pengeluaran)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{namaLokasi.get(r.id_lokasi) ?? r.id_lokasi}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{r.coa_id ? (namaCoa.get(r.coa_id) ?? '-') : '-'}</td>
                    <td className="px-4 py-3">{r.description || '-'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{fmtRp(Number(r.amount ?? 0))}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${po ? 'border-slate-200 bg-slate-100 text-slate-600' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                        {r.id_po ? 'PO Hewan' : r.id_po_masak ? 'PO Masak' : r.id_po_dekorasi ? 'PO Dekorasi' : r.id_po_fotografer ? 'PO Fotografer' : 'Manual'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {po ? (
                        <span className="text-xs text-muted-foreground">-</span>
                      ) : (
                        <span title={r.jurnal_sync_error ?? undefined} className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${syncCls(r.jurnal_sync_status)}`}>
                          {syncLabel(r.jurnal_sync_status)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {po ? (
                        <span className="text-xs text-muted-foreground">via PO</span>
                      ) : kelola ? (
                        <div className="flex justify-end gap-2">
                          {r.jurnal_sync_status === 'FAILED' && kelola && (
                            <button type="button" disabled={syncing === r.id_expense} onClick={() => syncUlang(r.id_expense)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50">
                              <RefreshCw className="size-4" aria-hidden /> {syncing === r.id_expense ? 'Sync...' : 'Sync'}
                            </button>
                          )}
                          {!synced && (
                            <>
                              <button type="button" onClick={() => mulaiEdit(r)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none">
                                <Pencil className="size-4" aria-hidden /> Edit
                              </button>
                              <button type="button" disabled={hapus === r.id_expense} onClick={() => hapusBaris(r.id_expense)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50">
                                <Trash2 className="size-4" aria-hidden /> {hapus === r.id_expense ? 'Menghapus...' : 'Hapus'}
                              </button>
                            </>
                          )}
                          {synced && <span className="text-xs text-muted-foreground">Terkunci</span>}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border bg-white px-4 py-10 text-center">
          <p className="text-lg font-medium">Belum ada pengeluaran</p>
          <p className="mt-1 text-sm text-muted-foreground">Catat pengeluaran operasional pertama lewat form di atas.</p>
        </div>
      )}
    </div>
  )
}
