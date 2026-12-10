import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtNum, fmtRp } from '@/lib/utils/format'

type PerCabangRow = {
  id: string
  nama: string
  order: number
  akrual: number
  hpp: number
  labaKotor: number
  piutang: number
  keluar: number
  labaBersih: number
}

export default function TabCabang({
  perCabang,
  akrualLaluCabang,
  maksAkrual,
  maksLaba,
}: {
  perCabang: PerCabangRow[]
  akrualLaluCabang: Map<string, number>
  maksAkrual: number
  maksLaba: number
}) {
  return (
    <Card className="py-0">
      <CardHeader className="px-4 pt-4">
        <h2 className="text-lg font-semibold text-brand">Per Cabang</h2>
        <p className="text-xs text-muted-foreground">
          Laba bersih = laba kotor − pengeluaran operasional cabang.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {perCabang.length ? (
          <div className="overflow-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead>
                <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Cabang</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Order</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Akrual</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">vs Lalu</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Margin</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pengeluaran</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Piutang</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Bersih</th>
                </tr>
              </thead>
              <tbody>
                {perCabang.map((c) => {
                  const lalu = akrualLaluCabang.get(c.id)
                  const ubah = lalu && lalu > 0 ? ((c.akrual - lalu) / lalu) * 100 : null
                  return (
                    <tr key={c.id} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                      <td className="px-3 py-2.5 whitespace-nowrap">{c.nama}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(c.order)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <span className="block">{fmtRp(c.akrual)}</span>
                        <span className="mt-1 ml-auto block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full bg-brand"
                            style={{ width: `${maksAkrual ? (c.akrual / maksAkrual) * 100 : 0}%` }}
                          />
                        </span>
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right whitespace-nowrap ${
                          ubah == null ? 'text-muted-foreground' : ubah >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                        title={lalu ? `Periode lalu ${fmtRp(lalu)}` : undefined}
                      >
                        {ubah == null ? '—' : `${ubah >= 0 ? '↑' : '↓'} ${Math.abs(ubah).toFixed(1)}%`}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.hpp)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.labaKotor)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {c.akrual ? `${((c.labaKotor / c.akrual) * 100).toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.keluar)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.piutang)}</td>
                      <td
                        className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                          c.labaBersih < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        <span className="block">{fmtRp(c.labaBersih)}</span>
                        <span className="mt-1 ml-auto block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                          <span
                            className={`block h-full rounded-full ${
                              c.labaBersih < 0 ? 'bg-red-400' : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${
                                maksLaba > 0 ? (Math.max(0, c.labaBersih) / maksLaba) * 100 : 0
                              }%`,
                            }}
                          />
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t bg-maroon/5 font-semibold">
                  <td className="px-3 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtNum(perCabang.reduce((s, c) => s + c.order, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.akrual, 0))}
                  </td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.hpp, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.labaKotor, 0))}
                  </td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.keluar, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.piutang, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(perCabang.reduce((s, c) => s + c.labaBersih, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Belum ada data pada periode terpilih.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
