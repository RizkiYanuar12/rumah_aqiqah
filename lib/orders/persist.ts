import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { normKategori } from '../hpp'
import type { LineComponent, RincianOk } from './types'

type LineComponentInsert = LineComponent & { id: string; id_baris: string }

// COA pendapatan per kategori komponen (selaras migrasi_coa_reset.sql §34).
const COA_PENDAPATAN: Record<string, string> = {
  HEWAN: 'Penjualan Aqiqah',
  MASAKAN: 'Pendapatan Masak',
  NASIBOX: 'Pendapatan Nasi Box',
  ONGKIR: 'Pendapatan Ongkos Kirim Reguler',
  DEKORASI: 'Pendapatan Lain-lain',
  LAINNYA: 'Pendapatan Lain-lain',
}

async function coaRevenue(
  admin: SupabaseClient,
): Promise<{ byKategori: Map<string, string | null>; addon: string | null }> {
  const names = [...new Set(Object.values(COA_PENDAPATAN))]
  const { data } = await admin.from('coa').select('id,nama_coa').in('nama_coa', names)
  const byName = new Map((data ?? []).map((c) => [c.nama_coa as string, c.id as string]))
  const byKategori = new Map(Object.entries(COA_PENDAPATAN).map(([k, nama]) => [k, byName.get(nama) ?? null]))
  return { byKategori, addon: byName.get('Pendapatan Lain-lain') ?? null }
}

function komponenPendapatan(
  id_baris: string,
  nama: string,
  kategori: string,
  coa_id: string | null,
  qty: number,
  harga_satuan: number,
): LineComponentInsert {
  return {
    id: crypto.randomUUID(),
    id_baris,
    nama_komponen: nama,
    kategori_komponen: kategori,
    coa_id,
    qty,
    harga_satuan,
    hpp_satuan: 0,
    hpp_components_id: null,
  }
}

// Tulis rincian order (order_lines, order_line_components, order_items, order_olahan).
// Mengembalikan pesan error, atau null kalau berhasil.
export async function insertRincian(
  admin: SupabaseClient,
  order_id: number,
  qty: number,
  r: RincianOk,
): Promise<string | null> {
  const id_baris = crypto.randomUUID()
  const addonLines = r.additionalUpgradeRows.map((a) => ({ ...a, id_baris: crypto.randomUUID() }))
  const invLines = r.inventoryRows.map((v) => ({ ...v, id_baris: crypto.randomUUID() }))
  const ongkirRows = r.ongkirLines.map((l) => ({ ...l, id_baris: crypto.randomUUID() }))
  const { error: eLines } = await admin.from('order_lines').insert([
    {
      id_baris,
      order_id,
      id_paket: r.paketMaster.id,
      additional_upgrade_id: null,
      nama_item: r.paketMaster.nama_paket,
      kategori: 'PAKET',
      jenis_baris: 'PAKET',
      qty,
      harga_satuan: r.paketMaster.harga,
      hpp_satuan: 0,
    },
    ...addonLines.map((a) => ({
      id_baris: a.id_baris,
      order_id,
      id_paket: null,
      additional_upgrade_id: a.id,
      nama_item: a.nama_produk,
      kategori: 'Additional & Upgrade',
      jenis_baris: 'ADDON_NON_INVENTORY',
      qty: a.qty,
      harga_satuan: a.harga_jual,
      hpp_satuan: a.hpp,
    })),
    ...invLines.map((v) => ({
      id_baris: v.id_baris,
      order_id,
      id_paket: null,
      additional_upgrade_id: null,
      nama_item: v.nama_barang,
      sku: v.sku,
      kategori: 'Additional & Upgrade',
      jenis_baris: 'ADDON_INVENTORY',
      qty: v.qty,
      harga_satuan: v.harga,
      hpp_satuan: v.hpp,
    })),
    ...ongkirRows.map((o) => ({
      id_baris: o.id_baris,
      order_id,
      id_paket: null,
      additional_upgrade_id: null,
      nama_item: o.nama_komponen,
      sku: null,
      kategori: 'Ongkos Kirim',
      jenis_baris: 'ADDON_NON_INVENTORY',
      qty: o.qty,
      harga_satuan: o.harga_satuan,
      hpp_satuan: o.hpp_satuan,
    })),
  ])
  if (eLines) return eLines.message

  const coa = await coaRevenue(admin)
  // Pendapatan paket dipecah per komponen (satu baris per komponen, COA per kategori).
  // Fallback: paket tanpa komposisi → 1 baris total pakai COA HEWAN.
  const paketJual: LineComponentInsert[] = r.paketComponents.length
    ? r.paketComponents.map((c) => ({
        ...c,
        id: crypto.randomUUID(),
        id_baris,
        coa_id: coa.byKategori.get(normKategori(c.kategori_komponen)) ?? coa.addon,
      }))
    : [
        komponenPendapatan(
          id_baris,
          r.paketMaster.nama_paket,
          'PAKET',
          coa.byKategori.get('HEWAN') ?? null,
          qty,
          r.paketMaster.harga,
        ),
      ]
  const lineComponents: LineComponentInsert[] = [
    ...paketJual,
    ...addonLines.flatMap((a) => [
      komponenPendapatan(a.id_baris, a.nama_produk, 'ADDON', coa.addon, a.qty, a.harga_jual),
      {
        id: crypto.randomUUID(),
        id_baris: a.id_baris,
        nama_komponen: a.nama_produk,
        kategori_komponen: 'ADDON',
        coa_id: null,
        qty: a.qty,
        harga_satuan: 0,
        hpp_satuan: a.hpp,
        hpp_components_id: null,
      },
    ]),
    ...invLines.map((v) => komponenPendapatan(v.id_baris, v.nama_barang, 'ADDON_INVENTORY', coa.addon, v.qty, v.harga)),
    ...ongkirRows.map((o) => ({
      ...o,
      id: crypto.randomUUID(),
      coa_id: coa.byKategori.get('ONGKIR') ?? coa.addon,
    })),
  ]
  if (lineComponents.length) {
    const { error: eComponents } = await admin.from('order_line_components').insert(lineComponents)
    if (eComponents) return eComponents.message
  }

  if (invLines.length || r.paketBomRows.length) {
    const { error: eItems } = await admin.from('order_items').insert([
      ...invLines.map((v) => ({
        order_id,
        id_baris: v.id_baris,
        sku: v.sku,
        qty: v.qty,
        hpp_snapshot: v.hpp,
      })),
      ...r.paketBomRows.map((v) => ({
        order_id,
        id_baris,
        sku: v.sku,
        qty: v.qty,
        hpp_snapshot: v.hpp,
      })),
    ])
    if (eItems) return eItems.message
  }

  const { error: eOlahan } = await admin.from('order_olahan').insert([
    { id_baris, id_olahan: r.olahanDaging.id_olahan, nama_olahan: r.olahanDaging.nama_olahan, kategori: r.olahanDaging.kategori },
    { id_baris, id_olahan: r.olahanJeroan.id_olahan, nama_olahan: r.olahanJeroan.nama_olahan, kategori: r.olahanJeroan.kategori },
  ])
  if (eOlahan) return eOlahan.message
  return null
}

// Hapus order + seluruh rinciannya (tanpa andalkan FK cascade DB).
export async function cleanupOrder(admin: SupabaseClient, order_id: number) {
  const { data: baris } = await admin
    .from('order_lines')
    .select('id_baris')
    .eq('order_id', order_id)
  const ids = (baris ?? []).map((b) => b.id_baris)
  await admin
    .from('order_items')
    .delete()
    .eq('order_id', order_id)

  if (ids.length) await admin
    .from('order_olahan')
    .delete()
    .in('id_baris', ids)

  if (ids.length) await admin
    .from('order_line_components')
    .delete()
    .in('id_baris', ids)

  await admin
    .from('order_lines')
    .delete()
    .eq('order_id', order_id)
  
    await admin
    .from('orders')
    .delete()
    .eq('id_pesanan', order_id)
}
