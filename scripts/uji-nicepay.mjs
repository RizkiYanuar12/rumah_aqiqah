// Probe registrasi VA NICEPAY produksi (host services, sama seperti app).
// Jalankan: node --env-file=.env scripts/uji-nicepay.mjs
// PERINGATAN: membuat VA nyata di produksi. Tidak ada uang berpindah, tapi batalkan VA setelah uji.
import crypto from 'node:crypto'

const IMID = process.env.NICEPAY_MERCHANT_ID
const KEY = process.env.NICEPAY_MERCHANT_KEY
const URL_REG = 'https://services.nicepay.co.id/nicepay/direct/v2/registration'

const pad = (n) => String(n).padStart(2, '0')
const timeStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}
const besok = new Date(Date.now() + 7 * 3600_000 + 86400_000)
const vacctValidDt = `${besok.getUTCFullYear()}${pad(besok.getUTCMonth() + 1)}${pad(besok.getUTCDate())}`

const dasar = {
  payMethod: '02',
  currency: 'IDR',
  dbProcessUrl: process.env.NICEPAY_DB_PROCESS_URL,
  description: 'Pembayaran Akikah',
  billingPostCd: '12870',
  billingCountry: 'Indonesia',
  userIP: '127.0.0.1',
  bankCd: 'CENA',
  vacctValidDt,
  vacctValidTm: '235959',
}

async function registrasi(nama, isi) {
  const amt = String(isi.amt)
  const ts = timeStamp()
  const merchantToken = crypto.createHash('sha256').update(`${ts}${IMID}${isi.referenceNo}${amt}${KEY}`).digest('hex')
  const cartData = JSON.stringify({
    count: '1',
    item: [{ goods_name: 'Akikah', goods_detail: 'Pembayaran Akikah', goods_amt: amt, goods_quantity: '1' }],
  })
  const payload = { ...isi, amt, timeStamp: ts, iMid: IMID, merchantToken, cartData }
  console.log(`\n=== ${nama} ===`)
  console.log('request:', JSON.stringify({ ...payload, merchantToken: '<hash>' }))
  const res = await fetch(URL_REG, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  console.log('HTTP', res.status)
  console.log('response:', await res.text())
}

await registrasi('A. Payload aplikasi (order 5 apa adanya)', {
  ...dasar,
  amt: 2000000,
  referenceNo: `UJI-A-${Date.now()}`,
  goodsNm: 'Akikah Jajang',
  billingNm: 'Jajang',
  billingPhone: '0872198471',
  billingEmail: 'jajang@gmail.com',
  billingAddr: 'Jl. Marsha & Bear',
  billingCity: 'Bandung Raya',
  billingState: 'Bandung Raya',
})

await registrasi('B. Payload sample dokumentasi resmi', {
  ...dasar,
  amt: 10000,
  referenceNo: `UJI-B-${Date.now()}`,
  goodsNm: 'Test transaction',
  billingNm: 'John Doe',
  billingPhone: '081288998899',
  billingEmail: 'john.doe@example.com',
  billingAddr: 'Jalan Bukit Berbunga 22',
  billingCity: 'Jakarta',
  billingState: 'DKI Jakarta',
})

await registrasi('C. Payload aplikasi tanpa karakter &', {
  ...dasar,
  amt: 2000000,
  referenceNo: `UJI-C-${Date.now()}`,
  goodsNm: 'Akikah Jajang',
  billingNm: 'Jajang',
  billingPhone: '0872198471',
  billingEmail: 'jajang@gmail.com',
  billingAddr: 'Jl. Marsha dan Bear',
  billingCity: 'Bandung Raya',
  billingState: 'Bandung Raya',
})
