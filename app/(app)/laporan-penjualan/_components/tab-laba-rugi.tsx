import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtRp } from '@/lib/utils/format'

type LabaRugiRow = {
  nama: string
  pendapatan: number
  hpp: number
  pengeluaran: number
  labaKotor: number
  labaBersih: number
}

export default function TabLabaRugi({ labaRugi }: { labaRugi: LabaRugiRow[] }) {
  return (
    <Card className="py-0">
      <CardHeader className="px-4 pt-4">
        <h2 className="text-lg font-semibold text-brand">Laba Rugi per COA</h2>
        <p className="text-xs text-muted-foreground">
          Pendapatan & HPP dari order_line_components (per COA), pengeluaran dari pengeluaran operasional cabang.
          Sesuai Pattern A: setiap komponen pendapatan teridentifikasi.
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {labaRugi.length ? (
          <div className="overflow-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead>
                <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">COA / Akun</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pengeluaran</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Bersih</th>
                </tr>
              </thead>
              <tbody>
                {labaRugi.map((g) => (
                  <tr key={g.nama} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">{g.nama}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.pendapatan)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.hpp)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.labaKotor)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.pengeluaran)}</td>
                    <td
                      className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                        g.labaBersih < 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {fmtRp(g.labaBersih)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t bg-maroon/5 font-semibold">
                  <td className="px-3 py-2.5">Total</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(labaRugi.reduce((s, g) => s + g.pendapatan, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(labaRugi.reduce((s, g) => s + g.hpp, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(labaRugi.reduce((s, g) => s + g.labaKotor, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(labaRugi.reduce((s, g) => s + g.pengeluaran, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {fmtRp(labaRugi.reduce((s, g) => s + g.labaBersih, 0))}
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
