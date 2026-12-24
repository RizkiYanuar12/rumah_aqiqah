import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { kategoriBisnisKomponen, normKategori, pilihHargaHppKomponen, tanggalAcuan, type HppPriceRow } from './hpp-types'
import {
  gabungKeteranganOlahan,
  KONFIG_PO,
  nomorPo,
  totalPo,
  type JenisPo,
  type JenisPoTampil,
  type PoItem,
} from './po-konfigurasi'

export { nomorPo, totalPo } from './po-konfigurasi'
export type { JenisPo, JenisPoTampil, PoItem } from './po-konfigurasi'

export type PoData = {
  no_po: string | null
  nama_vendor: number | null
  nama_vendor_label?: string
  tgl_eksekusi: string | null
  kota: string | null
  label?: string | null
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

// Baris PO dari semua jenis, ditandai kategorinya untuk daftar gabungan.
export type PoRowKategori = PoRow & { jenis: JenisPoTampil }

type ClosingEmbed = { nama_customer: string | null } | { nama_customer: string | null }[] | null

type OrderPo = {
  id_pesanan: number
  id_lokasi: string | null
  closing: ClosingEmbed
  jadwal_kirim: string | null
  waktu_penyembelihan: string | null
  tanggal_transaksi: string | null
  closing_id: string | number | null
}

type HewanRow = {
  id_baris: string
  nama_komponen: string | null
  kategori_komponen: string | null
  hpp_components_id: string | null
  jenis: string | null
  tipe: string | null
  qty: number | null
  hpp_satuan: number | null
}

const namaClosing = (c: ClosingEmbed): string | null =>
  (Array.isArray(c) ? c[0] : c)?.nama_customer ?? null

const HARIAN = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export const tanggalWib = (iso?: string | null): string | null =>
  !iso || isNaN(+new Date(iso)) ? null : HARIAN.format(new Date(iso))

const toPoData = (r: Record<string, unknown>): PoData => ({
  no_po: (r.no_po as string | null) ?? null,
  nama_vendor: r.id_vendor == null ? null : Number(r.id_vendor),
  nama_vendor_label:
    (r.nama_vendor_label as string | undefined) ?? (r.nama_vendor as string | undefined) ?? undefined,
  tgl_eksekusi: (r.tgl_eksekusi as string | null) ?? null,
  kota: (r.kota as string | null) ?? null,
  items: Array.isArray(r.items) ? (r.items as PoItem[]) : [],
})

async function petaVendor(admin: SupabaseClient, jenis: JenisPo): Promise<Map<number, string>> {
  const { data } = await admin
    .from(KONFIG_PO[jenis].tabelVendor)
    .select('id,nama')
  return new Map(
    ((data ?? []) as { id: number; nama: string | null }[]).map((v) => [
      Number(v.id),
      String(v.nama ?? ''),
    ]),
  )
}

async function namaVendor(
  admin: SupabaseClient,
  jenis: JenisPo,
  id: number | null,
  snapshot?: string | null,
): Promise<string> {
  if (id == null) return snapshot ?? ''
  const { data } = await admin
    .from(KONFIG_PO[jenis].tabelVendor)
    .select('nama')
    .eq('id', id)
    .contains('privileges', [KONFIG_PO[jenis].privilege])
    .maybeSingle()
  return (data as { nama?: string | null } | null)?.nama ?? snapshot ?? ''
}

async function bacaOrderPo(admin: SupabaseClient, orderId: number): Promise<OrderPo | null> {
  const { data } = await admin
    .from('orders')
    .select('id_pesanan,id_lokasi,closing(nama_customer),jadwal_kirim,waktu_penyembelihan,tanggal_transaksi,closing_id')
    .eq('id_pesanan', orderId)
    .maybeSingle()
  return (data as OrderPo | null) ?? null
}

type BarisOrder = { id_baris: string; tipe: string }

async function barisOrder(admin: SupabaseClient, orderId: number): Promise<BarisOrder[]> {
  const { data } = await admin.from('order_lines').select('id_baris,paket(tipe)').eq('order_id', orderId)
  return ((data ?? []) as {
    id_baris: string
    paket: { tipe: string | null } | { tipe: string | null }[] | null
  }[]).map((l) => {
    const paket = Array.isArray(l.paket) ? l.paket[0] : l.paket
    return { id_baris: l.id_baris, tipe: String(paket?.tipe ?? '') }
  })
}

async function komponenOrder(admin: SupabaseClient, ids: string[], kategori: string[]): Promise<HewanRow[]> {
  if (!ids.length) return []
  const { data } = await admin
    .from('order_line_components')
    .select('id_baris,nama_komponen,kategori_komponen,hpp_components_id,jenis,tipe,qty,hpp_satuan')
    .in('id_baris', ids)
  const filter = new Set(kategori.map(normKategori))
  return ((data ?? []) as HewanRow[]).filter((r) =>
    filter.has(kategoriBisnisKomponen(r.kategori_komponen, r.nama_komponen)),
  )
}

// Harga PO final: master HPP yang berlaku pada tanggal transaksi, fallback snapshot order.
async function hargaFinalPo(
  admin: SupabaseClient,
  order: OrderPo,
  komponen: HewanRow[],
  tipeByBaris: Map<string, string>,
): Promise<number[]> {
  const fallback = komponen.map((h) => Number(h.hpp_satuan ?? 0))
  if (!order.id_lokasi) return fallback
  const ids = [...new Set(komponen.map((h) => h.hpp_components_id).filter((id): id is string => !!id))]
  if (!ids.length) return fallback
  const tanggal = tanggalAcuan(order.tanggal_transaksi ?? order.jadwal_kirim ?? undefined)
  const { data } = await admin
    .from('hpp_components_price')
    .select('hpp_components_id,jenis,tipe,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
    .eq('id_lokasi', order.id_lokasi)
    .in('hpp_components_id', ids)
  const rows = (data ?? []) as HppPriceRow[]
  return komponen.map((h, i) => {
    if (!h.hpp_components_id) return fallback[i]
    const master = pilihHargaHppKomponen(
      rows,
      h.hpp_components_id,
      tanggal,
      h.kategori_komponen ?? '',
      h.jenis ?? '',
      // Varian per baris komponen menang atas tipe paket (satu order bisa A+B).
      String(h.tipe ?? '').trim() || tipeByBaris.get(h.id_baris) || '',
    )
    return master > 0 ? master : fallback[i]
  })
}

async function keteranganOlahan(admin: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const { data } = await admin
    .from('order_olahan')
    .select('id_baris,nama_olahan,kategori')
    .in('id_baris', ids)
  const perBaris = new Map<string, { nama_olahan: string | null; kategori: string | null }[]>()
  for (const r of (data ?? []) as { id_baris: string; nama_olahan: string | null; kategori: string | null }[]) {
    const rows = perBaris.get(r.id_baris) ?? []
    rows.push(r)
    perBaris.set(r.id_baris, rows)
  }
  const hasil = new Map<string, string>()
  for (const [id, rows] of perBaris) {
    const teks = gabungKeteranganOlahan(rows)
    if (teks) hasil.set(id, teks)
  }
  return hasil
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

  const baris = await barisOrder(admin, orderId)
  const barisIds = baris.map((b) => b.id_baris)
  const tipeByBaris = new Map(baris.map((b) => [b.id_baris, b.tipe]))
  const [{ data: po }, komponen, keterangan, olahan, { data: lokasi }] = await Promise.all([
    admin.from(cfg.tabel).select('*').eq('id_pesanan', orderId).maybeSingle(),
    komponenOrder(admin, barisIds, jenis === 'masak' ? ['MASAKAN', 'NASIBOX'] : [cfg.kategori]),
    jenis === 'hewan' ? keteranganAnak(admin, order.closing_id) : Promise.resolve(null),
    jenis === 'masak' ? keteranganOlahan(admin, barisIds) : Promise.resolve(new Map<string, string>()),
    order.id_lokasi
      ? admin.from('lokasi').select('nama').eq('id_lokasi', order.id_lokasi).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const harga = await hargaFinalPo(admin, order, komponen, tipeByBaris)

  const tgl = tanggalWib(order.waktu_penyembelihan ?? order.tanggal_transaksi ?? order.jadwal_kirim)
  const preview: PoData = {
    no_po: null,
    nama_vendor: null,
    tgl_eksekusi: tgl,
    kota: (lokasi as { nama?: string } | null)?.nama ?? null,
    items: komponen.map((h, i) => ({
      nama_customer: namaClosing(order.closing),
      item: h.nama_komponen ?? cfg.label,
      tgl_penyembelihan: tgl,
      tgl_kirim: tanggalWib(order.jadwal_kirim),
      keterangan: jenis === 'masak' ? (olahan.get(h.id_baris) ?? null) : keterangan,
      harga: harga[i],
      qty: Number(h.qty ?? 0),
    })),
  }

  const poData = po ? toPoData(po as Record<string, unknown>) : null
  if (poData) {
    poData.items = poData.items.map((it, i) => {
      const final = preview.items[i]
      return final && final.item === it.item ? { ...it, harga: final.harga } : it
    })
  }

  return {
    order: {
      id_pesanan: order.id_pesanan,
      id_lokasi: order.id_lokasi,
      nama_customer: namaClosing(order.closing),
      tanggal_transaksi: order.tanggal_transaksi,
    },
    po: poData,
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
  tanggalTransaksi: string | null,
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
      tanggal_pengeluaran: tanggalWib(tanggalTransaksi) ?? tanggalWib(new Date().toISOString()),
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
  input: { nama_vendor: number; keterangan?: unknown },
  userId: string,
): Promise<{ po?: PoData; error?: string }> {
  const p = await pratinjauPo(jenis, admin, orderId)
  if (!p) return { error: 'Order tidak ditemukan' }
  if (!p.preview.items.length) return { error: `Order belum punya komponen ${KONFIG_PO[jenis].label}` }

  const idVendor = Number(input.nama_vendor)
  if (!Number.isInteger(idVendor) || idVendor <= 0) return { error: 'Vendor wajib dipilih' }
  const labelVendor = await namaVendor(admin, jenis, idVendor)
  if (!labelVendor) return { error: 'Vendor tidak ditemukan' }
  const tgl = p.preview.tgl_eksekusi
  if (!tgl) return { error: 'Tanggal eksekusi tidak tersedia' }

  let items = p.preview.items
  if (jenis === 'masak' && input.keterangan !== undefined) {
    const ket = input.keterangan
    if (!Array.isArray(ket) || ket.some((k) => typeof k !== 'string' || k.length > 500)) {
      return { error: 'Keterangan tidak valid (maks 500 karakter per baris)' }
    }
    items = items.map((it, i) =>
      i < ket.length ? { ...it, keterangan: (ket[i] as string).trim() || null } : it,
    )
  }
  if (items.some((it) => Number(it.harga) <= 0)) {
    return { error: 'Harga beli belum tersedia untuk semua item pada tanggal transaksi' }
  }

  const { data: saved, error } = await admin
    .from(KONFIG_PO[jenis].tabel)
    .upsert(
      {
        id_pesanan: orderId,
        no_po: p.po?.no_po ?? nomorPo(tgl, orderId, jenis),
        id_vendor: idVendor,
        nama_vendor: labelVendor,
        tgl_eksekusi: tgl,
        kota: p.preview.kota,
        items,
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
      { id: row.id as string | number, no_po: row.no_po as string, nama_vendor: labelVendor, items },
      p.order.id_lokasi,
      userId,
      p.order.tanggal_transaksi,
    )
    if (err) return { error: err }
  }

  return { po: { ...toPoData(row), nama_vendor_label: labelVendor } }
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
  const labelVendor = await namaVendor(
    admin,
    jenis,
    Number(po.id_vendor ?? 0) || null,
    po.nama_vendor as string | null,
  )

  if (status === 'PAID') {
    const order = await bacaOrderPo(admin, orderId)
    if (!order?.id_lokasi) return { error: 'Order tidak punya lokasi', code: 400 }
    const err = await tulisPengeluaran(
      admin,
      jenis,
      {
        id: po.id as string | number,
        no_po: po.no_po as string,
        nama_vendor: labelVendor,
        items: (po.items ?? []) as PoItem[],
      },
      order.id_lokasi,
      userId,
      order.tanggal_transaksi,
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

  return {
    po: {
      ...toPoData({ ...(po as Record<string, unknown>), status }),
      nama_vendor_label: labelVendor,
    },
  }
}

export async function listPo(jenis: JenisPo, admin: SupabaseClient): Promise<PoRow[]> {
  const { data } = await admin
    .from(KONFIG_PO[jenis].tabel)
    .select(
      'id,id_pesanan,no_po,id_vendor,nama_vendor,status,paid_at,tgl_eksekusi,kota,items,created_at,orders!inner(id_lokasi,closing(nama_customer))',
    )
    .order('created_at', { ascending: false })

  const labels = await petaVendor(admin, jenis)
  return ((data ?? []) as (Record<string, unknown> & {
    orders?: { closing?: ClosingEmbed } | { closing?: ClosingEmbed }[]
  })[]).map((r) => {
    const { orders, id_vendor, ...rest } = r
    const order = Array.isArray(orders) ? orders[0] : orders
    return {
      ...(rest as unknown as Omit<PoRow, 'nama_customer' | 'nama_vendor'>),
      nama_vendor: id_vendor == null ? null : Number(id_vendor),
      nama_customer: namaClosing(order?.closing ?? null),
      nama_vendor_label: labels.get(Number(id_vendor)) ?? String(r.nama_vendor ?? ''),
    }
  })
}
