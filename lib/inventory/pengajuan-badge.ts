type BarisPengajuan = {
  batch_id?: string | null
  status?: string | null
  qty_disetujui?: number | string | null
  qty_dikirim?: number | string | null
  qty_diterima?: number | string | null
}

function n(v: unknown): number {
  const x = Number(v ?? 0)
  return Number.isFinite(x) ? x : 0
}

export type StatusBatchPengajuan =
  | 'DIAJUKAN'
  | 'DISETUJUI'
  | 'DIKIRIM'
  | 'DITERIMA'
  | 'DITERIMA_SEBAGIAN'
  | 'DITOLAK'
  | 'DIBATALKAN'

export function statusNormPengajuan(s: string | null | undefined): string {
  return String(s ?? '').trim().toUpperCase().replace(/\s+/g, '_')
}

// Satu batch = satu status. Campuran terima+tolak diprioritaskan sebagai DITERIMA_SEBAGIAN;
// status aktif menang agar barang yang masih perlu diproses tidak tersembunyi.
export function statusBatchPengajuan(rows: BarisPengajuan[]): StatusBatchPengajuan {
  const statuses = new Set(rows.map((r) => statusNormPengajuan(r.status)))
  const hasTerima = statuses.has('DITERIMA')
  const hasTolak = statuses.has('DITOLAK')
  if (hasTerima && hasTolak) return 'DITERIMA_SEBAGIAN'
  if (statuses.has('DIKIRIM')) return 'DIKIRIM'
  if (statuses.has('DISETUJUI')) return 'DISETUJUI'
  if (statuses.has('DIAJUKAN')) return 'DIAJUKAN'
  if (hasTolak) return 'DITOLAK'
  if (hasTerima) return 'DITERIMA'
  return 'DIBATALKAN'
}

// DIAJUKAN dipakai badge + banner inventory; DIKIRIM mengingatkan pusat dan cabang.
export function hitungBatchDiajukan(rows: BarisPengajuan[] | null | undefined): number {
  return new Set(
    (rows ?? [])
      .filter((r) => r.status === 'DIAJUKAN' && n(r.qty_disetujui) === 0)
      .map((r) => r.batch_id)
      .filter(Boolean),
  ).size
}

export function hitungBatchDikirim(rows: BarisPengajuan[] | null | undefined): number {
  return new Set(
    (rows ?? [])
      .filter((r) => n(r.qty_dikirim) > n(r.qty_diterima))
      .map((r) => r.batch_id)
      .filter(Boolean),
  ).size
}
