'use client'

import { Card, CardContent } from '@/components/ui/card'
import { useLokasiParam } from '@/lib/use-lokasi-param'
import { useLaporanBranch, type LaporanBranchProps } from './use-laporan-branch'
import TabCabang from './_components/tab-cabang'
import TabLabaRugi from './_components/tab-laba-rugi'
import TabPaket from './_components/tab-paket'
import TabPenagihan from './_components/tab-penagihan'
import TabRingkasan from './_components/tab-ringkasan'

export type {
  ArusKasBucket,
  BranchDetailRow,
  CoaOpt,
  ExpenseRow,
  LokasiOpt,
  PaketRow,
  PembayaranKasRow,
  Periode,
} from '@/lib/laporan'

const inputCls =
  'h-9 w-full rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

export default function LaporanBranch(props: LaporanBranchProps) {
  const [lokasiParam, setLokasiParam] = useLokasiParam()
  const cabangAwal =
    props.role === 'branch_operation'
      ? props.lokasi.some((lok) => lok.id_lokasi === lokasiParam)
        ? lokasiParam
        : (props.lokasi[0]?.id_lokasi ?? '')
      : props.role === 'branch_manager'
        ? props.lokasiTerikat
        : undefined
  const l = useLaporanBranch({
    ...props,
    cabangAwal,
    onCabangChange: props.role === 'branch_operation' ? setLokasiParam : undefined,
  })

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">
            Selamat datang, {props.namaUser}! <span aria-hidden>👋</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Berikut ringkasan operasional cabang Anda hari ini.
          </p>
        </div>
      </div>

      {props.error && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          Gagal memuat laporan: {props.error}
        </p>
      )}

      <div
        role="tablist"
        aria-label="Tab laporan branch operation"
        className="-mx-1 flex gap-1 overflow-x-auto px-1 sm:mx-0 sm:px-0"
      >
        {l.TABS.map((t) => {
          const aktif = l.tab === t.v
          return (
            <button
              key={t.v}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => l.setTab(t.v)}
              className={`inline-flex h-10 shrink-0 items-center rounded-full px-3.5 text-[14px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                aktif
                  ? 'bg-brand font-semibold text-white shadow-sm'
                  : 'font-medium text-muted-foreground hover:bg-maroon/5 hover:text-maroon'
              }`}
            >
              {t.l}
            </button>
          )
        })}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-0">
          <label className="min-w-40">
            <span className="mb-1 block text-xs text-muted-foreground">Dari tanggal transaksi</span>
            <input
              type="date"
              value={l.dari}
              onChange={(e) => l.setDari(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="min-w-40">
            <span className="mb-1 block text-xs text-muted-foreground">Sampai tanggal transaksi</span>
            <input
              type="date"
              value={l.sampai}
              onChange={(e) => l.setSampai(e.target.value)}
              className={inputCls}
            />
          </label>
          {props.role !== 'finance' && props.role !== 'branch_manager' && (
            <label className="min-w-44">
              <span className="mb-1 block text-xs text-muted-foreground">Cabang</span>
              <select
                value={l.cabang}
                onChange={(e) => l.setCabang(e.target.value)}
                className={inputCls}
              >
                {props.role !== 'branch_operation' && <option value="">Semua cabang</option>}
                {props.lokasi.map((lok) => (
                  <option key={lok.id_lokasi} value={lok.id_lokasi}>
                    {lok.nama}
                  </option>
                ))}
              </select>
            </label>
          )}
        </CardContent>
      </Card>

      {l.tab === 'ringkasan' && (
        <TabRingkasan
          kartu={l.kartu}
          role={props.role}
          statusMap={props.statusMap}
          periode={l.periode}
          setPeriode={l.setPeriode}
          setHal={l.setHal}
          dataArusKas={l.dataArusKas}
          tagihan={l.tagihan}
          biayaOperasional={l.biayaOperasional}
          labaRugiSeries={l.labaRugiSeries}
          dataGrafik={l.dataGrafik}
          insight={l.insight}
          terurut={l.terurut}
          halRows={l.halRows}
          namaLokasi={l.namaLokasi}
          perHalaman={l.perHalaman}
          totalHal={l.totalHal}
          halAktif={l.halAktif}
        />
      )}

      {l.tab === 'penagihan' && (
        <TabPenagihan
          tagihan={l.tagihan}
          tagihanOrders={l.tagihanOrders}
          pelunasan={l.pelunasan}
          namaLokasi={l.namaLokasi}
        />
      )}

      {l.tab === 'cabang' && (
        <TabCabang
          perCabang={l.perCabang}
          akrualLaluCabang={l.akrualLaluCabang}
          maksAkrual={l.maksAkrual}
          maksLaba={l.maksLaba}
        />
      )}

      {l.tab === 'labaRugi' && <TabLabaRugi labaRugi={l.labaRugi} />}

      {l.tab === 'paket' && <TabPaket perPaket={l.perPaket} />}
    </div>
  )
}
