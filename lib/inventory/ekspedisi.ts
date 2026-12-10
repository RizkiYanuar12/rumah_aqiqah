export type EkspedisiOpt = { id: string; nama: string; no_hp: string }

type BarangWa = { nama_barang: string | null; sku: string; qty: number }

export function pesanWaEkspedisi(input: {
  batchId: string
  tujuan: string
  barang: BarangWa[]
}): string {
  const baris = input.barang.map((b) => `- ${b.nama_barang ?? b.sku}: ${String(b.qty)}`).join('\n')
  return [
    'Halo, mohon bantu jemput paket restock ke Gudang Pusat.',
    `Batch: ${input.batchId}`,
    `Tujuan: ${input.tujuan}`,
    'Barang:',
    baris,
    'Mohon konfirmasi jadwal penjemputannya. Terima kasih.',
  ].join('\n')
}
