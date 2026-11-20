export const fmtRp = (n: number | null | undefined) =>
  n == null
    ? '—'
    : 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID')

export const fmtNum = (n: number | null | undefined) =>
  n == null
    ? '—'
    : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 })

export const fmtDate = (iso: string | null | undefined) =>
  !iso || isNaN(+new Date(iso))
    ? '—'
    : new Date(iso).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      })

// Tanggal hari ini WIB (YYYY-MM-DD).
export const tanggalWib = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

// Rentang n hari terakhir (termasuk hari ini) untuk preset filter tanggal.
export function rentangHari(hari: number, sampai = tanggalWib()): { dari: string; sampai: string } {
  const d = new Date(`${sampai}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - Math.max(0, Math.round(hari) - 1))
  return { dari: d.toISOString().slice(0, 10), sampai }
}
