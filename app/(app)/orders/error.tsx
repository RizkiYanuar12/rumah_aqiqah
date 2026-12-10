'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-[1600px] py-10">
      <Card>
        <CardContent className="mx-auto max-w-xl space-y-3 px-6 py-10 text-center">
          <h1 className="text-xl font-semibold text-maroon">Gagal memuat pesanan</h1>
          <p className="text-sm text-muted-foreground">
            Data pesanan tidak bisa dimuat. Periksa koneksi lalu coba lagi.
          </p>
          <Button
            type="button"
            className="min-h-11 bg-brand text-white hover:bg-brand-hover"
            onClick={reset}
          >
            Coba lagi
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
