import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

type SyncStatus = 'PENDING' | 'SYNCED' | 'FAILED' | 'SKIPPED'

type ExpenseRow = {
  id_expense: string
  id_lokasi: string
  coa_id: string | null
  amount: number | string | null
  description: string | null
  tanggal_pengeluaran: string | null
  jurnal_id: string | null
  jurnal_sync_status: string | null
  jurnal_idempotency_key: string | null
}

function env(name: string) {
  const v = process.env[name]?.trim()
  return v || undefined
}

async function tulisStatus(
  admin: ReturnType<typeof createAdminClient>,
  id: string,
  patch: {
    jurnal_sync_status: SyncStatus
    jurnal_sync_error?: string | null
    jurnal_id?: string | null
    jurnal_synced_at?: string | null
  },
) {
  await admin.from('pengeluaran_operasional_cabang').update(patch).eq('id_expense', id)
}

export async function syncPengeluaranJurnal(idExpense: string): Promise<void> {
  const admin = createAdminClient()
  const { data: row, error: eRow } = await admin
    .from('pengeluaran_operasional_cabang')
    .select(
      'id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,jurnal_id,jurnal_sync_status,jurnal_idempotency_key',
    )
    .eq('id_expense', idExpense)
    .maybeSingle()
  if (eRow || !row) return

  const r = row as ExpenseRow
  if (r.jurnal_sync_status === 'SYNCED' && r.jurnal_id) return

  const apiUrl = env('JURNAL_API_URL')
  const apiKey = env('JURNAL_API_KEY') || env('JURNAL_ACCESS_TOKEN')
  if (!apiUrl || !apiKey) {
    await tulisStatus(admin, idExpense, {
      jurnal_sync_status: 'SKIPPED',
      jurnal_sync_error: 'JURNAL_API_URL/JURNAL_API_KEY belum dikonfigurasi',
    })
    return
  }

  const { data: coa } = r.coa_id
    ? await admin.from('coa').select('kode_coa,nama_coa').eq('id', r.coa_id).maybeSingle()
    : { data: null }
  const { data: lok } = await admin
    .from('lokasi')
    .select('nama')
    .eq('id_lokasi', r.id_lokasi)
    .maybeSingle()

  const payload = {
    external_id: r.jurnal_idempotency_key ?? r.id_expense,
    expense_id: r.id_expense,
    date: r.tanggal_pengeluaran,
    amount: Number(r.amount ?? 0),
    description: r.description,
    coa_id: r.coa_id,
    coa_kode: (coa as { kode_coa?: string | null } | null)?.kode_coa ?? null,
    coa_nama: (coa as { nama_coa?: string | null } | null)?.nama_coa ?? null,
    lokasi_id: r.id_lokasi,
    lokasi_nama: (lok as { nama?: string | null } | null)?.nama ?? null,
  }

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok) {
      await tulisStatus(admin, idExpense, {
        jurnal_sync_status: 'FAILED',
        jurnal_sync_error: `HTTP ${res.status}: ${typeof json?.error === 'string' ? json.error : JSON.stringify(json)?.slice(0, 300) ?? res.statusText}`,
      })
      return
    }
    const jurnalId =
      (typeof json?.id === 'string' && json.id) ||
      (typeof json?.jurnal_id === 'string' && json.jurnal_id) ||
      (typeof json?.data?.id === 'string' && json.data.id) ||
      null
    await tulisStatus(admin, idExpense, {
      jurnal_sync_status: 'SYNCED',
      jurnal_sync_error: null,
      jurnal_id: jurnalId,
      jurnal_synced_at: new Date().toISOString(),
    })
  } catch (err) {
    await tulisStatus(admin, idExpense, {
      jurnal_sync_status: 'FAILED',
      jurnal_sync_error: err instanceof Error ? err.message.slice(0, 500) : 'Sync gagal',
    })
  }
}

export function kickSyncPengeluaran(idExpense: string) {
  void syncPengeluaranJurnal(idExpense).catch((err) => {
    console.error('[jurnal-sync] pengeluaran', idExpense, err)
  })
}
