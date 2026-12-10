import { timingSafeEqual } from 'node:crypto'
import type { NotifikasiVa } from './types'

export const BATAS_HARI_NOTIFIKASI = 7

export function tokenSamaAman(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

export function bentukNotifikasiValid(n: Pick<NotifikasiVa, 'tXid' | 'amt' | 'status'>): boolean {
  return Boolean(n.tXid) && n.amt > 0 && (n.status === '0' || n.status === '1')
}

export async function bacaStreamTerbatas(
  stream: ReadableStream<Uint8Array> | null,
  batas: number,
): Promise<ArrayBuffer | null> {
  if (!stream) return new ArrayBuffer(0)
  const reader = stream.getReader()
  const potongan: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > batas) {
      await reader.cancel()
      return null
    }
    potongan.push(value)
  }
  const hasil = new ArrayBuffer(total)
  const tampil = new Uint8Array(hasil)
  let offset = 0
  for (const p of potongan) {
    tampil.set(p, offset)
    offset += p.byteLength
  }
  return hasil
}

export type NotifikasiGagalRow = {
  id: string
  txid: string | null
  reference_no: string | null
  notification_type: string | null
}

export function notifikasiSejak(now = new Date()) {
  return new Date(now.getTime() - BATAS_HARI_NOTIFIKASI * 86_400_000).toISOString()
}

export function hitungNotifikasiUnik(rows: NotifikasiGagalRow[]) {
  return new Set(
    rows.map((r) => `${r.txid ?? r.reference_no ?? r.id}|${r.notification_type ?? ''}`),
  ).size
}
