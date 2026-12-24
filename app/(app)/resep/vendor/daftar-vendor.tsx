'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Search, Shield, Trash2, Users, X } from 'lucide-react'
import type { VendorMasterRow } from '@/lib/vendor'

const inputCls =
  'h-9 w-full rounded-lg border border-input bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-white px-3 text-sm hover:bg-muted disabled:opacity-50'
const btnIkon =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50'

type PrivilegeOpt = { kode: string; nama: string; is_khusus: boolean }
type FormState = { id?: number; nama: string; email: string; privileges: string[] }

const PRIORITAS_PRIVILEGE = ['HEWAN', 'SNACK', 'BIDAN', 'MASAK', 'DEKORASI', 'PENGANTARAN', 'FOTOGRAFER']

const BADGE_PRIVILEGE: Record<string, string> = {
  HEWAN: 'bg-emerald-50 text-emerald-700',
  SNACK: 'bg-amber-50 text-amber-700',
  BIDAN: 'bg-indigo-50 text-indigo-600',
  MASAK: 'bg-violet-50 text-violet-700',
  DEKORASI: 'bg-rose-50 text-rose-700',
  PENGANTARAN: 'bg-sky-50 text-sky-700',
  FOTOGRAFER: 'bg-teal-50 text-teal-700',
}

const labelPrivilege = (kode: string) => kode.charAt(0) + kode.slice(1).toLowerCase()

async function kirim(url: string, method: string, body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const hasil = await res.json().catch(() => null)
  if (!res.ok) throw new Error(hasil?.error ?? 'Gagal menyimpan vendor')
}

export default function DaftarVendor({
  rows,
  privileges,
  namaLokasi,
}: {
  rows: VendorMasterRow[]
  privileges: PrivilegeOpt[]
  namaLokasi: string
}) {
  const router = useRouter()
  const [cari, setCari] = useState('')
  const [privilegeFilter, setPrivilegeFilter] = useState('')
  const [form, setForm] = useState<FormState | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const urutanPrivilege = useMemo(() => {
    const peta = new Map(privileges.map((p) => [p.kode, p]))
    const utama = PRIORITAS_PRIVILEGE.map((k) => peta.get(k)).filter((p): p is PrivilegeOpt => Boolean(p))
    const sisa = privileges.filter((p) => !PRIORITAS_PRIVILEGE.includes(p.kode))
    return [...utama, ...sisa]
  }, [privileges])

  const daftar = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return rows
      .filter((r) => !privilegeFilter || (r.privileges ?? []).includes(privilegeFilter))
      .filter((r) => !q || `${r.nama} ${r.email ?? ''}`.toLowerCase().includes(q))
  }, [rows, cari, privilegeFilter])

  const jalankan = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await fn()
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Terjadi kesalahan')
    } finally {
      setBusy(false)
    }
  }

  const simpan = () => {
    if (!form) return
    void jalankan(async () => {
      const payload = {
        nama: form.nama,
        email: form.email || null,
        privileges: form.privileges,
      }
      if (form.id) await kirim('/api/vendor/master', 'PATCH', { id: form.id, ...payload })
      else await kirim('/api/vendor/master', 'POST', payload)
      setForm(null)
    })
  }

  const hapus = (r: VendorMasterRow) => {
    const yakin = window.confirm(
      `Hapus permanen vendor "${r.nama}"? Master vendor tidak bisa dipulihkan, tetapi riwayat PO tetap menyimpan nama vendor ini.`,
    )
    if (!yakin) return
    void jalankan(() => kirim('/api/vendor/master', 'DELETE', { id: r.id }))
  }

  const togglePrivilege = (kode: string) => {
    if (!form) return
    setForm({
      ...form,
      privileges: form.privileges.includes(kode)
        ? form.privileges.filter((p) => p !== kode)
        : [...form.privileges, kode],
    })
  }

  return (
    <div className="w-full space-y-5 rounded-2xl border border-indigo-200/80 bg-[#f8f9fe] p-5 sm:p-6">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep · {namaLokasi}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-foreground">Data Vendor</h1>
          <button
            type="button"
            className={btnMarun}
            disabled={busy}
            onClick={() => setForm({ nama: '', email: '', privileges: [] })}
          >
            <Plus className="h-4 w-4" /> Tambah Vendor
          </button>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Master vendor cabang ini beserta privilege PO. Vendor terhapus tetap tersimpan namanya di riwayat PO.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-start justify-between gap-3 rounded-xl border bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Total Vendor</p>
            <p className="mt-1.5 text-2xl leading-none font-semibold tabular-nums text-foreground">{rows.length}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Terdaftar di cabang {namaLokasi}</p>
          </div>
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-brand">
            <Users className="h-4 w-4" />
          </span>
        </div>
        <div className="flex items-start justify-between gap-3 rounded-xl border bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Privilege Tersedia</p>
            <p className="mt-1.5 text-2xl leading-none font-semibold tabular-nums text-foreground">{privileges.length}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">Dikelola dari lookup privilege vendor</p>
          </div>
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
            <Shield className="h-4 w-4" />
          </span>
        </div>
      </div>

      {err && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5">
        <div className="relative w-full sm:w-[270px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama atau email vendor..."
            aria-label="Cari vendor"
            className={`${inputCls} pl-9`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPrivilegeFilter('')}
            aria-pressed={!privilegeFilter}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              !privilegeFilter
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua
          </button>
          {urutanPrivilege.map((p) => (
            <button
              key={p.kode}
              type="button"
              onClick={() => setPrivilegeFilter(privilegeFilter === p.kode ? '' : p.kode)}
              aria-pressed={privilegeFilter === p.kode}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                privilegeFilter === p.kode
                  ? 'bg-brand text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {labelPrivilege(p.kode)}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-muted-foreground">{daftar.length} vendor</span>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50/80 text-[10px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3.5">Nama Vendor</th>
              <th className="px-4 py-3.5">Email</th>
              <th className="px-4 py-3.5">Privilege PO</th>
              <th className="px-4 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {daftar.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3.5 font-semibold text-foreground">{r.nama}</td>
                <td className="px-4 py-3.5 text-muted-foreground">{r.email ?? '—'}</td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {(r.privileges ?? []).map((p) => (
                      <span
                        key={p}
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                          BADGE_PRIVILEGE[p] ?? 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      className={btnIkon}
                      disabled={busy}
                      title="Ubah vendor"
                      aria-label={`Ubah ${r.nama}`}
                      onClick={() =>
                        setForm({
                          id: r.id,
                          nama: r.nama,
                          email: r.email ?? '',
                          privileges: [...(r.privileges ?? [])],
                        })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className={`${btnIkon} hover:bg-red-50 hover:text-red-600`}
                      disabled={busy}
                      title="Hapus permanen"
                      aria-label={`Hapus ${r.nama}`}
                      onClick={() => hapus(r)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {daftar.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  {cari.trim() || privilegeFilter
                    ? 'Tidak ada vendor yang cocok dengan filter.'
                    : 'Belum ada vendor di cabang ini.'}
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
            if (e.target === e.currentTarget && !busy) setForm(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={form.id ? 'Ubah vendor' : 'Tambah vendor'}
            className="w-[min(480px,96vw)] overflow-hidden rounded-2xl bg-background shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
              <div>
                <h2 className="text-[17px] font-semibold text-foreground">
                  {form.id ? 'Ubah Vendor' : 'Tambah Vendor'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Cabang: {namaLokasi}</p>
              </div>
              <button
                type="button"
                onClick={() => setForm(null)}
                disabled={busy}
                aria-label="Tutup"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-4">
              <div>
                <label htmlFor="vendor-nama" className="block text-xs font-medium text-foreground">Nama Vendor</label>
                <input
                  id="vendor-nama"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Contoh: Farm Agrosurya"
                  className={`${inputCls} mt-1.5`}
                />
              </div>
              <div>
                <label htmlFor="vendor-email" className="block text-xs font-medium text-foreground">Email (opsional)</label>
                <input
                  id="vendor-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="vendor@email.com"
                  className={`${inputCls} mt-1.5`}
                />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground">Privilege PO</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {urutanPrivilege.map((p) => (
                    <label
                      key={p.kode}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        form.privileges.includes(p.kode)
                          ? 'border-brand bg-brand/10 text-maroon'
                          : 'border-input text-muted-foreground'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.privileges.includes(p.kode)}
                        onChange={() => togglePrivilege(p.kode)}
                        className="h-3.5 w-3.5 rounded border-input"
                      />
                      {p.nama}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className={btnGhost} disabled={busy} onClick={() => setForm(null)}>
                  Batal
                </button>
                <button
                  type="button"
                  className={btnMarun}
                  disabled={busy || !form.nama.trim() || !form.privileges.length}
                  onClick={simpan}
                >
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
