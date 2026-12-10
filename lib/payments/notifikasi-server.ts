import { createAdminClient } from '@/lib/supabase/admin'
import { hitungNotifikasiUnik, notifikasiSejak, type NotifikasiGagalRow } from './notifikasi'

export async function hitungNotifikasiGagal(now = new Date()) {
  const admin = createAdminClient()
  // ponytail: dedupe di memori dengan batas 1000 baris/7 hari; pindah ke RPC
  // count(distinct) bila volume notifikasi gagal melebihi batas ini.
  const { data, error } = await admin
    .from('payment_gateway_notifications')
    .select('id,txid,reference_no,notification_type')
    .in('processing_status', ['REJECTED', 'FAILED'])
    .eq('merchant_token_valid', true)
    .gte('received_at', notifikasiSejak(now))
    .limit(1000)
  if (error) throw new Error(error.message)
  return hitungNotifikasiUnik((data ?? []) as NotifikasiGagalRow[])
}
