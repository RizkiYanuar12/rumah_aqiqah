export const ROUTE_ACCESS: Record<string, string[]> = {
    seo: ['/closing', '/orders'],
    cso: ['/closing', '/orders', '/orders/po-hewan', '/orders/po-masak', '/orders/po-dekorasi', '/orders/po-fotografer', '/inventory/cabang', '/inventory/pergerakan', '/inventory/history', '/resep', '/resep/harga-jual', '/keuangan/pengeluaran'],
    inventory: ['/inventory/dashboard', '/inventory/pusat','/inventory/stock-cabang', '/inventory/history', '/inventory/pergerakan'],
    branch_manager: ['/closing', '/orders', '/orders/po-hewan', '/orders/po-masak', '/orders/po-dekorasi', '/orders/po-fotografer', '/inventory/cabang', '/inventory/pergerakan', '/inventory/history', '/resep', '/laporan-penjualan', '/laporan-penjualan/detail', '/keuangan/pengeluaran'],
    branch_operation: ['/laporan-penjualan', '/laporan-penjualan/detail'],
    finance: ['/laporan-penjualan', '/laporan-penjualan/detail', '/keuangan/pengeluaran'],
}

export const ROUTE_LABELS: Record <string, string> = {
    '/closing': 'Closing',
    '/orders': 'Pesanan',
    '/orders/po-hewan': 'PO Hewan',
    '/orders/po-masak': 'PO Masak',
    '/orders/po-dekorasi': 'PO Dekorasi',
    '/orders/po-fotografer': 'PO Fotografer',
    '/inventory/dashboard': 'Dashboard',
    '/inventory/cabang': 'Stok Cabang',
    '/inventory/pergerakan': 'Pergerakan Barang',
    '/inventory/history': 'Pengajuan Barang',
    '/inventory/pusat': 'Stok Pusat',
    '/inventory/stock-cabang': 'Stok Semua Cabang',
    '/resep': 'Resep Paket',
    '/resep/harga-jual': 'Harga Jual Komponen',
    '/laporan-penjualan': 'Dashboard Penjualan',
    '/laporan-penjualan/detail': 'Detail Penjualan',
    '/keuangan/pengeluaran': 'Pengeluaran Operasional',
}

export const COMMON_ROUTES= ['/forbidden']
export const PUBLIC_ROUTES= ['/login', '/auth', '/lupa-password', '/reset-password', '/api/webhook', '/api/cron']

export const HOME_BY_ROLE: Record<string, string> = {
    seo: '/closing',
    cso: '/closing',
    finance: '/laporan-penjualan',
    inventory: '/inventory/dashboard',
    branch_manager: '/closing',
    branch_operation: '/laporan-penjualan',
}

const match = (path: string, route: string) =>
    path === route || path.startsWith(route + '/')

export function publicRoute(path: string): boolean {
    return PUBLIC_ROUTES.some((r) => match(path, r))
}

export function canAccess(role: string | undefined, path: string): boolean {
  if (COMMON_ROUTES.some((r) => match(path, r))) return true
  if (!role) return false
  return (ROUTE_ACCESS[role] ?? []).some((r) => match(path, r))
}
