import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { hitungNotifikasiGagal } from '@/lib/payments/notifikasi-server'

export async function GET() {
  const auth = await requireApiRole(['finance'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  try {
    return NextResponse.json({ count: await hitungNotifikasiGagal() })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Gagal menghitung notifikasi pembayaran'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
