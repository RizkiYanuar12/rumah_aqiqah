'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { JENIS_KELAMIN, type AnakInput } from '@/lib/anak'

export default function AnakSection({
  anak,
  errors,
  onChange,
  onTambah,
  onHapus,
}: {
  anak: AnakInput[]
  errors: Record<string, string>
  onChange: (i: number, key: keyof AnakInput, value: string) => void
  onTambah: () => void
  onHapus: (i: number) => void
}) {
  const err = (i: number, key: keyof AnakInput) => errors[`anak.${i}.${key}`]

  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">Data anak</CardHeader>
      <CardContent className="space-y-4">
        {anak.map((a, i) => (
          <div key={i} className="grid gap-4 rounded-xl border border-input/60 p-4 md:grid-cols-2">
            <div className="flex items-center justify-between md:col-span-2">
              <p className="text-sm font-semibold text-brand">Anak {i + 1}</p>
              {anak.length > 1 && (
                <Button type="button" variant="outline" size="sm" onClick={() => onHapus(i)}>
                  Hapus
                </Button>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`anak-${i}-nama`}>
                <span className="text-brand"> Nama anak *</span>
              </Label>
              <Input
                id={`anak-${i}-nama`}
                value={a.nama_anak}
                aria-invalid={!!err(i, 'nama_anak')}
                aria-describedby={err(i, 'nama_anak') ? `err-anak-${i}-nama` : undefined}
                onChange={(e) => onChange(i, 'nama_anak', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
              {err(i, 'nama_anak') && (
                <p id={`err-anak-${i}-nama`} className="text-sm text-red-600">{err(i, 'nama_anak')}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <span className="text-sm font-medium">
                <span className="text-brand"> Jenis kelamin *</span>
              </span>
              <div
                id={`anak-${i}-jekel`}
                role="radiogroup"
                tabIndex={-1}
                aria-invalid={!!err(i, 'jenis_kelamin')}
                aria-describedby={err(i, 'jenis_kelamin') ? `err-anak-${i}-jekel` : undefined}
                className="flex h-11 items-center gap-4 outline-none"
              >
                {JENIS_KELAMIN.map((jk) => (
                  <label key={jk} className="flex items-center gap-2 text-[15px]">
                    <input
                      type="radio"
                      name={`anak-${i}-jekel`}
                      value={jk}
                      checked={a.jenis_kelamin === jk}
                      onChange={() => onChange(i, 'jenis_kelamin', jk)}
                      className="h-4 w-4 accent-brand"
                    />
                    {jk}
                  </label>
                ))}
              </div>
              {err(i, 'jenis_kelamin') && (
                <p id={`err-anak-${i}-jekel`} className="text-sm text-red-600">{err(i, 'jenis_kelamin')}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`anak-${i}-lahir`}>
                <span className="text-brand"> Tanggal lahir *</span>
              </Label>
              <Input
                id={`anak-${i}-lahir`}
                type="date"
                value={a.tanggal_lahir}
                aria-invalid={!!err(i, 'tanggal_lahir')}
                aria-describedby={err(i, 'tanggal_lahir') ? `err-anak-${i}-lahir` : undefined}
                onChange={(e) => onChange(i, 'tanggal_lahir', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
              {err(i, 'tanggal_lahir') && (
                <p id={`err-anak-${i}-lahir`} className="text-sm text-red-600">{err(i, 'tanggal_lahir')}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`anak-${i}-tempat`}>
                <span className="text-brand"> Tempat lahir *</span>
              </Label>
              <Input
                id={`anak-${i}-tempat`}
                value={a.tempat_lahir}
                aria-invalid={!!err(i, 'tempat_lahir')}
                aria-describedby={err(i, 'tempat_lahir') ? `err-anak-${i}-tempat` : undefined}
                onChange={(e) => onChange(i, 'tempat_lahir', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
              {err(i, 'tempat_lahir') && (
                <p id={`err-anak-${i}-tempat`} className="text-sm text-red-600">{err(i, 'tempat_lahir')}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`anak-${i}-ayah`}>
                <span className="text-brand"> Nama ayah *</span>
              </Label>
              <Input
                id={`anak-${i}-ayah`}
                value={a.nama_ayah}
                aria-invalid={!!err(i, 'nama_ayah')}
                aria-describedby={err(i, 'nama_ayah') ? `err-anak-${i}-ayah` : undefined}
                onChange={(e) => onChange(i, 'nama_ayah', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
              {err(i, 'nama_ayah') && (
                <p id={`err-anak-${i}-ayah`} className="text-sm text-red-600">{err(i, 'nama_ayah')}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`anak-${i}-ibu`}>
                <span className="text-brand"> Nama ibu *</span>
              </Label>
              <Input
                id={`anak-${i}-ibu`}
                value={a.nama_ibu}
                aria-invalid={!!err(i, 'nama_ibu')}
                aria-describedby={err(i, 'nama_ibu') ? `err-anak-${i}-ibu` : undefined}
                onChange={(e) => onChange(i, 'nama_ibu', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
              {err(i, 'nama_ibu') && (
                <p id={`err-anak-${i}-ibu`} className="text-sm text-red-600">{err(i, 'nama_ibu')}</p>
              )}
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label htmlFor={`anak-${i}-ket`}>Keterangan</Label>
              <Input
                id={`anak-${i}-ket`}
                value={a.keterangan}
                onChange={(e) => onChange(i, 'keterangan', e.target.value)}
                className="h-11 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              />
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={onTambah}>
          + Tambah anak
        </Button>
      </CardContent>
    </Card>
  )
}
