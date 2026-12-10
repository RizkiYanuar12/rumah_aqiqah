'use client'

import { useState } from 'react'
import { Landmark, Wallet, Clipboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fmtNum, fmtRp } from '@/lib/utils/format'
import { waMeLink } from '@/lib/closing'
import {
    VA_BANKS,
    isVaBank,
    vaBankLabel,
    type PembayaranRow,
    type Tagihan,
    type VaBank,
} from '@/lib/payments/types'

// status NICEPAY: 0 deposit, 1 reversal, 3 belum bayar, 4 expired/cancel.
const LABEL_STATUS_VA: Record<string, string> = {
    '0': 'dana masuk',
    '1': 'reversal',
    '3': 'belum dibayar',
    '4': 'kedaluwarsa/dibatalkan',
}

const BTN =
    'inline-flex min-h-11 items-center justify-center rounded-lg border border-input px-3 text-[15px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50'

const LABEL_STATUS: Record<string, string> = {
    PAID: 'Berhasil',
    PENDING: 'Menunggu pembayaran',
    VERIFY: 'Verifikasi',
    INVALID: 'Dibatalkan',
}

function fmtWib(iso: string | Date) {
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
    }).format(new Date(iso))
}

function batasVa(createdAt: string) {
    const wib = new Date(new Date(createdAt).getTime() + 7 * 3600_000 + 86400_000)
    return new Date(
        Date.UTC(
            wib.getUTCFullYear(),
            wib.getUTCMonth(),
            wib.getUTCDate(),
            16,
            59,
            59
        )
    )
}

function sisaWaktu(deadline: Date) {
    const menit = Math.floor((deadline.getTime() - Date.now()) / 60_000)
    if (menit <= 0) return 'Kedaluwarsa'
    const hari = Math.floor(menit / 1440)
    const jam = Math.floor((menit % 1440) / 60)
    const sisaMenit = menit % 60
    if (hari > 0) return `${hari} hari ${jam} jam`
    if (jam > 0) return `${jam} jam ${sisaMenit} menit`
    return `${sisaMenit} menit`
}

function formatRibuan(value: string) {
    const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function angkaNominal(value: string) {
    return Number(value.replace(/\D/g, ''))
}

type Pengirim = { nama: string | null; bank: string | null }

type PengirimEdit = { id: string; nama: string; bank: string }

function pengirimVa(r: PembayaranRow): Pengirim | null {
    const p = r.raw_payload?.['pengirim']
    if (!p || typeof p !== 'object') return null
    const o = p as Record<string, unknown>
    return {
        nama: typeof o.nama === 'string' && o.nama ? o.nama : null,
        bank: typeof o.bank === 'string' && o.bank ? o.bank : null,
    }
}

function tabBayar(metode: string | null | undefined, canMakeVa: boolean): 'va' | 'manual' {
    if (metode === 'CASH' || metode === 'TRANSFER') return 'manual'
    if (metode === 'VA') return 'va'
    return canMakeVa ? 'va' : 'manual'
}

function gabungRiwayat(rows: PembayaranRow[]): PembayaranRow[] {
    const dibayar = new Set<string>()
    for (const r of rows) {
        if (r.gateway_ref?.startsWith('trx:')) dibayar.add(r.gateway_ref.slice(4))
    }
    return rows.filter(
        (r) => !(r.gateway_ref?.startsWith('va:') && dibayar.has(r.gateway_ref.slice(3))),
    )
}

export default function PanelBayar({
    orderId,
    tagihan,
    riwayat,
    namaCustomer,
    noHp,
    jatuhTempo,
    canPay,
    canMakeVa,
    metodePembayaran,
    onChanged,
}: {
    orderId: number
    tagihan?: Tagihan
    riwayat?: PembayaranRow[]
    namaCustomer?: string | null
    noHp?: string | null
    jatuhTempo?: string
    canPay: boolean
    canMakeVa: boolean
    metodePembayaran?: string | null
    onChanged: () => void
}) {
    const [saving, setSaving] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [info, setInfo] = useState<string | null>(null)
    const [total, setTotal] = useState('')
    const [nama, setNama] = useState('')
    const [bank, setBank] = useState('')
    const [vaTotal, setVaTotal] = useState('')
    const [bankVa, setBankVa] = useState<VaBank>(() => {
        const aktif = (riwayat ?? []).find((r) => r.status_payment === 'PENDING' && r.va_number)
        const kode = String(aktif?.bank_tujuan ?? '')
        return isVaBank(kode) ? kode : 'CENA'
    })
    const [editPengirim, setEditPengirim] = useState<PengirimEdit | null>(null)
    const [metodeBayar, setMetodeBayar] = useState<'va' | 'manual'>(() =>
        tabBayar(metodePembayaran, canMakeVa),
    )

    const sisa = tagihan?.sisaBayar ?? 0
    const statusBayar = tagihan?.statusBayar ?? 'BELUM_BAYAR'
    const rows = riwayat ?? []
    const tampil = gabungRiwayat(rows)
    const va = rows.find((r) => r.status_payment === 'PENDING' && r.va_number) ?? null
    const lunas = statusBayar === 'LUNAS' || sisa <= 0
    const pesanVa = va
        ? `Halo ${namaCustomer ?? ''}, berikut nomor Virtual Account untuk pembayaran pesanan Anda:\n\n${vaBankLabel(va.bank_tujuan)} VA: ${va.va_number}\nNominal: ${fmtRp(va.total_bayar)}\nBatas bayar: ${fmtWib(batasVa(va.created_at))} WIB\n\nTerima kasih, Rumah Aqiqah.`
        : ''
    const linkVa = waMeLink(noHp, pesanVa)

    async function call(
        key: string,
        url: string,
        body: Record<string, unknown>
    ): Promise<boolean> {
        setSaving(key)
        setError(null)
        setInfo(null)
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            })
            const json = await res.json().catch(() => null)
            if (!res.ok) {
                const message = json?.error ?? json?.message ?? 'Gagal memproses pembayaran'
                setError(json?.code ? `${message} (kode: ${json.code})` : message)
                onChanged()
                return false
            }
            const overpay = Number(json?.overpay ?? 0)
            const cekStatus = body.action === 'cek_status'
            const statusVa = LABEL_STATUS_VA[String(json?.status ?? '')] ?? ''
            setInfo(
                overpay > 0
                    ? `Dana masuk, pembayaran tercatat. Kelebihan ${fmtRp(overpay)}`
                    : body.action === 'isi_pengirim'
                      ? 'Data pengirim disimpan'
                      : cekStatus && json?.paid === false
                        ? `Belum ada dana masuk${statusVa ? ` (NICEPAY: ${statusVa})` : ''}`
                        : cekStatus && json?.paid === true
                          ? 'Dana masuk - pembayaran tercatat'
                          : json?.code === 'LUNAS'
                            ? 'Pembayaran lunas'
                            : json?.code === 'DUPLIKAT'
                              ? 'Dana sudah tercatat sebelumnya'
                              : json?.dicatat === true
                                ? 'Pembayaran tercatat'
                                : json?.replaced === true
                                  ? 'VA lama dinonaktifkan, VA baru dibuat'
                                  : 'OK'
            )
            if (body.action === 'isi_pengirim') setEditPengirim(null)
            setTotal('')
            onChanged()
            return true
        } catch {
            setError('Jaringan bermasalah, coba lagi')
            return false
        } finally {
            setSaving(null)
        }
    }

    return (
        <div className="mt-3 space-y-3">
            <section className="rounded-xl border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        Ringkasan pembayaran
                    </p>
                    {jatuhTempo && (
                        <p className="text-xs font-medium text-red-600">Jatuh Tempo: {jatuhTempo}</p>
                    )}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                    <div className="rounded-lg border bg-muted/30 p-2.5">
                        <p className="text-[11px] text-muted-foreground">Total Tagihan</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-maroon">
                            {fmtRp(tagihan?.hargaFinal ?? 0)}
                        </p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-2.5">
                        <p className="text-[11px] text-muted-foreground">Total Terbayar</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700">
                            {fmtRp(tagihan?.totalTerbayar ?? 0)}
                        </p>
                    </div>
                    <div className="rounded-lg border border-red-300 bg-red-50 p-2.5">
                        <p className="text-[11px] text-red-600">Sisa Tagihan</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-red-700">
                            {fmtRp(sisa)}
                        </p>
                    </div>
                </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span aria-hidden className="size-1.5 rounded-full bg-emas" />
                    <h4 className="text-sm font-semibold text-maroon">Penerimaan Pembayaran</h4>
                </div>
                <p className="text-xs text-muted-foreground">Pilih salah satu metode</p>
            </div>

            <div
                role="tablist"
                aria-label="Metode penerimaan pembayaran"
                className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={metodeBayar === 'va'}
                    onClick={() => setMetodeBayar('va')}
                    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none sm:text-sm ${
                        metodeBayar === 'va'
                            ? 'bg-background shadow-sm text-maroon'
                            : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <Landmark className="size-4" aria-hidden />
                    Virtual Account (Otomatis)
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={metodeBayar === 'manual'}
                    onClick={() => setMetodeBayar('manual')}
                    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none sm:text-sm ${
                        metodeBayar === 'manual'
                            ? 'bg-background shadow-sm text-maroon'
                            : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <Wallet className="size-4" aria-hidden />
                    Catat Transfer Manual / Kasir
                </button>
            </div>

            {metodeBayar === 'va' && (
                <div className="space-y-3">
            {va && (
                <section className="overflow-hidden rounded-xl border border-emerald-200 bg-white">
                    <div className="flex flex-wrap items-center gap-3 border-b border-emerald-100 bg-emerald-50/60 px-4 py-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                            {vaBankLabel(va.bank_tujuan).slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-maroon">
                                {vaBankLabel(va.bank_tujuan)} Virtual Account
                            </p>
                            <p className="text-xs text-muted-foreground">Menunggu pembayaran</p>
                        </div>
                        <span className="rounded-full border border-emas/60 bg-emas/15 px-2 py-0.5 text-xs font-semibold text-maroon">
                            Cekva 24 jam
                        </span>
                    </div>
                    <div className="space-y-3 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xl font-semibold tracking-wide tabular-nums">{va.va_number}</p>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => navigator.clipboard?.writeText(va.va_number ?? '')}
                                    className={BTN}
                                >
                                    <Clipboard className="size-4" aria-hidden />
                                </button>
                                {canPay && (
                                    <button
                                        type="button"
                                        disabled={saving !== null}
                                        onClick={() =>
                                            call('cek', `/api/orders/${orderId}/pembayaran`, { action: 'cek_status' })
                                        }
                                        className={BTN}
                                    >
                                        {saving === 'cek' ? 'Mengecek…' : 'Cek Status Webhook'}
                                    </button>
                                )}
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Bayar via ATM / MB / VA {vaBankLabel(va.bank_tujuan)}
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-lg border bg-muted/30 p-3">
                                <p className="text-xs text-muted-foreground">Atas nama VA</p>
                                <p className="mt-0.5 text-sm font-medium break-words">{namaCustomer ?? '-'}</p>
                            </div>
                            <div className="rounded-lg border bg-muted/30 p-3">
                                <p className="text-xs text-muted-foreground">Nominal total pembayaran</p>
                                <p className="mt-0.5 text-sm font-semibold tabular-nums text-maroon">
                                    {fmtRp(va.total_bayar)}
                                </p>
                                <p className="text-xs text-muted-foreground">Belum termasuk biaya admin</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emas/50 bg-emas/10 px-3 py-2 text-xs text-maroon">
                            <span className="tabular-nums">Batas Bayar: {fmtWib(batasVa(va.created_at))} WIB</span>
                            <span className="font-semibold tabular-nums">{sisaWaktu(batasVa(va.created_at))}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {linkVa && (
                                <a
                                    href={linkVa}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                >
                                    Kirim ke WhatsApp Customer
                                </a>
                            )}
                            {canPay && (
                                <button
                                    type="button"
                                    disabled={saving !== null}
                                    onClick={() =>
                                        call('cek', `/api/orders/${orderId}/pembayaran`, { action: 'cek_status' })
                                    }
                                    className={BTN}
                                >
                                    {saving === 'cek' ? 'Mengecek…' : 'Cek Status'}
                                </button>
                            )}
                        </div>
                    </div>
                </section>
            )}

                </div>
            )}

            {metodeBayar === 'manual' && (
                <div className="space-y-3">
            {canPay && !lunas && (
                <section className="overflow-hidden rounded-xl border bg-card">
                    <div className="flex flex-wrap items-start gap-3 border-b bg-muted/30 px-4 py-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-maroon">
                            <Wallet className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                            <h5 className="text-sm font-semibold text-maroon">
                                Pencatatan Pembayaran Manual
                            </h5>
                            <p className="text-xs text-muted-foreground">
                                Catat jika pelanggan transfer manual rekening kantor atau setor tunai kasir.
                            </p>
                        </div>
                        <span className="rounded-full border border-input bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            Perlu Verifikasi Admin
                        </span>
                    </div>
                    <div className="space-y-3 p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label htmlFor={`total-${orderId}`}>Nominal yang Diterima *</Label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                                        Rp
                                    </span>
                                    <Input
                                        id={`total-${orderId}`}
                                        type="text"
                                        inputMode="numeric"
                                        placeholder={fmtNum(sisa)}
                                        value={total}
                                        onChange={(e) => setTotal(formatRibuan(e.target.value))}
                                        className="h-11 w-full pl-9 text-sm tabular-nums"
                                    />
                                </div>
                            </div>
                            <div className="grid gap-1">
                                <Label htmlFor={`nama-${orderId}`}>Nama Pemilik Rekening Pengirim *</Label>
                                <Input
                                    id={`nama-${orderId}`}
                                    placeholder="Contoh: Muhammad Reza"
                                    value={nama}
                                    onChange={(e) => setNama(e.target.value)}
                                    className="h-11 w-full text-sm"
                                />
                            </div>
                            <div className="grid gap-1 sm:col-span-2">
                                <Label htmlFor={`bank-${orderId}`}>Bank Pengirim *</Label>
                                <Input
                                    id={`bank-${orderId}`}
                                    placeholder="Contoh: BCA / Bank Jago / Livin Mandiri"
                                    value={bank}
                                    onChange={(e) => setBank(e.target.value)}
                                    className="h-11 w-full text-sm"
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                            <p className="text-xs text-muted-foreground">
                                Catatan ini langsung mengurangi sisa tagihan.
                            </p>
                            <Button
                                type="button"
                                disabled={saving !== null}
                                onClick={() =>
                                    call(
                                        'manual',
                                        `/api/orders/${orderId}/pembayaran`,
                                        {
                                            action: 'manual',
                                            total: total ? angkaNominal(total) : sisa,
                                            nama: nama.trim() || null,
                                            bank: bank.trim() || null,
                                        }
                                    )
                                }
                                className="min-h-11 rounded-full bg-emas px-4 text-sm font-bold text-maroon hover:bg-emas-hover"
                            >
                                {saving === 'manual' ? 'Menyimpan…' : 'Catat & Simpan Bayar'}
                            </Button>
                        </div>
                    </div>
                </section>
            )}

                </div>
            )}

            {metodeBayar === 'va' && (
                <div className="space-y-3">
            {canMakeVa && !lunas && (
                <section className="overflow-hidden rounded-xl border border-emas/40 bg-card">
                    <div className="flex flex-wrap items-start gap-3 border-b border-emas/30 bg-emas/10 px-4 py-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emas/20 text-maroon">
                            <Landmark className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                            <h5 className="text-sm font-semibold text-maroon">
                                {va ? 'Ganti Tagihan Virtual Account' : 'Buat Tagihan Virtual Account'}
                            </h5>
                            <p className="text-xs text-muted-foreground">
                                Nomor rekening khusus pelanggan, status pesanan otomatis lunas saat ditransfer.
                            </p>
                        </div>
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            Verifikasi Otomatis 24 Jam
                        </span>
                    </div>
                    <div className="space-y-4 p-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid content-start gap-1.5">
                                <Label htmlFor={`va-total-${orderId}`}>Nominal Tagihan VA</Label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                                        Rp
                                    </span>
                                    <Input
                                        id={`va-total-${orderId}`}
                                        type="text"
                                        inputMode="numeric"
                                        placeholder={fmtNum(sisa)}
                                        value={vaTotal}
                                        onChange={(e) => setVaTotal(formatRibuan(e.target.value))}
                                        className="h-11 w-full pl-9 pr-12 text-sm tabular-nums"
                                    />
                                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                                        IDR
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">Masa berlaku tagihan: 24 jam</p>
                            </div>
                            <div className="grid content-start gap-1.5">
                                <Label htmlFor={`va-bank-${orderId}`}>Bank Tujuan VA</Label>
                                <select
                                    id={`va-bank-${orderId}`}
                                    value={bankVa}
                                    onChange={(e) => setBankVa(e.target.value as VaBank)}
                                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                >
                                    {VA_BANKS.map((b) => (
                                        <option key={b.code} value={b.code}>
                                            {b.label} Virtual Account
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-muted-foreground">Pilih bank tujuan transfer.</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emas/30 pt-3">
                            <p className="text-xs text-muted-foreground">
                                Sisa setelah pembayaran:{' '}
                                <span className="font-semibold tabular-nums text-maroon">
                                    {fmtRp(Math.max(0, sisa - (vaTotal === '' ? sisa : angkaNominal(vaTotal))))}
                                </span>
                                {vaTotal !== '' && angkaNominal(vaTotal) >= sisa ? ' (Lunas)' : ''}
                            </p>
                            <Button
                                type="button"
                                disabled={saving !== null}
                                onClick={() => {
                                    const nominal = vaTotal === '' ? sisa : angkaNominal(vaTotal)
                                    if (!Number.isInteger(nominal) || nominal <= 0) {
                                        setError('Nominal VA harus bilangan bulat lebih dari 0')
                                        return
                                    }
                                    if (nominal > sisa) {
                                        setError('Nominal VA melebihi sisa tagihan')
                                        return
                                    }
                                    setVaTotal('')
                                    void call('va', `/api/orders/${orderId}/va`, {
                                        total: nominal,
                                        bank: bankVa,
                                    })
                                }}
                                className="min-h-11 w-full rounded-full bg-emas px-5 text-sm font-bold whitespace-nowrap text-maroon hover:bg-emas-hover sm:w-auto"
                            >
                                {saving === 'va' ? (
                                    'Membuat VA…'
                                ) : va ? (
                                    'GANTI VIRTUAL ACCOUNT →'
                                ) : (
                                    'BUAT VIRTUAL ACCOUNT →'
                                )}
                            </Button>
                        </div>
                    </div>
                </section>
            )}

                </div>
            )}

            {error && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                </p>
            )}
            {info && (
                <p className="rounded-lg border border-emas/60 bg-emas/10 px-3 py-2 text-sm text-maroon">
                    {info}
                </p>
            )}

            <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs tracking-wide text-muted-foreground uppercase">
                        Riwayat pembayaran order ini
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {tampil.length} transaksi
                    </p>
                </div>
                {tampil.length === 0 ? (
                    <div className="mt-2 rounded-xl border bg-muted/20 px-3 py-6 text-center text-sm text-muted-foreground">
                        Belum ada riwayat transaksi yang tercatat untuk pesanan #{orderId}.
                    </div>
                ) : (
                    <ul className="mt-2 space-y-2">
                        {tampil.map((r) => {
                            const isVa = r.sumber === 'VA'
                            const pengirim = isVa ? pengirimVa(r) : null
                            const namaTampil = isVa
                                ? r.gateway_ref?.startsWith('va:')
                                    ? null
                                    : (pengirim?.nama ?? r.nama_pembayar ?? namaCustomer)
                                : r.nama_pembayar
                            const bankTampil = isVa ? pengirim?.bank : r.nama_bank
                            const adaPengirim = Boolean(namaTampil || bankTampil)
                            const bisaIsiPengirim =
                                canPay && isVa && r.status_payment === 'PAID'
                            const judul = r.gateway_ref?.startsWith('va:')
                                ? 'Virtual Account dibuat'
                                : isVa
                                    ? 'Pembayaran Virtual Account'
                                    : 'Pembayaran manual'
                            const sumberTeks = [
                                isVa ? vaBankLabel(r.bank_tujuan) : bankTampil,
                                namaTampil,
                                fmtWib(r.created_at),
                            ].filter(Boolean).join(' · ')
                            return (
                                <li key={r.id_bayar} className="rounded-xl border bg-card p-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium break-words">{judul}</p>
                                            <p className="mt-0.5 text-xs text-muted-foreground break-words">
                                                {sumberTeks || '-'}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-semibold tabular-nums">
                                                {fmtRp(r.total_bayar)}
                                            </p>
                                            <span
                                                className={`mt-1 inline-block rounded border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ${
                                                    r.status_payment === 'PAID'
                                                        ? 'border-hijau/70 bg-hijau/15 text-emerald-800'
                                                        : r.status_payment === 'PENDING'
                                                          ? 'border-emas/70 bg-emas/15 text-maroon'
                                                          : r.status_payment === 'VERIFY'
                                                            ? 'border-blue-300 bg-blue-50 text-blue-700'
                                                            : 'border-red-300 bg-red-50 text-red-700'
                                                }`}
                                            >
                                                {LABEL_STATUS[r.status_payment] ?? r.status_payment}
                                            </span>
                                        </div>
                                    </div>
                                    {(r.raw_payload?.kind === 'OVERPAY' || r.raw_payload?.kind === 'ORDER_BATAL') && (
                                        <p className="mt-2 text-xs text-muted-foreground">
                                            {r.raw_payload.kind === 'OVERPAY'
                                                ? 'Kelebihan bayar'
                                                : 'Order batal'}
                                        </p>
                                    )}
                                    {bisaIsiPengirim &&
                                        (editPengirim?.id === r.id_bayar ? (
                                            <div className="mt-2 flex w-full flex-wrap items-center gap-2">
                                                <Input
                                                    aria-label="Nama pengirim"
                                                    placeholder="Nama pengirim"
                                                    value={editPengirim.nama}
                                                    onChange={(e) =>
                                                        setEditPengirim({
                                                            ...editPengirim,
                                                            nama: e.target.value,
                                                        })
                                                    }
                                                    className="h-11 w-40 text-sm"
                                                />
                                                <Input
                                                    aria-label="Bank pengirim"
                                                    placeholder="Bank pengirim"
                                                    value={editPengirim.bank}
                                                    onChange={(e) =>
                                                        setEditPengirim({
                                                            ...editPengirim,
                                                            bank: e.target.value,
                                                        })
                                                    }
                                                    className="h-11 w-32 text-sm"
                                                />
                                                <button
                                                    type="button"
                                                    disabled={saving !== null}
                                                    onClick={() =>
                                                        call(
                                                            `pengirim-${r.id_bayar}`,
                                                            `/api/orders/${orderId}/pembayaran`,
                                                            {
                                                                action: 'isi_pengirim',
                                                                id_bayar: r.id_bayar,
                                                                nama: editPengirim.nama,
                                                                bank: editPengirim.bank,
                                                            }
                                                        )
                                                    }
                                                    className={BTN}
                                                >
                                                    {saving === `pengirim-${r.id_bayar}`
                                                        ? 'Menyimpan…'
                                                        : 'Simpan'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditPengirim(null)}
                                                    className="text-sm underline underline-offset-2 hover:text-brand"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditPengirim({
                                                        id: r.id_bayar,
                                                        nama: namaTampil ?? '',
                                                        bank: pengirim?.bank ?? '',
                                                    })
                                                }
                                                className="mt-2 text-sm underline underline-offset-2 hover:text-brand"
                                            >
                                                {adaPengirim ? 'Ubah pengirim' : 'Isi pengirim'}
                                            </button>
                                        ))}
                                    {canPay && r.status_payment === 'INVALID' && r.va_number && r.gateway_ref?.startsWith('va:') && (
                                        <button
                                            type="button"
                                            disabled={saving !== null}
                                            onClick={() =>
                                                call(`cek-${r.id_bayar}`, `/api/orders/${orderId}/pembayaran`, {
                                                    action: 'cek_status',
                                                    id_bayar: r.id_bayar,
                                                })
                                            }
                                            className="mt-2 text-sm underline underline-offset-2 hover:text-brand"
                                        >
                                            {saving === `cek-${r.id_bayar}` ? 'Mengecek dana…' : 'Cek dana VA lama'}
                                        </button>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                )}
            </section>
        </div>
    )
}
