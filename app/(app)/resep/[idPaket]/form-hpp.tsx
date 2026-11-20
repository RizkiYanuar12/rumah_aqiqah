'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtNum, fmtRp } from '@/lib/utils/format'
import type { HppKomponenOpt, HppKomposisiRow } from '@/lib/hpp-types'

async function kirim(method: string, body: object): Promise<void> {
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
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-[#e8b10c] focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-[#c2185b] px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'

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
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('POST', { id_paket: idPaket, hpp_components_id: id, qty: Number(qty) })
      setId('')
      setQty('1')
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-2 border-t px-4 py-3">
      <select
        value={id}
        onChange={(e) => setId(e.target.value)}
        aria-label="Komponen HPP"
        className={`${inputCls} min-w-52 flex-1`}
      >
        <option value="">Pilih komponen…</option>
        {komponen.map((k) => (
          <option key={k.id} value={k.id}>
            {k.nama_komponen} · {k.kategori}
          </option>
        ))}
      </select>
      <input
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        placeholder="Qty / paket"
        inputMode="decimal"
        aria-label="Qty per paket"
        className={`${inputCls} w-28 shrink-0`}
      />
      <button type="button" disabled={busy || !id} onClick={simpan} className={`${btnMarun} shrink-0`}>
        Tambah
      </button>
      {err && <span className="basis-full text-sm text-red-600">{err}</span>}
    </div>
  )
}

function BarisHpp({
  idPaket,
  r,
  onDone,
}: {
  idPaket: string
  r: HppKomposisiRow
  onDone: () => void
}) {
  const [qty, setQty] = useState(String(r.qty))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('PATCH', { id_paket: idPaket, hpp_components_id: r.hpp_components_id, qty: Number(qty) })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const hapus = async () => {
    if (!confirm(`Hapus ${r.nama_komponen} dari komposisi HPP?`)) return
    setBusy(true)
    setErr('')
    try {
      await kirim('DELETE', { id_paket: idPaket, hpp_components_id: r.hpp_components_id })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setBusy(false)
    }
  }

  const subtotal = r.qty * r.hpp_satuan
  return (
    <tr className="border-b last:border-0 hover:bg-muted/50">
      <td className="px-4 py-2.5 font-medium">{r.nama_komponen}</td>
      <td className="px-4 py-2.5 text-sm text-muted-foreground">{r.kategori}</td>
      <td className="px-4 py-2.5 text-right">
        <input
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          inputMode="decimal"
          aria-label={`Qty ${r.nama_komponen}`}
          className={`${inputCls} w-24 text-right tabular-nums`}
        />
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">
        {r.hpp_satuan ? fmtRp(r.hpp_satuan) : <span className="text-amber-700">Belum diset</span>}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">{fmtRp(subtotal)}</td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button type="button" disabled={busy} onClick={simpan} className={btnGhost}>
            Simpan
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={hapus}
            className="inline-flex h-9 items-center rounded-lg border border-red-500 px-3 text-[15px] text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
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
  const [mulai, setMulai] = useState(tanggal)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const kategori = komponen.find((k) => k.id === id)?.kategori?.toUpperCase() ?? ''
  const butuhJual = kategori === 'ONGKIR' || kategori === 'DEKORASI'

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('PUT', {
        hpp_components_id: id,
        id_lokasi: idLokasi,
        hpp_satuan: Number(harga),
        harga_jual: butuhJual && hargaJual !== '' ? Number(hargaJual) : undefined,
        berlaku_mulai: mulai,
      })
      setHarga('')
      setHargaJual('')
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan harga')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`grid gap-2 border-t px-4 py-3 ${
        butuhJual
          ? 'sm:grid-cols-[minmax(0,1fr)_130px_130px_150px_auto]'
          : 'sm:grid-cols-[minmax(0,1fr)_140px_150px_auto]'
      }`}
    >
      <select
        value={id}
        onChange={(e) => setId(e.target.value)}
        aria-label="Komponen untuk harga"
        className={inputCls}
      >
        <option value="">Pilih komponen…</option>
        {komponen.map((k) => (
          <option key={k.id} value={k.id}>
            {k.nama_komponen}
          </option>
        ))}
      </select>
      <input
        value={harga}
        onChange={(e) => setHarga(e.target.value)}
        placeholder="Harga HPP"
        inputMode="numeric"
        aria-label="Harga HPP"
        className={`${inputCls} text-right tabular-nums`}
      />
      {butuhJual && (
        <input
          value={hargaJual}
          onChange={(e) => setHargaJual(e.target.value)}
          placeholder="Harga jual / unit"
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
      <button type="button" disabled={busy || !id || !harga} onClick={simpan} className={btnMarun}>
        Set harga
      </button>
      {err && <p className="text-sm text-red-600 sm:col-span-full">{err}</p>}
      <p className="text-xs text-muted-foreground sm:col-span-full">
        Harga berlaku untuk lokasi terpilih. Harga baru dipakai order pada tanggal tersebut; riwayat lama tetap.
        {butuhJual && ' Isi harga jual per unit untuk pendapatan ONGKIR/DEKORASI.'}
      </p>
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
}: {
  idPaket: string
  idLokasi: string
  hargaPaket: number
  komponen: HppKomponenOpt[]
  rows: HppKomposisiRow[]
  tanggal: string
}) {
  const router = useRouter()
  const segar = () => router.refresh()
  const dipakai = new Set(rows.map((r) => r.hpp_components_id))
  const tersedia = komponen.filter((k) => !dipakai.has(k.id))
  const total = rows.reduce((s, r) => s + r.qty * r.hpp_satuan, 0)
  const belumLengkap = rows.some((r) => !r.hpp_satuan)

  return (
    <Card className="py-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <div>
          <h2 className="text-lg font-semibold text-[#c2185b]">Komposisi HPP</h2>
          <p className="text-sm text-muted-foreground">
            Komponen biaya per paket untuk snapshot order. Qty bisa dioverride saat closing.
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] tracking-widest text-muted-foreground uppercase">Total HPP / paket</p>
          <p className="text-lg font-semibold text-[#4a0f30] tabular-nums">{fmtRp(total)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">Harga jual {fmtRp(hargaPaket)}</p>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {belumLengkap && (
          <p className="border-b bg-amber-50 px-4 py-2 text-sm text-amber-800">
            Sebagian komponen belum punya harga HPP untuk lokasi ini.
          </p>
        )}
        {total > hargaPaket && (
          <p className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">
            Total HPP melebihi harga jual paket.
          </p>
        )}
        {rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px] tabular-nums">
              <thead>
                <tr className="border-b text-[11px] tracking-widest text-muted-foreground uppercase">
                  <th className="px-4 py-3 font-medium">Komponen</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Qty / paket</th>
                  <th className="px-4 py-3 text-right font-medium">HPP satuan</th>
                  <th className="px-4 py-3 text-right font-medium">Subtotal</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <BarisHpp
                    key={r.hpp_components_id}
                    idPaket={idPaket}
                    r={r}
                    onDone={segar}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Belum ada komponen HPP — tambah baris pertama di bawah.
          </p>
        )}
        <FormTambah idPaket={idPaket} komponen={tersedia} onDone={segar} />
        <FormHarga komponen={komponen} tanggal={tanggal} idLokasi={idLokasi} onDone={segar} />
        <p className="border-t px-4 py-2 text-xs text-muted-foreground tabular-nums">
          {fmtNum(rows.length)} komponen
        </p>
      </CardContent>
    </Card>
  )
}
