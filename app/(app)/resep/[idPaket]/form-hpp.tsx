'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, ReceiptText, Trash2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtRp } from '@/lib/utils/format'
import { kategoriHargaPerUnit, type HppKomponenOpt, type HppKomposisiRow } from '@/lib/hpp-types'

export async function kirimHpp(method: string, body: object): Promise<void> {
  const res = await fetch('/api/hpp', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => null)
    throw new Error(j?.error ?? `Gagal (${res.status})`)
  }
}

const inputCls =
  'h-9 rounded-lg border border-input bg-background px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'
const btnBahaya =
  'inline-flex h-9 items-center rounded-lg border border-red-500 px-3 text-[15px] text-red-600 hover:bg-red-50 disabled:opacity-50'

const kategoriTone = (k: string) => {
  const kategori = k.toUpperCase()
  if (kategori.includes('HEWAN')) return 'bg-amber-100 text-amber-700'
  if (kategori.includes('MASAKAN')) return 'bg-violet-100 text-violet-700'
  if (kategori.includes('ONGKIR')) return 'bg-sky-100 text-sky-700'
  if (kategori.includes('DEKORASI')) return 'bg-pink-100 text-pink-700'
  if (kategori.includes('BIDAN')) return 'bg-emerald-100 text-emerald-700'
  return 'bg-muted text-muted-foreground'
}

function FormTambah({
  idPaket,
  komponen,
  onDone,
}: {
  idPaket: string
  komponen: HppKomponenOpt[]
  onDone: () => void
}) {
  const [id, setId] = useState('')
  const [qty, setQty] = useState('1')
  const [jenis, setJenis] = useState('')
  const [tipe, setTipe] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const kategori = komponen.find((k) => k.id === id)?.kategori?.toUpperCase() ?? ''
  const butuhJenis = kategori.includes('HEWAN')
  const butuhTipe = butuhJenis || kategori.includes('MASAKAN')

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirimHpp('POST', {
        id_paket: idPaket,
        hpp_components_id: id,
        qty: Number(qty),
        jenis: butuhJenis ? jenis : '',
        tipe: butuhTipe ? tipe : '',
      })
      setId('')
      setQty('1')
      setJenis('')
      setTipe('')
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="border-t px-5 py-4">
      <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
        Tambah komponen biaya baru:
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Pilih komponen biaya (Hewan, Bahan Masak, Komposisi, Distribusi).
      </p>
      <div className="mt-3 flex flex-wrap items-start gap-2">
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          aria-label="Komponen HPP"
          className={`${inputCls} min-w-56 flex-1`}
        >
          <option value="">Pilih komponen biaya…</option>
          {komponen.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama_komponen} · {k.kategori}
            </option>
          ))}
        </select>
        {butuhJenis && (
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value)}
            aria-label="Jenis hewan"
            className={inputCls}
          >
            <option value="">Jenis…</option>
            {['Betina', 'Jantan'].map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        )}
        {butuhTipe && (
          <select
            value={tipe}
            onChange={(e) => setTipe(e.target.value)}
            aria-label="Tipe komponen"
            className={inputCls}
          >
            <option value="">Tipe…</option>
            {['A', 'B', 'C', 'D', 'E'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
        <input
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Qty / paket"
          inputMode="decimal"
          aria-label="Qty per paket"
          className={`${inputCls} w-24 shrink-0 text-right tabular-nums`}
        />
        <button
          type="button"
          disabled={busy || !id || (butuhJenis && !jenis) || (butuhTipe && !tipe)}
          onClick={simpan}
          className={btnMarun}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Tambah
        </button>
        {err && <span className="basis-full text-sm text-red-600">{err}</span>}
      </div>
    </div>
  )
}

function BarisHpp({
  idPaket,
  r,
  qty,
  onQty,
  onDone,
}: {
  idPaket: string
  r: HppKomposisiRow
  qty: string
  onQty: (id: string, nilai: string) => void
  onDone: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const simpan = async () => {
    if (!(Number(qty) > 0)) {
      setErr('Qty harus lebih dari 0')
      return
    }
    setBusy(true)
    setErr('')
    try {
      await kirimHpp('PATCH', {
        id: r.id,
        id_paket: idPaket,
        hpp_components_id: r.hpp_components_id,
        qty: Number(qty),
      })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const hapus = async () => {
    const varian = [r.jenis, r.tipe].filter(Boolean).join(' ')
    if (!confirm(`Hapus ${r.nama_komponen}${varian ? ` ${varian}` : ''} dari komposisi HPP?`)) return
    setBusy(true)
    setErr('')
    try {
      await kirimHpp('DELETE', { id: r.id, id_paket: idPaket, hpp_components_id: r.hpp_components_id })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setBusy(false)
    }
  }

  const subtotal = (Number(qty) || 0) * r.hpp_satuan
  return (
    <tr className="border-b last:border-0 hover:bg-muted/20">
      <td className="px-4 py-3">
        <p className="font-medium">{r.nama_komponen}</p>
        {(r.jenis || r.tipe) && (
          <p className="text-xs text-muted-foreground">
            {r.kategori.toUpperCase().includes('MASAKAN')
              ? `Masak ${r.tipe}`.trim()
              : [r.jenis, r.tipe].filter(Boolean).join(' · ')}
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${kategoriTone(r.kategori)}`}
        >
          {r.kategori}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <input
          value={qty}
          onChange={(e) => onQty(r.id, e.target.value)}
          inputMode="decimal"
          aria-label={`Qty ${r.nama_komponen}`}
          className={`${inputCls} w-20 text-right tabular-nums`}
        />
      </td>
      <td className="px-4 py-3 text-right tabular-nums">
        {r.hpp_satuan ? (
          <>
            {fmtRp(r.hpp_satuan)}
            {r.belum_berlaku && (
              <span className="mt-0.5 block text-[11px] font-medium text-amber-700">
                Belum berlaku{r.berlaku_mulai ? ` (mulai ${r.berlaku_mulai})` : ''}
              </span>
            )}
          </>
        ) : (
          <span className="text-amber-700">Belum diset</span>
        )}
      </td>
      <td className="px-4 py-3 text-right font-medium tabular-nums">{fmtRp(subtotal)}</td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <button type="button" disabled={busy} onClick={simpan} className={btnGhost}>
            Simpan
          </button>
          <button type="button" disabled={busy} onClick={hapus} className={btnBahaya}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Hapus
          </button>
        </div>
        {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
      </td>
    </tr>
  )
}

function FormHarga({
  komponen,
  tanggal,
  idLokasi,
  onDone,
}: {
  komponen: HppKomponenOpt[]
  tanggal: string
  idLokasi: string
  onDone: () => void
}) {
  const [id, setId] = useState('')
  const [harga, setHarga] = useState('')
  const [hargaJual, setHargaJual] = useState('')
  const [jenis, setJenis] = useState('')
  const [tipe, setTipe] = useState('')
  const [mulai, setMulai] = useState(tanggal)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const kategori = komponen.find((k) => k.id === id)?.kategori?.toUpperCase() ?? ''
  const butuhJual = kategoriHargaPerUnit(kategori)
  const butuhTipe = kategori === 'HEWAN' || kategori === 'MASAKAN'
  const butuhJenis = kategori === 'HEWAN'

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirimHpp('PUT', {
        hpp_components_id: id,
        jenis: butuhJenis ? jenis : '',
        tipe: butuhTipe ? tipe : '',
        id_lokasi: idLokasi,
        hpp_satuan: Number(harga),
        harga_jual: butuhJual && hargaJual !== '' ? Number(hargaJual) : undefined,
        berlaku_mulai: mulai,
      })
      setHarga('')
      setHargaJual('')
      setJenis('')
      setTipe('')
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan harga')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="border-t px-5 py-4">
      <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
        Penetapan / override nilai HPP satuan cabang
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Harga komponen di cabang berlaku mulai tanggal dipilih; periode lama tetap tersimpan sebagai
        riwayat.
      </p>
      <div
        className={`mt-3 grid gap-2 ${
          butuhJual
            ? 'sm:grid-cols-[minmax(0,1fr)_140px_140px_150px_auto]'
            : 'sm:grid-cols-[minmax(0,1fr)_150px_150px_auto]'
        }`}
      >
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          aria-label="Komponen untuk harga"
          className={inputCls}
        >
          <option value="">Pilih komponen target…</option>
          {komponen.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama_komponen}
            </option>
          ))}
        </select>
        {butuhJenis && (
          <input
            value={jenis}
            onChange={(e) => setJenis(e.target.value)}
            placeholder="Betina / Jantan"
            aria-label="Jenis hewan"
            className={inputCls}
          />
        )}
        {butuhTipe && (
          <input
            value={tipe}
            onChange={(e) => setTipe(e.target.value)}
            placeholder="Tipe A–E"
            aria-label="Tipe komponen"
            className={inputCls}
          />
        )}
        <input
          value={harga}
          onChange={(e) => setHarga(e.target.value)}
          placeholder="Rp Harga HPP baru"
          inputMode="numeric"
          aria-label="Harga HPP"
          className={`${inputCls} text-right tabular-nums`}
        />
        {butuhJual && (
          <input
            value={hargaJual}
            onChange={(e) => setHargaJual(e.target.value)}
            placeholder="Rp Harga jual / unit"
            inputMode="numeric"
            aria-label="Harga jual"
            className={`${inputCls} text-right tabular-nums`}
          />
        )}
        <input
          type="date"
          value={mulai}
          onChange={(e) => setMulai(e.target.value)}
          aria-label="Berlaku mulai"
          className={inputCls}
        />
        <button
          type="button"
          disabled={busy || !id || !harga || (butuhJenis && !jenis) || (butuhTipe && !tipe)}
          onClick={simpan}
          className="inline-flex h-9 items-center rounded-lg bg-slate-800 px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          Set Harga
        </button>
        {err && <p className="text-sm text-red-600 sm:col-span-full">{err}</p>}
      </div>
    </div>
  )
}

export default function FormHpp({
  idPaket,
  idLokasi,
  hargaPaket,
  komponen,
  rows,
  tanggal,
  qty,
  onQty,
}: {
  idPaket: string
  idLokasi: string
  hargaPaket: number
  komponen: HppKomponenOpt[]
  rows: HppKomposisiRow[]
  tanggal: string
  qty: Record<string, string>
  onQty: (id: string, nilai: string) => void
}) {
  const router = useRouter()
  const segar = () => router.refresh()
  // HEWAN/MASAKAN tetap ditawarkan agar varian kedua (A lalu B) bisa ditambah.
  const tersedia = komponen.filter((k) => {
    const kat = k.kategori.toUpperCase()
    return kat.includes('HEWAN') || kat.includes('MASAKAN') || !rows.some((r) => r.hpp_components_id === k.id)
  })
  const total = rows.reduce(
    (s, r) => s + (Number(qty[r.id]) || 0) * r.hpp_satuan,
    0,
  )
  const belumLengkap = rows.some((r) => !r.hpp_satuan)

  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
              <ReceiptText className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Komposisi HPP (Harga Pokok Penjualan)</h2>
              <p className="text-sm text-muted-foreground">
                Komponen biaya dasar per paket untuk snapshot order. Qty dapat didiskusikan saat
                closing.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-right">
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                Total HPP / paket
              </p>
              <p className="text-xl font-bold text-brand tabular-nums">{fmtRp(total)}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                Harga jual
              </p>
              <p className="text-lg font-semibold tabular-nums">{fmtRp(hargaPaket)}</p>
            </div>
          </div>
        </div>

        {belumLengkap && (
          <p className="mt-3 border-y bg-amber-50 px-5 py-2 text-sm text-amber-800">
            Sebagian komponen belum punya harga HPP untuk lokasi ini.
          </p>
        )}
        {total > hargaPaket && (
          <p className="mt-3 border-y bg-red-50 px-5 py-2 text-sm text-red-700">
            Total HPP melebihi harga jual paket.
          </p>
        )}

        {rows.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[15px] tabular-nums">
              <thead>
                <tr className="border-y bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                  <th className="px-4 py-3 font-medium">Komponen</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Qty / paket</th>
                  <th className="px-4 py-3 text-right font-medium">HPP satuan</th>
                  <th className="px-4 py-3 text-right font-medium">Subtotal</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <BarisHpp
                    key={r.id}
                    idPaket={idPaket}
                    r={r}
                    qty={qty[r.id] ?? String(r.qty)}
                    onQty={onQty}
                    onDone={segar}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 px-4 py-8 text-center text-sm text-muted-foreground">
            Belum ada komponen HPP — tambah baris pertama di bawah.
          </p>
        )}

        <FormTambah idPaket={idPaket} komponen={tersedia} onDone={segar} />
        <FormHarga komponen={komponen} tanggal={tanggal} idLokasi={idLokasi} onDone={segar} />
      </CardContent>
    </Card>
  )
}
