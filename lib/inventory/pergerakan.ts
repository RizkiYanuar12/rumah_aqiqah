import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { tagihanBatch } from '@/lib/payments/pembayaran'
import {
  BATAS_MUTASI,
  kategorikan,
  labelStatusBayar,
  transferDariPengajuan,
  type KategoriPergerakan,
} from './pergerakan-kategori'

type MutasiRow = {
  id_transaksi: number
  id_lokasi: string
  sku: string
  order_id: number | null
  jenis: string | null
  jumlah: number
  harga_satuan: number | null
  created_at: string
  id_lokasi_tujuan: string | null
  id_batch: string | null
}

type OrderRow = { id_pesanan: number; status: string | null; closing_id: number | null; stok_dilepas_at: string | null; stok_rilis_error: string | null }
type ClosingRow = { id: number; nama_customer: string | null }
type LokasiRow = { id_lokasi: string; nama: string | null }
type InventoryRow = { sku: string; nama_barang: string | null }
type PengajuanRow = { batch_id: string; sku: string; status: string | null }

export type PergerakanRow = {
  id: number
  tanggal: string
  jenis: string
  kategori: KategoriPergerakan
  sku: string
  namaBarang: string
  qty: number
  hppSatuan: number
  dariLokasi: string
  keLokasi: string | null
  orderId: number | null
  namaCustomer: string | null
  statusOrder: string | null
  statusBayar: string | null
  labelBayar: string | null
  totalTerbayar: number | null
  sisaBayar: number | null
  batchId: string | null
  statusPengajuan: string | null
  stokDilepasAt: string | null
  stokRilisError: string | null
  keterangan: string
}

export async function listPergerakan(
  admin: SupabaseClient,
  idLokasi: string | null,
  hanyaTransfer = false,
): Promise<PergerakanRow[]> {
  const base = admin
    .from('mutasi_stock')
    .select('id_transaksi,id_lokasi,sku,order_id,jenis,jumlah,harga_satuan,created_at,id_lokasi_tujuan,id_batch')
  const filtered = idLokasi
    ? base.or(`id_lokasi.eq.${idLokasi},id_lokasi_tujuan.eq.${idLokasi}`)
    : base
  const scope = hanyaTransfer
    ? filtered.not('id_batch', 'is', null).in('jenis', ['KELUAR', 'MASUK'])
    : filtered
  const { data: mutasiData, error } = await scope
    .order('created_at', { ascending: false })
    .limit(BATAS_MUTASI)
  if (error) throw error

  const mutasi = ((mutasiData ?? []) as MutasiRow[])
    .map((m) => ({ ...m, kategori: kategorikan(m) }))
    .filter((m): m is MutasiRow & { kategori: KategoriPergerakan } => m.kategori !== null)
    .filter((m) => !hanyaTransfer || transferDariPengajuan(m))

  const orderIds = [
    ...new Set(
      mutasi
        .map((m) => (m.order_id == null ? null : Number(m.order_id)))
        .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0),
    ),
  ]
  const skus = [...new Set(mutasi.map((m) => m.sku).filter(Boolean))]
  const batchIds = [
    ...new Set(mutasi.map((m) => m.id_batch).filter((v): v is string => Boolean(v))),
  ]

  const [orderRes, lokasiRes, inventoryRes, pengajuanRes, tagihan] = await Promise.all([
    orderIds.length
      ? admin.from('orders').select('id_pesanan,status,closing_id,stok_dilepas_at,stok_rilis_error').in('id_pesanan', orderIds)
      : Promise.resolve({ data: [] as OrderRow[] }),
    admin.from('lokasi').select('id_lokasi,nama'),
    skus.length
      ? admin.from('inventory').select('sku,nama_barang').in('sku', skus)
      : Promise.resolve({ data: [] as InventoryRow[] }),
    batchIds.length
      ? admin.from('pengajuan').select('batch_id,sku,status').in('batch_id', batchIds)
      : Promise.resolve({ data: [] as PengajuanRow[] }),
    tagihanBatch(admin, orderIds),
  ])

  const closingIds = [
    ...new Set(
      ((orderRes.data ?? []) as OrderRow[])
        .map((o) => o.closing_id)
        .filter((v): v is number => v != null),
    ),
  ]
  const closingRes = closingIds.length
    ? await admin.from('closing').select('id,nama_customer').in('id', closingIds)
    : { data: [] as ClosingRow[] }

  const orderById = new Map(
    ((orderRes.data ?? []) as OrderRow[]).map((o) => [Number(o.id_pesanan), o]),
  )
  const closingById = new Map(
    ((closingRes.data ?? []) as ClosingRow[]).map((c) => [Number(c.id), c]),
  )
  const lokasiById = new Map(
    ((lokasiRes.data ?? []) as LokasiRow[]).map((l) => [String(l.id_lokasi), String(l.nama ?? l.id_lokasi)]),
  )
  const namaBySku = new Map(
    ((inventoryRes.data ?? []) as InventoryRow[]).map((i) => [String(i.sku), String(i.nama_barang ?? i.sku)]),
  )
  const statusByBatchSku = new Map<string, string>()
  const statusByBatch = new Map<string, string>()
  for (const p of (pengajuanRes.data ?? []) as PengajuanRow[]) {
    if (!p.status) continue
    statusByBatchSku.set(`${p.batch_id}:${p.sku}`, p.status)
    if (!statusByBatch.has(p.batch_id)) statusByBatch.set(p.batch_id, p.status)
  }

  const namaLokasi = (id?: string | null) => (id ? (lokasiById.get(id) ?? id) : '—')

  return mutasi.map((m) => {
    const order = m.order_id == null ? null : (orderById.get(Number(m.order_id)) ?? null)
    const closing = order?.closing_id != null ? (closingById.get(Number(order.closing_id)) ?? null) : null
    const tag = m.order_id == null ? undefined : tagihan[String(m.order_id)]
    const statusBayar = tag?.statusBayar ?? null
    const statusPengajuan = m.id_batch
      ? (statusByBatchSku.get(`${m.id_batch}:${m.sku}`) ?? statusByBatch.get(m.id_batch) ?? null)
      : null

    let keterangan = 'Tanpa referensi order/tujuan/batch'
    if (m.kategori === 'KE_ORDER') {
      const identitas = closing?.nama_customer ? ` · ${closing.nama_customer}` : ' · data order tidak ditemukan'
      keterangan = `Order #${m.order_id}${identitas}${order?.status ? ` · ${order.status}` : ''}`
    } else if (m.kategori === 'TRANSFER_KELUAR') {
      keterangan = `Transfer ke ${namaLokasi(m.id_lokasi_tujuan)}${m.id_batch ? ` · ${m.id_batch}` : ''}`
    } else if (m.kategori === 'DITERIMA_CABANG') {
      keterangan = `Diterima di ${namaLokasi(m.id_lokasi)}${m.id_batch ? ` · ${m.id_batch}` : ''}`
    } else if (m.kategori === 'KEMBALI_PUSAT') {
      keterangan = `Stok kembali ke PUSAT${m.id_batch ? ` · ${m.id_batch}` : ''}`
    } else if (m.kategori === 'PEMBATALAN') {
      keterangan =
        m.order_id != null
          ? `Stok kembali · order #${m.order_id}`
          : `Pembatalan pengajuan${m.id_batch ? ` · ${m.id_batch}` : ''}`
    }

    return {
      id: m.id_transaksi,
      tanggal: m.created_at,
      jenis: String(m.jenis ?? ''),
      kategori: m.kategori,
      sku: m.sku,
      namaBarang: namaBySku.get(m.sku) ?? m.sku,
      qty: Number(m.jumlah) || 0,
      hppSatuan: Number(m.harga_satuan) || 0,
      dariLokasi: m.kategori === 'DITERIMA_CABANG' ? 'PUSAT' : namaLokasi(m.id_lokasi),
      keLokasi:
        m.kategori === 'DITERIMA_CABANG'
          ? namaLokasi(m.id_lokasi)
          : m.id_lokasi_tujuan
            ? namaLokasi(m.id_lokasi_tujuan)
            : null,
      orderId: m.order_id == null ? null : Number(m.order_id),
      namaCustomer: closing?.nama_customer ?? null,
      statusOrder: order?.status ?? null,
      statusBayar,
      labelBayar: statusBayar ? labelStatusBayar(statusBayar) : null,
      totalTerbayar: tag?.totalTerbayar ?? null,
      sisaBayar: tag?.sisaBayar ?? null,
      batchId: m.id_batch ?? null,
      statusPengajuan,
      stokDilepasAt: order?.stok_dilepas_at ?? null,
      stokRilisError: order?.stok_rilis_error ?? null,
      keterangan,
    }
  })
}
