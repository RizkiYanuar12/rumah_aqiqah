import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { kategoriBisnisKomponen, normKategori } from '../hpp-types'
import type { LineComponent, RincianOk } from './types'

type LineComponentInsert = LineComponent & { id: string; id_baris: string }

async function coaRevenue(
  admin: SupabaseClient,
): Promise<{ byKategori: Map<string, string | null>; addon: string | null }> {
  const [{ data: kategori }, { data: coaData }] = await Promise.all([
    admin.from('kategori_komponen').select('kode,coa_id').eq('is_active', true),
    admin.from('coa').select('id,nama_coa'),
  ])
  const byName = new Map((coaData ?? []).map((c) => [c.nama_coa as string, c.id as string]))
  const addon = byName.get('Pendapatan Lain-lain') ?? null
  const rows = (kategori ?? []) as { kode: string; coa_id: string | null }[]
  const byKategori = new Map(rows.map((r) => [normKategori(r.kode), r.coa_id ?? addon]))
  return { byKategori, addon }
}

function komponenPendapatan(
  id_baris: string,
  nama: string,
  kategori: string,
  coa_id: string | null,
  qty: number,
  harga_satuan: number,
  hpp_satuan = 0,
): LineComponentInsert {
  return {
    id: crypto.randomUUID(),
    id_baris,
    nama_komponen: nama,
    kategori_komponen: kategori,
    coa_id,
    qty,
    harga_satuan,
    hpp_satuan,
    hpp_components_id: null,
    jenis: '',
    tipe: '',
  }
}

// Susun baris rincian (order_lines, order_line_components, order_items, order_olahan).
// Dipakai bersama oleh create (insert langsung) dan edit (dikirim ke RPC transaksi).
export type RincianRows = {
  lines: Record<string, unknown>[]
  components: Record<string, unknown>[]
  items: Record<string, unknown>[]
  olahan: Record<string, unknown>[]
}

export async function buildRincianRows(
  admin: SupabaseClient,
  order_id: number,
  qty: number,
  r: RincianOk,
): Promise<RincianRows> {
  const id_baris = crypto.randomUUID()
  const addonLines = r.additionalUpgradeRows.map((a) => ({ ...a, id_baris: crypto.randomUUID() }))
  const invLines = r.inventoryRows.map((v) => ({ ...v, id_baris: crypto.randomUUID() }))
  const ongkirRows = r.ongkirLines.map((l) => ({ ...l, id_baris: crypto.randomUUID() }))

  const lines: RincianRows['lines'] = [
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
  ]

  const coa = await coaRevenue(admin)
  // Pendapatan paket dipecah per komponen (satu baris per komponen, COA per kategori).
  // Fallback: paket tanpa komposisi → 1 baris total pakai COA HEWAN.
  const paketJual: LineComponentInsert[] = r.paketComponents.length
    ? r.paketComponents.map((c) => ({
        ...c,
        id: crypto.randomUUID(),
        id_baris,
        coa_id: coa.byKategori.get(kategoriBisnisKomponen(c.kategori_komponen, c.nama_komponen)) ?? coa.addon,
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
  const components: RincianRows['components'] = [
    ...paketJual,
    ...addonLines.map((a) =>
      komponenPendapatan(a.id_baris, a.nama_produk, 'ADDON', coa.addon, a.qty, a.harga_jual, a.hpp),
    ),
    ...invLines.map((v) => komponenPendapatan(v.id_baris, v.nama_barang, 'ADDON_INVENTORY', coa.addon, v.qty, v.harga)),
    ...ongkirRows.map((o) => ({
      ...o,
      id: crypto.randomUUID(),
      coa_id: coa.byKategori.get('ONGKIR') ?? coa.addon,
    })),
  ]

  const items: RincianRows['items'] = [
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
  ]

  const olahan: RincianRows['olahan'] = [
    { id_baris, id_olahan: r.olahanDaging.id_olahan, nama_olahan: r.olahanDaging.nama_olahan, kategori: r.olahanDaging.kategori },
    { id_baris, id_olahan: r.olahanJeroan.id_olahan, nama_olahan: r.olahanJeroan.nama_olahan, kategori: r.olahanJeroan.kategori },
  ]
  if (r.olahanTumis) olahan.push({ id_baris, id_olahan: r.olahanTumis.id_olahan, nama_olahan: r.olahanTumis.nama_olahan, kategori: r.olahanTumis.kategori })
  if (r.olahanAyam) olahan.push({ id_baris, id_olahan: r.olahanAyam.id_olahan, nama_olahan: r.olahanAyam.nama_olahan, kategori: r.olahanAyam.kategori })
  if (r.olahanTelur) olahan.push({ id_baris, id_olahan: r.olahanTelur.id_olahan, nama_olahan: r.olahanTelur.nama_olahan, kategori: r.olahanTelur.kategori })

  return { lines, components, items, olahan }
}

// Tulis rincian order (order_lines, order_line_components, order_items, order_olahan).
// Mengembalikan pesan error, atau null kalau berhasil.
export async function insertRincian(
  admin: SupabaseClient,
  order_id: number,
  qty: number,
  r: RincianOk,
): Promise<string | null> {
  const rows = await buildRincianRows(admin, order_id, qty, r)

  const { error: eLines } = await admin.from('order_lines').insert(rows.lines)
  if (eLines) return eLines.message

  if (rows.components.length) {
    const { error: eComponents } = await admin.from('order_line_components').insert(rows.components)
    if (eComponents) return eComponents.message
  }

  if (rows.items.length) {
    const { error: eItems } = await admin.from('order_items').insert(rows.items)
    if (eItems) return eItems.message
  }

  const { error: eOlahan } = await admin.from('order_olahan').insert(rows.olahan)
  if (eOlahan) return eOlahan.message
  return null
}

// Hapus order + seluruh rinciannya lewat satu RPC (bypass kunci H-1 untuk create gagal).
export async function cleanupOrder(admin: SupabaseClient, order_id: number) {
  await admin.rpc('hapus_order_gagal', { p_order_id: order_id })
}
