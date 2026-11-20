import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { normKategori } from './hpp-types'
import { KONFIG_PO, nomorPo, totalPo, type JenisPo, type PoItem } from './po-konfigurasi'

export { nomorPo, totalPo } from './po-konfigurasi'
export type { JenisPo, PoItem } from './po-konfigurasi'

export type PoData = {
  no_po: string | null
  nama_vendor: string
  rekening: string | null
  tgl_eksekusi: string | null
  kota: string | null
  items: PoItem[]
}

export type PoRow = PoData & {
  id: string | number
  id_pesanan: number
  status: 'PAID' | 'UNPAID'
  paid_at: string | null
  created_at: string
  nama_customer: string | null
}

type ClosingEmbed = { nama_customer: string | null } | { nama_customer: string | null }[] | null

type OrderPo = {
  id_pesanan: number
  id_lokasi: string | null
  closing: ClosingEmbed
  waktu_kirim: string | null
  waktu_penyembelihan: string | null
  tanggal_transaksi: string | null
  closing_id: string | number | null
}

type HewanRow = { nama_komponen: string | null; kategori_komponen: string | null; qty: number | null; hpp_satuan: number | null }

const namaClosing = (c: ClosingEmbed): string | null =>
  (Array.isArray(c) ? c[0] : c)?.nama_customer ?? null

const HARIAN = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const JAM = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export const tanggalWib = (iso?: string | null): string | null =>
  !iso || isNaN(+new Date(iso)) ? null : HARIAN.format(new Date(iso))

const jamWib = (iso?: string | null): string | null =>
  !iso || isNaN(+new Date(iso)) ? null : JAM.format(new Date(iso))

const toPoData = (r: Record<string, unknown>): PoData => ({
  no_po: (r.no_po as string | null) ?? null,
  nama_vendor: (r.nama_vendor as string | null) ?? '',
  rekening: (r.rekening as string | null) ?? null,
  tgl_eksekusi: (r.tgl_eksekusi as string | null) ?? null,
  kota: (r.kota as string | null) ?? null,
  items: Array.isArray(r.items) ? (r.items as PoItem[]) : [],
})

async function bacaOrderPo(admin: SupabaseClient, orderId: number): Promise<OrderPo | null> {
  const { data } = await admin
    .from('orders')
    .select('id_pesanan,id_lokasi,closing(nama_customer),waktu_kirim,waktu_penyembelihan,tanggal_transaksi,closing_id')
    .eq('id_pesanan', orderId)
    .maybeSingle()
  return (data as OrderPo | null) ?? null
}

async function komponenOrder(admin: SupabaseClient, orderId: number, kategori: string): Promise<HewanRow[]> {
  const { data: lines } = await admin.from('order_lines').select('id_baris').eq('order_id', orderId)
  const ids = ((lines ?? []) as { id_baris: string }[]).map((l) => l.id_baris)
  if (!ids.length) return []
  const { data } = await admin
    .from('order_line_components')
    .select('nama_komponen,kategori_komponen,qty,hpp_satuan')
    .in('id_baris', ids)
  return ((data ?? []) as HewanRow[]).filter((r) => normKategori(r.kategori_komponen) === kategori)
}

async function keteranganAnak(admin: SupabaseClient, closingId: string | number | null) {
  if (closingId == null) return null
  const { data } = await admin
    .from('anak')
    .select('nama_anak,nama_ayah')
    .eq('closing_id', closingId)
  const rows = (data ?? []) as { nama_anak: string | null; nama_ayah: string | null }[]
  if (!rows.length) return null
  return (
    rows
      .map((a) => (a.nama_ayah ? `${a.nama_anak} bin ${a.nama_ayah}` : (a.nama_anak ?? '')))
      .filter(Boolean)
      .join(' | ')
  )
}

export async function pratinjauPo(jenis: JenisPo, admin: SupabaseClient, orderId: number) {
  const cfg = KONFIG_PO[jenis]
  const order = await bacaOrderPo(admin, orderId)
  if (!order) return null

  const [{ data: po }, komponen, keterangan, { data: lokasi }] = await Promise.all([
    admin.from(cfg.tabel).select('*').eq('id_pesanan', orderId).maybeSingle(),
    komponenOrder(admin, orderId, cfg.kategori),
    keteranganAnak(admin, order.closing_id),
    order.id_lokasi
      ? admin.from('lokasi').select('nama').eq('id_lokasi', order.id_lokasi).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const jam_kirim = jamWib(order.waktu_kirim)
  const tgl = tanggalWib(order.waktu_penyembelihan ?? order.tanggal_transaksi ?? order.waktu_kirim)
  const preview: PoData = {
    no_po: null,
    nama_vendor: '',
    rekening: null,
    tgl_eksekusi: tgl,
    kota: (lokasi as { nama?: string } | null)?.nama ?? null,
    items: komponen.map((h) => ({
      nama_customer: namaClosing(order.closing),
      item: h.nama_komponen ?? cfg.label,
      keterangan,
      jam_kirim,
      harga: Number(h.hpp_satuan ?? 0),
      qty: Number(h.qty ?? 0),
    })),
  }

  return {
    order: { id_pesanan: order.id_pesanan, id_lokasi: order.id_lokasi, nama_customer: namaClosing(order.closing) },
    po: po ? toPoData(po as Record<string, unknown>) : null,
    preview,
  }
}

async function coaPembelian(admin: SupabaseClient, jenis: JenisPo): Promise<string | null> {
  const { data } = await admin.from('coa').select('id').eq('nama_coa', KONFIG_PO[jenis].coa).maybeSingle()
  return (data as { id?: string } | null)?.id ?? null
}

async function tulisPengeluaran(
  admin: SupabaseClient,
  jenis: JenisPo,
  po: { id: string | number; no_po: string; nama_vendor: string; items: PoItem[] },
  idLokasi: string,
  userId: string,
): Promise<string | null> {
  const cfg = KONFIG_PO[jenis]
  const coa_id = await coaPembelian(admin, jenis)
  if (!coa_id) return `COA ${cfg.coa} tidak ditemukan`
  const { error } = await admin.from('pengeluaran_operasional_cabang').upsert(
    {
      [cfg.kolomExpense]: po.id,
      id_lokasi: idLokasi,
      coa_id,
      amount: totalPo(po.items),
      description: `Pembelian ${cfg.label} PO ${po.no_po} - ${po.nama_vendor}`,
      tanggal_pengeluaran: tanggalWib(new Date().toISOString()),
      created_by: userId,
    },
    { onConflict: cfg.kolomExpense },
  )
  return error?.message ?? null
}

export async function simpanPo(
  jenis: JenisPo,
  admin: SupabaseClient,
  orderId: number,
  input: { nama_vendor: string; rekening: string | null },
  userId: string,
): Promise<{ po?: PoData; error?: string }> {
  const p = await pratinjauPo(jenis, admin, orderId)
  if (!p) return { error: 'Order tidak ditemukan' }
  if (!p.preview.items.length) return { error: `Order belum punya komponen ${KONFIG_PO[jenis].label}` }

  const nama_vendor = input.nama_vendor.trim()
  if (!nama_vendor) return { error: 'Nama vendor wajib diisi' }
  const tgl = p.preview.tgl_eksekusi
  if (!tgl) return { error: 'Tanggal eksekusi tidak tersedia' }

  const { data: saved, error } = await admin
    .from(KONFIG_PO[jenis].tabel)
    .upsert(
      {
        id_pesanan: orderId,
        no_po: p.po?.no_po ?? nomorPo(tgl, orderId, jenis),
        nama_vendor,
        rekening: input.rekening?.trim() || null,
        tgl_eksekusi: tgl,
        kota: p.preview.kota,
        items: p.preview.items,
      },
      { onConflict: 'id_pesanan' },
    )
    .select('*')
    .single()
  if (error || !saved) return { error: error?.message ?? 'Gagal menyimpan PO' }

  const row = saved as Record<string, unknown>
  if (row.status === 'PAID' && p.order.id_lokasi) {
    const err = await tulisPengeluaran(
      admin,
      jenis,
      { id: row.id as string | number, no_po: row.no_po as string, nama_vendor, items: p.preview.items },
      p.order.id_lokasi,
      userId,
    )
    if (err) return { error: err }
  }

  return { po: toPoData(row) }
}

export async function ubahStatusPo(
  jenis: JenisPo,
  admin: SupabaseClient,
  orderId: number,
  status: 'PAID' | 'UNPAID',
  userId: string,
): Promise<{ po?: PoData; error?: string; code?: number }> {
  const cfg = KONFIG_PO[jenis]
  const { data: po } = await admin.from(cfg.tabel).select('*').eq('id_pesanan', orderId).maybeSingle()
  if (!po) return { error: 'PO belum dibuat', code: 404 }

  if (status === 'PAID') {
    const order = await bacaOrderPo(admin, orderId)
    if (!order?.id_lokasi) return { error: 'Order tidak punya lokasi', code: 400 }
    const err = await tulisPengeluaran(
      admin,
      jenis,
      {
        id: po.id as string | number,
        no_po: po.no_po as string,
        nama_vendor: po.nama_vendor as string,
        items: (po.items ?? []) as PoItem[],
      },
      order.id_lokasi,
      userId,
    )
    if (err) return { error: err, code: 500 }
  } else {
    const { error } = await admin
      .from('pengeluaran_operasional_cabang')
      .delete()
      .eq(cfg.kolomExpense, po.id as string | number)
    if (error) return { error: error.message, code: 500 }
  }

  const { error } = await admin
    .from(cfg.tabel)
    .update({ status, paid_at: status === 'PAID' ? new Date().toISOString() : null })
    .eq('id', po.id as string | number)
  if (error) return { error: error.message, code: 500 }

  return { po: toPoData({ ...(po as Record<string, unknown>), status }) }
}

export async function listPo(jenis: JenisPo, admin: SupabaseClient): Promise<PoRow[]> {
  const { data } = await admin
    .from(KONFIG_PO[jenis].tabel)
    .select(
      'id,id_pesanan,no_po,nama_vendor,rekening,status,paid_at,tgl_eksekusi,kota,items,created_at,orders!inner(id_lokasi,closing(nama_customer))',
    )
    .order('created_at', { ascending: false })

  return ((data ?? []) as (Record<string, unknown> & {
    orders?: { closing?: ClosingEmbed } | { closing?: ClosingEmbed }[]
  })[]).map((r) => {
    const { orders, ...rest } = r
    const order = Array.isArray(orders) ? orders[0] : orders
    return {
      ...(rest as unknown as Omit<PoRow, 'nama_customer'>),
      nama_customer: namaClosing(order?.closing ?? null),
    }
  })
}
