'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { fmtNum } from '@/lib/utils/format'
import type { ResepPaket, ResepRow } from '../daftar-resep'
import CariBahan from '../_components/cari-bahan'

async function kirim(method: string, body: object): Promise<void> {
  const res = await fetch('/api/resep', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => null)
    throw new Error(j?.error ?? `Gagal (${res.status})`)
  }
}

function FormTambah({ idPaket, onDone }: { idPaket: string; onDone: () => void }) {
  return (
    <div className="border-t px-4 py-3">
      <CariBahan
        onTambah={async (sku) => {
          await kirim('POST', { id_paket: idPaket, sku })
          onDone()
        }}
      />
    </div>
  )
}

const LABEL_BASIS: Record<string, string> = { PORSI: 'Per porsi', ANAK: 'Per anak', PAKET: 'Per paket' }

function BarisResep({
  idPaket,
  r,
  onDone,
}: {
  idPaket: string
  r: ResepRow
  onDone: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const hapus = async () => {
    if (!confirm(`Hapus ${r.sku} dari resep?`)) return
    setBusy(true)
    setErr('')
    try {
      await kirim('DELETE', { id_paket: idPaket, sku: r.sku })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setBusy(false)
    }
  }

  return (
    <tr className="border-b last:border-0 hover:bg-muted/50">
      <td className="px-4 py-2.5 text-sm text-muted-foreground break-all">{r.sku}</td>
      <td className="px-4 py-2.5 font-medium">{r.nama_barang}</td>
      <td className="px-4 py-2.5 text-muted-foreground">{LABEL_BASIS[r.basis] ?? 'Per porsi'}</td>
      <td className="px-4 py-2.5 text-muted-foreground">{r.satuan ?? '—'}</td>
      <td className="px-4 py-2.5 text-right">{fmtNum(r.stock)}</td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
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

export default function FormResep({ group }: { group: ResepPaket }) {
  const router = useRouter()
  const segar = () => router.refresh()

  return (
    <Card className="py-0">
      <CardContent className="p-0">
        {group.rows.length > 0 ? (
          <div className="overflow-x-auto">
              <table className="w-full text-left text-[15px] tabular-nums">
                <thead>
                  <tr className="border-b text-[11px] tracking-widest text-muted-foreground uppercase">
                    <th className="px-4 py-3 font-medium">SKU</th>
                    <th className="px-4 py-3 font-medium">Nama</th>
                    <th className="px-4 py-3 font-medium">Keluar per</th>
                    <th className="px-4 py-3 font-medium">Satuan</th>
                    <th className="px-4 py-3 text-right font-medium">Stock lokasi</th>
                    <th className="px-4 py-3 font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((r) => (
                    <BarisResep
                      key={r.sku}
                      idPaket={group.id_paket}
                      r={r}
                      onDone={segar}
                    />
                  ))}
                </tbody>
              </table>
          </div>
        ) : (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Belum ada bahan — tambah baris pertama di bawah.
          </p>
        )}
        <FormTambah idPaket={group.id_paket} onDone={segar} />
      </CardContent>
    </Card>
  )
}
