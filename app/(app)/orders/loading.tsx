import { Card, CardContent } from '@/components/ui/card'

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5" aria-busy="true">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Operasional</p>
        <div className="mt-2 h-10 w-48 max-w-full animate-pulse rounded-lg bg-muted" aria-hidden />
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Memuat daftar pesanan...
        </p>
      </div>
      <div className="space-y-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="space-y-3 p-4 sm:p-5">
              <div className="h-5 w-1/3 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-2/3 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 max-w-full animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
