import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { createOrderFromDetail } from '@/lib/orders/create'
import { type AddonIn, type InventoryIn, type KomponenCustomIn } from '@/lib/orders/types'
import { METODE_PEMBAYARAN } from '@/lib/orders/status'
import { STATUS, CLOSING_ORDERS_SELECT, JENIS_CUSTOMER, isNoHpValid } from '@/lib/closing'
import { validasiAnak } from '@/lib/anak'
import { resolveSumberInformasi } from '@/lib/sumber-informasi'

const CUSTOMER_COLUMNS =
  'id,nama_customer,no_hp,email_customer,alamat,jenis_customer,kota,wilayah,id_sumber_informasi,sumber_kemitraan,sic_mappings(sumber_informasi,kategori_sic),kemitraan(nama,kode),status,created_by,created_at' +
  `,orders(${CLOSING_ORDERS_SELECT})`

export async function GET(req: Request) {
  const auth = await requireApiRole(['seo', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const status = new URL(req.url).searchParams.get('status')
  if (status && !(STATUS as readonly string[]).includes(status)) {
    return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 })
  }

  // Admin client + filter kode (RLS tabel baru belum ada untuk semua role)
  const admin = createAdminClient()
  let q = admin.from('closing').select(CUSTOMER_COLUMNS).order('created_at', { ascending: false })
  q = q.order('created_at', { ascending: false, referencedTable: 'orders' })
  if (auth.role === 'seo') q = q.eq('created_by', auth.userId)
  if (status) q = q.eq('status', status)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ closing: data })
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['seo', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  // SEO boleh closing untuk cabang mana pun (cabang dipilih di form).
  if (auth.role !== 'seo' && !auth.idLokasi) {
    return NextResponse.json(
      { error: 'Akun belum punya lokasi (app_metadata.id_lokasi kosong). Minta admin set, lalu login ulang.' },
      { status: 400 },
    )
  }

  const body = await req.json().catch(() => null)
  const nama = body?.nama_customer?.trim?.()
  const no_hp = body?.no_hp?.trim?.()
  const alamat = body?.alamat?.trim?.()
  const email = body?.email_customer?.trim?.() || body?.email?.trim?.() || null
  const idSumber = body?.id_sumber_informasi
  const sumberKemitraan = body?.sumber_kemitraan?.trim?.() || null
  const jenisCustomer = body?.jenis_customer
  const idCabang = typeof body?.id_lokasi_cabang === 'string' ? body.id_lokasi_cabang.trim() : ''
  const order = body?.order ?? null

  if (!nama || !nama.trim()) {return NextResponse.json({ error: 'Nama wajib diisi' }, { status: 400 })}
  
  if (!no_hp) {
    return NextResponse.json({ error: 'No HP wajib diisi', field: 'no_hp' }, { status: 400 })
  }

  if (!isNoHpValid(no_hp)) {
    return NextResponse.json({ error: 'No HP diawali 08 dan minimal 10 angka', field: 'no_hp' }, { status: 400 })
  }
  
  if (!alamat) { return NextResponse.json({ error: 'Alamat wajib diisi' }, { status: 400 }) }
  
  if (!idSumber || typeof idSumber !== 'string') {
    return NextResponse.json({ error: 'Sumber informasi wajib dipilih', field: 'sumber' }, { status: 400 })
  }

  if (!(JENIS_CUSTOMER as readonly string[]).includes(jenisCustomer)){
    return NextResponse.json({ error: 'Jenis customer tidak valid'}, {status: 400})
  }

  if (!order) {return NextResponse.json({ error: 'Rincian order wajib diisi' }, { status: 400 }) }
  
  if (!(METODE_PEMBAYARAN as readonly string[]).includes(order?.metode_pembayaran)) {
    return NextResponse.json({ error: 'Metode pembayaran tidak valid' }, { status: 400 })
  }

  const tanggal_transaksi: string | undefined = order?.tanggal_transaksi
  if (!tanggal_transaksi || isNaN(+new Date(tanggal_transaksi))) {
    return NextResponse.json({ error: 'Tanggal transaksi wajib diisi' }, { status: 400 })
  }

  const waktu_kirim: string | undefined = order?.waktu_kirim
  const waktu_tiba: string | undefined = order?.waktu_tiba
  if (!waktu_kirim || isNaN(+new Date(waktu_kirim))) {
    return NextResponse.json({ error: 'Jadwal kirim wajib diisi' }, { status: 400 })
  }
  if (!waktu_tiba || isNaN(+new Date(waktu_tiba))) {
    return NextResponse.json({ error: 'Jadwal tiba wajib diisi' }, { status: 400 })
  }

  const anak = validasiAnak(body?.anak)
  if (!anak.ok) {
    return NextResponse.json({ error: anak.error, field: anak.field }, { status: 400 })
  }

  const admin = createAdminClient()

  if (!idCabang) {
    return NextResponse.json({ error: 'Cabang wajib dipilih', field: 'kota' }, { status: 400 })
  }
  const { data: cabang } = await admin
    .from('lokasi')
    .select('id_lokasi,nama,jenis,is_active')
    .eq('id_lokasi', idCabang)
    .maybeSingle()
  if (!cabang || cabang.jenis !== 'CABANG' || cabang.is_active === false) {
    return NextResponse.json({ error: 'Cabang tidak valid', field: 'kota' }, { status: 400 })
  }
  if (auth.role !== 'seo' && idCabang !== auth.idLokasi) {
    return NextResponse.json({ error: 'Cabang order harus cabang akunmu' }, { status: 403 })
  }

  const sumber = await resolveSumberInformasi(admin, idSumber, sumberKemitraan)
  if (!sumber.ok) {
    const field = sumber.error.startsWith('Detail') ? 'kemitraan' : 'sumber'
    return NextResponse.json({ error: sumber.error, field }, { status: 400 })
  }

  // Duplikat tidak ditolak; tampilkan warning + riwayat
  const { data: riwayat } = await admin
    .from('closing')
    .select('id,nama_customer,created_at')
    .eq('no_hp', no_hp)

  const { data: created, error: eCreate } = await admin
    .from('closing')
    .insert({ nama_customer: nama, no_hp, email_customer: email, alamat, jenis_customer: jenisCustomer, kota: cabang.nama, wilayah: idCabang, id_sumber_informasi: idSumber, sumber_kemitraan: sumber.sumberKemitraan, created_by: auth.userId, status: 'BARU' })
    .select('id,nama_customer,no_hp,email_customer,alamat,jenis_customer,kota,wilayah,id_sumber_informasi,sumber_kemitraan,status,created_by,created_at')
    .single()
  if (eCreate || !created) {
    return NextResponse.json({ error: eCreate?.message ?? 'Gagal menyimpan closing' }, { status: 500 })
  }

  const { error: eAnak } = await admin.from('anak').insert(
    anak.data.map((a) => ({
      closing_id: created.id,
      ...a,
      keterangan: a.keterangan || null,
    })),
  )
  if (eAnak) {
    await admin.from('closing').delete().eq('id', created.id)
    if (eAnak.message?.includes('anak_jenis_kelamin_check')) {
      return NextResponse.json({ error: 'Jenis kelamin tidak valid', field: 'anak.0.jenis_kelamin' }, { status: 400 })
    }
    return NextResponse.json({ error: eAnak.message ?? 'Gagal menyimpan data anak' }, { status: 500 })
  }

  const addons: AddonIn[] = Array.isArray(order?.addons) ? order.addons : []
  const hppOverrides = Array.isArray(order?.hpp_overrides)
    ? order.hpp_overrides.map((v: { hpp_components_id?: string; qty?: number }) => ({
        hpp_components_id: String(v?.hpp_components_id ?? ''),
        qty: Number(v?.qty ?? 0),
      }))
    : []
  const rawPilihan = Array.isArray(order?.pilihan_komponen) ? (order.pilihan_komponen as unknown[]) : []
  const pilihanKomponen = [...new Set(rawPilihan.map((v) => String(v ?? '').trim()).filter(Boolean))]
  const komponenCustom: KomponenCustomIn[] = Array.isArray(order?.komponen_custom)
    ? order.komponen_custom.map((v: { hpp_components_id?: string; qty?: number }) => ({
        hpp_components_id: String(v?.hpp_components_id ?? '').trim(),
        qty: Number(v?.qty ?? 0),
      }))
    : []
  const inventory: InventoryIn[] = Array.isArray(order?.inventory)
    ? order.inventory.map((v: { sku?: string; qty?: number; harga?: number }) => ({
        sku: String(v?.sku ?? ''),
        qty: Number(v?.qty ?? 0),
        harga: Number(v?.harga ?? 0),
      }))
    : []
  const result = await createOrderFromDetail(admin, {
    closing_id: created.id,
    paket_id: order?.paket_id,
    qty: Number(order?.qty ?? 1),
    olahan_daging: order?.olahan_daging,
    olahan_jeroan: order?.olahan_jeroan,
    addons,
    inventory,
    hpp_overrides: hppOverrides,
    pilihan_komponen: pilihanKomponen,
    komponen_custom: komponenCustom,
    porsi_custom: order?.porsi_custom != null ? Number(order.porsi_custom) : undefined,
    tipe_pembayaran: order?.tipe_pembayaran,
    metode_pembayaran: order?.metode_pembayaran,
    diskon: Number(order?.diskon ?? 0),
    jarak_kirim_hewan:
      order?.jarak_kirim_hewan == null || order.jarak_kirim_hewan === '' ? null : Number(order.jarak_kirim_hewan),
    jarak_kirim_dekorasi:
      order?.jarak_kirim_dekorasi == null || order.jarak_kirim_dekorasi === ''
        ? null
        : Number(order.jarak_kirim_dekorasi),
    tanggal_transaksi,
    waktu_penyembelihan:
      order?.waktu_penyembelihan == null || order.waktu_penyembelihan === ''
        ? null
        : new Date(`${String(order.waktu_penyembelihan).slice(0, 10)}T12:00:00+07:00`).toISOString(),
    waktu_kirim,
    waktu_tiba,
    userId: auth.userId,
    idLokasi: idCabang,
  })
  if (!result.ok) {
    await admin.from('anak').delete().eq('closing_id', created.id)
    await admin.from('closing').delete().eq('id', created.id)
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  const warnings: string[] = []
  if (riwayat?.length) warnings.push('No HP sudah terdaftar sebelumnya')
  if (result.warnings?.length) warnings.push(...result.warnings)

  // VA dibuat manual dari menu Pesanan (nominal bisa cicilan), bukan saat closing.
  return NextResponse.json(
    {
      closing: created,
      order_id: result.order_id,
      harga_final: result.harga_final,
      va_number: null,
      warning: warnings.length ? warnings.join(' · ') : undefined,
      riwayat: riwayat ?? [],
    },
    { status: 201 },
  )
}
