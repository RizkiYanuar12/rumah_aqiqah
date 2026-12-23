'use client'

export const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
export const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
export const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'
export const btnIkon =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-input hover:bg-muted disabled:opacity-50'
export const btnTautan = 'text-sm font-medium text-brand hover:underline disabled:opacity-50'

type BadgeTone = 'gray' | 'pink' | 'amber' | 'hijau' | 'orange' | 'blue' | 'violet' | 'indigo' | 'cyan'

export function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: BadgeTone }) {
  const cls: Record<BadgeTone, string> = {
    gray: 'bg-muted text-muted-foreground',
    pink: 'bg-brand/10 text-brand',
    amber: 'bg-emas/15 text-[#8a6700]',
    hijau: 'bg-emerald-50 text-emerald-700',
    orange: 'bg-orange-50 text-orange-700',
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    indigo: 'bg-indigo-50 text-indigo-700',
    cyan: 'bg-cyan-50 text-cyan-700',
  }
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls[tone]}`}>{children}</span>
}

export function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  sub: string
  icon: React.ComponentType<{ className?: string }>
  tone?: 'hijau' | 'amber'
}) {
  const amber = tone === 'amber'
  return (
    <div className={`relative rounded-xl border px-4 py-3 text-left ${amber ? 'border-emas/60 bg-emas/5' : 'bg-card'}`}>
      <p className={`text-[11px] font-semibold tracking-widest uppercase ${amber ? 'text-[#8a6700]' : 'text-muted-foreground'}`}>
        {label}
      </p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${amber ? 'text-[#8a6700]' : 'text-foreground'}`}>{value}</p>
      <p className={`text-xs ${amber ? 'text-[#8a6700]' : tone === 'hijau' ? 'text-emerald-600' : 'text-muted-foreground'}`}>{sub}</p>
      <span aria-hidden className={`absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-lg ${amber ? 'bg-emas/15 text-[#8a6700]' : 'bg-muted/60 text-muted-foreground'}`}>
        <Icon className="h-4 w-4" />
      </span>
    </div>
  )
}

export default function ModalShell({
  label,
  className = '',
  onClose,
  children,
}: {
  label: string
  className?: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`overflow-hidden rounded-2xl bg-background shadow-2xl ${className}`}
      >
        {children}
      </div>
    </div>
  )
}
