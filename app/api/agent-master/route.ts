import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listAgentMaster, tambahAgent, ubahAgent } from '@/lib/agent-master'

const ROLES = ['cso', 'branch_manager']
export async function GET() {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!auth.idLokasi) return NextResponse.json({ error: 'Akun belum punya lokasi' }, { status: 403 })
  try { return NextResponse.json({ items: await listAgentMaster(createAdminClient(), auth.idLokasi) }) }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }) }
}

export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const body = await req.json().catch(() => null)
  const result = await tambahAgent(createAdminClient(), auth.idLokasi, body ?? {})
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true, id: result.id })
}

export async function PATCH(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const body = await req.json().catch(() => null)
  const result = await ubahAgent(createAdminClient(), auth.idLokasi, String(body?.id ?? ''), body ?? {})
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}
