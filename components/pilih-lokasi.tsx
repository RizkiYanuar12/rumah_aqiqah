'use client'

import { usePathname, useRouter } from 'next/navigation'

export type LokasiOpt = { id_lokasi: string; nama: string }

export default function PilihLokasi({ lokasi, aktif }: { lokasi: LokasiOpt[]; aktif: string }) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      Lokasi
      <select
        value={aktif}
        onChange={(e) => router.push(`${pathname}?lokasi=${encodeURIComponent(e.target.value)}`)}
        aria-label="Pilih lokasi cabang"
        className="h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] text-foreground focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
      >
        {lokasi.map((l) => (
          <option key={l.id_lokasi} value={l.id_lokasi}>
            {l.nama}
          </option>
        ))}
      </select>
    </label>
  )
}
