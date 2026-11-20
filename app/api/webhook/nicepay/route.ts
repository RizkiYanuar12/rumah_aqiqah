import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseNotifikasi, verifikasiTokenNotifikasi } from '@/lib/payments/nicepay'
import { catatReversalVa, catatTransferVa } from '@/lib/payments/pembayaran'

// Notifikasi NICEPAY (form-urlencoded). Tanpa sesi: biarrants hanya token notifikasi.
// Selalu balas 200 — NICEPAY mengulang request kalau non-200.
export async function POST(req: Request) {
  let admin: ReturnType<typeof createAdminClient> | null = null
  let notificationId: string | null = null
  try {
    const form = await req.formData()
    const body: Record<string, string> = {}
    form.forEach((value, key) => {
      body[key] = typeof value === 'string' ? value : String(value)
    })

    const notif = parseNotifikasi(body)
    admin = createAdminClient()
    let gatewayTx: { id: string; order_id: number; txid: string | null; reference_no: string } | null = null
    if (notif.referenceNo) {
      const { data } = await admin
        .from('payment_gateway_transactions')
        .select('id,order_id,txid,reference_no')
        .eq('reference_no', notif.referenceNo)
        .maybeSingle()
      gatewayTx = data
    }
    if (!gatewayTx && notif.tXid) {
      const { data } = await admin
        .from('payment_gateway_transactions')
        .select('id,order_id,txid,reference_no')
        .eq('txid', notif.tXid)
        .maybeSingle()
      gatewayTx = data
    }

    const tokenValid = verifikasiTokenNotifikasi(notif)
    const { data: notification, error: eNotification } = await admin
      .from('payment_gateway_notifications')
      .insert({
        gateway_transaction_id: gatewayTx?.id ?? null,
        reference_no: notif.referenceNo || null,
        txid: notif.tXid || null,
        notification_type: notif.status || 'UNKNOWN',
        merchant_token_valid: tokenValid,
        payload: notif.raw,
        processing_status: 'RECEIVED',
        received_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (eNotification) {
      console.error('Simpan histori notifikasi NICEPAY gagal', eNotification.message)
    } else {
      notificationId = notification?.id ?? null
    }

    const updateNotification = async (status: 'PROCESSING' | 'PROCESSED' | 'REJECTED' | 'FAILED', message?: string) => {
      if (!notificationId) return
      await admin!.from('payment_gateway_notifications').update({
        processing_status: status,
        processing_message: message ?? null,
        processed_at: status === 'PROCESSING' ? null : new Date().toISOString(),
      }).eq('id', notificationId)
    }

    if (!tokenValid) {
      console.warn('nicepay webhook: token notifikasi tidak cocok', { referenceNo: notif.referenceNo })
      await updateNotification('REJECTED', 'Token notifikasi tidak cocok')
      return NextResponse.json({ ok: false, code: 'TOKEN_INVALID' })
    }

    if (gatewayTx?.txid && gatewayTx.txid !== notif.tXid) {
      await updateNotification('REJECTED', 'tXid callback tidak cocok dengan transaksi')
      return NextResponse.json({ ok: false, code: 'TRANSAKSI_TIDAK_COCOK' })
    }
    if (gatewayTx && gatewayTx.reference_no !== notif.referenceNo) {
      await updateNotification('REJECTED', 'referenceNo callback tidak cocok dengan transaksi')
      return NextResponse.json({ ok: false, code: 'TRANSAKSI_TIDAK_COCOK' })
    }

    // VA lama memakai referenceNo numerik = id_pesanan.
    const legacyOrderId = /^\d+$/.test(notif.referenceNo) ? Number(notif.referenceNo) : null
    const orderId = gatewayTx?.order_id ?? legacyOrderId
    if (orderId === null || orderId === undefined || !Number.isSafeInteger(Number(orderId))) {
      await updateNotification('REJECTED', 'Transaksi gateway atau pesanan tidak ditemukan')
      return NextResponse.json({ ok: false, code: 'ORDER_TIDAK_ADA' })
    }

    await updateNotification('PROCESSING')
    const hasil = notif.status === '1'
      ? await catatReversalVa(admin, orderId, notif)
      : notif.status === '0'
        ? await catatTransferVa(admin, orderId, notif)
        : { ok: false, code: 'STATUS_TIDAK_DIDUKUNG', message: `Status ${notif.status || '(kosong)'}`, sisaBayar: undefined }
    const processed = hasil.ok || hasil.code === 'BATAL' || hasil.code === 'BELUM_DEPOSIT'
    await updateNotification(processed ? 'PROCESSED' : 'FAILED', hasil.message ?? hasil.code)
    return NextResponse.json({ ok: hasil.ok, code: hasil.code, sisa_bayar: hasil.sisaBayar })
  } catch (e) {
    if (admin && notificationId) {
      await admin.from('payment_gateway_notifications').update({
        processing_status: 'FAILED',
        processing_message: e instanceof Error ? e.message : 'Kesalahan pemrosesan callback',
        processed_at: new Date().toISOString(),
      }).eq('id', notificationId)
    }
    console.error('nicepay webhook gagal', e)
    return NextResponse.json({ ok: false, code: 'GAGAL' })
  }
}
