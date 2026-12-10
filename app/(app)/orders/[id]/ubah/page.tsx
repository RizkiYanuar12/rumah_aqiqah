import Link from 'next/link'
import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listResep } from '@/lib/resep'
import { listAlternatif, listHargaJualGrid, listHppKomponen, listHppPaket, listHppPrice, tanggalAcuan } from '@/lib/hpp'
import { adalahOngkirHewan } from '@/lib/hpp-types'
import { mapHargaPaket } from '@/lib/harga-paket'
import { ADDON_KATEGORI, listAdditionalUpgrade } from '@/lib/orders/addons'
import { listKemitraan, listSumberInformasi } from '@/lib/sumber-informasi'
import { vaAktif } from '@/lib/payments/pembayaran'
import { anakKosong } from '@/lib/anak'
import { hariWIB, sudahH1 } from '@/lib/closing'
import FormUbahOrder, { type UbahInitial } from './form-ubah-order'
import type { CustomerValue } from './customer-card'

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

const minKirim = () => toLocalInput(new Date(Date.now() + 60_000).toISOString())
const minPenyembelihan = () => hariWIB(new Date())

export default async function UbahOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { idLokasi } = await requireRole(['seo', 'cso', 'branch_manager'])
  const { id } = await params

  const admin = createAdminClient()
  const [{ data: order, error: eOrder }, { data: lines }, { data: items }, { data: paket }, { data: olahan }, addonsMaster, alternatif, komponenMaster, sumberInformasi, kemitraan, va] = await Promise.all([
    admin
      .from('orders')
      .select(
        'id_pesanan,status,tipe_pembayaran,metode_pembayaran,qty,diskon,harga_final,jarak_kirim_hewan,jarak_kirim_dekorasi,waktu_kirim,waktu_tiba,waktu_penyembelihan,stok_dilepas_at,id_lokasi,tanggal_transaksi,closing(id,nama_customer,no_hp,email_customer,alamat,jenis_customer,id_sumber_informasi,sumber_kemitraan,kota,wilayah,anak(nama_anak,tanggal_lahir,tempat_lahir,jenis_kelamin,nama_ayah,nama_ibu,keterangan))',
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
    listSumberInformasi(admin),
    listKemitraan(admin),
    vaAktif(admin, id),
  ])
  if (eOrder) throw new Error(`Gagal memuat order ${id}: ${eOrder.message}`)
  if (!order) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-white p-6">
        <h1 className="text-lg font-semibold text-maroon">Order tidak ditemukan</h1>
        <p className="mt-2 text-[15px] text-neutral-600">
          Order #{id} tidak tersedia untuk akun ini. Periksa kembali nomor order atau daftar Pesanan.
        </p>
        <Link
          href="/orders"
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Kembali ke Pesanan
        </Link>
      </div>
    )
  }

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

  // Nominal ongkir manual tersimpan sebagai baris order_lines kategori 'Ongkos Kirim'.
  const ongkirHewanRow = rows.find(
    (li) => li.kategori === 'Ongkos Kirim' && adalahOngkirHewan(li.nama_item as string),
  )
  const hargaKirimHewan = ongkirHewanRow
    ? Number(ongkirHewanRow.harga_satuan) * Number(ongkirHewanRow.qty || 1)
    : 0

  const initial: UbahInitial = {
    paketId: utama?.id_paket ?? '',
    qty: qtyPaket,
    dagingId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_DAGING')?.id_olahan ?? '',
    jeroanId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_TULANG_JEROAN')?.id_olahan ?? '',
    tumisId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_TUMIS')?.id_olahan ?? '',
    ayamId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_AYAM')?.id_olahan ?? '',
    telurId: olahanTerpilih.find((o) => o.kategori === 'OLAHAN_TELUR')?.id_olahan ?? '',
    addonQty:
    addonQty,
    invRows: inventory,
    pilihan: {},
    jenisHewan: '',
    komponenCustom: [],
    porsiCustom: Number((paket ?? []).find((p) => p.id === utama?.id_paket)?.porsi) || 1,
    tipe: order.tipe_pembayaran === 'CICILAN' ? 'CICILAN' : 'TUNAI',
    metode: (order as { metode_pembayaran?: string }).metode_pembayaran ?? '',
    diskon: Number(order.diskon) || 0,
    waktuKirim: toLocalInput(order.waktu_kirim),
    waktuTiba: toLocalInput(order.waktu_tiba).slice(11, 16),
    jarakKirimHewan: order.jarak_kirim_hewan == null ? '' : String(order.jarak_kirim_hewan),
    hargaKirimHewan,
    jarakKirimDekorasi: order.jarak_kirim_dekorasi == null ? '' : String(order.jarak_kirim_dekorasi),
    tanggalTransaksi: '',
    tanggalPenyembelihan: '',
  }

  // Stok sesuai lokasi order (bukan lokasi user) - breakdown = angka yang dipakai validasi server.
  const scopeLokasi =
    (order as { id_lokasi?: string | null } | null)?.id_lokasi ?? idLokasi ?? undefined
  const tanggalOrder = (order as { tanggal_transaksi?: string }).tanggal_transaksi ?? undefined
  initial.tanggalTransaksi = tanggalOrder ?? ''
  initial.tanggalPenyembelihan = (order as { waktu_penyembelihan?: string | null }).waktu_penyembelihan?.slice(0, 10) ?? ''
  const stokDilepas = Boolean((order as { stok_dilepas_at?: string | null }).stok_dilepas_at)
  const bayarEditable = sudahH1(order.waktu_kirim) && !stokDilepas && !TERMINAL.includes(order.status ?? '')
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
        .select('hpp_components_id,qty,harga_satuan,jenis')
        .eq('id_baris', utama.id_baris)
        .not('hpp_components_id', 'is', null)
    : { data: [] as { hpp_components_id: string | null; qty: number; harga_satuan: number; jenis: string | null }[] }
  const grupById = new Map((alternatif ?? []).map((a) => [a.id, a.alternatif_grup]))
  initial.jenisHewan = String(
    (komponenOrder ?? []).find((k) => String(k.jenis ?? '').trim())?.jenis ?? '',
  )
  const defaultQty = new Map(
    (hpp.find((h) => h.id_paket === utama?.id_paket)?.rows ?? []).map((r) => [r.hpp_components_id, Number(r.qty)]),
  )
  const snapshot = (komponenOrder ?? [])
    .filter(
      (k): k is { hpp_components_id: string; qty: number; harga_satuan: number; jenis: string | null } =>
        Boolean(k.hpp_components_id),
    )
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
    | {
        id?: number
        nama_customer?: string | null
        no_hp?: string | null
        email_customer?: string | null
        alamat?: string | null
        jenis_customer?: string | null
        id_sumber_informasi?: string | null
        sumber_kemitraan?: string | null
        kota?: string | null
        wilayah?: string | null
        anak?: {
          nama_anak?: string | null
          tanggal_lahir?: string | null
          tempat_lahir?: string | null
          jenis_kelamin?: string | null
          nama_ayah?: string | null
          nama_ibu?: string | null
          keterangan?: string | null
        }[]
      }
    | null

  const customer: CustomerValue = {
    nama: closingRel?.nama_customer ?? '',
    noHp: closingRel?.no_hp ?? '',
    email: closingRel?.email_customer ?? '',
    alamat: closingRel?.alamat ?? '',
    jenisCustomer: closingRel?.jenis_customer ?? '',
    sumberInformasiId: closingRel?.id_sumber_informasi ?? '',
    kemitraanId: closingRel?.sumber_kemitraan ?? '',
    anak: (closingRel?.anak ?? []).map((a) => ({
      nama_anak: a.nama_anak ?? '',
      tanggal_lahir: a.tanggal_lahir ?? '',
      tempat_lahir: a.tempat_lahir ?? '',
      jenis_kelamin: a.jenis_kelamin ?? '',
      nama_ayah: a.nama_ayah ?? '',
      nama_ibu: a.nama_ibu ?? '',
      keterangan: a.keterangan ?? '',
    })),
  }
  if (!customer.anak.length) customer.anak = [anakKosong()]

  return (
    <FormUbahOrder
      orderId={order.id_pesanan}
      status={order.status}
      terminal={TERMINAL.includes(order.status ?? '')}
      kunciOrder={sudahH1(order.waktu_kirim)}
      bayarEditable={bayarEditable}
      minKirim={minKirim()}
      minPenyembelihan={minPenyembelihan()}
      customer={customer}
      closingId={closingRel?.id ?? null}
      sumberInformasi={sumberInformasi}
      kemitraan={kemitraan}
      namaCabang={closingRel?.kota ?? closingRel?.wilayah ?? ''}
      punyaVaAktif={Boolean(va)}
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
