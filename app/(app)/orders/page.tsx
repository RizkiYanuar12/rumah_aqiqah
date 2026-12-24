import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { ORDER_LINES_SELECT } from '@/lib/closing'
import { riwayatBatch, tagihanBatch } from '@/lib/payments/pembayaran'
import DaftarOrders from './daftar-orders'
import type { SuratAnak } from './_components/surat-order'

export default async function OrdersPage() {
  const { userId, role, idLokasi } = await requireRole(['seo', 'cso', 'finance', 'branch_manager'])

  const admin = createAdminClient()
  let q = admin
    .from('orders')
    .select(
      'id_pesanan,id_lokasi,status,tipe_pembayaran, metode_pembayaran,harga_final,qty,diskon,jadwal_kirim,waktu_tiba,waktu_penyembelihan,tanggal_transaksi,created_at,closer_id,closer_nama,stok_dilepas_at,stok_rilis_error' +
        ',closing(id,nama_customer,no_hp,email_customer,alamat,jenis_customer,id_sumber_informasi,sic_mappings(sumber_informasi))' +
        `,order_lines(${ORDER_LINES_SELECT},order_line_components(nama_komponen,kategori_komponen,qty,harga_satuan,hpp_satuan))` +
        ',order_items(sku,qty,id_baris,hpp_snapshot)',
    )
    .order('jadwal_kirim', { ascending: true })
  // SEO: hanya order buatannya (closer_id=self, cermin created_by=self di /closing).
  // CSO: semua order di lokasinya. Tanpa lokasi → semua.
  if (role === 'seo') q = q.eq('closer_id', userId)
  else if (role === 'cso' && idLokasi) q = q.eq('id_lokasi', idLokasi)
  const { data } = (await q) as unknown as { data: Record<string, unknown>[] | null }
  const { data: master } = await admin.from('inventory').select('sku,nama_barang')
  const nama = new Map(
    ((master ?? []) as { sku: string; nama_barang: string }[]).map((m) => [m.sku, m.nama_barang]),
  )
  const rows = (data ?? []).map((r) => {
    const items = (
      (r.order_items ?? []) as {
        sku: string
        qty: number
        id_baris?: string | null
        hpp_snapshot?: number | null
      }[]
    ).map((it) => ({
      ...it,
      nama_barang: nama.get(it.sku) ?? it.sku,
    }))
    const hppPerBaris = new Map<string, number>()
    for (const it of items) {
      if (!it.id_baris) continue
      hppPerBaris.set(
        it.id_baris,
        (hppPerBaris.get(it.id_baris) ?? 0) + Number(it.qty) * Number(it.hpp_snapshot),
      )
    }
    const lines = (
      (r.order_lines ?? []) as {
        id_baris: string
        jenis_baris?: string | null
        qty: number
        order_line_components?: { qty: number; harga_satuan: number; hpp_satuan: number }[]
      }[]
    ).map((li) => {
      const hppKomponen = (li.order_line_components ?? []).reduce(
        (s, c) => s + Number(c.qty) * Number(c.hpp_satuan),
        0,
      )
      const hppInventori = li.jenis_baris === 'ADDON_INVENTORY' ? (hppPerBaris.get(li.id_baris) ?? 0) : 0
      const hppTotal = hppKomponen + hppInventori
      const qty = Number(li.qty) || 0
      return { ...li, hpp_satuan: qty > 0 ? hppTotal / qty : 0, hpp_total: hppTotal }
    })
    return {
      ...(r as object),
      closing: Array.isArray(r.closing) ? (r.closing[0] ?? null) : (r.closing ?? null),
      order_items: items,
      order_lines: lines,
    }
  })

  // Data pembayaran untuk list: 1 query view + 1 query tabel (bukan per order).
  const ids = rows.map((r) => String((r as unknown as { id_pesanan: string }).id_pesanan))
  const [tagihan, riwayat] = await Promise.all([
    tagihanBatch(admin, ids),
    riwayatBatch(admin, ids),
  ])

  // Data surat: nama closer + anak per closing (batch, bukan per order).
  const closingIds = rows
    .map((r) => (r.closing as { id?: string | number } | null)?.id)
    .filter((v): v is string | number => v != null)
  const [{ data: usersData }, { data: anakData }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    closingIds.length
      ? admin
          .from('anak')
          .select('closing_id,nama_anak,tanggal_lahir,tempat_lahir,jenis_kelamin,nama_ayah,nama_ibu,keterangan')
          .in('closing_id', closingIds)
      : Promise.resolve({ data: [] as (SuratAnak & { closing_id: string | number })[] }),
  ])
  const namaCloser = Object.fromEntries(
    (usersData?.users ?? []).map((u) => {
      const meta = u.user_metadata ?? {}
      return [u.id, meta.display_name ?? meta.full_name ?? meta.nama ?? u.email ?? u.id.slice(0, 8)]
    }),
  )
  const anak: Record<string, SuratAnak[]> = {}
  for (const a of (anakData ?? []) as (SuratAnak & { closing_id: string | number })[]) {
    ;(anak[a.closing_id] ??= []).push(a)
  }

  return (
    <DaftarOrders
      initialOrders={rows as never}
      tagihan={tagihan}
      riwayat={riwayat}
      namaCloser={namaCloser}
      anak={anak}
      editable={role === 'seo' || role === 'cso' || role === 'branch_manager'}
      canChangeStatus={role === 'cso' || role === 'branch_manager'}
      canPay={role === 'seo' || role === 'cso' || role === 'finance' || role === 'branch_manager'}
      canMakeVa={role === 'seo' || role === 'cso' || role === 'branch_manager'}
      canPo={role === 'cso' || role === 'branch_manager'}
      canDelete={role === 'seo' || role === 'cso' || role === 'branch_manager'}
      role={role}
      userId={userId}
      idLokasi={idLokasi}
    />
  )
}
