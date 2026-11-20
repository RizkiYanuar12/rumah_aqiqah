export const JENIS_KELAMIN = ['Laki-Laki', 'Perempuan'] as const

export type AnakInput = {
  nama_anak: string
  tanggal_lahir: string
  tempat_lahir: string
  jenis_kelamin: string
  nama_ayah: string
  nama_ibu: string
  keterangan: string
}

export const anakKosong = (): AnakInput => ({
  nama_anak: '',
  tanggal_lahir: '',
  tempat_lahir: '',
  jenis_kelamin: '',
  nama_ayah: '',
  nama_ibu: '',
  keterangan: '',
})

export function anakFieldErrors(anak: AnakInput[]): Record<string, string> {
  const e: Record<string, string> = {}
  anak.forEach((a, i) => {
    const p = `anak.${i}`
    if (!String(a.nama_anak ?? '').trim()) e[`${p}.nama_anak`] = 'Nama anak wajib diisi'
    if (!(JENIS_KELAMIN as readonly string[]).includes(a.jenis_kelamin)) {
      e[`${p}.jenis_kelamin`] = 'Pilih jenis kelamin'
    }
    const tanggal = String(a.tanggal_lahir ?? '').trim()
    if (!tanggal || isNaN(+new Date(tanggal))) e[`${p}.tanggal_lahir`] = 'Tanggal lahir wajib diisi'
    if (!String(a.tempat_lahir ?? '').trim()) e[`${p}.tempat_lahir`] = 'Tempat lahir wajib diisi'
    if (!String(a.nama_ayah ?? '').trim()) e[`${p}.nama_ayah`] = 'Nama ayah wajib diisi'
    if (!String(a.nama_ibu ?? '').trim()) e[`${p}.nama_ibu`] = 'Nama ibu wajib diisi'
  })
  return e
}

export type HasilValidasiAnak =
  | { ok: true; data: AnakInput[] }
  | { ok: false; error: string; field: string }

export function validasiAnak(raw: unknown): HasilValidasiAnak {
  const list = Array.isArray(raw) ? raw : []
  if (!list.length) return { ok: false, error: 'Data anak wajib diisi', field: 'anak' }

  const data: AnakInput[] = list.map((v: unknown) => {
    const r = (v ?? {}) as Record<string, unknown>
    return {
      nama_anak: String(r.nama_anak ?? '').trim(),
      tanggal_lahir: String(r.tanggal_lahir ?? '').trim(),
      tempat_lahir: String(r.tempat_lahir ?? '').trim(),
      jenis_kelamin: String(r.jenis_kelamin ?? '').trim(),
      nama_ayah: String(r.nama_ayah ?? '').trim(),
      nama_ibu: String(r.nama_ibu ?? '').trim(),
      keterangan: String(r.keterangan ?? '').trim(),
    }
  })

  const first = Object.entries(anakFieldErrors(data))[0]
  if (first) return { ok: false, field: first[0], error: first[1] }
  return { ok: true, data }
}
