import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { catatMasuk, hapusStokLokasi, ubahBarangLokasi, ubahMinStock } from '@/lib/inventory/pusat'

// GET /api/inventory/pusat
export async function GET() {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const admin = createAdminClient()
  const [{ data: items, error: eItems }, { data: mutasi, error: eMutasi }] = await Promise.all([
    admin
      .from('v_stock')
      .select('sku,nama_barang,kategori,satuan,stock,min_stock,hpp_average,is_low')
      .eq('id_lokasi', 'PUSAT')
      .order('nama_barang')
      .limit(200),
    admin
      .from('mutasi_stock')
      .select('id_lokasi,sku,jenis,jumlah,harga_satuan,created_at,tanggal_exp')
      .eq('id_lokasi', 'PUSAT')
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  if (eItems) return NextResponse.json({ error: eItems.message }, { status: 500 })
  if (eMutasi) return NextResponse.json({ error: eMutasi.message }, { status: 500 })
  return NextResponse.json({ items: items ?? [], mutasi: mutasi ?? [] })
}

// POST /api/inventory/pusat — catat barang masuk supplier (inventory saja).
// Body tunggal {nama_barang,...} atau batch {items:[...]} untuk satu faktur.
export async function POST(req: Request) {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const admin = createAdminClient()

  if (Array.isArray(body?.items)) {
    if (!body.items.length) return NextResponse.json({ error: 'Tidak ada baris barang masuk' }, { status: 400 })
    if (body.items.length > 100) {
      return NextResponse.json({ error: 'Maksimal 100 baris per faktur' }, { status: 400 })
    }
    // ponytail: per baris, bukan satu transaksi — kegagalan tengah batch tidak
    // membatalkan baris sebelumnya. Bungkus RPC dalam satu transaksi bila perlu.
    const sukses: { nama: string; sku: string; baru: boolean }[] = []
    const gagal: { baris: number; nama: string; error: string }[] = []
    for (const [i, it] of body.items.entries()) {
      const qty = it?.qty == null || it.qty === '' ? null : Number(it.qty)
      const harga = it?.harga_beli == null || it.harga_beli === '' ? null : Number(it.harga_beli)
      const hasil = await catatMasuk(admin, {
        nama_barang: String(it?.nama_barang ?? ''),
        qty,
        harga_beli: harga,
        satuan: it?.satuan ? String(it.satuan) : null,
        tanggal_exp: it?.tanggal_exp ? String(it.tanggal_exp) : null,
      })
      if (hasil.ok) sukses.push({ nama: String(it?.nama_barang ?? ''), sku: hasil.sku, baru: hasil.baru })
      else gagal.push({ baris: i + 1, nama: String(it?.nama_barang ?? ''), error: hasil.error })
    }
    if (!sukses.length) {
      return NextResponse.json({ error: gagal[0]?.error ?? 'Gagal catat barang masuk', gagal }, { status: 400 })
    }
    return NextResponse.json({ ok: true, sukses, gagal }, { status: 201 })
  }

  const rawQty = body?.qty
  const rawHarga = body?.harga_beli
  const result = await catatMasuk(admin, {
    nama_barang: String(body?.nama_barang ?? ''),
    qty: rawQty == null || rawQty === '' ? null : Number(rawQty),
    harga_beli: rawHarga == null || rawHarga === '' ? null : Number(rawHarga),
    satuan: body?.satuan ? String(body.satuan) : null,
    tanggal_exp: body?.tanggal_exp ? String(body.tanggal_exp) : null,
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result, { status: 201 })
}

// PATCH /api/inventory/pusat — ubah min stock 1 SKU (inventory saja).
export async function PATCH(req: Request) {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const admin = createAdminClient()

  if (body?.sku) {
    const result = await ubahBarangLokasi(admin, {
      id_lokasi: 'PUSAT',
      sku: String(body.sku ?? ''),
      nama_barang: String(body?.nama_barang ?? ''),
      kategori: body?.kategori == null ? null : String(body.kategori),
      satuan: body?.satuan == null ? null : String(body.satuan),
      basis: body?.basis == null ? null : String(body.basis),
      stock: body?.stock == null || body.stock === '' ? null : Number(body.stock),
      hpp_average:
        body?.hpp_average == null || body.hpp_average === '' ? null : Number(body.hpp_average),
      min_stock: body?.min_stock == null || body.min_stock === '' ? null : Number(body.min_stock),
    })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  }

  const rawMin = body?.min_stock
  const result = await ubahMinStock(admin, {
    nama_barang: String(body?.nama_barang ?? ''),
    min_stock: rawMin == null || rawMin === '' ? null : Number(rawMin),
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result)
}

// DELETE /api/inventory/pusat?nama=... — hapus baris stok PUSAT yang sudah 0 (inventory saja).
export async function DELETE(req: Request) {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const nama = new URL(req.url).searchParams.get('nama')
  if (!nama?.trim()) return NextResponse.json({ error: 'Nama barang wajib diisi' }, { status: 400 })
  const result = await hapusStokLokasi(await createAdminClient(), { nama_barang: nama })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result)
}