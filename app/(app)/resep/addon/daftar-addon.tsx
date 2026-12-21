'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Archive,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { fmtRp } from '@/lib/utils/format'
import type { AdditionalUpgradeRow } from '@/lib/orders/addons'

const inputCls =
  'h-9 w-full rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'
const btnAksi =
  'inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50'
const btnIkon =
  'inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50'

const formatRibuan = (raw: string): string => {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('id-ID') : ''
}
const parseNominal = (raw: string): number => {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

type ApiErr = Error & { arsipId?: string; arsipNama?: string }

async function kirim(url: string, method: string, body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const hasil = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(hasil?.error ?? 'Gagal menyimpan add-on') as ApiErr
    err.arsipId = hasil?.arsip_id
    err.arsipNama = hasil?.arsip_nama
    throw err
  }
}

function Badge({ row }: { row: AdditionalUpgradeRow }) {
  const cls = row.deleted_at
    ? 'bg-muted text-muted-foreground'
    : row.is_active
      ? 'bg-emerald-50 text-emerald-700'
      : 'bg-amber-50 text-amber-700'
  const label = row.deleted_at ? 'Arsip' : row.is_active ? 'Aktif' : 'Nonaktif'
  return (
    <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${cls}`}>
      {label}
    </span>
  )
}

function StatCard({
  label,
  value,
  sub,
  sub2,
  tone = 'netral',
  icon: Icon,
}: {
  label: string
  value: number
  sub: string
  sub2?: string
  tone?: 'hijau' | 'amber' | 'netral'
  icon: React.ComponentType<{ className?: string }>
}) {
  const warna =
    tone === 'hijau'
      ? { ikon: 'bg-emerald-50 text-emerald-600', angka: 'text-foreground', sub: 'text-muted-foreground' }
      : tone === 'amber'
        ? { ikon: 'bg-emas/15 text-[#8a6700]', angka: 'text-[#8a6700]', sub: 'text-[#8a6700]' }
        : { ikon: 'bg-muted text-muted-foreground', angka: 'text-foreground', sub: 'text-muted-foreground' }
  return (
    <div className="rounded-lg border bg-card px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">{label}</p>
          <p className={`mt-1 text-2xl leading-none font-semibold tabular-nums ${warna.angka}`}>{value}</p>
          {sub2 && <p className={`mt-1 text-[11px] ${warna.sub}`}>{sub2}</p>}
          <p className={`mt-0.5 text-[11px] ${warna.sub}`}>{sub}</p>
        </div>
        <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-md ${warna.ikon}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  )
}

type FormState = { id?: string; nama: string; harga: string; hpp: string; deskripsi: string }
type Segmen = 'semua' | 'aktif' | 'arsip'

const SEGMEN: { key: Segmen; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'aktif', label: 'Aktif' },
  { key: 'arsip', label: 'Arsip' },
]

export default function DaftarAddon({
  rows,
  namaLokasi,
}: {
  rows: AdditionalUpgradeRow[]
  namaLokasi: string
}) {
  const router = useRouter()
  const [cari, setCari] = useState('')
  const [segmen, setSegmen] = useState<Segmen>('semua')
  const [tampilArsip, setTampilArsip] = useState(false)
  const [form, setForm] = useState<FormState | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [tawaran, setTawaran] = useState<{ id: string; nama: string } | null>(null)

  const tutupForm = () => {
    setForm(null)
    setTawaran(null)
  }

  const jumlahArsip = useMemo(() => rows.filter((r) => r.deleted_at).length, [rows])
  const totalAktif = useMemo(() => rows.filter((r) => !r.deleted_at && r.is_active).length, [rows])
  const hppKosong = useMemo(() => rows.filter((r) => !r.deleted_at && r.hpp <= 0).length, [rows])

  const daftar = useMemo(() => {
    const q = cari.trim().toLowerCase()
    const bobot = (r: AdditionalUpgradeRow) => (r.deleted_at ? 2 : r.is_active ? 0 : 1)
    return rows
      .filter((r) => {
        if (segmen === 'aktif') return !r.deleted_at
        if (segmen === 'arsip') return Boolean(r.deleted_at)
        return tampilArsip || !r.deleted_at
      })
      .filter((r) => !q || `${r.nama_produk} ${r.deskripsi ?? ''}`.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => bobot(a) - bobot(b) || a.nama_produk.localeCompare(b.nama_produk))
  }, [rows, cari, segmen, tampilArsip])

  const arsipCocok = useMemo(() => {
    const target = form?.nama.trim().toLowerCase()
    if (!target) return null
    return (
      rows.find(
        (r) => r.deleted_at && r.id !== form?.id && r.nama_produk.trim().toLowerCase() === target,
      ) ?? null
    )
  }, [form, rows])

  const jalankan = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await fn()
      router.refresh()
    } catch (e) {
      const error = e as ApiErr
      setTawaran(error.arsipId ? { id: error.arsipId, nama: error.arsipNama ?? '' } : null)
      setErr(
        error.message === 'ADDON_ARSIP_ADA'
          ? `Nama "${error.arsipNama ?? ''}" sudah ada di arsip. Pulihkan add-on itu atau ubah nama.`
          : e instanceof Error
            ? e.message
            : 'Terjadi kesalahan',
      )
    } finally {
      setBusy(false)
    }
  }

  const simpan = () => {
    if (!form) return
    setTawaran(null)
    void jalankan(async () => {
      const payload = {
        nama_produk: form.nama,
        harga_jual: parseNominal(form.harga),
        hpp: parseNominal(form.hpp),
        deskripsi: form.deskripsi || null,
      }
      if (form.id) await kirim('/api/addon', 'PATCH', { id: form.id, ...payload })
      else await kirim('/api/addon', 'POST', payload)
      setForm(null)
    })
  }

  const pulihkanDariForm = () => {
    if (!tawaran) return
    const { id } = tawaran
    void jalankan(async () => {
      await kirim('/api/addon', 'PATCH', { id, pulihkan: true })
      setTawaran(null)
      setForm(null)
    })
  }

  const pulihkan = (r: AdditionalUpgradeRow) =>
    void jalankan(() => kirim('/api/addon', 'PATCH', { id: r.id, pulihkan: true }))
  const arsipkan = (r: AdditionalUpgradeRow) => {
    const yakin = window.confirm(
      `Arsipkan add-on "${r.nama_produk}"? Tidak tampil lagi, tetapi master dan riwayat order tetap tersimpan dan bisa dipulihkan.`,
    )
    if (!yakin) return
    void jalankan(() => kirim('/api/addon', 'PATCH', { id: r.id, arsipkan: true }))
  }
  const hapus = (r: AdditionalUpgradeRow) => {
    const yakin = window.confirm(
      `Hapus permanen master add-on "${r.nama_produk}"? Riwayat order tetap menyimpan nama, harga, HPP, dan COA, tetapi master tidak bisa dipulihkan.`,
    )
    if (!yakin) return
    void jalankan(() => kirim('/api/addon', 'DELETE', { id: r.id }))
  }

  const pesanKosong = cari.trim()
    ? 'Tidak ada add-on yang cocok dengan pencarian.'
    : segmen === 'arsip'
      ? 'Belum ada add-on yang diarsipkan.'
      : 'Belum ada add-on di cabang ini.'

  return (
    <div className="w-full space-y-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep · {namaLokasi}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">Add-on &amp; Upgrade</h1>
          <button
            type="button"
            className={btnMarun}
            disabled={busy}
            onClick={() => setForm({ nama: '', harga: '', hpp: '', deskripsi: '' })}
          >
            <Plus className="h-4 w-4" /> Tambah Add-on
          </button>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Katalog add-on untuk closing cabang ini. Harga jual dipakai saat order; HPP dipakai untuk PO Lainnya.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total Add-on Aktif"
          value={totalAktif}
          sub="Tersedia untuk closing order"
          tone="hijau"
          icon={CheckCircle2}
        />
        <StatCard
          label="HPP Belum Diisi"
          value={hppKosong}
          sub2={hppKosong ? 'perlu dilengkapi' : undefined}
          sub={hppKosong ? 'Semua HPP masih Rp 0 untuk PO Lainnya' : 'Semua HPP sudah terisi'}
          tone={hppKosong ? 'amber' : 'hijau'}
          icon={TriangleAlert}
        />
        <StatCard
          label="Arsip"
          value={jumlahArsip}
          sub="Item non-aktif yang disimpan"
          icon={Archive}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
        <div className="relative w-full sm:w-[320px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama atau deskripsi add-on…"
            aria-label="Cari add-on"
            className={`${inputCls} pl-9 text-sm`}
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-md border border-input bg-background p-0.5 text-sm">
            {SEGMEN.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSegmen(s.key)}
                aria-pressed={segmen === s.key}
                className={`rounded px-3 py-1.5 font-medium transition ${
                  segmen === s.key
                    ? 'bg-card text-foreground shadow-sm ring-1 ring-foreground/10'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={tampilArsip}
              onChange={(e) => setTampilArsip(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            Tampilkan arsip ({jumlahArsip})
          </label>
        </div>
      </div>

      {err && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b text-left text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3">Nama &amp; Deskripsi</th>
              <th className="px-4 py-3">Harga Jual (Order)</th>
              <th className="px-4 py-3">HPP (PO Lainnya)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-foreground">{r.nama_produk}</p>
                  {r.deskripsi && <p className="mt-0.5 text-xs text-muted-foreground">{r.deskripsi}</p>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{fmtRp(r.harga_jual)}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {r.hpp > 0 ? (
                    <span className="tabular-nums">{fmtRp(r.hpp)}</span>
                  ) : (
                    <span className="inline-flex rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                      Belum diset · Rp 0
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge row={r} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {r.deleted_at ? (
                      <>
                        <button type="button" className={btnAksi} disabled={busy} onClick={() => pulihkan(r)}>
                          <RotateCcw className="h-4 w-4" /> Pulihkan
                        </button>
                        <button
                          type="button"
                          className={`${btnIkon} text-red-600 hover:bg-red-50 hover:text-red-700`}
                          disabled={busy}
                          onClick={() => hapus(r)}
                          title="Hapus permanen"
                          aria-label={`Hapus permanen ${r.nama_produk}`}
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={btnAksi}
                          disabled={busy}
                          onClick={() =>
                            setForm({
                              id: r.id,
                              nama: r.nama_produk,
                              harga: formatRibuan(String(r.harga_jual)),
                              hpp: formatRibuan(String(r.hpp)),
                              deskripsi: r.deskripsi ?? '',
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" /> Edit
                        </button>
                        <button
                          type="button"
                          className={btnIkon}
                          disabled={busy}
                          onClick={() => arsipkan(r)}
                          title="Arsipkan"
                          aria-label={`Arsipkan ${r.nama_produk}`}
                        >
                          <Archive className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          className={`${btnIkon} text-red-600 hover:bg-red-50 hover:text-red-700`}
                          disabled={busy}
                          onClick={() => hapus(r)}
                          title="Hapus permanen"
                          aria-label={`Hapus permanen ${r.nama_produk}`}
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {daftar.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {pesanKosong}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {form && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) tutupForm()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={form.id ? 'Ubah add-on' : 'Tambah add-on'}
            className="w-[min(480px,96vw)] overflow-hidden rounded-2xl bg-background shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
              <div>
                <h2 className="text-[17px] font-semibold text-foreground">
                  {form.id ? 'Ubah Add-on' : 'Tambah Add-on'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Cabang: {namaLokasi}</p>
              </div>
              <button
                type="button"
                onClick={tutupForm}
                disabled={busy}
                aria-label="Tutup"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-4">
              <div>
                <label htmlFor="addon-nama" className="block text-xs font-medium text-foreground">Nama Add-on</label>
                <input
                  id="addon-nama"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Contoh: Snack Box"
                  className={`${inputCls} mt-1.5`}
                />
                {arsipCocok && !tawaran && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Nama ini ada di arsip: {arsipCocok.nama_produk}. Memulihkan lebih aman daripada
                    membuat duplikat.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="addon-harga" className="block text-xs font-medium text-foreground">Harga Jual</label>
                  <input
                    id="addon-harga"
                    value={form.harga}
                    onChange={(e) => setForm({ ...form, harga: formatRibuan(e.target.value) })}
                    placeholder="13.000"
                    inputMode="numeric"
                    className={`${inputCls} mt-1.5 tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="addon-hpp" className="block text-xs font-medium text-foreground">HPP</label>
                  <input
                    id="addon-hpp"
                    value={form.hpp}
                    onChange={(e) => setForm({ ...form, hpp: formatRibuan(e.target.value) })}
                    placeholder="0"
                    inputMode="numeric"
                    className={`${inputCls} mt-1.5 tabular-nums`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="addon-deskripsi" className="block text-xs font-medium text-foreground">Deskripsi (opsional)</label>
                <textarea
                  id="addon-deskripsi"
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                  rows={2}
                  className={`${inputCls} mt-1.5 h-auto py-2`}
                />
              </div>
              {tawaran && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <p>
                    Nama ini sudah ada di arsip: <strong>{tawaran.nama}</strong>.
                  </p>
                  <button
                    type="button"
                    className={`${btnMarun} mt-2`}
                    disabled={busy}
                    onClick={pulihkanDariForm}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Pulihkan add-on arsip
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className={btnGhost} disabled={busy} onClick={tutupForm}>
                  Batal
                </button>
                <button type="button" className={btnMarun} disabled={busy || !form.nama.trim()} onClick={simpan}>
                  {busy ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
