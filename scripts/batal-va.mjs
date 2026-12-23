// Batalkan VA NICEPAY yang tertinggal (baris pembayaran/gateway di DB sudah terhapus).
// Pakai: node --env-file=.env scripts/batal-va.mjs <tXid> <amount> [reason]
// Perhatian: menyentuh VA nyata di produksi. Tidak ada uang berpindah.
import nicepayClient from 'nodejs-nicepay'

const [tXid, amountArg, ...reasonParts] = process.argv.slice(2)
const amount = Number(amountArg)
if (!tXid || !Number.isFinite(amount) || amount <= 0) {
  console.error('Pakai: node --env-file=.env scripts/batal-va.mjs <tXid> <amount> [reason]')
  process.exit(1)
}
if (!process.env.NICEPAY_MERCHANT_ID || !process.env.NICEPAY_MERCHANT_KEY) {
  console.error('NICEPAY_MERCHANT_ID / NICEPAY_MERCHANT_KEY belum diisi (.env)')
  process.exit(1)
}

const api = new nicepayClient.SecondApiVersion({
  isProduction: true,
  isCloudServer: true,
  clientId: process.env.NICEPAY_MERCHANT_ID,
  merchantKey: process.env.NICEPAY_MERCHANT_KEY,
})

const body = {
  tXid,
  amt: String(Math.round(amount)),
  payMethod: '02',
  cancelType: '1',
  cancelMsg: (reasonParts.join(' ') || 'Pembersihan VA tertinggal').slice(0, 255),
  cancelUserId: 'sistem',
  cancelUserIp: '127.0.0.1',
  cancelServerIp: '127.0.0.1',
  cancelUserInfo: 'Rumah Aqiqah',
  cancelRetryCnt: '1',
  worker: 'sistem',
}

let res
try {
  res = await api.requestAPI(body, '/direct/v2/cancel')
} catch (e) {
  res = e?.data ?? { resultCd: String(e?.status ?? 'NETWORK'), resultMsg: e?.message }
}

const code = String(res?.resultCd ?? '')
console.log('resultCd:', code || 'UNKNOWN', '| resultMsg:', String(res?.resultMsg ?? ''))
if (res?.vacctNo) console.log('vacctNo:', res.vacctNo)
if (code === '0000') {
  console.log('VA dibatalkan.')
} else if (code === '9330') {
  console.log('VA sudah dibayar; tidak dibatalkan. Rekonsiliasi lewat inquiry.')
} else {
  console.error('Gagal membatalkan VA.')
  process.exitCode = 1
}
