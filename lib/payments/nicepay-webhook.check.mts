import assert from 'node:assert/strict'

const { bacaStreamTerbatas, bentukNotifikasiValid, tokenSamaAman } = (await import(new URL('./notifikasi.ts', import.meta.url).href)) as {
  bentukNotifikasiValid: (n: { tXid: string; amt: number; status: string }) => boolean
  tokenSamaAman: (a: string, b: string) => boolean
  bacaStreamTerbatas: (stream: ReadableStream<Uint8Array> | null, batas: number) => Promise<ArrayBuffer | null>
}

assert.equal(bentukNotifikasiValid({ tXid: 'TX-1', amt: 500000, status: '0' }), true, 'deposit valid')
assert.equal(bentukNotifikasiValid({ tXid: 'TX-1', amt: 500000, status: '1' }), true, 'reversal valid')
assert.equal(bentukNotifikasiValid({ tXid: '', amt: 500000, status: '0' }), false, 'tXid kosong ditolak')
assert.equal(bentukNotifikasiValid({ tXid: 'TX-1', amt: 0, status: '0' }), false, 'nominal nol ditolak')
assert.equal(bentukNotifikasiValid({ tXid: 'TX-1', amt: 500000, status: '2' }), false, 'status asing ditolak')

assert.equal(tokenSamaAman('abc123', 'abc123'), true, 'token sama')
assert.equal(tokenSamaAman('abc123', 'abc124'), false, 'token beda')
assert.equal(tokenSamaAman('abc123', 'abc1234'), false, 'panjang beda ditolak')

const streamDari = (teks: string) =>
  new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(teks))
      c.close()
    },
  })

assert.equal(await bacaStreamTerbatas(streamDari('a'.repeat(9000)), 8192), null, 'body di atas batas ditolak')
assert.equal((await bacaStreamTerbatas(streamDari('a'.repeat(8192)), 8192))?.byteLength, 8192, 'body pas batas diterima')
assert.equal((await bacaStreamTerbatas(streamDari('tXid=TX-1'), 8192))?.byteLength, 9, 'body kecil diterima')
assert.equal((await bacaStreamTerbatas(null, 8192))?.byteLength, 0, 'tanpa body = 0 byte')

console.log('nicepay webhook self-check ok')
