'use client'

import { useState } from 'react'
import { fmtRp } from '@/lib/utils/format'
import type { ArusKasBucket } from '@/lib/laporan'

// Grafik batang per periode (SVG, tanpa dependensi chart): bar naik/turun + garis bersih.
export default function GrafikArusKas({
  data,
  labelMasuk = 'Kas masuk',
  labelKeluar = 'Kas keluar',
  labelBersih = 'Bersih',
  warnaKeluar = 'var(--brand)',
  ariaLabel = 'Grafik arus kas: kas masuk, kas keluar, dan perpindahan bersih',
  judul = 'Arus kas per periode: kas masuk, kas keluar, dan selisih bersih',
}: {
  data: ArusKasBucket[]
  labelMasuk?: string
  labelKeluar?: string
  labelBersih?: string
  warnaKeluar?: string
  ariaLabel?: string
  judul?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 1200
  const H = 240
  const PL = 68
  const PR = 18
  const PT = 18
  const PB = 30
  const maks = Math.max(0, ...data.map((d) => Math.max(d.masuk, d.keluar, d.bersih)))
  const min = Math.min(0, ...data.map((d) => Math.min(d.bersih, -d.keluar)))
  // Langkah sumbu dari nilai bulat; label jadi bersih dan tidak ada label ganda.
  const NICE = [50000, 100000, 200000, 250000, 500000, 1000000, 2000000, 5000000, 10000000, 25000000, 50000000, 100000000]
  const span = Math.max(maks - min, 1)
  const langkah = NICE.find((s) => s * 5 >= span) ?? NICE[NICE.length - 1]
  let atas = Math.ceil(maks / langkah) * langkah
  const bawah = Math.floor(min / langkah) * langkah
  if (atas === bawah) atas = langkah * 5
  const y = (v: number) => PT + ((atas - v) / (atas - bawah)) * (H - PT - PB)
  const band = (W - PL - PR) / Math.max(1, data.length)
  const x = (i: number) => PL + band * (i + 0.5)
  const barW = Math.min(44, Math.max(3, band * 0.5))
  const garis: number[] = []
  for (let v = bawah; v <= atas; v += langkah) garis.push(v)

  const labelY = (v: number) => {
    const a = Math.abs(v)
    const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
    const s = a >= 1000000 ? `${f(a / 1000000)} jt` : a >= 1000 ? `${f(a / 1000)} rb` : `${a}`
    return `${v < 0 ? '-' : ''}Rp ${s}`
  }
  // Jangan render semua label tanggal (30 hari bertumpuk) — ambil sampel ~12 label.
  const langkahLabel = Math.max(1, Math.ceil(data.length / 12))
  const y0 = y(0)

  const hd = hover != null ? data[hover] : null
  const hx = hover != null ? x(hover) : 0
  const hy = hd ? y(hd.masuk) : 0
  const leftPct = Math.min(88, Math.max(12, (hx / W) * 100))
  const topPct = Math.max(4, (hy / H) * 100 - 2)

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
      >
        <title>{judul}</title>
        {garis.map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#9ca3af">
              {labelY(v)}
            </text>
          </g>
        ))}
        <line x1={PL} x2={W - PR} y1={y0} y2={y0} stroke="#6b7280" strokeDasharray="4 4" strokeWidth="1" />
        {data.map((d, i) => (
          <g key={d.key}>
            <rect
              x={x(i) - barW / 2}
              y={y(d.masuk)}
              width={barW}
              height={Math.max(0, y0 - y(d.masuk))}
              fill="#10b981"
              rx="1.5"
            />
            <rect
              x={x(i) - barW / 2}
              y={y0}
              width={barW}
              height={Math.max(0, y(-d.keluar) - y0)}
              fill={warnaKeluar}
              rx="1.5"
            />
          </g>
        ))}
        {hover != null && (
          <line x1={hx} x2={hx} y1={PT} y2={H - PB} stroke="#9ca3af" strokeDasharray="3 3" strokeWidth="1" />
        )}
        <polyline
          points={data.map((d, i) => `${x(i)},${y(d.bersih)}`).join(' ')}
          fill="none"
          stroke="var(--emas)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {data.map((d, i) => (
          <circle
            key={`titik-${d.key}`}
            cx={x(i)}
            cy={y(d.bersih)}
            r={hover === i ? 4 : 2.5}
            fill="var(--emas)"
            stroke="#fff"
            strokeWidth="1.5"
          />
        ))}
        {hd && hover != null && (
          <g>
            <circle cx={x(hover)} cy={y(hd.masuk)} r="4" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
            <circle cx={x(hover)} cy={y(-hd.keluar)} r="4" fill={warnaKeluar} stroke="#fff" strokeWidth="1.5" />
          </g>
        )}
        {data.map((d, i) =>
          i % langkahLabel === 0 || i === data.length - 1 ? (
            <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9ca3af">
              {d.label}
            </text>
          ) : null,
        )}
        {data.map((d, i) => (
          <rect
            key={`hover-${d.key}`}
            x={PL + band * i}
            y={PT}
            width={band}
            height={H - PT - PB}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>

      {hd && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-zinc-800/95 px-3 py-2 text-left text-xs text-white shadow-lg"
          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
        >
          <p className="mb-1 font-semibold">{hd.judul}</p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-emerald-400" /> {labelMasuk} · {fmtRp(hd.masuk)}
          </p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm" style={{ background: warnaKeluar }} /> {labelKeluar} · {fmtRp(hd.keluar)}
          </p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: 'var(--emas)' }} /> {labelBersih} · {fmtRp(hd.bersih)}
          </p>
        </div>
      )}
    </div>
  )
}
