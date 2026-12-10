'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AnakSection from '../../../closing/_components/anak-section'
import { EMAIL_MAX, JENIS_CUSTOMER, type KemitraanOpt, type SumberInformasiOpt } from '@/lib/closing'
import { anakKosong, type AnakInput } from '@/lib/anak'

export type CustomerValue = {
  nama: string
  noHp: string
  email: string
  alamat: string
  jenisCustomer: string
  sumberInformasiId: string
  kemitraanId: string
  anak: AnakInput[]
}

export function customerKosong(): CustomerValue {
  return {
    nama: '',
    noHp: '',
    email: '',
    alamat: '',
    jenisCustomer: JENIS_CUSTOMER[0],
    sumberInformasiId: '',
    kemitraanId: '',
    anak: [anakKosong()],
  }
}

export default function CustomerCard({
  value,
  onChange,
  errors,
  onClearError,
  sumberInformasi,
  kemitraan,
  namaCabang,
  punyaVaAktif,
}: {
  value: CustomerValue
  onChange: (next: CustomerValue) => void
  errors: Record<string, string>
  onClearError: (key: string) => void
  sumberInformasi: SumberInformasiOpt[]
  kemitraan: KemitraanOpt[]
  namaCabang: string
  punyaVaAktif: boolean
}) {
  const kemitraanTersedia = kemitraan.filter((k) => k.id_sumber_informasi === value.sumberInformasiId)

  function ubahAnak(i: number, key: keyof AnakInput, v: string) {
    onChange({ ...value, anak: value.anak.map((r, j) => (j === i ? { ...r, [key]: v } : r)) })
    onClearError(`anak.${i}.${key}`)
  }

  function tambahAnak() {
    onChange({ ...value, anak: [...value.anak, anakKosong()] })
  }

  function hapusAnak(i: number) {
    onChange({ ...value, anak: value.anak.filter((_, j) => j !== i) })
    onClearError('anak')
  }

  function gantiSumber(id: string) {
    const valid = kemitraan.some((k) => k.id === value.kemitraanId && k.id_sumber_informasi === id)
    onChange({ ...value, sumberInformasiId: id, kemitraanId: valid ? value.kemitraanId : '' })
    onClearError('sumber')
    onClearError('kemitraan')
  }

  return (
    <>
      {punyaVaAktif && (
        <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Pesanan ini sudah punya VA aktif. Perubahan nama/HP/email hanya mengubah data customer, bukan data
          tagihan di NICEPAY. Jika data tagihan harus berubah, buat ulang VA dari menu order (VA lama otomatis
          dibatalkan).
        </p>
      )}

      <Card>
        <CardHeader className="text-lg font-semibold text-[#c2185b]">1. Data customer</CardHeader>
        <CardContent className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Identitas</h3>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="nama">
                  Nama customer <span className="text-brand">*</span>
                </Label>
                <Input
                  id="nama"
                  value={value.nama}
                  aria-invalid={!!errors.nama}
                  aria-describedby={errors.nama ? 'err-nama' : undefined}
                  onChange={(e) => { onChange({ ...value, nama: e.target.value }); onClearError('nama') }}
                  className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                />
                {errors.nama && <p id="err-nama" className="text-sm text-red-600">{errors.nama}</p>}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="email">
                  Email <span className="text-brand">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  maxLength={EMAIL_MAX}
                  value={value.email}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'err-email' : undefined}
                  onChange={(e) => { onChange({ ...value, email: e.target.value }); onClearError('email') }}
                  className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                />
                {errors.email && <p id="err-email" className="text-sm text-red-600">{errors.email}</p>}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="nohp">
                  No. HP <span className="text-brand">*</span> (diawali 08)
                </Label>
                <Input
                  id="nohp"
                  maxLength={14}
                  inputMode="numeric"
                  value={value.noHp}
                  aria-invalid={!!errors.no_hp}
                  aria-describedby={errors.no_hp ? 'err-nohp' : undefined}
                  onChange={(e) => {
                    onChange({ ...value, noHp: e.target.value.replace(/\D/g, '').slice(0, 14) })
                    onClearError('no_hp')
                  }}
                  className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                />
                {errors.no_hp && <p id="err-nohp" className="text-sm text-red-600">{errors.no_hp}</p>}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="jenisCustomer">
                  Jenis customer <span className="text-brand">*</span>
                </Label>
                <select
                  id="jenisCustomer"
                  value={value.jenisCustomer}
                  onChange={(e) => { onChange({ ...value, jenisCustomer: e.target.value }); onClearError('jenis_customer') }}
                  aria-invalid={!!errors.jenis_customer}
                  aria-describedby={errors.jenis_customer ? 'err-jeniscustomer' : undefined}
                  className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                >
                  {JENIS_CUSTOMER.map((jenis) => (
                    <option key={jenis} value={jenis}>{jenis}</option>
                  ))}
                </select>
                {errors.jenis_customer && (
                  <p id="err-jeniscustomer" className="text-sm text-red-600">{errors.jenis_customer}</p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-3 border-t border-maroon/10 pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Lokasi</h3>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="alamat">
                  Alamat <span className="text-brand">*</span>
                </Label>
                <Input
                  id="alamat"
                  value={value.alamat}
                  aria-invalid={!!errors.alamat}
                  aria-describedby={errors.alamat ? 'err-alamat' : undefined}
                  onChange={(e) => { onChange({ ...value, alamat: e.target.value }); onClearError('alamat') }}
                  className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                />
                {errors.alamat && <p id="err-alamat" className="text-sm text-red-600">{errors.alamat}</p>}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="cabang">Cabang</Label>
                <Input id="cabang" readOnly value={namaCabang} className="h-11 text-[15px]" />
                <p className="text-xs text-muted-foreground">Cabang terkunci saat closing dibuat dan tidak bisa diubah.</p>
              </div>
            </div>
          </section>

          <section className="space-y-3 border-t border-maroon/10 pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-maroon/70">Sumber</h3>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="sumberInformasi">
                  Sumber <span className="text-brand">*</span>
                </Label>
                <select
                  id="sumberInformasi"
                  value={value.sumberInformasiId}
                  onChange={(e) => gantiSumber(e.target.value)}
                  aria-invalid={!!errors.sumber}
                  aria-describedby={errors.sumber ? 'err-sumber' : undefined}
                  className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                >
                  <option value="" disabled>Pilih sumber</option>
                  {sumberInformasi.map((s) => (
                    <option key={s.id} value={s.id}>{s.sumber_informasi}</option>
                  ))}
                </select>
                {errors.sumber && <p id="err-sumber" className="text-sm text-red-600">{errors.sumber}</p>}
              </div>
              {kemitraanTersedia.length > 0 && (
                <div className="grid gap-1.5">
                  <Label htmlFor="kemitraan">
                    Detail Kemitraan <span className="text-brand">*</span>
                  </Label>
                  <select
                    id="kemitraan"
                    value={value.kemitraanId}
                    onChange={(e) => { onChange({ ...value, kemitraanId: e.target.value }); onClearError('kemitraan') }}
                    aria-invalid={!!errors.kemitraan}
                    aria-describedby={errors.kemitraan ? 'err-kemitraan' : undefined}
                    className="h-11 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                  >
                    <option value="" disabled>Pilih detail</option>
                    {kemitraanTersedia.map((k) => (
                      <option key={k.id} value={k.id}>{k.nama}</option>
                    ))}
                  </select>
                  {errors.kemitraan && (
                    <p id="err-kemitraan" className="text-sm text-red-600">{errors.kemitraan}</p>
                  )}
                </div>
              )}
            </div>
          </section>
        </CardContent>
      </Card>

      <div className="mt-3">
        <AnakSection
          anak={value.anak}
          errors={errors}
          onChange={ubahAnak}
          onTambah={tambahAnak}
          onHapus={hapusAnak}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Perubahan jumlah anak hanya memengaruhi order baru. Order lama memakai data anak saat dibuat.
      </p>
    </>
  )
}
