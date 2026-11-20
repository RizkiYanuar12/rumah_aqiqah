import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listResep } from '@/lib/resep'
import { listAlternatif, listHargaJualGrid, listHppKomponen, listHppPaket, listHppPrice, tanggalAcuan } from '@/lib/hpp'
import { mapHargaPaket } from '@/lib/harga-paket'
import { ADDON_KATEGORI, listAdditionalUpgrade } from '@/lib/orders/addons'
import FormUbahOrder, { type UbahInitial } from './form-ubah-order'

const TERMINAL = ['BATAL']

// datetime-local butuh 'YYYY-MM-DDTHH:mm' (input tidak paham ISO + zona).
//Always WIB (UTC+7, tanpa DST) supaya jadwal tak geser 7 jam saat server UTC.
const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(+d)) return ''
  const wib = new Date(d.getTime() + 7 * 3600_000)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${wib.getUTCFullYear()}-${p(wib.getUTCMonth() + 1)}-${p(wib.getUTCDate())}T${p(wib.getUTCHours())}:${p(wib.getUTCMinutes())}`
}

export default async function UbahOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { idLokasi } = await requireRole(['seo', 'cso', 'branch_manager'])
  const { id } = await params

  const admin = createAdminClient()
  const [{ data: order }, { data: lines }, { data: items }, { data: paket }, { data: olahan }, addonsMaster, alternatif, komponenMaster] = await Promise.all([
    admin
      .from('orders')
      .select(
        'id_pesanan,status,tipe_pembayaran,metode_pembayaran,qty,diskon,harga_final,jarak_kirim_hewan,jarak_kirim_dekorasi,waktu_kirim,waktu_tiba,waktu_penyembelihan,id_lokasi,tanggal_transaksi,closing(id,nama_customer,no_hp,alamat)',
      )
      .eq('id_pesanan', id)
      .single(),
    admin
      .from('order_lines')
      .select('id_baris,id_paket,additional_upgrade_id,jenis_baris,nama_item,kategori,qty,harga_satuan,hpp_satuan,order_olahan(id_olahan,nama_olahan,kategori)')
      .eq('order_id', id),
    admin.from('order_items').select('id_baris,sku,qty,hpp_snapshot').eq('order_id', id),
    admin
      .from('paket')
      .select('id,nama_paket,tipe,porsi,anak,jenis,kategori,deskripsi')
      .eq('is_active', true)
      .eq('kategori', 'PAKET')
      .order('kategori'),
    admin
      .from('olahan')
      .select('id_olahan,nama_olahan,kategori')
      .eq('is_active', true)
      .order('nama_olahan'),
    listAdditionalUpgrade(admin, false),
    listAlternatif(admin),
    listHppKomponen(admin),
  ])
  if (!order) notFound()

  const rows = lines ?? []
  const utama = rows.find((li) => li.kategori === 'PAKET')
  const olahanTerpilih = rows.flatMap((li) => li.order_olahan ?? [])
  const addonQty: Record<string, number> = {}
  const addonDipakai = new Set<string>()
  for (const li of rows) {
    const idAddon = li.additional_upgrade_id ?? li.id_paket
    if (li.kategori !== 'PAKET' && idAddon) {
      addonQty[idAddon] = Number(li.qty) || 0
      addonDipakai.add(idAddon)
    }
  }
  const itemByBaris = new Map((items ?? []).map((it) => [it.id_baris, it]))
  const inventory = rows
    .filter(
      (li) =>
        li.jenis_baris === 'ADDON_INVENTORY' ||
        (!li.id_paket && !li.additional_upgrade_id),
    )
    .map((li) => ({
      sku: (itemByBaris.get(li.id_baris) as { sku?: string } | undefined)?.sku ?? '',
      nama_barang: li.nama_item as string,
      satuan: '',
      stock: Number(li.qty) || 0,
      qty: Number(li.qty) || 1,
      harga: Number(li.harga_satuan) || 0,
    }))
    .filter((v) => v.sku)

  const qtyPaket = Number(order.qty) || 1

  const initial: UbahInitial = {
    paketId: utama?.id_paket ?? '',
    qty: qtyPaket,
    dagingId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_DAGING')?.id_olahan ?? '',
    jeroanId: olahanTerpilih.find((o) => o.kategori !== 'OLAHAN_DAGING')?.id_olahan ?? '',
    addonQty,
    invRows: inventory,
    pilihan: {},
    komponenCustom: [],
    porsiCustom: Number((paket ?? []).find((p) => p.id === utama?.id_paket)?.porsi) || 1,
    tipe: order.tipe_pembayaran === 'CICILAN' ? 'CICILAN' : 'TUNAI',
    metode: (order as { metode_pembayaran?: string }).metode_pembayaran ?? '',
    diskon: Number(order.diskon) || 0,
    waktuKirim: toLocalInput(order.waktu_kirim),
    waktuTiba: toLocalInput(order.waktu_tiba),
    jarakKirimHewan: order.jarak_kirim_hewan == null ? '' : String(order.jarak_kirim_hewan),
    jarakKirimDekorasi: order.jarak_kirim_dekorasi == null ? '' : String(order.jarak_kirim_dekorasi),
    tanggalTransaksi: '',
    tanggalPenyembelihan: '',
  }

  // Stok sesuai lokasi order (bukan lokasi user) — breakdown = angka yang dipakai validasi server.
  const scopeLokasi =
    (order as { id_lokasi?: string | null } | null)?.id_lokasi ?? idLokasi ?? undefined
  const tanggalOrder = (order as { tanggal_transaksi?: string }).tanggal_transaksi ?? undefined
  initial.tanggalTransaksi = tanggalOrder ?? ''
  initial.tanggalPenyembelihan = (order as { waktu_penyembelihan?: string | null }).waktu_penyembelihan?.slice(0, 10) ?? ''
  const hargaMap = scopeLokasi
    ? await mapHargaPaket(admin, scopeLokasi, (paket ?? []).map((p) => p.id), tanggalAcuan(tanggalOrder))
    : new Map<string, number>()
  const paketDenganHarga = (paket ?? []).map((p) => ({ ...p, harga: hargaMap.get(p.id) ?? 0 }))
  const grupResep = await listResep(admin, scopeLokasi)
  const hpp = await listHppPaket(admin, scopeLokasi, tanggalOrder)
  const [gridHarga, hppPrice] = await Promise.all([
    listHargaJualGrid(admin, scopeLokasi),
    listHppPrice(admin, scopeLokasi),
  ])

  // Prefill dari snapshot order_line_components. Dua kemungkinan:
  // 1. Order standar: hanya swap grup → pilihan; qty = komposisi default.
  // 2. Order custom: ada komponen tambahan, qty menyimpang, atau total komponen
  //    tidak sama dengan harga paket → seluruh snapshot jadi daftar custom.
  const { data: komponenOrder } = utama
    ? await admin
        .from('order_line_components')
        .select('hpp_components_id,qty,harga_satuan')
        .eq('id_baris', utama.id_baris)
        .not('hpp_components_id', 'is', null)
    : { data: [] as { hpp_components_id: string | null; qty: number; harga_satuan: number }[] }
  const grupById = new Map((alternatif ?? []).map((a) => [a.id, a.alternatif_grup]))
  const defaultQty = new Map(
    (hpp.find((h) => h.id_paket === utama?.id_paket)?.rows ?? []).map((r) => [r.hpp_components_id, Number(r.qty)]),
  )
  const snapshot = (komponenOrder ?? [])
    .filter((k): k is { hpp_components_id: string; qty: number; harga_satuan: number } => Boolean(k.hpp_components_id))
    .map((k) => ({ id: k.hpp_components_id, qty: Number(k.qty) / qtyPaket, harga: Number(k.harga_satuan) }))
  const sumHarga = snapshot.reduce((s, k) => s + k.harga * k.qty * qtyPaket, 0)
  let customOrder = snapshot.length > 0 && Math.abs(sumHarga - (Number(utama?.harga_satuan) || 0) * qtyPaket) > 0.01
  for (const k of snapshot) {
    const g = grupById.get(k.id)
    const def = defaultQty.get(k.id)
    if (g && def == null) initial.pilihan[g] = k.id
    if (def == null ? !g : Math.abs(def - k.qty) > 1e-9) customOrder = true
  }
  if (customOrder) {
    if (snapshot.every((k) => Number.isInteger(k.qty))) {
      initial.komponenCustom = snapshot.map((k) => ({ hpp_components_id: k.id, qty: k.qty }))
    }
  }
  const addons = addonsMaster
    .filter((a) => a.is_active || addonDipakai.has(a.id))
    .map((a) => ({
    id: a.id,
    nama_paket: a.nama_produk,
    tipe: null,
    porsi: null,
    anak: null,
    jenis: null,
    harga: a.harga_jual,
    kategori: ADDON_KATEGORI,
    deskripsi: null,
  }))
  const resep = (grupResep ?? []).map((g) => ({
    id_paket: g.id_paket,
    rows: g.rows.map((r) => ({
      sku: r.sku,
      nama: r.nama_barang,
      basis: r.basis,
      satuan: r.satuan,
      stock: scopeLokasi ? r.stock : null,
    })),
  }))

  const closingRel = (Array.isArray(order.closing) ? order.closing[0] : order.closing) as
    | { nama_customer?: string | null; no_hp?: string | null; alamat?: string | null }
    | null

  return (
    <FormUbahOrder
      orderId={order.id_pesanan}
      status={order.status}
      terminal={TERMINAL.includes(order.status ?? '')}
      customer={{
      nama: closingRel?.nama_customer ?? '—',
      no_hp: closingRel?.no_hp ?? '—',
      alamat: closingRel?.alamat ?? '—',
      }}
      paket={[...paketDenganHarga, ...addons]}
      olahan={olahan ?? []}
      resep={resep}
      hpp={hpp}
      alternatif={alternatif ?? undefined}
      komponenMaster={komponenMaster}
      gridHarga={gridHarga}
      hppPrice={hppPrice}
      initial={initial}
    />
  )
}
