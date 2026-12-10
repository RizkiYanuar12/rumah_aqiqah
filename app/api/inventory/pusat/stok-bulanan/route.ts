import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'

type MutasiRingkas = { sku: string; jenis: string; jumlah: number }

// GET /api/inventory/pusat/stok-bulanan?bulan=YYYY-MM
// Stok PUSAT pada akhir bulan = stok sekarang - perubahan MASUK/KELUAR setelah akhir bulan.
// BATAL tidak dihitung: baris BATAL hanya penanda, pengembalian stok tercatat sebagai MASUK.
export async function GET(req: Request) {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const bulan = new URL(req.url).searchParams.get('bulan') ?? ''
  const cocok = /^(\d{4})-(\d{2})$/.exec(bulan)
  const bulanKe = cocok ? Number(cocok[2]) : 0
  if (!cocok || bulanKe < 1 || bulanKe > 12) {
    return NextResponse.json({ error: 'Bulan tidak valid (format YYYY-MM)' }, { status: 400 })
  }

  const tahun = Number(cocok[1])
  const bulanSekarang = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date())
  if (bulan > bulanSekarang) {
    return NextResponse.json({ error: 'Bulan belum berjalan' }, { status: 400 })
  }

  const next = bulanKe === 12 ? `${tahun + 1}-01` : `${tahun}-${String(bulanKe + 1).padStart(2, '0')}`
  const awalBulanDepan = `${next}-01T00:00:00+07:00`
  const admin = createAdminClient()

  const { data: stok, error: eStok } = await admin
    .from('stock_lokasi')
    .select('sku,stock')
    .eq('id_lokasi', 'PUSAT')
    .order('sku')
  if (eStok) return NextResponse.json({ error: eStok.message }, { status: 500 })

  const sesudah: MutasiRingkas[] = []
  const ukuran = 1000
  for (let dari = 0; ; dari += ukuran) {
    const { data, error } = await admin
      .from('mutasi_stock')
      .select('sku,jenis,jumlah')
      .eq('id_lokasi', 'PUSAT')
      .gte('created_at', awalBulanDepan)
      .in('jenis', ['MASUK', 'KELUAR'])
      .order('id_transaksi', { ascending: true })
      .range(dari, dari + ukuran - 1)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const rows = (data ?? []) as MutasiRingkas[]
    sesudah.push(...rows)
    if (rows.length < ukuran) break
  }

  const delta = new Map<string, number>()
  for (const m of sesudah) {
    const n = Number(m.jumlah ?? 0)
    const arah = String(m.jenis).toUpperCase() === 'KELUAR' ? -n : n
    delta.set(m.sku, (delta.get(m.sku) ?? 0) + arah)
  }

  const hasil = ((stok ?? []) as { sku: string; stock: number | null }[]).map((s) => ({
    sku: s.sku,
    stock: Number(s.stock ?? 0) - (delta.get(s.sku) ?? 0),
  }))

  return NextResponse.json({ stok: hasil })
}
