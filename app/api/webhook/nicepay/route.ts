import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseNotifikasi, verifikasiTokenNotifikasi } from '@/lib/payments/nicepay'
import { bacaStreamTerbatas, bentukNotifikasiValid } from '@/lib/payments/notifikasi'
import { catatReversalVa, catatTransferVa } from '@/lib/payments/pembayaran'

const BATAS_PAYLOAD = 8 * 1024

// Vercel menimpa x-forwarded-for dengan IP klien asli. x-vercel-forwarded-for
// dipakai bila ada CDN/proxy di depan Vercel.
function ipPemanggil(req: Request): string {
  const header = req.headers.get('x-vercel-forwarded-for') ?? req.headers.get('x-forwarded-for') ?? ''
  return header.split(',')[0]?.trim() ?? ''
}

function ipDiizinkan(ip: string): boolean {
  const daftar = (process.env.NICEPAY_CALLBACK_IP_ALLOWLIST ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return daftar.length === 0 || daftar.includes(ip)
}

// Notifikasi NICEPAY (form-urlencoded). Tanpa sesi: biarrants hanya token notifikasi.
// Selalu balas 200 — NICEPAY mengulang request kalau non-200.
export async function POST(req: Request) {
  let admin: ReturnType<typeof createAdminClient> | null = null
  let notificationId: string | null = null
  try {
    if (Number(req.headers.get('content-length') ?? 0) > BATAS_PAYLOAD) {
      return NextResponse.json({ ok: false, code: 'PAYLOAD_TERLALU_BESAR' })
    }

    const ip = ipPemanggil(req)
    if (!ipDiizinkan(ip)) {
      console.warn('nicepay webhook: IP tidak diizinkan', { ip })
      return NextResponse.json({ ok: false, code: 'IP_TIDAK_DIINKAN' })
    }

    const body: Record<string, string> = {}
    const bytes = await bacaStreamTerbatas(req.body, BATAS_PAYLOAD)
    if (!bytes) {
      return NextResponse.json({ ok: false, code: 'PAYLOAD_TERLALU_BESAR' })
    }
    if (bytes.byteLength > 0) {
      const contentType = req.headers.get('content-type')
      const form = await new Request('http://localhost', {
        method: 'POST',
        headers: contentType ? { 'content-type': contentType } : undefined,
        body: bytes,
      }).formData()
      form.forEach((value, key) => {
        body[key] = typeof value === 'string' ? value : String(value)
      })
    }

    const notif = parseNotifikasi(body)
    if (JSON.stringify(notif.raw).length > BATAS_PAYLOAD) {
      return NextResponse.json({ ok: false, code: 'PAYLOAD_TERLALU_BESAR' })
    }
    if (!bentukNotifikasiValid(notif)) {
      return NextResponse.json({ ok: false, code: 'BENTUK_INVALID' })
    }

    admin = createAdminClient()

    // Notifikasi ditolak tetap dicatat untuk audit, tanpa payload mentah.
    const catatDitolak = async (code: string, message: string, gatewayId: string | null) => {
      const { error } = await admin!.from('payment_gateway_notifications').insert({
        gateway_transaction_id: gatewayId,
        reference_no: notif.referenceNo || null,
        txid: notif.tXid || null,
        notification_type: notif.status || 'UNKNOWN',
        merchant_token_valid: code !== 'TOKEN_INVALID',
        payload: {},
        processing_status: 'REJECTED',
        processing_message: message,
        received_at: new Date().toISOString(),
        processed_at: new Date().toISOString(),
      })
      if (error) console.error('Simpan notifikasi ditolak gagal', error.message)
      return NextResponse.json({ ok: false, code })
    }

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

    if (!verifikasiTokenNotifikasi(notif)) {
      console.warn('nicepay webhook: token notifikasi tidak cocok', { referenceNo: notif.referenceNo })
      return catatDitolak('TOKEN_INVALID', 'Token notifikasi tidak cocok', gatewayTx?.id ?? null)
    }

    if (gatewayTx?.txid && gatewayTx.txid !== notif.tXid) {
      return catatDitolak('TRANSAKSI_TIDAK_COCOK', 'tXid callback tidak cocok dengan transaksi', gatewayTx.id)
    }
    if (gatewayTx && gatewayTx.reference_no !== notif.referenceNo) {
      return catatDitolak('TRANSAKSI_TIDAK_COCOK', 'referenceNo callback tidak cocok dengan transaksi', gatewayTx.id)
    }

    const { data: sudahDiproses } = await admin
      .from('payment_gateway_notifications')
      .select('id')
      .eq('txid', notif.tXid)
      .eq('notification_type', notif.status)
      .eq('processing_status', 'PROCESSED')
      .limit(1)
      .maybeSingle()
    if (sudahDiproses) {
      return NextResponse.json({ ok: true, code: 'DUPLIKAT_NOTIFIKASI' })
    }

    // VA lama memakai referenceNo numerik = id_pesanan.
    const legacyOrderId = /^\d+$/.test(notif.referenceNo) ? Number(notif.referenceNo) : null
    const orderId = gatewayTx?.order_id ?? legacyOrderId
    if (orderId === null || orderId === undefined || !Number.isSafeInteger(Number(orderId))) {
      return catatDitolak('ORDER_TIDAK_ADA', 'Transaksi gateway atau pesanan tidak ditemukan', gatewayTx?.id ?? null)
    }

    const { data: notification, error: eNotification } = await admin
      .from('payment_gateway_notifications')
      .insert({
        gateway_transaction_id: gatewayTx?.id ?? null,
        reference_no: notif.referenceNo || null,
        txid: notif.tXid || null,
        notification_type: notif.status || 'UNKNOWN',
        merchant_token_valid: true,
        payload: notif.raw,
        processing_status: 'PROCESSING',
        received_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (eNotification) {
      console.error('Simpan histori notifikasi NICEPAY gagal', eNotification.message)
    } else {
      notificationId = notification?.id ?? null
    }

    const updateNotification = async (status: 'PROCESSED' | 'FAILED', message?: string) => {
      if (!notificationId) return
      await admin!.from('payment_gateway_notifications').update({
        processing_status: status,
        processing_message: message ?? null,
        processed_at: new Date().toISOString(),
      }).eq('id', notificationId)
    }

    const hasil = notif.status === '1'
      ? await catatReversalVa(admin, orderId, notif)
      : await catatTransferVa(admin, orderId, notif)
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
