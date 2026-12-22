import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  KONFIG_PO_LAINNYA,
  hargaPoEfektif,
  labelPoLainnya,
  nomorPoLainnya,
  tanpaItemPo,
  totalPo,
  type PoItem,
} from './po-konfigurasi'
import {
  kategoriBisnisKomponen,
  NAMA_ADDON_PO_MASAK,
  pilihHargaHppKomponen,
  tanggalAcuan,
  vendorCocokPrivilege,
  type HppPriceRow,
} from './hpp-types'
import { tanggalWib, type PoData, type PoRow } from './po'

type Kandidat = PoItem & { id_baris: string; coa_id: string | null }

type OrderInfo = {
  id_pesanan: number
  id_lokasi: string | null
  nama_customer: string | null
  jadwal_kirim: string | null
  waktu_penyembelihan: string | null
  tanggal_transaksi: string | null
}

type PoLainnyaRow = {
  id: number
  id_pesanan: number
  id_vendor: number
  no_po: string
  status: 'PAID' | 'UNPAID'
  paid_at: string | null
  tgl_eksekusi: string | null
  kota: string | null
  label: string | null
  items: PoItem[]
  created_at: string
}

async function privilegeKhusus(admin: SupabaseClient): Promise<Set<string>> {
  const { data } = await admin
    .from('vendor_privilege')
    .select('kode')
    .eq('is_khusus', true)
    .eq('is_active', true)
  return new Set((data ?? []).map((r) => String(r.kode)))
}

function vendorCocokItem(
  privileges: Set<string>,
  privilegeItem: string | null | undefined,
  khusus: Set<string>,
): boolean {
  return vendorCocokPrivilege([...privileges], privilegeItem, khusus)
}

const namaClosing = (c: unknown): string | null =>
  (Array.isArray(c) ? c[0] : (c as { nama_customer?: string | null } | null))?.nama_customer ?? null

const tglAcuan = (o: OrderInfo): string | null =>
  tanggalWib(o.waktu_penyembelihan ?? o.tanggal_transaksi ?? o.jadwal_kirim)

async function bacaOrder(admin: SupabaseClient, orderId: number): Promise<OrderInfo | null> {
  const { data } = await admin
    .from('orders')
    .select('id_pesanan,id_lokasi,closing(nama_customer),jadwal_kirim,waktu_penyembelihan,tanggal_transaksi')
    .eq('id_pesanan', orderId)
    .maybeSingle()
  if (!data) return null
  const r = data as Record<string, unknown>
  return {
    id_pesanan: Number(r.id_pesanan),
    id_lokasi: (r.id_lokasi as string | null) ?? null,
    nama_customer: namaClosing(r.closing),
    jadwal_kirim: (r.jadwal_kirim as string | null) ?? null,
    waktu_penyembelihan: (r.waktu_penyembelihan as string | null) ?? null,
    tanggal_transaksi: (r.tanggal_transaksi as string | null) ?? null,
  }
}

async function petaVendor(admin: SupabaseClient): Promise<Map<number, string>> {
  const { data } = await admin.from('vendor').select('id,nama')
  return new Map(
    ((data ?? []) as { id: number; nama: string | null }[]).map((v) => [
      Number(v.id),
      String(v.nama ?? ''),
    ]),
  )
}

// Semua baris add-on order (vendor & inventory), ongkir pelanggan dikecualikan.
// Harga = HPP beli, bukan harga jual.
async function kandidatAddon(
  admin: SupabaseClient,
  orderId: number,
  order: OrderInfo,
): Promise<Kandidat[]> {
  const { data: lines } = await admin
    .from('order_lines')
    .select('id_baris,nama_item,kategori,qty,hpp_satuan,jenis_baris,additional_upgrade_id')
    .eq('order_id', orderId)
    .in('jenis_baris', ['ADDON_NON_INVENTORY', 'ADDON_INVENTORY'])
  const rows = ((lines ?? []) as Record<string, unknown>[]).filter(
    (l) => l.kategori !== 'Ongkos Kirim' && !NAMA_ADDON_PO_MASAK.has(String(l.nama_item ?? '')),
  )
  if (!rows.length) return []

  const ids = rows.map((l) => String(l.id_baris))
  const idAddon = [...new Set(rows.map((l) => l.additional_upgrade_id).filter((id): id is string => !!id))]
  const [{ data: komps }, { data: items }, { data: masters }] = await Promise.all([
    admin
      .from('order_line_components')
      .select('id_baris,nama_komponen,kategori_komponen,hpp_satuan,coa_id')
      .in('id_baris', ids),
    admin.from('order_items').select('id_baris,hpp_snapshot').in('id_baris', ids),
    idAddon.length
      ? admin
          .from('additional_upgrade')
          .select('id,hpp')
          .in('id', idAddon)
          .eq('lokasi', order.id_lokasi ?? '')
      : Promise.resolve({ data: [] as { id: string; hpp: number | null }[] }),
  ])

  const komp = new Map<string, Record<string, unknown>>()
  for (const k of (komps ?? []) as Record<string, unknown>[]) {
    if (!komp.has(String(k.id_baris))) komp.set(String(k.id_baris), k)
  }
  const hppItem = new Map<string, number>()
  for (const it of (items ?? []) as { id_baris: string; hpp_snapshot: number | null }[]) {
    const v = Number(it.hpp_snapshot ?? 0)
    if (v > 0) hppItem.set(it.id_baris, v)
  }
  const hppMaster = new Map(
    ((masters ?? []) as { id: string; hpp: number | null }[]).map((m) => [String(m.id), Number(m.hpp ?? 0)]),
  )

  const tgl = tglAcuan(order)
  const tglKirim = tanggalWib(order.jadwal_kirim)
  return rows.map((l) => {
    const id = String(l.id_baris)
    const k = komp.get(id)
    const inventory = l.jenis_baris === 'ADDON_INVENTORY'
    const harga = inventory
      ? Number(hppItem.get(id) ?? 0) || Number(l.hpp_satuan ?? 0)
      : Number(k?.hpp_satuan ?? l.hpp_satuan ?? 0) ||
        Number(hppMaster.get(String(l.additional_upgrade_id)) ?? 0)
    return {
      id_baris: id,
      coa_id: (k?.coa_id as string | null) ?? null,
      nama_customer: order.nama_customer,
      item: String(l.nama_item ?? k?.nama_komponen ?? 'Add-on'),
      keterangan: null,
      tgl_penyembelihan: tgl,
      tgl_kirim: tglKirim,
      harga,
      qty: Number(l.qty ?? 0),
    }
  })
}

async function kandidatKomponenVendor(
  admin: SupabaseClient,
  orderId: number,
  order: OrderInfo,
): Promise<Kandidat[]> {
  const { data: lines } = await admin
    .from('order_lines')
    .select('id_baris')
    .eq('order_id', orderId)
  const ids = (lines ?? []).map((r) => String(r.id_baris))
  const { data } = ids.length
    ? await admin
        .from('order_line_components')
        .select('id,id_baris,nama_komponen,kategori_komponen,hpp_components_id,jenis,tipe,qty,hpp_satuan,coa_id,komponen!inner(po_privilege)')
        .in('id_baris', ids)
    : { data: [] as Record<string, unknown>[] }
  const tgl = tglAcuan(order)
  const tglKirim = tanggalWib(order.jadwal_kirim)
  const rows = (data ?? []) as Record<string, unknown>[]
  const normal = rows.flatMap((r) => {
    const master = Array.isArray(r.komponen) ? r.komponen[0] : r.komponen
    const kategori = kategoriBisnisKomponen(
      String(r.kategori_komponen ?? ''),
      String(r.nama_komponen ?? ''),
    )
    // Privilege eksplisit menang; DEKORASI/FOTOGRAFER/BIDAN fallback kategori.
    const privilege =
      String((master as { po_privilege?: string | null } | null)?.po_privilege ?? '').trim() ||
      (kategori === 'DEKORASI' || kategori === 'FOTOGRAFER' || kategori === 'BIDAN' ? kategori : '')
    if (!privilege || privilege === 'PENGANTARAN') return []
    return [{
      id_baris: `komponen:${String(r.id)}`,
      po_privilege: privilege,
      coa_id: (r.coa_id as string | null) ?? null,
      nama_customer: order.nama_customer,
      item: String(r.nama_komponen ?? 'Komponen'),
      keterangan: null,
      tgl_penyembelihan: tgl,
      tgl_kirim: tglKirim,
      harga: Number(r.hpp_satuan ?? 0),
      qty: Number(r.qty ?? 0),
    }]
  })

  // Jasa kurir menjadi kandidat untuk setiap order yang memiliki jadwal kirim,
  // termasuk saat ongkir pelanggan gratis dan belum ada baris ONGKIR tersimpan.
  if (!order.jadwal_kirim || !order.id_lokasi) return normal
  const { data: masters } = await admin
    .from('komponen')
    .select('id,nama_komponen,kategori,coa_id,po_privilege')
    .eq('is_active', true)
    .eq('po_privilege', 'PENGANTARAN')
  const pengantaran = (masters ?? []) as {
    id: string
    nama_komponen: string
    kategori: string | null
    coa_id: string | null
    po_privilege: string | null
  }[]
  const adaDekorasi = rows.some(
    (r) => kategoriBisnisKomponen(String(r.kategori_komponen ?? ''), String(r.nama_komponen ?? '')) === 'DEKORASI',
  )
  const relevan = pengantaran.filter((m) => {
    return !m.nama_komponen.toLowerCase().includes('dekorasi') || adaDekorasi
  })
  const idPengantaran = relevan.map((m) => m.id)
  if (!idPengantaran.length) return normal

  const { data: prices } = await admin
    .from('hpp_components_price')
    .select('hpp_components_id,jenis,tipe,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
    .eq('id_lokasi', order.id_lokasi)
    .in('hpp_components_id', idPengantaran)
  const hargaPerId = new Map<string, HppPriceRow[]>()
  for (const p of (prices ?? []) as HppPriceRow[]) {
    const list = hargaPerId.get(p.hpp_components_id) ?? []
    list.push(p)
    hargaPerId.set(p.hpp_components_id, list)
  }
  const tanggalHarga = tanggalAcuan(order.tanggal_transaksi ?? order.jadwal_kirim)
  const ongkirTersimpan = rows.filter((r) => {
    const master = Array.isArray(r.komponen) ? r.komponen[0] : r.komponen
    return String((master as { po_privilege?: string | null } | null)?.po_privilege ?? '').trim() === 'PENGANTARAN'
  })
  const kandidatPengantaran = relevan.flatMap((m) => {
    const harga = pilihHargaHppKomponen(
      hargaPerId.get(m.id) ?? [],
      m.id,
      tanggalHarga,
      m.kategori ?? '',
    )
    const barisAda = ongkirTersimpan.filter((r) => String(r.hpp_components_id ?? '') === m.id)
    const baris = barisAda.length ? barisAda : [null]
    return baris.map((r) => ({
      id_baris: r ? `komponen:${String(r.id)}` : `komponen:master:${m.id}`,
      po_privilege: 'PENGANTARAN',
      coa_id: (r?.coa_id as string | null) ?? m.coa_id,
      nama_customer: order.nama_customer,
      item: m.nama_komponen,
      keterangan: null,
      tgl_penyembelihan: tgl,
      tgl_kirim: tglKirim,
      harga,
      qty: r ? Number(r.qty ?? 1) : 1,
    }))
  })
  return [...normal, ...kandidatPengantaran]
}

async function kandidatPo(admin: SupabaseClient, orderId: number, order: OrderInfo): Promise<Kandidat[]> {
  const [addons, komponen] = await Promise.all([
    kandidatAddon(admin, orderId, order),
    kandidatKomponenVendor(admin, orderId, order),
  ])
  return [...addons, ...komponen]
}

const toPoData = (r: PoLainnyaRow): PoData => ({
  no_po: r.no_po ?? null,
  nama_vendor: r.id_vendor ?? null,
  tgl_eksekusi: r.tgl_eksekusi ?? null,
  kota: r.kota ?? null,
  label: r.label ?? null,
  items: Array.isArray(r.items) ? r.items : [],
})

export async function pratinjauPoLainnya(admin: SupabaseClient, orderId: number, idVendor?: number) {
  const order = await bacaOrder(admin, orderId)
  if (!order) return null

  const [kandidat, { data: poData }, { data: lokasi }, labels, khusus] = await Promise.all([
    kandidatPo(admin, orderId, order),
    admin.from('po_lainnya').select('*').eq('id_pesanan', orderId),
    order.id_lokasi
      ? admin.from('lokasi').select('nama').eq('id_lokasi', order.id_lokasi).maybeSingle()
      : Promise.resolve({ data: null }),
    petaVendor(admin),
    privilegeKhusus(admin),
  ])

  const semua = (poData ?? []) as PoLainnyaRow[]
  const vendorRow = idVendor ? (semua.find((r) => Number(r.id_vendor) === idVendor) ?? null) : null
  const { data: vendorTerpilih } = idVendor
    ? await admin.from('vendor').select('privileges').eq('id', idVendor).maybeSingle()
    : { data: null }
  const vendorPrivileges = new Set((vendorTerpilih?.privileges as string[] | null) ?? [])

  const pemilik = new Map<string, number>()
  for (const r of semua) {
    if (idVendor && Number(r.id_vendor) === idVendor) continue
    for (const it of r.items ?? []) if (it.id_baris) pemilik.set(it.id_baris, Number(r.id_vendor))
  }
  const tersimpan = new Map((vendorRow?.items ?? []).map((it) => [it.id_baris, it]))

  const items: PoItem[] = kandidat.map((k) => {
    const owner = pemilik.get(k.id_baris)
    const simpan = tersimpan.get(k.id_baris)
    const tidakCocokVendor = !!idVendor && !vendorCocokItem(vendorPrivileges, k.po_privilege, khusus)
    return {
      ...k,
      keterangan: simpan?.keterangan ?? k.keterangan,
      dipilih: vendorRow ? !!simpan : !owner && !tidakCocokVendor,
      terkunci_vendor: owner ? (labels.get(owner) ?? 'vendor lain') : null,
      tidak_cocok_vendor: tidakCocokVendor,
    }
  })

  const preview: PoData = {
    no_po: vendorRow?.no_po ?? null,
    nama_vendor: idVendor ?? null,
    nama_vendor_label: idVendor ? (labels.get(idVendor) ?? '') : undefined,
    tgl_eksekusi: vendorRow?.tgl_eksekusi ?? tglAcuan(order),
    kota: (lokasi as { nama?: string } | null)?.nama ?? null,
    label: vendorRow?.label ?? labelPoLainnya(items.filter((it) => it.dipilih)),
    items,
  }

  return {
    order: {
      id_pesanan: order.id_pesanan,
      id_lokasi: order.id_lokasi,
      nama_customer: order.nama_customer,
    },
    po: vendorRow
      ? { ...toPoData(vendorRow), nama_vendor_label: labels.get(Number(vendorRow.id_vendor)) ?? '' }
      : null,
    preview,
  }
}

async function coaUntuk(admin: SupabaseClient, items: PoItem[]): Promise<string | null> {
  const dariItem = items.find((it) => it.coa_id)?.coa_id ?? null
  if (dariItem) return dariItem
  const { data } = await admin
    .from('coa')
    .select('id')
    .eq('nama_coa', KONFIG_PO_LAINNYA.coa)
    .maybeSingle()
  return (data as { id?: string } | null)?.id ?? null
}

async function tulisPengeluaran(
  admin: SupabaseClient,
  po: PoLainnyaRow,
  vendorNama: string,
  idLokasi: string,
  userId: string,
  tanggalTransaksi: string | null,
): Promise<string | null> {
  const coa_id = await coaUntuk(admin, po.items ?? [])
  if (!coa_id) return `COA ${KONFIG_PO_LAINNYA.coa} tidak ditemukan`
  const { error } = await admin.from('pengeluaran_operasional_cabang').upsert(
    {
      id_po_lainnya: po.id,
      id_lokasi: idLokasi,
      coa_id,
      amount: totalPo(po.items ?? []),
      description: `Pembelian ${po.label ?? 'add-on'} PO ${po.no_po} - ${vendorNama}`,
      tanggal_pengeluaran: tanggalWib(tanggalTransaksi) ?? tanggalWib(new Date().toISOString()),
      created_by: userId,
    },
    { onConflict: 'id_po_lainnya' },
  )
  return error?.message ?? null
}

export async function simpanPoLainnya(
  admin: SupabaseClient,
  orderId: number,
  input: {
    id_vendor: number
    id_baris: string[]
    harga?: unknown
    keterangan?: unknown
    label?: string
  },
  userId: string,
): Promise<{ po?: PoData; deleted?: boolean; error?: string; code?: number }> {
  const order = await bacaOrder(admin, orderId)
  if (!order) return { error: 'Order tidak ditemukan', code: 404 }

  const idVendor = Number(input.id_vendor)
  if (!Number.isInteger(idVendor) || idVendor <= 0) return { error: 'Vendor wajib dipilih', code: 400 }
  const { data: vendor } = await admin.from('vendor').select('nama,privileges').eq('id', idVendor).maybeSingle()
  if (!vendor) return { error: 'Vendor tidak ditemukan', code: 400 }
  const vendorNama = String((vendor as { nama?: string | null }).nama ?? '')
  const vendorPrivileges = new Set((vendor as { privileges?: string[] | null }).privileges ?? [])

  const kandidat = await kandidatPo(admin, orderId, order)
  const peta = new Map(kandidat.map((k) => [k.id_baris, k]))
  const ids = [...new Set(input.id_baris ?? [])]
  if (ids.some((id) => !peta.has(id))) return { error: 'Item tidak valid untuk order ini', code: 400 }
  const khusus = await privilegeKhusus(admin)
  if (ids.some((id) => !vendorCocokItem(vendorPrivileges, peta.get(id)?.po_privilege, khusus))) {
    return { error: 'Vendor tidak memiliki privilege yang dibutuhkan komponen', code: 400 }
  }

  const { data: lain } = await admin.from('po_lainnya').select('*').eq('id_pesanan', orderId)
  const rows = (lain ?? []) as PoLainnyaRow[]
  const existing = rows.find((r) => Number(r.id_vendor) === idVendor) ?? null

  // Pilihan kosong = lepas semua add-on vendor ini → hapus PO + expense-nya.
  if (!ids.length) {
    if (existing) {
      await admin.from('pengeluaran_operasional_cabang').delete().eq('id_po_lainnya', existing.id)
      await admin.from('po_lainnya').delete().eq('id', existing.id)
    }
    return { deleted: true }
  }

  const ket = Array.isArray(input.keterangan) ? input.keterangan : []
  if (ket.some((k) => typeof k !== 'string' || k.length > 500)) {
    return { error: 'Keterangan tidak valid (maks 500 karakter per baris)', code: 400 }
  }
  const hargaInput = Array.isArray(input.harga) ? input.harga : []
  const items: PoItem[] = ids.map((id, i) => {
    const k = peta.get(id)!
    const teks = typeof ket[i] === 'string' ? (ket[i] as string).trim() : ''
    return { ...k, harga: hargaPoEfektif(Number(k.harga), hargaInput[i]), keterangan: teks || null }
  })
  if (items.some((it) => !Number.isFinite(Number(it.harga)) || Number(it.harga) <= 0)) {
    return { error: 'Harga beli belum tersedia untuk semua item yang dipilih', code: 400 }
  }

  // Item yang dipilih bisa berasal dari PO vendor lain: pindahkan (bukan tolak).
  // PO sumber yang kosong dihapus beserta expense-nya; yang tersisa dihitung ulang.
  const idsSet = new Set(ids)
  for (const r of rows) {
    if (Number(r.id_vendor) === idVendor) continue
    if (!(r.items ?? []).some((it) => it.id_baris && idsSet.has(it.id_baris))) continue
    const sisa = tanpaItemPo(r.items ?? [], idsSet)
    if (!sisa.length) {
      const { error: eExp } = await admin
        .from('pengeluaran_operasional_cabang')
        .delete()
        .eq('id_po_lainnya', r.id)
      if (eExp) return { error: eExp.message, code: 500 }
      const { error: ePo } = await admin.from('po_lainnya').delete().eq('id', r.id)
      if (ePo) return { error: ePo.message, code: 500 }
    } else {
      const { error: ePo } = await admin
        .from('po_lainnya')
        .update({ items: sisa, label: labelPoLainnya(sisa) })
        .eq('id', r.id)
      if (ePo) return { error: ePo.message, code: 500 }
      const { error: eExp } = await admin
        .from('pengeluaran_operasional_cabang')
        .update({ amount: totalPo(sisa) })
        .eq('id_po_lainnya', r.id)
      if (eExp) return { error: eExp.message, code: 500 }
    }
  }

  const tgl = tglAcuan(order)
  if (!tgl) return { error: 'Tanggal eksekusi tidak tersedia', code: 400 }
  const kota = order.id_lokasi
    ? (((await admin.from('lokasi').select('nama').eq('id_lokasi', order.id_lokasi).maybeSingle()).data as {
        nama?: string
      } | null)?.nama ?? null)
    : null
  const label = input.label?.trim() || labelPoLainnya(items)

  const payload: Record<string, unknown> = {
    id_pesanan: orderId,
    id_vendor: idVendor,
    no_po: existing?.no_po ?? nomorPoLainnya(tgl, orderId, idVendor),
    tgl_eksekusi: tgl,
    kota,
    label,
    items,
  }
  if (!existing) payload.created_by = userId

  const { data: saved, error } = await admin
    .from('po_lainnya')
    .upsert(payload, { onConflict: 'id_pesanan,id_vendor' })
    .select('*')
    .single()
  if (error || !saved) return { error: error?.message ?? 'Gagal menyimpan PO', code: 500 }

  const row = saved as PoLainnyaRow
  if (row.status === 'PAID' && order.id_lokasi) {
    const err = await tulisPengeluaran(admin, row, vendorNama, order.id_lokasi, userId, order.tanggal_transaksi)
    if (err) return { error: err, code: 500 }
  }

  return { po: { ...toPoData(row), nama_vendor_label: vendorNama } }
}

export async function ubahStatusPoLainnya(
  admin: SupabaseClient,
  orderId: number,
  idVendor: number,
  status: 'PAID' | 'UNPAID',
  userId: string,
): Promise<{ po?: PoData; error?: string; code?: number }> {
  const { data } = await admin
    .from('po_lainnya')
    .select('*')
    .eq('id_pesanan', orderId)
    .eq('id_vendor', idVendor)
    .maybeSingle()
  if (!data) return { error: 'PO belum dibuat', code: 404 }
  const po = data as PoLainnyaRow

  const { data: vendor } = await admin.from('vendor').select('nama').eq('id', idVendor).maybeSingle()
  const vendorNama = String((vendor as { nama?: string | null } | null)?.nama ?? '')

  if (status === 'PAID') {
    const order = await bacaOrder(admin, orderId)
    if (!order?.id_lokasi) return { error: 'Order tidak punya lokasi', code: 400 }
    const err = await tulisPengeluaran(admin, po, vendorNama, order.id_lokasi, userId, order.tanggal_transaksi)
    if (err) return { error: err, code: 500 }
  } else {
    const { error } = await admin
      .from('pengeluaran_operasional_cabang')
      .delete()
      .eq('id_po_lainnya', po.id)
    if (error) return { error: error.message, code: 500 }
  }

  const { error } = await admin
    .from('po_lainnya')
    .update({ status, paid_at: status === 'PAID' ? new Date().toISOString() : null })
    .eq('id', po.id)
  if (error) return { error: error.message, code: 500 }

  return { po: { ...toPoData({ ...po, status }), nama_vendor_label: vendorNama } }
}

export async function listPoLainnya(admin: SupabaseClient): Promise<PoRow[]> {
  const { data } = await admin
    .from('po_lainnya')
    .select(
      'id,id_pesanan,no_po,id_vendor,status,paid_at,tgl_eksekusi,kota,label,items,created_at,orders!inner(id_lokasi,closing(nama_customer))',
    )
    .order('created_at', { ascending: false })

  const labels = await petaVendor(admin)
  return ((data ?? []) as (PoLainnyaRow & {
    orders?: { closing?: unknown } | { closing?: unknown }[]
  })[]).map((r) => {
    const { orders, id_vendor, ...rest } = r
    const order = Array.isArray(orders) ? orders[0] : orders
    return {
      ...(rest as unknown as Omit<PoRow, 'nama_customer' | 'nama_vendor'>),
      nama_vendor: Number(id_vendor),
      nama_customer: namaClosing(order?.closing ?? null),
      nama_vendor_label: labels.get(Number(id_vendor)) ?? '',
    } as PoRow
  })
}
