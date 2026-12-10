'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Suspense, useMemo, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { HOME_BY_ROLE } from '@/lib/auth/access'
import { useNotifikasi } from '@/app/(app)/notifikasi-provider'
import LogoutButton from '@/components/logout'
import PilihLokasi, { type LokasiOpt } from '@/components/pilih-lokasi'
import { ChevronDown, MapPin } from 'lucide-react'

type item = { href: string; label: string }

const ROLE_LABEL: Record<string, { code: string; label: string; desc: string }> = {
    seo: { code: 'SE', label: 'SEO', desc: 'SEO Officer' },
    cso: { code: 'CS', label: 'CSO', desc: 'CSO Officer' },
    finance: { code: 'FN', label: 'Finance', desc: 'Finance Officer' },
    inventory: { code: 'INV', label: 'Inventory', desc: 'Inventory Officer' },
    branch_manager: { code: 'BM', label: 'Branch Manager', desc: 'Branch Manager' },
    branch_operation: { code: 'BO', label: 'Branch Operation', desc: 'Branch Operation' },
}

// Grup menu topbar; urutan href juga jadi urutan item di dropdown.
const NAV_GROUPS: { label: string; hrefs: string[] }[] = [
    { label: 'Penjualan', hrefs: ['/laporan-penjualan', '/laporan-penjualan/detail'] },
    { label: 'Transaksi & Order', hrefs: ['/closing', '/orders'] },
    { label: 'Pengadaan & Dapur', hrefs: ['/orders/po-hewan', '/orders/po-masak', '/orders/po-dekorasi', '/orders/po-fotografer', '/resep', '/resep/harga-jual'] },
    { label: 'Logistik & Stok', hrefs: ['/inventory/cabang', '/inventory/pergerakan', '/inventory/history'] },
    { label: 'Keuangan', hrefs: ['/keuangan/pengeluaran'] }
]

const NAV_GROUPS_ROLE: Record<string, { label: string; hrefs: string[] }[]> = {
    finance: [
        { label: 'Dashboard Penjualan', hrefs: ['/laporan-penjualan'] },
        { label: 'Detail Penjualan', hrefs: ['/laporan-penjualan/detail'] },
        { label: 'Keuangan', hrefs: ['/keuangan/pengeluaran'] },
        { label: 'Transaksi & Order', hrefs: ['/orders'] },
    ],
    branch_operation: [
        { label: 'Dashboard Penjualan', hrefs: ['/laporan-penjualan'] },
        { label: 'Detail Penjualan', hrefs: ['/laporan-penjualan/detail'] },
    ],
    inventory: [
        { label: 'Dashboard Stok', hrefs: ['/inventory/dashboard'] },
        { label: 'Stok', hrefs: ['/inventory/pusat', '/inventory/stock-cabang'] },
        { label: 'Pengajuan & History', hrefs: ['/inventory/history', '/inventory/pergerakan'] }
    ]
}

const DESKRIPSI: Record<string, string> = {
    '/laporan-penjualan': 'Ringkasan penjualan cabang',
    '/laporan-penjualan/detail': 'Detail Penjualan per COA',
    '/closing': 'Daftar closing siap diteruskan ke CSO',
    '/orders': 'Monitoring status SPK & invoice',
    '/orders/po-hewan': 'Purchase order hewan',
    '/orders/po-masak': 'Purchase order masak',
    '/orders/po-dekorasi': 'Purchase order dekorasi',
    '/orders/po-fotografer': 'Purchase order fotografer',
    '/resep': 'Paket & komposisi HPP',
    '/resep/harga-jual': 'Harga jual komponen',
    '/inventory/dashboard': 'Ringkasan stok',
    '/inventory/cabang': 'Kelola stok cabang dan ajukan restok',
    '/inventory/pergerakan': 'Riwayat pergerakan barang',
    '/inventory/stock-cabang': 'Monitoring stok seluruh cabang',
    '/inventory/history': 'Pengajuan restok',
    '/inventory/pusat': 'Stok gudang pusat',
    '/keuangan/pengeluaran': 'Pengeluaran operasional',
}

export default function AppTopbar({
    items,
    role,
    namaUser = 'Pengguna',
    idLokasi,
    lokasi,
    bolehPilihLokasi,
}: {
    items: item[]
    role?: string
    namaUser?: string
    idLokasi?: string
    lokasi: LokasiOpt[]
    bolehPilihLokasi: boolean
}) {
    const pathname = usePathname()
    const { pendingCount, kirimCount, lowStockCount, paymentNotifCount } = useNotifikasi()
    const [open, setOpen] = useState<string | null>(null)

    const aktif = items
        .filter((item) => pathname === item.href || pathname.startsWith(item.href + '/'))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href

    const groups = useMemo(() => {
        const byHref = new Map(items.map((i) => [i.href, i]))
        const sumber = (role && NAV_GROUPS_ROLE[role]) || NAV_GROUPS
        const out = sumber.map((grup) => ({
            label: grup.label,
            items: grup.hrefs
                .map((href) => byHref.get(href))
                .filter((it): it is item => Boolean(it)),
        })).filter((grup) => grup.items.length)
        // Jaga invariant: rute yang belum masuk grup tetap bisa diakses.
        const dikenal = new Set(out.flatMap((grup) => grup.items.map((i) => i.href)))
        const sisa = items.filter((i) => !dikenal.has(i.href))
        if (sisa.length) out.push({ label: 'Lainnya', items: sisa })
        return out
    }, [items, role])

    const roleInfo = role ? ROLE_LABEL[role] : undefined
    const home = (role && HOME_BY_ROLE[role]) || '/'
    const namaLokasi = lokasi.find((l) => l.id_lokasi === idLokasi)?.nama
    const tampilPicker =
        bolehPilihLokasi &&
        lokasi.length > 0 &&
        (role === 'branch_operation'
            ? pathname.startsWith('/laporan-penjualan')
            : role === 'finance'
              ? pathname.startsWith('/keuangan/pengeluaran')
              : false)
    const tampilLokasi = tampilPicker ? undefined : (namaLokasi ?? 'Semua Cabang')

    return (
        <header
            className="sticky top-0 z-30 border-b bg-background"
            onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}
        >
            <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 lg:px-6">
                <Link href={home} className="flex shrink-0 items-center" aria-label="Rumah Aqiqah">
                    <Image
                        src='/logo.png'
                        alt="Rumah Aqiqah"
                        width={627}
                        height={318}
                        priority
                        className="h-9 w-auto object-contain"
                    />
                </Link>

                <nav aria-label="Navigasi utama" className="min-w-0 flex-1">
                    <ul className="flex flex-wrap items-center gap-1">
                        {groups.map((grup) => {
                            if (grup.items.length === 1) {
                                return (
                                    <li key={grup.label}>
                                        <Link
                                            href={grup.items[0].href}
                                            aria-current={grup.items[0].href === aktif ? 'page' : undefined}
                                            className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm whitespace-nowrap transition ${
                                                grup.items[0].href === aktif
                                                    ? 'bg-brand/10 font-semibold text-brand'
                                                    : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
                                            }`}
                                        >
                                            {grup.label}
                                            {grup.items[0].href === '/orders' && paymentNotifCount > 0 && (
                                                <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                                                    {paymentNotifCount}
                                                </span>
                                            )}
                                        </Link>
                                    </li>
                                )
                            }
                            const isOpen = open === grup.label
                            const isAktif = grup.items.some((it) => it.href === aktif)
                            return (
                                <li key={grup.label} className="relative">
                                    <button
                                        type="button"
                                        aria-expanded={isOpen}
                                        aria-haspopup="menu"
                                        onClick={() => setOpen(isOpen ? null : grup.label)}
                                        className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm whitespace-nowrap transition ${
                                            isAktif
                                                ? 'bg-brand/10 font-semibold text-brand'
                                                : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
                                        }`}
                                    >
                                        {grup.label}
                                        <ChevronDown
                                            aria-hidden
                                            className={`size-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    {isOpen && (
                                        <>
                                            <div
                                                className="fixed inset-0 z-40"
                                                aria-hidden
                                                onClick={() => setOpen(null)}
                                            />
                                            <div
                                                role="menu"
                                                aria-label={grup.label}
                                                className="absolute top-full left-0 z-50 mt-2 w-72 rounded-xl border border-maroon/10 bg-white p-1.5 shadow-lg"
                                            >
                                                {grup.items.map((it) => (
                                                    <Link
                                                        key={it.href}
                                                        href={it.href}
                                                        role="menuitem"
                                                        onClick={() => setOpen(null)}
                                                        aria-current={it.href === aktif ? 'page' : undefined}
                                                        className="block rounded-lg px-3 py-2 transition-colors hover:bg-brand/5 focus-visible:bg-brand/5 focus-visible:outline-none"
                                                    >
                                                        <span className="flex items-center gap-2 text-sm font-semibold text-maroon">
                                                            {it.label}
                                                            {it.href === '/inventory/history' && pendingCount > 0 && (
                                                                <span className="rounded-full bg-emas px-1.5 text-[10px] font-bold text-maroon">
                                                                    {pendingCount}
                                                                </span>
                                                            )}
                                                            {it.href === '/inventory/history' && kirimCount > 0 && (
                                                                <span
                                                                    title="Transfer menunggu diterima cabang"
                                                                    className="rounded-full bg-maroon px-1.5 text-[10px] font-bold text-white"
                                                                >
                                                                    {kirimCount}
                                                                </span>
                                                            )}
                                                            {it.href === '/inventory/pusat' && lowStockCount > 0 && (
                                                                <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                                                                    {lowStockCount}
                                                                </span>
                                                            )}
                                                        </span>
                                                        {DESKRIPSI[it.href] && (
                                                            <span className="mt-0.5 block text-xs text-muted-foreground">
                                                                {DESKRIPSI[it.href]}
                                                            </span>
                                                        )}
                                                    </Link>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                </nav>

                <div className="flex shrink-0 items-center gap-3">
                    {tampilPicker ? (
                        <Suspense fallback={null}>
                            <LokasiAktif lokasi={lokasi} bolehSemua={role === 'finance'} />
                        </Suspense>
                    ) : (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-maroon/10 bg-muted/60 px-3 text-sm font-semibold text-maroon">
                            <MapPin className="size-3.5 text-brand" aria-hidden />
                            {tampilLokasi}
                        </span>
                    )}

                    {roleInfo && (
                        <div className="hidden items-center gap-2.5 sm:flex">
                            <span
                                aria-hidden
                                className="flex size-9 items-center justify-center rounded-full bg-maroon text-xs font-bold tracking-wide text-white"
                            >
                                {roleInfo.code}
                            </span>
                            <div className="leading-tight">
                                <div className="flex items-center gap-1.5">
                                    <span className="max-w-40 truncate text-sm font-semibold text-foreground">
                                        {namaUser}
                                    </span>
                                    <span className="rounded border border-maroon/25 px-1.5 text-[10px] font-bold tracking-wide text-maroon">
                                        {roleInfo.label}
                                    </span>
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                    {roleInfo.desc} · {bolehPilihLokasi ? 'Pusat' : 'Cabang'}
                                </span>
                            </div>
                        </div>
                    )}
                    <LogoutButton />
                </div>
            </div>
        </header>
    )
}

function LokasiAktif({ lokasi, bolehSemua }: { lokasi: LokasiOpt[]; bolehSemua: boolean }) {
    const sp = useSearchParams()
    const dipilih = sp.get('lokasi')
    const aktif =
        (dipilih && lokasi.some((l) => l.id_lokasi === dipilih) ? dipilih : null) ??
        (bolehSemua ? '' : lokasi[0]?.id_lokasi) ??
        ''
    return <PilihLokasi lokasi={lokasi} aktif={aktif} bolehSemua={bolehSemua} />
}
