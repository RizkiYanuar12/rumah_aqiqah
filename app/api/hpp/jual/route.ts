import { NextResponse } from 'next/server'
import { bolehSemuaLokasi, requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { deleteHargaJual, setHargaJual, ubahHargaJual } from '@/lib/hpp'

const ROLES = ['cso', 'branch_manager', 'branch_operation']

// branch_operation: lokasi dari body (boleh semua cabang); selain itu dari sesi.
function lokasiDari(auth: { role: string; idLokasi?: string }, body: { id_lokasi?: unknown } | null) {
  if (bolehSemuaLokasi(auth.role)) return typeof body?.id_lokasi === 'string' ? body.id_lokasi : undefined
  return auth.idLokasi
}

// POST /api/hpp/jual { hpp_components_id, id_lokasi?, tipe, porsi, harga_jual, berlaku_mulai, berlaku_sampai?, kunci_lama? }
// kunci_lama { tipe, porsi, berlaku_mulai } ada = ubah baris lama (termasuk kunci uniknya);
// tanpa kunci_lama = upsert baris grid harga jual komponen untuk lokasi user / lokasi terpilih.
export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const idLokasi = lokasiDari(auth, body)
  if (!idLokasi) {
    return NextResponse.json(
      { error: bolehSemuaLokasi(auth.role) ? 'Lokasi wajib dipilih' : 'Akun tidak punya lokasi' },
      { status: 400 },
    )
  }

  const masukan = {
    hpp_components_id: body?.hpp_components_id,
    id_lokasi: idLokasi,
    tipe: body?.tipe,
    porsi: Number(body?.porsi),
    harga_jual: Number(body?.harga_jual),
    berlaku_mulai: body?.berlaku_mulai,
    berlaku_sampai: body?.berlaku_sampai || null,
  }
  const r = body?.kunci_lama
    ? await ubahHargaJual(createAdminClient(), {
        ...masukan,
        kunci_lama: {
          tipe: body.kunci_lama?.tipe,
          porsi: Number(body.kunci_lama?.porsi),
          berlaku_mulai: body.kunci_lama?.berlaku_mulai,
        },
      })
    : await setHargaJual(createAdminClient(), masukan)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// DELETE /api/hpp/jual { hpp_components_id, id_lokasi?, tipe, porsi, berlaku_mulai }
export async function DELETE(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const idLokasi = lokasiDari(auth, body)
  if (!idLokasi) {
    return NextResponse.json(
      { error: bolehSemuaLokasi(auth.role) ? 'Lokasi wajib dipilih' : 'Akun tidak punya lokasi' },
      { status: 400 },
    )
  }

  const r = await deleteHargaJual(createAdminClient(), {
    hpp_components_id: body?.hpp_components_id,
    id_lokasi: idLokasi,
    tipe: body?.tipe,
    porsi: Number(body?.porsi),
    berlaku_mulai: body?.berlaku_mulai,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
