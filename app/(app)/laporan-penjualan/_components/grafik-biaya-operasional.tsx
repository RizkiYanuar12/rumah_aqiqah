import { fmtRp } from '@/lib/utils/format'

const WARNA = [
  'var(--brand)',
  '#f59e0b',
  '#10b981',
  '#38bdf8',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
  '#f97316',
]

export default function GrafikBiayaOperasional({
  data,
}: {
  data: { nama: string; nilai: number }[]
}) {
  const total = data.reduce((s, d) => s + d.nilai, 0)
  if (total <= 0) {
    return (
      <div className="flex min-h-52 items-center justify-center text-center text-sm text-muted-foreground">
        Belum ada pengeluaran operasional pada periode ini.
      </div>
    )
  }

  const R = 72
  const C = 2 * Math.PI * R
  const segmen = data.map((d, i) => {
    const porsi = d.nilai / total
    const offset = data.slice(0, i).reduce((s, x) => s + x.nilai, 0) / total
    return { ...d, porsi, offset, warna: WARNA[i % WARNA.length] }
  })
  const utama = segmen[0]

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-48 shrink-0">
        <svg viewBox="0 0 200 200" className="block size-full" role="img" aria-label="Komposisi biaya operasional">
          <title>Komposisi biaya operasional per akun COA</title>
          <circle cx="100" cy="100" r={R} fill="none" stroke="#f3f4f6" strokeWidth="28" />
          {segmen.map((s) => (
            <circle
              key={s.nama}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke={s.warna}
              strokeWidth="28"
              strokeDasharray={`${s.porsi * C} ${C}`}
              strokeDashoffset={-s.offset * C}
              transform="rotate(-90 100 100)"
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold text-maroon tabular-nums">
            {Math.round(utama.porsi * 100)}%
          </span>
          <span className="max-w-24 truncate text-xs text-muted-foreground">{utama.nama}</span>
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-2.5">
        {segmen.map((s) => (
          <li key={s.nama} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.warna }} />
            <span className="min-w-0 flex-1 truncate">{s.nama}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {Math.round(s.porsi * 100)}%
            </span>
            <span className="shrink-0 font-medium tabular-nums">{fmtRp(s.nilai)}</span>
          </li>
        ))}
        <li className="flex items-center justify-between border-t pt-2.5 text-sm">
          <span className="font-medium">Total</span>
          <span className="font-semibold text-maroon tabular-nums">{fmtRp(total)}</span>
        </li>
      </ul>
    </div>
  )
}
