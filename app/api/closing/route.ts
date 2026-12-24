import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { createOrderFromDetail } from '@/lib/orders/create'
import { parseRincianInput } from '@/lib/orders/parse'
import { METODE_PEMBAYARAN } from '@/lib/orders/status'
import { STATUS, CLOSING_ORDERS_SELECT, JENIS_CUSTOMER, isEmailValid, isNoHpValid, hariWIB } from '@/lib/closing'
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
  const closerMasterId = typeof body?.closer_master_id === 'string' ? body.closer_master_id.trim() : ''
  const idCabang = typeof body?.id_lokasi_cabang === 'string' ? body.id_lokasi_cabang.trim() : ''
  const order = body?.order ?? null

  if (!nama || !nama.trim()) {return NextResponse.json({ error: 'Nama wajib diisi' }, { status: 400 })}
  
  if (!no_hp) {
    return NextResponse.json({ error: 'No HP wajib diisi', field: 'no_hp' }, { status: 400 })
  }

  if (!isNoHpValid(no_hp)) {
    return NextResponse.json({ error: 'No HP diawali 08 dan minimal 10 angka', field: 'no_hp' }, { status: 400 })
  }

  if (!email) {
    return NextResponse.json({ error: 'Email wajib diisi', field: 'email' }, { status: 400 })
  }

  if (!isEmailValid(email)) {
    return NextResponse.json({ error: 'Format email tidak valid (maks. 40 karakter)', field: 'email' }, { status: 400 })
  }
  
  if (!alamat) { return NextResponse.json({ error: 'Alamat wajib diisi' }, { status: 400 }) }
  
  if (!idSumber || typeof idSumber !== 'string') {
    return NextResponse.json({ error: 'Sumber informasi wajib dipilih', field: 'sumber' }, { status: 400 })
  }

  if (!(JENIS_CUSTOMER as readonly string[]).includes(jenisCustomer)){
    return NextResponse.json({ error: 'Jenis customer tidak valid'}, {status: 400})
  }

  if (!closerMasterId) {
    return NextResponse.json({ error: 'Nama closer wajib dipilih', field: 'closer' }, { status: 400 })
  }

  if (!order) {return NextResponse.json({ error: 'Rincian order wajib diisi' }, { status: 400 }) }

  const rincian = parseRincianInput(order)
  
  if (!(METODE_PEMBAYARAN as readonly string[]).includes(order?.metode_pembayaran)) {
    return NextResponse.json({ error: 'Metode pembayaran tidak valid' }, { status: 400 })
  }

  const tanggal_transaksi: string | undefined = order?.tanggal_transaksi
  if (!tanggal_transaksi || isNaN(+new Date(tanggal_transaksi))) {
    return NextResponse.json({ error: 'Tanggal transaksi wajib diisi' }, { status: 400 })
  }

  const jadwalKirim: string | undefined = order?.jadwal_kirim
  const waktu_tiba: string | undefined = order?.waktu_tiba
  if (!jadwalKirim || isNaN(+new Date(jadwalKirim))) {
    return NextResponse.json({ error: 'Jadwal kirim wajib diisi' }, { status: 400 })
  }
  if (!waktu_tiba || isNaN(+new Date(waktu_tiba))) {
    return NextResponse.json({ error: 'Jadwal tiba wajib diisi' }, { status: 400 })
  }
  if (+new Date(waktu_tiba) < +new Date(jadwalKirim)) {
    return NextResponse.json(
      { error: 'Jadwal tiba tidak boleh sebelum jadwal kirim', field: 'tiba' },
      { status: 400 },
    )
  }
  if (rincian.waktu_penyembelihan && hariWIB(jadwalKirim) < hariWIB(rincian.waktu_penyembelihan)) {
    return NextResponse.json(
      { error: 'Tanggal kirim tidak boleh sebelum tanggal penyembelihan', field: 'kirim' },
      { status: 400 },
    )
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

  const { data: closer } = await admin
    .from('agent')
    .select('id,nama,is_active,kantor,privileges')
    .eq('id', closerMasterId)
    .eq('is_active', true)
    .maybeSingle()
  const closerGlobalSeo = !closer?.kantor && String(closer?.privileges ?? '').toUpperCase() === 'SEO'
  if (!closer || (closer.kantor !== idCabang && !closerGlobalSeo)) {
    return NextResponse.json({ error: 'Closer tidak valid atau bukan untuk cabang ini', field: 'closer' }, { status: 400 })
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
    .insert({ nama_customer: nama, no_hp, email_customer: email, alamat, jenis_customer: jenisCustomer, kota: cabang.nama, wilayah: idCabang, id_sumber_informasi: idSumber, sumber_kemitraan: sumber.sumberKemitraan, created_by: auth.userId, status: 'BELUM DIPROSES' })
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

  const result = await createOrderFromDetail(admin, {
    closing_id: created.id,
    paket_id: order?.paket_id,
    qty: Number(order?.qty ?? 1),
    olahan_daging: order?.olahan_daging,
    olahan_jeroan: order?.olahan_jeroan,
    olahan_tumis: typeof order?.olahan_tumis === 'string' ? order.olahan_tumis : undefined,
    olahan_ayam: typeof order?.olahan_ayam === 'string' ? order.olahan_ayam : undefined,
    olahan_telur: typeof order?.olahan_telur === 'string' ? order.olahan_telur : undefined,
    addons: rincian.addons,
    inventory: rincian.inventory,
    hpp_overrides: rincian.hpp_overrides,
    pilihan_komponen: rincian.pilihan_komponen,
    komponen_custom: rincian.komponen_custom,
    porsi_custom: rincian.porsi_custom,
    jenis_hewan: rincian.jenis_hewan,
    tipe_pembayaran: order?.tipe_pembayaran,
    metode_pembayaran: order?.metode_pembayaran,
    diskon: Number(order?.diskon ?? 0),
    jarak_kirim_hewan: rincian.jarak_kirim_hewan,
    ongkir_nominal_hewan: rincian.ongkir_nominal_hewan,
    jarak_kirim_dekorasi: rincian.jarak_kirim_dekorasi,
    tanggal_transaksi,
    waktu_penyembelihan: rincian.waktu_penyembelihan,
    jadwal_kirim: jadwalKirim,
    waktu_tiba,
    userId: auth.userId,
    closerMasterId: String(closer.id),
    closerNama: String(closer.nama),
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
