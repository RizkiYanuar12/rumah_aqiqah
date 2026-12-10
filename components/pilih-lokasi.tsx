'use client'

import { MapPin } from 'lucide-react'
import { useLokasiParam } from '@/lib/use-lokasi-param'

export type LokasiOpt = { id_lokasi: string; nama: string }

export default function PilihLokasi({
  lokasi,
  aktif,
  bolehSemua = false,
}: {
  lokasi: LokasiOpt[]
  aktif: string
  bolehSemua?: boolean
}) {
  const [, setLokasi] = useLokasiParam()
  return (
    <label className="inline-flex h-9 items-center gap-1.5 rounded-full border border-maroon/10 bg-muted/60 px-3 text-sm">
      <MapPin className="size-3.5 text-brand" aria-hidden />
      <select
        value={aktif}
        onChange={(e) => setLokasi(e.target.value)}
        aria-label="Pilih lokasi cabang"
        className="bg-transparent font-semibold text-maroon focus-visible:outline-none"
      >
        {bolehSemua && <option value="">Semua cabang</option>}
        {lokasi.map((l) => (
          <option key={l.id_lokasi} value={l.id_lokasi}>
            {l.nama}
          </option>
        ))}
      </select>
    </label>
  )
}
