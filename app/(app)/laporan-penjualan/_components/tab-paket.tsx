import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtNum, fmtRp } from '@/lib/utils/format'

type PaketRow = { nama: string; dibeli: number; qty: number; pendapatan: number }

export default function TabPaket({
  perPaket,
}: {
  perPaket: { list: PaketRow[]; total: number; maks: number }
}) {
  return (
    <Card className="py-0">
      <CardHeader className="px-4 pt-4">
        <h2 className="text-lg font-semibold text-brand">Paket Terlaris</h2>
        <p className="text-xs text-muted-foreground">
          Paket yang paling sering dibeli pada periode terpilih (order batal tidak dihitung).
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {perPaket.list.length ? (
          <div className="overflow-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead>
                <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">No</th>
                  <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Nama Paket</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Terjual</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Qty</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                  <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Percentase</th>
                </tr>
              </thead>
              <tbody>
                {perPaket.list.map((p, i) => (
                  <tr key={p.nama} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                    <td className="px-3 py-2.5 text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">{p.nama}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(p.dibeli)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(p.qty)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(p.pendapatan)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${perPaket.maks ? (p.dibeli / perPaket.maks) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {perPaket.total ? `${((p.pendapatan / perPaket.total) * 100).toFixed(1)}%` : '—'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Belum ada pembelian paket pada periode terpilih.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
