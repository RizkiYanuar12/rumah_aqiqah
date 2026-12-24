'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Search, UserRound, X } from 'lucide-react'
import type { AgentMaster } from '@/lib/agent-master'

type Form = { id?: string; nama: string; email: string; privileges: string }
const PERAN_CLOSER = ['Agen', 'Mitra', 'Branch Head', 'Operational Officer']
const field = 'h-10 w-full rounded-lg border border-input bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const button = 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50'

export default function DaftarCloser({ rows, namaLokasi }: { rows: AgentMaster[]; namaLokasi: string }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const filtered = useMemo(() => rows.filter(r => showArchived || r.is_active)
    .filter(r => `${r.nama} ${r.email ?? ''} ${r.privileges}`.toLowerCase().includes(query.trim().toLowerCase())), [rows, query, showArchived])
  async function save(payload: unknown) {
    const res = await fetch('/api/agent-master', { method: form?.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form?.id ? { id: form.id, ...payload as object } : payload) })
    const json = await res.json().catch(() => null)
    if (!res.ok) throw new Error(json?.error ?? 'Gagal menyimpan closer')
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true); setError('')
    try { await fn(); router.refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Terjadi kesalahan') } finally { setBusy(false) }
  }
  function submit() {
    if (!form) return
    void run(async () => { await save({ nama: form.nama, email: form.email || null, privileges: form.privileges }); setForm(null) })
  }
  function toggle(row: AgentMaster) {
    const action = row.is_active ? 'Nonaktifkan' : 'Aktifkan'
    if (!window.confirm(`${action} closer “${row.nama}”? ${row.is_active ? 'Closer tidak muncul lagi di pilihan closing baru; riwayat order tetap tersimpan.' : ''}`)) return
    void run(async () => {
      const res = await fetch('/api/agent-master', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, nama: row.nama, email: row.email, privileges: row.privileges, is_active: !row.is_active }) })
      const json = await res.json().catch(() => null); if (!res.ok) throw new Error(json?.error ?? 'Gagal memperbarui closer')
    })
  }

  return <main className="mx-auto w-full max-w-6xl space-y-5 rounded-2xl border border-indigo-200/80 bg-[#f8f9fe] p-5 sm:p-6">
    <header>
      <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Transaksi &amp; Order · {namaLokasi}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3"><h1 className="font-heading text-3xl font-semibold text-foreground">Data Closer</h1><button className={button} disabled={busy} onClick={() => setForm({ nama: '', email: '', privileges: 'Agen' })}><Plus className="h-4 w-4" /> Tambah Closer</button></div>
      <p className="mt-2 text-sm text-muted-foreground">Kelola daftar closer cabang. Menonaktifkan closer menyembunyikannya dari closing baru dan mempertahankan riwayat order.</p>
    </header>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3">
      <div className="relative min-w-56 flex-1"><Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input className={`${field} pl-9`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari nama, email, atau peran..." aria-label="Cari closer" /></div>
      <label className="flex items-center gap-2 px-2 text-sm text-muted-foreground"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Tampilkan nonaktif</label><span className="text-xs text-muted-foreground">{filtered.length} closer</span>
    </section>
    <section className="overflow-hidden rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Nama</th><th className="px-4 py-3">Peran</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Aksi</th></tr></thead><tbody className="divide-y">
      {filtered.map(r => <tr key={r.id} className={!r.is_active ? 'bg-slate-50 text-muted-foreground' : ''}><td className="px-4 py-3 font-semibold">{r.nama}</td><td className="px-4 py-3"><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{r.privileges}</span></td><td className="px-4 py-3">{r.email || '—'}</td><td className="px-4 py-3">{r.is_active ? 'Aktif' : 'Nonaktif'}</td><td className="px-4 py-3"><div className="flex justify-end gap-2"><button className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs hover:bg-slate-50 disabled:opacity-50" disabled={busy} onClick={() => setForm({ id: r.id, nama: r.nama, email: r.email ?? '', privileges: r.privileges })}><Pencil className="h-3.5 w-3.5" /> Ubah</button><button className="inline-flex h-8 items-center rounded-md border px-2.5 text-xs hover:bg-slate-50 disabled:opacity-50" disabled={busy} onClick={() => toggle(r)}>{r.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button></div></td></tr>)}
      {!filtered.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Tidak ada closer yang cocok.</td></tr>}
    </tbody></table></section>
    {form && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={e => { if (e.target === e.currentTarget && !busy) setForm(null) }}><section role="dialog" aria-modal="true" aria-label={form.id ? 'Ubah closer' : 'Tambah closer'} className="w-[min(460px,96vw)] rounded-2xl bg-white shadow-2xl"><header className="flex items-center justify-between border-b px-5 py-4"><div><h2 className="font-semibold">{form.id ? 'Ubah Closer' : 'Tambah Closer'}</h2><p className="mt-1 text-xs text-muted-foreground">Cabang: {namaLokasi}</p></div><button className="rounded p-1 hover:bg-slate-100" aria-label="Tutup" onClick={() => setForm(null)} disabled={busy}><X className="h-4 w-4" /></button></header><div className="space-y-3 p-5"><label className="block text-xs font-medium">Nama closer<input className={`${field} mt-1`} value={form.nama} onChange={e => setForm({ ...form, nama: e.target.value })} autoFocus /></label><label className="block text-xs font-medium">Peran<select className={`${field} mt-1`} value={form.privileges} onChange={e => setForm({ ...form, privileges: e.target.value })}>{PERAN_CLOSER.map(p => <option key={p}>{p}</option>)}</select></label><label className="block text-xs font-medium">Email (opsional)<input className={`${field} mt-1`} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><p className="text-xs text-muted-foreground">Cabang mengikuti akun Anda dan tidak dapat diubah dari halaman ini.</p><div className="flex justify-end gap-2 pt-2"><button className="inline-flex h-9 items-center rounded-lg border px-4 text-sm" onClick={() => setForm(null)} disabled={busy}>Batal</button><button className={button} onClick={submit} disabled={busy || !form.nama.trim()}><UserRound className="h-4 w-4" />{busy ? 'Menyimpan…' : 'Simpan'}</button></div></div></section></div>}
  </main>
}
