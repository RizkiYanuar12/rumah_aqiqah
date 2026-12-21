'use client'

import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { type HppKomponenOpt, type KategoriKomponen } from '@/lib/hpp-types'
import { kirim, normKategori } from './logic'
import { kategoriHargaPerUnit } from '@/lib/hpp-types'
import ModalShell, { btnGhost, btnMarun } from './ui'

const modalInputCls =
  'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

const formatRibuan = (raw: string): string => {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('id-ID') : ''
}

const parseNominal = (raw: string): number | null => {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits) : null
}

export default function FormTambah({
  komponen,
  kategoriOptions,
  tanggal,
  idLokasi,
  initialId,
  privilegePoOptions,
  onClose,
  onDone,
}: {
  komponen: HppKomponenOpt[]
  kategoriOptions: KategoriKomponen[]
  tanggal: string
  idLokasi: string
  initialId?: string
  privilegePoOptions: string[]
  onClose: () => void
  onDone: () => void
}) {
  const existing = initialId ? komponen.find((k) => k.id === initialId) : undefined
  const isNew = !existing

  const [namaKomponen, setNamaKomponen] = useState('')
  const [kategori, setKategori] = useState('')
  const [poPrivilege, setPoPrivilege] = useState('')
  const [jenis, setJenis] = useState('')
  const [tipe, setTipe] = useState('')
  const [porsi, setPorsi] = useState('')
  const [hpp, setHpp] = useState('')
  const [harga, setHarga] = useState('')
  const [mulai, setMulai] = useState(tanggal)
  const [sampai, setSampai] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const kategoriAktif = existing ? existing.kategori : kategori
  const katNorm = normKategori(kategoriAktif)
  const unit = kategoriHargaPerUnit(katNorm)
  const butuhJenis = Boolean(existing && katNorm === 'HEWAN')

  const opsiKategori = useMemo(
    () => [...kategoriOptions].sort((a, b) => a.nama_komponen.localeCompare(b.nama_komponen)),
    [kategoriOptions],
  )

  const hppNum = parseNominal(hpp)
  const hargaNum = parseNominal(harga)
  const porsiNum = Number(porsi)

  const belumLengkap = isNew
    ? !namaKomponen.trim() ||
      !kategori ||
      hppNum == null ||
      hargaNum == null ||
      !mulai ||
      (!unit && (!tipe.trim() || !Number.isInteger(porsiNum) || porsiNum < 1))
    : unit
      ? hppNum == null || hargaNum == null || !mulai
      : !tipe.trim() ||
        !Number.isInteger(porsiNum) ||
        porsiNum < 1 ||
        hargaNum == null ||
        !mulai ||
        (butuhJenis && !jenis)

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      if (isNew) {
        await kirim('/api/hpp/komponen', 'POST', {
          nama_komponen: namaKomponen.trim(),
          kategori,
          po_privilege: poPrivilege || null,
          id_lokasi: idLokasi,
          tipe: unit ? '' : tipe.trim().toUpperCase(),
          porsi: unit ? undefined : porsiNum,
          hpp_satuan: hppNum,
          harga_jual: hargaNum,
          berlaku_mulai: mulai,
          berlaku_sampai: sampai || null,
        })
      } else if (unit) {
        await kirim('/api/hpp', 'PUT', {
          hpp_components_id: existing.id,
          jenis: '',
          tipe: '',
          id_lokasi: idLokasi,
          hpp_satuan: hppNum,
          harga_jual: hargaNum,
          berlaku_mulai: mulai,
          berlaku_sampai: sampai || null,
        })
      } else {
        const tipeBersih = tipe.trim().toUpperCase()
        const jenisBersih = butuhJenis ? jenis : ''
        if (hppNum != null) {
          await kirim('/api/hpp', 'PUT', {
            hpp_components_id: existing.id,
            jenis: jenisBersih,
            tipe: tipeBersih,
            id_lokasi: idLokasi,
            hpp_satuan: hppNum,
            berlaku_mulai: mulai,
            berlaku_sampai: sampai || null,
          })
        }
        await kirim('/api/hpp/jual', 'POST', {
          hpp_components_id: existing.id,
          jenis: jenisBersih,
          id_lokasi: idLokasi,
          tipe: tipeBersih,
          porsi: porsiNum,
          harga_jual: hargaNum,
          berlaku_mulai: mulai,
          berlaku_sampai: sampai || null,
        })
      }
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan komponen')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalShell
      label={isNew ? 'Tambah Komponen / Harga Jual' : `Tambah Harga Jual ${existing.nama_komponen}`}
      className="flex max-h-[92vh] w-[min(540px,96vw)] flex-col"
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="text-[17px] font-semibold text-foreground">
            {isNew ? 'Tambah Komponen / Harga Jual' : 'Tambah Varian / Harga Jual'}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isNew
              ? 'Lengkapi data komponen, estimasi HPP, serta harga jual per varian.'
              : `Komponen: ${existing.nama_komponen} · Kategori: ${existing.kategori}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Tutup"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {isNew && (
          <>
            <div>
              <label htmlFor="tambah-nama-komponen" className="block text-xs font-medium text-foreground">
                Nama Komponen Baru
              </label>
              <input
                id="tambah-nama-komponen"
                value={namaKomponen}
                onChange={(e) => setNamaKomponen(e.target.value)}
                placeholder="Contoh: Sate Bumbu Spesial, Kambing Guling, dll."
                className={`${modalInputCls} mt-1.5`}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Masukkan nama komponen baru yang belum terdaftar di katalog
              </p>
            </div>

            <div>
              <label htmlFor="tambah-kategori-komponen" className="block text-xs font-medium text-foreground">
                Kategori Komponen
              </label>
              <select
                id="tambah-kategori-komponen"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className={`${modalInputCls} mt-1.5 ${!kategori ? 'text-muted-foreground' : ''}`}
              >
                <option value="">Pilih kategori komponen...</option>
                {opsiKategori.map((kat) => (
                  <option key={kat.kode} value={kat.kode} className="text-foreground">
                    {kat.nama_komponen}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tambah-privilege-po" className="block text-xs font-medium text-foreground">
                Privilege PO (opsional)
              </label>
              <select
                id="tambah-privilege-po"
                value={poPrivilege}
                onChange={(e) => setPoPrivilege(e.target.value)}
                className={`${modalInputCls} mt-1.5`}
              >
                <option value="">Tanpa PO vendor</option>
                {privilegePoOptions.map((privilege) => (
                  <option key={privilege} value={privilege}>{privilege}</option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Komponen bertanda privilege akan muncul di PO Lainnya vendor yang cocok.
              </p>
            </div>
          </>
        )}

        {butuhJenis && (
          <div>
            <label htmlFor="tambah-jenis-hewan" className="block text-xs font-medium text-foreground">
              Jenis Hewan
            </label>
            <select
              id="tambah-jenis-hewan"
              value={jenis}
              onChange={(e) => setJenis(e.target.value)}
              className={`${modalInputCls} mt-1.5 ${!jenis ? 'text-muted-foreground' : ''}`}
            >
              <option value="">Pilih jenis hewan...</option>
              <option value="Betina" className="text-foreground">Betina</option>
              <option value="Jantan" className="text-foreground">Jantan</option>
            </select>
          </div>
        )}

        {unit ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Kategori {kategoriAktif} menggunakan tarif flat per unit (tanpa tipe dan porsi).
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tambah-tipe" className="block text-xs font-medium text-foreground">
                Tipe
              </label>
              <input
                id="tambah-tipe"
                value={tipe}
                onChange={(e) => setTipe(e.target.value)}
                placeholder="mis. A"
                className={`${modalInputCls} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor="tambah-porsi" className="block text-xs font-medium text-foreground">
                Porsi
              </label>
              <input
                id="tambah-porsi"
                value={porsi}
                onChange={(e) => setPorsi(e.target.value.replace(/\D/g, ''))}
                placeholder="50"
                inputMode="numeric"
                className={`${modalInputCls} mt-1.5 tabular-nums`}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tambah-hpp-satuan" className="block text-xs font-medium text-foreground">
              HPP Satuan (Modal)
            </label>
            <div className="relative mt-1.5">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                Rp
              </span>
              <input
                id="tambah-hpp-satuan"
                value={hpp}
                onChange={(e) => setHpp(formatRibuan(e.target.value))}
                placeholder="mis. 750.000"
                inputMode="numeric"
                className={`${modalInputCls} pl-9 tabular-nums`}
              />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {isNew || unit ? 'Estimasi biaya pokok per porsi / paket' : 'Opsional jika HPP varian sudah diset'}
            </p>
          </div>
          <div>
            <label htmlFor="tambah-harga-jual" className="block text-xs font-medium text-foreground">
              Harga Jual Komponen
            </label>
            <div className="relative mt-1.5">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                Rp
              </span>
              <input
                id="tambah-harga-jual"
                value={harga}
                onChange={(e) => setHarga(formatRibuan(e.target.value))}
                placeholder="mis. 1.100.000"
                inputMode="numeric"
                className={`${modalInputCls} pl-9 tabular-nums`}
              />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Harga resmi yang dibebankan ke pemesan
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tambah-berlaku-mulai" className="block text-xs font-medium text-foreground">
              Berlaku Mulai
            </label>
            <input
              id="tambah-berlaku-mulai"
              type="date"
              value={mulai}
              onChange={(e) => setMulai(e.target.value)}
              className={`${modalInputCls} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="tambah-berlaku-sampai" className="block text-xs font-medium text-foreground">
              Berlaku s.d.
            </label>
            <input
              id="tambah-berlaku-sampai"
              type="date"
              value={sampai}
              onChange={(e) => setSampai(e.target.value)}
              className={`${modalInputCls} mt-1.5`}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Kosongkan untuk berlaku terus
            </p>
          </div>
        </div>

        {err && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {err}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={busy} className={btnGhost}>
            Batal
          </button>
          <button type="button" onClick={simpan} disabled={busy || belumLengkap} className={btnMarun}>
            {busy ? 'Menyimpan…' : isNew ? 'Simpan Komponen' : 'Simpan Harga'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}
