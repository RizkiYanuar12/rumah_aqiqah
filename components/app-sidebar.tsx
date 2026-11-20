'use client'

import {
    Sidebar,
    SidebarHeader,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarGroupContent,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuBadge,
} from '@/components/ui/sidebar';
import Link from 'next/link'
import Image from 'next/image'
import { useState } from 'react'
import { usePathname } from 'next/navigation';
import {
    BarChart3,
    Boxes,
    ChefHat,
    ClipboardList,
    History,
    LayoutDashboard,
    ShoppingBag,
    Tag,
    Truck,
    Wallet,
    Warehouse,
    type LucideIcon,
} from 'lucide-react'
import { useNotifikasi } from '@/app/(app)/notifikasi-provider'
import LogoutButton from '@/components/logout'

type item = { href: string; label: string }

const ROLE_LABEL: Record<string, { code: string; label: string }> = {
    seo: { code: 'SE', label: 'SEO' },
    cso: { code: 'CS', label: 'CSO' },
    finance: { code: 'FN', label: 'Finance' },
    inventory: { code: 'INV', label: 'Inventory' },
    branch_manager: { code: 'BM', label: 'Branch Manager' },
    branch_operation: { code: 'BO', label: 'Branch Operation' },
}

const ICON: Record<string, LucideIcon> = {
    '/closing': ClipboardList,
    '/orders': ShoppingBag,
    '/orders/po-hewan': Truck,
    '/orders/po-masak': ChefHat,
    '/inventory/dashboard': LayoutDashboard,
    '/inventory/cabang': Boxes,
    '/inventory/cabang-stock': Boxes,
    '/inventory/history': History,
    '/inventory/pusat': Warehouse,
    '/resep': ChefHat,
    '/resep/harga-jual': Tag,
    '/branch_operation': BarChart3,
    '/keuangan/pengeluaran': Wallet,
}

const GRUP: { label: string; hrefs: string[] }[] = [
    { label: 'Operasional', hrefs: ['/closing', '/orders', '/orders/po-hewan', '/orders/po-masak', '/inventory/dashboard', '/inventory/cabang', '/inventory/cabang-stock', '/inventory/history', '/inventory/pusat'] },
    { label: 'Resep & Harga', hrefs: ['/resep', '/resep/harga-jual'] },
    { label: 'Keuangan', hrefs: ['/keuangan/pengeluaran'] },
    { label: 'Laporan', hrefs: ['/branch_operation'] },
]

const ACTIVE = 'data-active:bg-brand data-active:text-white data-active:font-semibold data-active:shadow-sm'

export default function AppSideBar({
    items,
    role
}: {
    items: item[],
    role?: string
}) {
    const pathname = usePathname()
    const [logoOk, setLogoOk] = useState(true)
    const { pendingCount } = useNotifikasi()
    const activeHref = items
        .filter((item) => pathname === item.href || pathname.startsWith(item.href + '/'))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href

    return (
        <Sidebar>
            <SidebarHeader className="px-4 pt-4">
                {logoOk ? (
                    <Image
                        src='/logo.png'
                        alt="Rumah Aqiqah"
                        width={627}
                        height={318}
                        className="h-9 w-auto max-w-full object-contain group-data-[collapsible=icon]:hidden"
                        onError={() => setLogoOk(false)}
                        priority
                    />
                ) : (
                    <p className="text-lg font-bold tracking-tight text-brand">
                        rumah<span className="text-gray-500">aqiqah</span>
                    </p>
                )}
                <p className="text-[11px] text-center text-muted-foreground group-data-[collapsible=icon]:hidden">
                    Kebanggaan di Setiap Kelahiran
                </p>
            </SidebarHeader>

            <SidebarContent>
                {GRUP.map((grup) => {
                    const isi = items.filter((i) => grup.hrefs.includes(i.href))
                    if (!isi.length) return null
                    return (
                        <SidebarGroup key={grup.label}>
                            <SidebarGroupLabel>{grup.label}</SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu className="gap-1 px-2">
                                    {isi.map((item) => {
                                        const aktif = item.href === activeHref
                                        const Icon = ICON[item.href]

                                        return (
                                            <SidebarMenuItem key={item.href}>
                                                <SidebarMenuButton
                                                    render={<Link href={item.href} />}
                                                    isActive={aktif}
                                                    className={`h-11 rounded-lg px-3 text-[15px] font-medium hover:bg-brand/10 hover:text-brand [&_svg]:size-5 ${ACTIVE}`}
                                                >
                                                    {Icon ? <Icon aria-hidden /> : null}
                                                    <span>{item.label}</span>
                                                </SidebarMenuButton>
                                                {item.href === '/inventory/history' && pendingCount > 0 && (
                                                    <SidebarMenuBadge className="rounded-full bg-emas font-bold text-maroon">
                                                        {pendingCount}
                                                    </SidebarMenuBadge>
                                                )}
                                            </SidebarMenuItem>
                                        )
                                    })}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    )
                })}
            </SidebarContent>

            <SidebarFooter className="gap-2 px-4">
                <div className="flex items-center gap-2.5 rounded-xl border border-brand/20 bg-brand/5 px-2.5 py-2 group-data-[collapsible=icon]:hidden">
                    <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold tracking-wide text-white">
                        {(ROLE_LABEL[role ?? '']?.code ?? (role ?? '?').slice(0, 2).toUpperCase())}
                    </span>
                    <span className="min-w-0">
                        <span className="block text-[10px] tracking-widest text-muted-foreground uppercase">Masuk sebagai</span>
                        <span className="block truncate text-sm font-semibold text-brand">
                            {ROLE_LABEL[role ?? '']?.label ?? role}
                        </span>
                    </span>
                </div>
                <LogoutButton />
            </SidebarFooter>
        </Sidebar>
    )
}
