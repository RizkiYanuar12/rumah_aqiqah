// Grafik garis pendapatan per periode (SVG, tanpa dependensi chart).
export default function GrafikPendapatan({
  data,
}: {
  data: { key: string; label: string; nilai: number }[]
}) {
  const W = 900
  const H = 220
  const PL = 52
  const PR = 16
  const PT = 16
  const PB = 28
  const maks = Math.max(...data.map((d) => d.nilai), 0)
  const langkah = maks > 0 ? Math.ceil(maks / 3 / 200000) * 200000 : 200000
  const atasan = langkah * 4
  const x = (i: number) => PL + (i / Math.max(1, data.length - 1)) * (W - PL - PR)
  const y = (v: number) => PT + (1 - v / atasan) * (H - PT - PB)
  const garis = [0, 1, 2, 3, 4].map((i) => ({ v: langkah * i, y: y(langkah * i) }))
  const polyline = data.map((d, i) => `${x(i)},${y(d.nilai)}`).join(' ')
  const area =
    `M ${x(0)},${y(0)} L ` +
    data.map((d, i) => `${x(i)},${y(d.nilai)}`).join(' L ') +
    ` L ${x(data.length - 1)},${y(0)} Z`
  const labelY = (v: number) => {
    const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
    const s = v >= 1000000 ? `${f(v / 1000000)} jt` : v >= 1000 ? `${f(v / 1000)} rb` : `${v}`
    return `Rp ${s}`
  }
  // Jangan render semua label tanggal (30 hari bertumpuk) — ambil sampel ~12 label.
  const langkahLabel = Math.max(1, Math.ceil(data.length / 12))

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Grafik tren pendapatan per periode"
    >
      <defs>
        <linearGradient id="areaMarun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {garis.map((g) => (
        <g key={g.v}>
          <line x1={PL} x2={W - PR} y1={g.y} y2={g.y} stroke="#e5e7eb" strokeWidth="1" />
          <text x={PL - 8} y={g.y + 4} textAnchor="end" fontSize="10" fill="#9ca3af">
            {labelY(g.v)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#areaMarun)" />
      <polyline
        points={polyline}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {data.map((d, i) =>
        i % langkahLabel === 0 || i === data.length - 1 ? (
          <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9ca3af">
            {d.label}
          </text>
        ) : null,
      )}
    </svg>
  )
}
