import assert from 'node:assert/strict'

const { sudahH1, waMeLink, isEmailValid, waktuIsoWIB, waktuTibaIso, ekorOrder, ekorOrderLine, statusPembayaranClosing } = (await import(new URL('./closing.ts', import.meta.url).href)) as {
  sudahH1: (jadwalKirim: string | null | undefined, sekarang?: Date) => boolean
  waMeLink: (noHp: string | null | undefined, pesan?: string) => string | null
  isEmailValid: (email: unknown) => boolean
  waktuIsoWIB: (local: string) => string
  waktuTibaIso: (jadwalKirim: string, jamTiba: string) => string
  ekorOrder: (lines: { kategori: string | null; qty: number | null; paket?: unknown }[] | null | undefined) => number
  ekorOrderLine: (line: { kategori: string | null; qty: number | null; paket?: unknown }) => number
  statusPembayaranClosing: (
    orders: { id_pesanan: string | number; status: string | null }[] | null | undefined,
    tagihan: Record<string, { statusBayar?: string } | undefined>,
  ) => string
}

const now = new Date('2026-11-26T03:00:00.000Z') // 10:00 WIB

assert.equal(sudahH1('2026-11-28T09:00:00+07:00', now), false, 'H-2 masih bisa diubah')
assert.equal(sudahH1('2026-11-27T09:00:00+07:00', now), true, 'H-1 terkunci')
assert.equal(sudahH1('2026-11-26T09:00:00+07:00', now), true, 'hari H terkunci')
assert.equal(sudahH1('2026-11-25T09:00:00+07:00', now), true, 'order terlambat terkunci')
assert.equal(sudahH1(null, now), false, 'tanpa jadwal tidak terkunci')
assert.equal(sudahH1('bukan tanggal', now), false, 'jadwal invalid tidak terkunci')
assert.equal(sudahH1('2026-11-26T17:30:00Z', now), true, 'UTC 26/11 17:30 = 27/11 00:30 WIB (H-1)')

assert.equal(waMeLink('0812-3456-7890'), 'https://wa.me/6281234567890', '0 depan jadi 62')
assert.equal(waMeLink('+62 812 3456 7890'), 'https://wa.me/6281234567890', 'format 62 tidak dobel')
assert.equal(waMeLink('6281234567890'), 'https://wa.me/6281234567890', 'sudah 62 tetap')
assert.equal(waMeLink(null), null, 'tanpa nomor tidak ada link')
assert.equal(waMeLink('081234567890', 'Halo dunia'), 'https://wa.me/6281234567890?text=Halo%20dunia', 'pesan ter-encode')

assert.equal(isEmailValid('jajang@gmail.com'), true, 'email valid')
assert.equal(isEmailValid(''), false, 'email kosong ditolak')
assert.equal(isEmailValid('jajang'), false, 'tanpa @ ditolak')
assert.equal(isEmailValid('jajang@gmail'), false, 'tanpa domain ditolak')
assert.equal(isEmailValid('a'.repeat(35) + '@x.co'), true, 'tepat 40 karakter diterima')
assert.equal(isEmailValid('a'.repeat(36) + '@x.co'), false, 'lebih dari 40 karakter ditolak')

assert.equal(waktuIsoWIB('2026-12-16T10:54'), '2026-12-16T03:54:00.000Z', 'kirim datetime-local WIB -> UTC')
assert.equal(waktuIsoWIB('2026-12-16'), '2026-12-15T17:00:00.000Z', 'kirim tanggal saja -> 00:00 WIB')
assert.equal(waktuIsoWIB(''), '', 'kirim kosong tetap kosong')
assert.equal(waktuTibaIso('2026-12-16T10:54', '14:54'), '2026-12-16T07:54:00.000Z', 'tiba ikut tanggal kirim')
assert.equal(waktuTibaIso('2026-12-16T10:54', '09:00'), '2026-12-16T02:00:00.000Z', 'tiba sebelum kirim tetap terbentuk untuk ditolak API')
assert.equal(waktuTibaIso('', '14:54'), '', 'tanpa jadwal kirim tiba kosong')

assert.equal(ekorOrderLine({ kategori: 'PAKET', qty: 1, paket: { jumlah_hewan: null } }), 1, 'jumlah_hewan NULL = 1 ekor')
assert.equal(ekorOrderLine({ kategori: 'PAKET', qty: 2, paket: { jumlah_hewan: 2 } }), 4, 'qty paket × jumlah hewan')
assert.equal(ekorOrderLine({ kategori: 'PAKET', qty: 1, paket: { jumlah_hewan: 0 } }), 0, '0 eksplisit tetap 0')
assert.equal(ekorOrderLine({ kategori: 'PAKET', qty: 1, paket: null }), 0, 'tanpa relasi paket = 0')
assert.equal(ekorOrderLine({ kategori: 'Ongkos Kirim', qty: 3, paket: { jumlah_hewan: 2 } }), 0, 'baris non-PAKET = 0')
assert.equal(
  ekorOrder([
    { kategori: 'PAKET', qty: 1, paket: { jumlah_hewan: null } },
    { kategori: 'PAKET', qty: 2, paket: [{ jumlah_hewan: 2 }] },
    { kategori: 'Ongkos Kirim', qty: 1, paket: null },
  ]),
  5,
  'total ekor order',
)

const tgLunas = { 1: { statusBayar: 'LUNAS' } }
const tgCampur = { 1: { statusBayar: 'LUNAS' }, 2: { statusBayar: 'BELUM_BAYAR' } }
assert.equal(statusPembayaranClosing([], tgLunas), 'BELUM LUNAS', 'tanpa order = belum lunas')
assert.equal(statusPembayaranClosing([{ id_pesanan: 1, status: 'BATAL' }], tgLunas), 'BATAL', 'semua order batal = BATAL')
assert.equal(statusPembayaranClosing([{ id_pesanan: 1, status: 'DIPROSES' }], tgLunas), 'LUNAS', 'semua aktif lunas = LUNAS')
assert.equal(
  statusPembayaranClosing([{ id_pesanan: 1, status: 'SELESAI' }, { id_pesanan: 2, status: 'BELUM_DIPROSES' }], tgCampur),
  'BELUM LUNAS',
  'ada aktif belum lunas = BELUM LUNAS',
)
assert.equal(
  statusPembayaranClosing([{ id_pesanan: 1, status: 'DIPROSES' }, { id_pesanan: 2, status: 'BATAL' }], tgCampur),
  'LUNAS',
  'order BATAL diabaikan bila ada order aktif',
)

console.log('closing.check: ok')
