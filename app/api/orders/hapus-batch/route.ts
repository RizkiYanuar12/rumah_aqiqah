import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { tagihanBatch, tutupVaAktif } from '@/lib/payments/pembayaran'
import type { PembayaranRow } from '@/lib/payments/types'

const BATAS = 20

const PEMBAYARAN_SELECT =
  'id_bayar,order_id,jenis_transaksi,status_payment,sumber,total_bayar,va_number,gateway_ref,raw_payload,nama_pembayar,nama_bank,bank_tujuan,created_at'

export async function POST(req: Request) {
  const auth = await requireApiRole(['seo', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if ((auth.role === 'cso' || auth.role === 'branch_manager') && !auth.idLokasi) {
    return NextResponse.json({ error: 'Akun belum punya lokasi' }, { status: 400 })
  }

  const body = await req.json().catch(() => null)
  const mentah = body?.ids
  if (!Array.isArray(mentah) || mentah.length === 0 || mentah.length > BATAS) {
    return NextResponse.json({ error: `Pilih 1–${BATAS} pesanan` }, { status: 400 })
  }
  const ids = [...new Set(mentah.map(Number))]
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return NextResponse.json({ error: 'ID pesanan tidak valid' }, { status: 400 })
  }

  const konfirmasiBayar = body?.konfirmasi_bayar === true

  const admin = createAdminClient()
  let q = admin
    .from('orders')
    .select('id_pesanan,status,closer_id,id_lokasi,stok_dilepas_at')
    .in('id_pesanan', ids)
  if (auth.role === 'seo') q = q.eq('closer_id', auth.userId)
  else q = q.eq('id_lokasi', auth.idLokasi)

  const { data: orders, error: eOrder } = await q
  if (eOrder) return NextResponse.json({ error: eOrder.message }, { status: 500 })

  const byId = new Map(
    ((orders ?? []) as { id_pesanan: number; status: string; stok_dilepas_at: string | null }[]).map(
      (o) => [o.id_pesanan, o],
    ),
  )
  if (byId.size !== ids.length) {
    return NextResponse.json({ error: 'Ada pesanan di luar hak akses Anda' }, { status: 403 })
  }

  const terkunci = ids.filter((id) => {
    const o = byId.get(id)
    return o?.status === 'SELESAI' || o?.stok_dilepas_at != null
  })
  if (terkunci.length) {
    return NextResponse.json(
      { error: 'Pesanan selesai atau yang stoknya sudah keluar tidak bisa dihapus' },
      { status: 409 },
    )
  }

  const tagihan = await tagihanBatch(admin, ids)
  const berbayar = ids.filter(
    (id) => (tagihan[String(id)]?.statusBayar ?? 'BELUM_BAYAR') !== 'BELUM_BAYAR',
  )
  if (berbayar.length && !konfirmasiBayar) {
    return NextResponse.json(
      { error: 'PERLU_KONFIRMASI_LUNAS', ids: berbayar },
      { status: 409 },
    )
  }

  const { data: bayarRows, error: eVa } = await admin
    .from('pembayaran')
    .select(PEMBAYARAN_SELECT)
    .in('order_id', ids)
  if (eVa) return NextResponse.json({ error: eVa.message }, { status: 500 })

  const { data: gatewayPending, error: eGw } = await admin
    .from('payment_gateway_transactions')
    .select('id_bayar')
    .in('order_id', ids)
    .eq('status', 'PENDING')
  if (eGw) return NextResponse.json({ error: eGw.message }, { status: 500 })

  // VA bisa masih aktif walau baris pembayaran sudah INVALID (mis. cancel
  // gagal setelah bayar manual), jadi transaksi gateway PENDING ikut dicek.
  const gatewayIds = new Set(
    ((gatewayPending ?? []) as { id_bayar: string | null }[])
      .map((g) => String(g.id_bayar ?? ''))
      .filter(Boolean),
  )
  const bayarById = new Map(
    ((bayarRows ?? []) as unknown as PembayaranRow[]).map((va) => [String(va.id_bayar), va]),
  )
  const takTerpetakan = [...gatewayIds].filter((id) => !bayarById.has(id))
  if (takTerpetakan.length) {
    return NextResponse.json(
      { error: 'Ada transaksi VA aktif tanpa data pembayaran; batalkan VA manual di NICEPAY' },
      { status: 409 },
    )
  }

  const perluTutup = [...bayarById.values()].filter(
    (va) => va.status_payment === 'PENDING' || gatewayIds.has(String(va.id_bayar)),
  )
  for (const va of perluTutup) {
    const tutup = await tutupVaAktif(admin, va, 'Hapus pesanan')
    if (!tutup.ok) {
      return NextResponse.json(
        { error: tutup.message ?? `Gagal membatalkan VA aktif order ${va.order_id}` },
        { status: 409 },
      )
    }
  }

  const { data, error } = await admin.rpc('hapus_order_batch', {
    p_order_ids: ids,
    p_konfirmasi_bayar: konfirmasiBayar,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json(data ?? { ok: true, deleted: ids.length })
}
