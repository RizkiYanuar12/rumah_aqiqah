'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import OrderForm, { type FieldErrors } from '../_components/order-form'
import AnakSection from '../_components/anak-section'
import type { BomPaket, OlahanOpt, PaketOpt } from '../_components/order-sections'
import type { AlternatifOpt, HargaJualGridRow, HppKomponenOpt, HppPaket, HppPriceView } from '@/lib/hpp-types'
import {
  EMAIL_MAX,
  JENIS_CUSTOMER,
  isEmailValid,
  isNoHpValid,
  waktuIsoWIB,
  waktuTibaIso,
  type KemitraanOpt,
  type SumberInformasiOpt,
} from '@/lib/closing'
import { anakFieldErrors, anakKosong, type AnakInput } from '@/lib/anak'
import { METODE_PEMBAYARAN } from '@/lib/orders/status'
import { clearDraft, useDraftState } from '@/hooks/use-draft'

const DRAFT = 'closing:v1'

export type CabangOpt = { id_lokasi: string; nama: string }
export type CloserOpt = { id: string; peran: string; nama: string; email: string; kantorNama: string }

export default function FormClosingBaru({
  paket,
  olahan,
  resep,
  hpp,
  alternatif,
  komponenMaster,
  gridHarga,
  hppPrice,
  sumberInformasi,
  kemitraan,
  closerOptions,
  cabang,
  lokasiAktif,
  bebasPilih,
  tanpaLokasi,
}: {
  paket: PaketOpt[]
  olahan: OlahanOpt[]
  resep: BomPaket[]
  hpp: HppPaket[]
  alternatif: AlternatifOpt[]
  komponenMaster: HppKomponenOpt[]
  gridHarga: HargaJualGridRow[]
  hppPrice: HppPriceView[]
  sumberInformasi: SumberInformasiOpt[]
  kemitraan: KemitraanOpt[]
  closerOptions: CloserOpt[]
  cabang: CabangOpt[]
  lokasiAktif?: string
  bebasPilih: boolean
  tanpaLokasi: boolean
}) {
  const router = useRouter()

  const [nama, setNama] = useDraftState(`${DRAFT}:nama`, '')
  const [noHp, setNoHp] = useDraftState(`${DRAFT}:noHp`, '')
  const [email, setEmail] = useDraftState(`${DRAFT}:email`, '')
  const [alamat, setAlamat] = useDraftState(`${DRAFT}:alamat`, '')
  const [jenisCustomer, setJenisCustomer] = useDraftState<string>(`${DRAFT}:jenisCustomer`, JENIS_CUSTOMER[0])
  const [sumberInformasiId, setSumberInformasiId] = useDraftState(`${DRAFT}:sumberInformasiId`, '')
  const [kemitraanId, setKemitraanId] = useDraftState(`${DRAFT}:kemitraanId`, '')
  const [closerId, setCloserId] = useDraftState(`${DRAFT}:closerId`, '')
  const [closerCari, setCloserCari] = useState('')
  const [closerTerbuka, setCloserTerbuka] = useState(false)
  const [closerAktifIndex, setCloserAktifIndex] = useState(0)
  const closerPickerRef = useRef<HTMLDivElement>(null)
  const closerSearchRef = useRef<HTMLInputElement>(null)
  const [anak, setAnak] = useDraftState<AnakInput[]>(`${DRAFT}:anak`, [anakKosong()])
  // Pesan validasi per kolom (kunci = nama field).
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  function clearErr(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function ubahAnak(i: number, key: keyof AnakInput, value: string) {
    setAnak((prev) => prev.map((r, j) => (j === i ? { ...r, [key]: value } : r)))
    clearErr(`anak.${i}.${key}`)
  }

  function tambahAnak() {
    setAnak((prev) => [...prev, anakKosong()])
  }

  function hapusAnak(i: number) {
    setAnak((prev) => prev.filter((_, j) => j !== i))
    setFieldErrors((prev) => {
      const next: FieldErrors = {}
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('anak.')) next[k] = v
      }
      return next
    })
  }

  const [notice, setNotice] = useState<string | null>(null)
  const namaCabang = cabang.find((c) => c.id_lokasi === lokasiAktif)?.nama ?? ''
  const sumberDipilih = sumberInformasi.find((s) => s.id === sumberInformasiId)
  const kemitraanTersedia = kemitraan.filter((k) => k.id_sumber_informasi === sumberInformasiId)
  const kemitraanDipilih = kemitraanTersedia.find((k) => k.id === kemitraanId)
  const closerDipilih = closerOptions.find((a) => a.id === closerId)
  const queryCloser = closerCari.trim().toLocaleLowerCase('id-ID')
  const closerTerfilter = queryCloser
    ? closerOptions.filter((a) => `${a.nama} ${a.peran}`.toLocaleLowerCase('id-ID').includes(queryCloser))
    : closerOptions
  const namaCloserCounts = new Map<string, number>()
  for (const a of closerOptions) {
    const key = a.nama.trim().toLowerCase()
    namaCloserCounts.set(key, (namaCloserCounts.get(key) ?? 0) + 1)
  }
  const labelCloser = (a: CloserOpt) =>
    (namaCloserCounts.get(a.nama.trim().toLowerCase()) ?? 0) > 1 ? `${a.nama} (${a.email})` : a.nama
  const closerAktifIndexAman = closerTerfilter.length
    ? Math.min(closerAktifIndex, closerTerfilter.length - 1)
    : -1

  useEffect(() => {
    if (!closerTerbuka) return

    closerSearchRef.current?.focus()
    function tutupDiLuar(event: PointerEvent) {
      if (!closerPickerRef.current?.contains(event.target as Node)) {
        setCloserTerbuka(false)
        setCloserCari('')
        setCloserAktifIndex(0)
      }
    }

    document.addEventListener('pointerdown', tutupDiLuar)
    return () => document.removeEventListener('pointerdown', tutupDiLuar)
  }, [closerTerbuka])

  function tutupPilihanCloser() {
    setCloserTerbuka(false)
    setCloserCari('')
    setCloserAktifIndex(0)
  }

  function pilihCloser(a: CloserOpt) {
    setCloserId(a.id)
    clearErr('closer')
    tutupPilihanCloser()
  }

  function navigasiCloser(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && closerTerfilter.length) {
      e.preventDefault()
      setCloserAktifIndex((index) => Math.min(index + 1, closerTerfilter.length - 1))
    } else if (e.key === 'ArrowUp' && closerTerfilter.length) {
      e.preventDefault()
      setCloserAktifIndex((index) => Math.max(index - 1, 0))
    } else if (e.key === 'Enter' && closerAktifIndexAman >= 0) {
      e.preventDefault()
      pilihCloser(closerTerfilter[closerAktifIndexAman])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      tutupPilihanCloser()
    } else if (e.key === 'Tab') {
      tutupPilihanCloser()
    }
  }
  const anakLengkap = anak.length > 0 && Object.keys(anakFieldErrors(anak)).length === 0
  const customerComplete = Boolean(
    nama.trim() &&
      isNoHpValid(noHp.trim()) &&
      alamat.trim() &&
      lokasiAktif &&
      closerId &&
      (JENIS_CUSTOMER as readonly string[]).includes(jenisCustomer) &&
      sumberInformasiId &&
      (!kemitraanTersedia.length || kemitraanId) &&
      anakLengkap,
  )

  function gantiSumber(id: string) {
    setSumberInformasiId(id)
    clearErr('sumber')
    clearErr('kemitraan')
    if (!kemitraan.some((k) => k.id === kemitraanId && k.id_sumber_informasi === id)) {
      setKemitraanId('')
    }
  }

  return (
    <OrderForm
      title="Tambah Closing"
      subtitle=""
      banner={
        <>
          {tanpaLokasi && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              Akunmu belum punya cabang aktif - closing akan ditolak. Minta admin set
              app_metadata.id_lokasi ke cabang, lalu login ulang.
            </p>
          )}
          {notice && (
            <p className="rounded-lg border border-emas/60 bg-emas/10 px-3 py-2 text-sm text-brand">
              {notice}
            </p>
          )}
        </>
      }
      customerComplete={customerComplete}
      reviewCustomer={
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Nama</dt>
            <dd className="font-medium">{nama || '-'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">No. HP</dt>
            <dd className="tabular-nums">{noHp || '-'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Alamat</dt>
            <dd>
              {alamat || '-'}
              {namaCabang ? `, ${namaCabang}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Jenis</dt>
            <dd>{jenisCustomer}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Closer</dt>
            <dd>{closerDipilih ? `${labelCloser(closerDipilih)} · ${closerDipilih.peran} · ${closerDipilih.kantorNama}` : '-'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sumber</dt>
            <dd>
              {sumberDipilih?.sumber_informasi ?? '-'}
              {kemitraanDipilih ? ` · ${kemitraanDipilih.nama}` : ''}
            </dd>
          </div>
          {email && (
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Email</dt>
              <dd>{email}</dd>
            </div>
          )}
          {anak.map((a, i) => (
            <div key={i} className="sm:col-span-2">
              <dt className="text-muted-foreground">Anak {i + 1}</dt>
              <dd>
                {a.nama_anak || '-'}
                {a.jenis_kelamin ? ` · ${a.jenis_kelamin}` : ''}
                {a.tanggal_lahir ? ` · ${a.tanggal_lahir}` : ''}
              </dd>
            </div>
          ))}
        </dl>
      }
      customerCard={
        <>
        <Card className="overflow-visible border-maroon/15 shadow-sm">
          <CardHeader className="border-b border-maroon/10 pb-3">
            <span className="text-base font-semibold text-maroon">Data customer</span>
          </CardHeader>
          <CardContent className="space-y-6 pt-5">
            <section className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Identitas</h3>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="nama">
                    <span className="text-brand"> Nama Customer *</span>
                  </Label>
                  <Input
                    id="nama"
                    required
                    autoComplete="name"
                    value={nama}
                    aria-invalid={!!fieldErrors.nama}
                    aria-describedby={fieldErrors.nama ? 'err-nama' : undefined}
                    onChange={(e) => { setNama(e.target.value); clearErr('nama') }}
                    className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                  />
                  {fieldErrors.nama && <p id="err-nama" className="text-sm text-red-600">{fieldErrors.nama}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="email">
                     <span className="text-brand"> Email *</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={EMAIL_MAX}
                    value={email}
                    aria-invalid={!!fieldErrors.email}
                    aria-describedby={fieldErrors.email ? 'err-email' : undefined}
                    onChange={(e) => { setEmail(e.target.value); clearErr('email') }}
                    className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                  />
                  {fieldErrors.email && <p id="err-email" className="text-sm text-red-600">{fieldErrors.email}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="nohp">
                    <span className="text-brand"> No. HP * </span> (diawali 08)
                  </Label>
                  <Input
                    id="nohp"
                    required
                    autoComplete="tel"
                    placeholder="08201020112"
                    maxLength={14}
                    inputMode="numeric"
                    aria-invalid={!!fieldErrors.no_hp}
                    aria-describedby={fieldErrors.no_hp ? 'err-nohp' : undefined}
                    value={noHp}
                    onChange={(e) => { setNoHp(e.target.value.replace(/\D/g, '').slice(0, 14)); clearErr('no_hp') }}
                    onBlur={() => {
                      if (!noHp.trim()) setFieldErrors((p) => ({ ...p, no_hp: 'No HP wajib diisi' }))
                      else if (!isNoHpValid(noHp.trim()))
                        setFieldErrors((p) => ({ ...p, no_hp: 'No HP diawali 08 dan minimal 10 angka' }))
                      else clearErr('no_hp')
                    }}
                    className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                  />
                  {fieldErrors.no_hp && (
                    <p id="err-nohp" className="text-sm text-red-600">{fieldErrors.no_hp}</p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="jenisCustomer">
                    <span className="text-brand"> Jenis customer *</span>
                  </Label>
                  <select
                    id="jenisCustomer"
                    required
                    value={jenisCustomer}
                    onChange={(e) => { setJenisCustomer(e.target.value); clearErr('jenis_customer') }}
                    aria-invalid={!!fieldErrors.jenis_customer}
                    aria-describedby={fieldErrors.jenis_customer ? 'err-jeniscustomer' : undefined}
                    className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                  >
                    {JENIS_CUSTOMER.map((jenis) => (
                      <option key={jenis} value={jenis}>{jenis}</option>
                    ))}
                  </select>
                  {fieldErrors.jenis_customer && (
                    <p id="err-jeniscustomer" className="text-sm text-red-600">{fieldErrors.jenis_customer}</p>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-maroon/10 pt-5">
              <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Lokasi</h3>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="alamat">
                    <span className="text-brand"> Alamat * </span>
                  </Label>
                  <Input
                    id="alamat"
                    required
                    autoComplete="street-address"
                    value={alamat}
                    aria-invalid={!!fieldErrors.alamat}
                    aria-describedby={fieldErrors.alamat ? 'err-alamat' : undefined}
                    onChange={(e) => { setAlamat(e.target.value); clearErr('alamat') }}
                    className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                  />
                  {fieldErrors.alamat && <p id="err-alamat" className="text-sm text-red-600">{fieldErrors.alamat}</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="cabang">
                   <span className="text-brand"> Cabang * </span>
                  </Label>
                  {bebasPilih ? (
                    <select
                      id="cabang"
                      required
                      value={lokasiAktif ?? ''}
                      aria-invalid={!!fieldErrors.kota}
                      aria-describedby={fieldErrors.kota ? 'err-kota' : undefined}
                      onChange={(e) => {
                        clearErr('kota')
                        router.push(`/closing/tambah?lokasi=${encodeURIComponent(e.target.value)}`)
                      }}
                      className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                    >
                      <option value="" disabled>Pilih cabang</option>
                      {cabang.map((c) => (
                        <option key={c.id_lokasi} value={c.id_lokasi}>{c.nama}</option>
                      ))}
                    </select>
                  ) : (
                    <Input id="cabang" readOnly value={namaCabang} className="h-11 text-[15px]" />
                  )}
                  {fieldErrors.kota && <p id="err-kota" className="text-sm text-red-600">{fieldErrors.kota}</p>}
                  <p className="text-xs text-muted-foreground">
                    Menentukan pemasukan, harga, dan stok order. SEO bebas memilih cabang; CSO/BM ikut
                    cabang akun.
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3 border-t border-maroon/10 pt-5">
              <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Sumber</h3>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="sumberInformasi">
                    <span className="text-brand"> Sumber *</span>
                  </Label>
                  <select
                    id="sumberInformasi"
                    required
                    value={sumberInformasiId}
                    onChange={(e) => gantiSumber(e.target.value)}
                    aria-invalid={!!fieldErrors.sumber}
                    aria-describedby={fieldErrors.sumber ? 'err-sumber' : undefined}
                    className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                  >
                    <option value="" disabled>Pilih sumber</option>
                    {sumberInformasi.map((s) => (
                      <option key={s.id} value={s.id}>{s.sumber_informasi}</option>
                    ))}
                  </select>
                  {fieldErrors.sumber && <p id="err-sumber" className="text-sm text-red-600">{fieldErrors.sumber}</p>}
                </div>
                {kemitraanTersedia.length > 0 && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="kemitraan">
                      <span className="text-brand"> Detail Kemitraan *</span>
                    </Label>
                    <select
                      id="kemitraan"
                      required
                      value={kemitraanId}
                      onChange={(e) => { setKemitraanId(e.target.value); clearErr('kemitraan') }}
                      aria-invalid={!!fieldErrors.kemitraan}
                      aria-describedby={fieldErrors.kemitraan ? 'err-kemitraan' : undefined}
                      className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                    >
                      <option value="" disabled>Pilih detail</option>
                      {kemitraanTersedia.map((k) => (
                        <option key={k.id} value={k.id}>{k.nama}</option>
                      ))}
                    </select>
                    {fieldErrors.kemitraan && (
                      <p id="err-kemitraan" className="text-sm text-red-600">{fieldErrors.kemitraan}</p>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-3 border-t border-maroon/10 pt-5">
              <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Atribusi Closing</h3>
              <div className="grid gap-1.5 sm:max-w-xl">
                <Label htmlFor="closer">
                  <span className="text-brand">Nama Closer *</span>
                </Label>
                <div ref={closerPickerRef} className="relative">
                  <button
                    id="closer"
                    type="button"
                    role="combobox"
                    aria-haspopup="listbox"
                    aria-expanded={closerTerbuka}
                    aria-controls="daftar-closer"
                    aria-required="true"
                    aria-invalid={!!fieldErrors.closer}
                    aria-describedby={fieldErrors.closer ? 'err-closer' : undefined}
                    disabled={!closerOptions.length}
                    onClick={() => {
                      if (closerTerbuka) {
                        tutupPilihanCloser()
                        return
                      }
                      setCloserCari('')
                      setCloserAktifIndex(0)
                      setCloserTerbuka(true)
                    }}
                    className="flex h-11 w-full items-center justify-between gap-3 rounded-lg border border-input bg-transparent px-3 text-left text-[15px] outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-emas disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20"
                  >
                    <span className={closerDipilih ? 'truncate text-foreground' : 'truncate text-muted-foreground'}>
                      {closerDipilih
                        ? `${labelCloser(closerDipilih)} · ${closerDipilih.peran} · ${closerDipilih.kantorNama}`
                        : 'Pilih closer'}
                    </span>
                    <ChevronDown aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${closerTerbuka ? 'rotate-180' : ''}`} />
                  </button>

                  {closerTerbuka && (
                    <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-border bg-background shadow-xl">
                      <div className="relative border-b border-border">
                        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          ref={closerSearchRef}
                          type="search"
                          value={closerCari}
                          onChange={(e) => {
                            setCloserCari(e.target.value)
                            setCloserAktifIndex(0)
                          }}
                          onKeyDown={navigasiCloser}
                          placeholder="Cari nama atau role closer"
                          aria-label="Cari closer berdasarkan nama atau role"
                          aria-controls="daftar-closer"
                          aria-activedescendant={closerAktifIndexAman >= 0 ? `opsi-closer-${closerAktifIndexAman}` : undefined}
                          className="h-11 w-full border-0 bg-transparent pr-3 pl-9 text-[15px] outline-none placeholder:text-muted-foreground focus:ring-0"
                        />
                      </div>

                      <div id="daftar-closer" role="listbox" aria-label="Pilihan closer" className="max-h-64 overflow-y-auto py-1">
                        {closerTerfilter.length ? closerTerfilter.map((a, index) => (
                          <button
                            id={`opsi-closer-${index}`}
                            key={a.id}
                            type="button"
                            role="option"
                            aria-selected={closerId === a.id}
                            onMouseEnter={() => setCloserAktifIndex(index)}
                            onClick={() => pilihCloser(a)}
                            className={`flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left text-[15px] ${
                              index === closerAktifIndexAman ? 'bg-brand/10 text-foreground' : 'hover:bg-muted'
                            }`}
                          >
                            <span className="min-w-0 truncate">
                              {labelCloser(a)} <span className="text-muted-foreground">· {a.peran} · {a.kantorNama}</span>
                            </span>
                            {closerId === a.id && <Check aria-hidden className="size-4 shrink-0 text-brand" />}
                          </button>
                        )) : (
                          <p className="px-3 py-3 text-sm text-muted-foreground">
                            Tidak ada closer yang cocok dengan nama atau role itu.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {fieldErrors.closer && <p id="err-closer" className="text-sm text-red-600">{fieldErrors.closer}</p>}
                {!closerOptions.length && <p className="text-xs text-red-600">Data closer aktif belum tersedia.</p>}
              </div>
            </section>
          </CardContent>
        </Card>

        <AnakSection
          anak={anak}
          errors={fieldErrors}
          onChange={ubahAnak}
          onTambah={tambahAnak}
          onHapus={hapusAnak}
        />
        </>
      }
      paket={paket}
      olahan={olahan}
      resep={resep}
      hpp={hpp}
      alternatif={alternatif}
      komponenMaster={komponenMaster}
      gridHarga={gridHarga}
      hppPrice={hppPrice}
      initial={{
        paketId: '', qty: 1, dagingId: '', jeroanId: '', tumisId: '', ayamId: '', telurId: '', addonQty: {}, invRows: [], pilihan: {}, jenisHewan: '',
        komponenCustom: [], porsiCustom: 1,
        tipe: 'TUNAI', metode: METODE_PEMBAYARAN[0], diskon: 0,
        jadwalKirim: '', waktuTiba: '', jarakKirimHewan: '', hargaKirimHewan: 0, jarakKirimDekorasi: '', tanggalTransaksi: '', tanggalPenyembelihan: '',
      }}
      showTanggal
      draftPrefix={DRAFT}
      validateExtra={() => {
        const e: FieldErrors = {}
        if (!nama.trim()) e.nama = 'Nama customer wajib diisi'
        if (!alamat.trim()) e.alamat = 'Alamat wajib diisi'
        if (!lokasiAktif) e.kota = 'Pilih cabang tujuan order'
        if (!closerId) e.closer = 'Pilih nama closer'
        if (!noHp.trim()) e.no_hp = 'No HP wajib diisi'
        else if (!isNoHpValid(noHp.trim())) e.no_hp = 'No HP diawali 08 dan minimal 10 angka'
        if (!email.trim()) e.email = 'Email wajib diisi'
        else if (!isEmailValid(email.trim())) e.email = 'Format email tidak valid (maks. 40 karakter)'
        if (!(JENIS_CUSTOMER as readonly string[]).includes(jenisCustomer)) {
          e.jenis_customer = 'Pilih jenis customer'
        }
        if (!sumberInformasiId) e.sumber = 'Pilih sumber informasi'
        if (kemitraanTersedia.length && !kemitraanId) e.kemitraan = 'Pilih detail kemitraan'
        Object.assign(e, anakFieldErrors(anak))
        return e
      }}
      onFieldErrors={setFieldErrors}
      submitLabel="Simpan Closing + Order"
      onSubmit={async (v) => {
        setNotice(null)
        const res = await fetch('/api/closing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama_customer: nama.trim(),
            no_hp: noHp.trim(),
            email_customer: email.trim(),
            alamat: alamat.trim(),
            id_lokasi_cabang: lokasiAktif,
            jenis_customer: jenisCustomer,
            id_sumber_informasi: sumberInformasiId,
            sumber_kemitraan: kemitraanId || null,
            closer_master_id: closerId,
            anak: anak.map((a) => ({
              nama_anak: a.nama_anak.trim(),
              tanggal_lahir: a.tanggal_lahir,
              tempat_lahir: a.tempat_lahir.trim(),
              jenis_kelamin: a.jenis_kelamin,
              nama_ayah: a.nama_ayah.trim(),
              nama_ibu: a.nama_ibu.trim(),
              keterangan: a.keterangan.trim() || null,
            })),
            order: {
              paket_id: v.paketId,
              qty: v.qty,
              olahan_daging: v.dagingId,
              olahan_jeroan: v.jeroanId,
              olahan_tumis: v.tumisId,
              olahan_ayam: v.ayamId,
              olahan_telur: v.telurId,
              addons: Object.entries(v.addonQty).map(([id_paket, q]) => ({ id_paket, qty: q })),
              inventory: v.invRows.map((r) => ({ sku: r.sku, qty: r.qty, harga: Number(r.harga) || 0 })),
              pilihan_komponen: Object.values(v.pilihan),
              jenis_hewan: v.jenisHewan,
              komponen_custom: v.komponenCustom,
              porsi_custom: v.porsiCustom,
              metode_pembayaran: v.metode,
              tipe_pembayaran: v.tipe,
              diskon: Number(v.diskon) || 0,
              jarak_kirim_hewan: v.jarakKirimHewan.trim() === '' ? null : Number(v.jarakKirimHewan),
              ongkir_nominal_hewan: v.hargaKirimHewan > 0 ? v.hargaKirimHewan : null,
              jarak_kirim_dekorasi:
                v.jarakKirimDekorasi.trim() === '' ? null : Number(v.jarakKirimDekorasi),
              tanggal_transaksi: new Date(v.tanggalTransaksi).toISOString(),
              waktu_penyembelihan: v.tanggalPenyembelihan ? new Date(`${v.tanggalPenyembelihan}T12:00:00+07:00`).toISOString() : null,
              jadwal_kirim: waktuIsoWIB(v.jadwalKirim),
              waktu_tiba: waktuTibaIso(v.jadwalKirim, v.waktuTiba),
            },
          }),
        })
        const json = await res.json()
        if (!res.ok) {
          // Error dari API bisa menunjuk kolom -> tampil di kolomnya, bukan di bawah.
          if (json?.field) setFieldErrors((prev) => ({ ...prev, [json.field]: json.error }))
          return json.error ?? 'Gagal menyimpan closing'
        }
        if (json.warning) setNotice(json.warning)
        clearDraft(DRAFT)
        router.push('/closing')
        router.refresh()
        return null
      }}
    />
  )
}
