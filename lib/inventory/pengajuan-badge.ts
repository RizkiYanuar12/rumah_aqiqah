// Jumlah batch pengajuan DIAJUKAN — dipakai badge sidebar + banner inventory.
export function hitungBatchDiajukan(
  rows: { batch_id?: string | null; status?: string | null }[] | null | undefined,
): number {
  return new Set(
    (rows ?? [])
      .filter((r) => r.status === 'DIAJUKAN')
      .map((r) => r.batch_id)
      .filter(Boolean),
  ).size
}
