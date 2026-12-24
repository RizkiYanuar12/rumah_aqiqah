export const ROUTE_ACCESS: Record<string, string[]> = {
    seo: ['/closing', '/orders'],
    cso: ['/closing', '/closing/closer', '/orders', '/orders/po', '/inventory/cabang', '/inventory/pergerakan', '/inventory/history', '/resep', '/resep/harga-jual', '/resep/addon', '/resep/vendor', '/keuangan/pengeluaran'],
    inventory: ['/inventory/dashboard', '/inventory/pusat','/inventory/stock-cabang', '/inventory/history', '/inventory/pergerakan'],
    branch_manager: ['/closing', '/closing/closer', '/orders', '/orders/po', '/inventory/cabang', '/inventory/pergerakan', '/inventory/history', '/resep', '/resep/addon', '/resep/vendor', '/laporan-penjualan', '/laporan-penjualan/detail', '/keuangan/pengeluaran'],
    branch_operation: ['/laporan-penjualan', '/laporan-penjualan/detail'],
    finance: ['/laporan-penjualan', '/laporan-penjualan/detail', '/keuangan/pengeluaran'],
}

export const ROUTE_LABELS: Record <string, string> = {
    '/closing': 'Closing',
    '/closing/closer': 'Data Closer',
    '/orders': 'Pesanan',
    '/orders/po': 'Purchase Order',
    '/inventory/dashboard': 'Dashboard',
    '/inventory/cabang': 'Stok Cabang',
    '/inventory/pergerakan': 'Pergerakan Barang',
    '/inventory/history': 'Pengajuan Barang',
    '/inventory/pusat': 'Stok Pusat',
    '/inventory/stock-cabang': 'Stok Semua Cabang',
    '/resep': 'Komposisi Paket',
    '/resep/harga-jual': 'Harga Jual Komponen',
    '/resep/addon': 'Add-on & Upgrade',
    '/resep/vendor': 'Data Vendor',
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
    branch_manager: '/laporan-penjualan',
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
