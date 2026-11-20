export const ROUTE_ACCESS: Record<string, string[]> = {
    seo: ['/closing', '/orders'],
    cso: ['/closing', '/orders', '/orders/po-hewan', '/orders/po-masak', '/inventory/cabang', '/inventory/history', '/resep', '/keuangan/pengeluaran'],
    finance: ['/orders', '/branch_operation', '/keuangan/pengeluaran'],
    inventory: ['/inventory/dashboard', '/inventory/pusat','/inventory/cabang-stock', '/inventory/history'],
    branch_manager: ['/closing', '/orders', '/orders/po-hewan', '/orders/po-masak', '/inventory/cabang', '/inventory/history', '/resep'],
    branch_operation: ['/branch_operation', '/resep', '/resep/harga-jual'],
}

export const ROUTE_LABELS: Record <string, string> = {
    '/closing': 'Closing',
    '/orders': 'Pesanan',
    '/orders/po-hewan': 'PO Hewan',
    '/orders/po-masak': 'PO Masak',
    '/inventory/dashboard': 'Dashboard',
    '/inventory/cabang': 'Inventory Cabang',
    '/inventory/history': 'History Pengajuan',
    '/inventory/pusat': 'Stock Pusat',
    '/inventory/cabang-stock': 'Stock Cabang',
    '/resep': 'Resep',
    '/resep/harga-jual': 'Harga Jual',
    '/branch_operation': 'Branch Operation',
    '/keuangan/pengeluaran': 'Pengeluaran Operasional',
}

export const COMMON_ROUTES= ['/forbidden']
// /api/webhook/* dipanggil NICEPAY tanpa sesi -> wajib lewat publicRoute.
export const PUBLIC_ROUTES= ['/login', '/auth', '/api/webhook']

export const HOME_BY_ROLE: Record<string, string> = {
    seo: '/closing',
    cso: '/closing',
    finance: '/branch_operation',
    inventory: '/inventory/dashboard',
    branch_manager: '/closing',
    branch_operation: '/branch_operation',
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