import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { JENIS_CUSTOMER, isEmailValid, isNoHpValid } from '@/lib/closing'
import { validasiAnak } from '@/lib/anak'
import { resolveSumberInformasi } from '@/lib/sumber-informasi'

// Edit data customer + anak milik closing. Cabang (kota/wilayah) tidak boleh diubah:
// order yang sudah ada memakai cabang tersebut (AGENTS §4.1).
// Update closing + ganti anak dilakukan satu RPC transaksional
// (migrasi_edit_data_closing.sql) supaya tidak ada jeda anak dobel.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiRole(['seo', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { id } = await params
  const closingId = Number(id)
  if (!Number.isInteger(closingId)) {
    return NextResponse.json({ error: 'Closing tidak ditemukan' }, { status: 404 })
  }

  if (auth.role !== 'seo' && !auth.idLokasi) {
    return NextResponse.json(
      { error: 'Akun belum punya lokasi (app_metadata.id_lokasi kosong). Minta admin set, lalu login ulang.' },
      { status: 400 },
    )
  }

  const admin = createAdminClient()
  const { data: closing, error: eGet } = await admin
    .from('closing')
    .select(
      'id,created_by,wilayah,kota,nama_customer,no_hp,email_customer,alamat,jenis_customer,id_sumber_informasi,sumber_kemitraan',
    )
    .eq('id', closingId)
    .single()
  if (eGet || !closing) return NextResponse.json({ error: 'Closing tidak ditemukan' }, { status: 404 })

  // SEO: hanya closing buatannya. CSO/BM: hanya cabangnya (wilayah = cabang saat closing dibuat).
  if (auth.role === 'seo' && closing.created_by !== auth.userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (auth.role !== 'seo' && closing.wilayah !== auth.idLokasi) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const nama = body?.nama_customer?.trim?.()
  const no_hp = body?.no_hp?.trim?.()
  const alamat = body?.alamat?.trim?.()
  const email = body?.email_customer?.trim?.() || body?.email?.trim?.() || null
  const idSumber = body?.id_sumber_informasi
  const sumberKemitraan = body?.sumber_kemitraan?.trim?.() || null
  const jenisCustomer = body?.jenis_customer

  if (!nama) {
    return NextResponse.json({ error: 'Nama wajib diisi', field: 'nama' }, { status: 400 })
  }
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
  if (!alamat) {
    return NextResponse.json({ error: 'Alamat wajib diisi', field: 'alamat' }, { status: 400 })
  }
  if (!idSumber || typeof idSumber !== 'string') {
    return NextResponse.json({ error: 'Sumber informasi wajib dipilih', field: 'sumber' }, { status: 400 })
  }
  if (!(JENIS_CUSTOMER as readonly string[]).includes(jenisCustomer)) {
    return NextResponse.json({ error: 'Jenis customer tidak valid', field: 'jenis_customer' }, { status: 400 })
  }

  const anak = validasiAnak(body?.anak)
  if (!anak.ok) {
    return NextResponse.json({ error: anak.error, field: anak.field }, { status: 400 })
  }

  const sumber = await resolveSumberInformasi(admin, idSumber, sumberKemitraan)
  if (!sumber.ok) {
    const field = sumber.error.startsWith('Detail') ? 'kemitraan' : 'sumber'
    return NextResponse.json({ error: sumber.error, field }, { status: 400 })
  }

  const baru = {
    nama_customer: nama,
    no_hp,
    email_customer: email,
    alamat,
    jenis_customer: jenisCustomer,
    id_sumber_informasi: idSumber,
    sumber_kemitraan: sumber.sumberKemitraan,
  }

  const { error: eRpc } = await admin.rpc('edit_data_closing', {
    p_closing_id: closingId,
    p_nama_customer: nama,
    p_no_hp: no_hp,
    p_email_customer: email,
    p_alamat: alamat,
    p_jenis_customer: jenisCustomer,
    p_id_sumber_informasi: idSumber,
    p_sumber_kemitraan: sumber.sumberKemitraan,
    p_anak: anak.data,
  })
  if (eRpc) {
    if (eRpc.message?.includes('CLOSING_TIDAK_DITEMUKAN')) {
      return NextResponse.json({ error: 'Closing tidak ditemukan' }, { status: 404 })
    }
    if (eRpc.message?.includes('anak_jenis_kelamin_check')) {
      return NextResponse.json({ error: 'Jenis kelamin tidak valid', field: 'anak' }, { status: 400 })
    }
    return NextResponse.json({ error: eRpc.message ?? 'Gagal menyimpan perubahan' }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    closing: { id: closingId, kota: closing.kota, wilayah: closing.wilayah, ...baru },
  })
}
