import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { setujuiPengajuan, kirimPengajuan, putuskanPengajuanBatch, tolakPengajuan, terimaPengajuan, batalPengajuanPusat } from '@/lib/inventory/pengajuan'

function qtyBody(body: unknown): number | undefined {
  const v = (body as { qty?: unknown } | null)?.qty
  if (v === undefined || v === null || v === '') return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

export async function PATCH(req: Request, { params }: { params: Promise<{ batchId: string }> }) {
  const auth = await requireApiRole(['inventory', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { batchId } = await params
  const body = await req.json().catch(() => null)
  const sku = String((body as { sku?: unknown } | null)?.sku ?? '')
  const qty = qtyBody(body)
  if (Number.isNaN(qty)) return NextResponse.json({ error: 'Qty tidak valid' }, { status: 400 })
  const admin = createAdminClient()

  if ((body as { aksi?: unknown } | null)?.aksi === 'terima') {
    if (!['cso', 'branch_manager'].includes(auth.role) || !auth.idLokasi) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const result = await terimaPengajuan(admin, { batchId, sku, idLokasi: auth.idLokasi, qty })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ ...result, oleh: String(auth.userId) })
  }

  if ((body as { aksi?: unknown } | null)?.aksi === 'batal') {
    if (auth.role !== 'inventory') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const result = await batalPengajuanPusat(admin, { batchId, sku })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ ...result, oleh: String(auth.userId) })
  }

  if (auth.role !== 'inventory') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const aksi = (body as { aksi?: unknown } | null)?.aksi
  const keputusanRaw = (body as { keputusan?: unknown } | null)?.keputusan
  const result =
    aksi === 'putuskan' && Array.isArray(keputusanRaw)
      ? await putuskanPengajuanBatch(admin, { batchId, keputusan: keputusanRaw as { sku: string; aksi: 'setuju' | 'tolak'; alasan?: string; qty?: number }[], oleh: String(auth.userId) })
      : aksi === 'setuju'
        ? await setujuiPengajuan(admin, { batchId, sku, qty })
        : aksi === 'kirim'
          ? await kirimPengajuan(admin, { batchId, sku, oleh: String(auth.userId), qty })
          : aksi === 'tolak'
            ? await tolakPengajuan(admin, { batchId, sku, alasan: typeof (body as { alasan?: unknown } | null)?.alasan === 'string' ? String((body as { alasan?: unknown }).alasan) : '', oleh: String(auth.userId) })
            : null

  if (!result) return NextResponse.json({ error: 'Aksi harus putuskan/setuju/kirim/tolak' }, { status: 400 })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ...result, oleh: String(auth.userId) })
}