import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { mapHargaPaket } from './harga-paket'
import { tanggalAcuan } from './hpp'

export type ResepDigunakan = {
    id_paket: string
    sku: string
}

export type ResepRow = {
    id_paket: string
    sku: string
    nama_barang: string
    basis: 'PORSI' | 'ANAK' | 'PAKET'
    satuan: string | null
    stock: number
}

export type ResepPaket = {
    id_paket: string
    nama_paket: string
    tipe: string
    anak: string
    jenis: string
    porsi: number
    harga: number
    kategori: string
    is_active: boolean
    rows: ResepRow[]
}

export type ResepResult = { ok: true } | { ok: false; error: string; status: number }

export type PaketBaru = {
    nama_paket: string
    harga: number
    tipe?: string | null
    anak?: string | null
    jenis?: string | null
    porsi?: number | null
    jumlah_hewan?: number | null
    hpp?: number | null
    resep?: { sku: string }[]
}

export type PaketResult = { ok: true; id: string } | { ok: false; error: string; status: number }

// Buat paket baru (varian) agar bisa langsung diisi resepnya di /resep/[id].
export async function tambahPaket(
    admin: SupabaseClient,
    input: PaketBaru,
    idLokasi?: string,
): Promise<PaketResult> {
    const fail = (error: string, status = 400): PaketResult => ({ ok: false, error, status })

    const nama = input.nama_paket?.trim()
    if (!nama) return fail('Nama paket wajib diisi')
    if (!idLokasi) return fail('Akun belum punya lokasi')
    if (!Number.isInteger(input.harga) || input.harga < 0) return fail('Harga paket harus bilangan bulat ≥ 0')
    if (input.porsi != null && (!Number.isInteger(input.porsi) || input.porsi < 1)) {
        return fail('Porsi harus bilangan bulat ≥ 1')
    }
    if (input.jumlah_hewan != null && (!Number.isInteger(input.jumlah_hewan) || input.jumlah_hewan < 0)) {
        return fail('Jumlah hewan harus bilangan bulat ≥ 0')
    }
    if (input.hpp != null && (!Number.isInteger(input.hpp) || input.hpp < 0)) {
        return fail('HPP manual harus bilangan bulat ≥ 0')
    }

    const resep = input.resep ?? []
    const skus = new Set<string>()
    for (const r of resep) {
        const sku = r.sku?.trim()
        if (!sku) return fail('SKU resep wajib diisi')
        if (skus.has(sku)) return fail(`Resep duplikat: ${sku}`)
        skus.add(sku)
    }
    if (skus.size) {
        const { data: master } = await admin.from('inventory').select('sku').in('sku', [...skus])
        const ada = new Set((master ?? []).map((m) => m.sku as string))
        const hilang = [...skus].find((s) => !ada.has(s))
        if (hilang) return fail(`Item tidak ditemukan: ${hilang}`)
    }

    const id = crypto.randomUUID()
    const { error } = await admin.from('paket').insert({
        id,
        nama_paket: nama,
        kategori: 'PAKET',
        is_active: true,
        tipe: input.tipe?.trim() || null,
        anak: input.anak?.trim() || null,
        jenis: input.jenis?.trim() || null,
        porsi: input.porsi ?? null,
        jumlah_hewan: input.jumlah_hewan ?? null,
        hpp: input.hpp ?? null,
    })
    if (error) return fail(error.message, 500)

    const { error: eHarga } = await admin.from('harga_paket').insert({
        id_paket: id,
        id_lokasi: idLokasi,
        harga_jual: input.harga,
        berlaku_mulai: tanggalAcuan(),
    })
    if (eHarga) {
        await admin.from('paket').delete().eq('id', id)
        return fail(eHarga.message, 500)
    }

    if (resep.length) {
        const { error: eItems } = await admin.from('paket_items').insert(
            resep.map((r) => ({ id_paket: id, sku: r.sku.trim() })),
        )
        if (eItems) {
            await admin.from('harga_paket').delete().eq('id_paket', id)
            await admin.from('paket').delete().eq('id', id)
            return fail(eItems.message, 500)
        }
    }
    return { ok: true, id }
}

export async function setPaketAktif(
    admin: SupabaseClient,
    id: string,
    aktif: boolean,
): Promise<ResepResult> {
    const fail = (error: string, status = 400): ResepResult => ({ ok: false, error, status })

    if (!id) return fail('Pilih paket terlebih dahulu')
    if (typeof aktif !== 'boolean') return fail('Status paket tidak valid')

    const { data, error } = await admin
        .from('paket')
        .update({ is_active: aktif })
        .eq('id', id)
        .select('id')
    if (error) return fail(error.message, 500)
    if (!data?.length) return fail('Paket tidak ditemukan', 404)
    return { ok: true }
}

// Hapus permanen hanya bila paket belum pernah dipakai di pesanan.
export async function hapusPaket(admin: SupabaseClient, id: string): Promise<ResepResult> {
    const fail = (error: string, status = 400): ResepResult => ({ ok: false, error, status })

    if (!id) return fail('Pilih paket terlebih dahulu')

    const { data: paket, error: ePaket } = await admin
        .from('paket')
        .select('id')
        .eq('id', id)
        .maybeSingle()
    if (ePaket) return fail(ePaket.message, 500)
    if (!paket) return fail('Paket tidak ditemukan', 404)

    const [{ data: dipakaiOrder }, { data: dipakaiBaris }] = await Promise.all([
        admin.from('orders').select('id_pesanan').eq('paket_id', id).limit(1),
        admin.from('order_lines').select('id_baris').eq('id_paket', id).limit(1),
    ])
    if (dipakaiOrder?.length || dipakaiBaris?.length) {
        return fail('Paket sudah dipakai di pesanan — nonaktifkan saja', 409)
    }

    const { error: eItems } = await admin.from('paket_items').delete().eq('id_paket', id)
    if (eItems) return fail(eItems.message, 500)

    const { error: eHarga } = await admin.from('harga_paket').delete().eq('id_paket', id)
    if (eHarga) return fail(eHarga.message, 500)

    const { error } = await admin.from('paket').delete().eq('id', id)
    if (error) return fail(error.message, 500)
    return { ok: true }
}

// Baca: paket PAKET + baris resep + nama/satuan master + stok lokasi (via v_stock).
// `includeInactive` hanya untuk halaman kelola resep; form order tetap aktif saja.
export async function listResep(
    admin: SupabaseClient,
    idLokasi?: string,
    includeInactive = false,
): Promise<ResepPaket[]> {
    let query = admin
        .from('paket')
        .select('id,nama_paket,kategori,tipe,porsi,anak,jenis,is_active')
        .eq('kategori', 'PAKET')
    if (!includeInactive) query = query.eq('is_active', true)
    const { data: paket } = await query.order('nama_paket')
    if (!paket?.length) return []

    const ids = paket.map((p) => p.id)
    const hargaMap = idLokasi ? await mapHargaPaket(admin, idLokasi, ids) : new Map<string, number>()
    const { data: items } = await admin
        .from('paket_items')
        .select('id_paket,sku')
        .in('id_paket', ids)
    if (!items?.length) {
        return paket.map((p) => ({
            id_paket: p.id,
            nama_paket: p.nama_paket,
            tipe: p.tipe,
            anak: p.anak,
            jenis: p.jenis,
            porsi: Number(p.porsi) || 0,
            harga: hargaMap.get(p.id) ?? 0,
            kategori: p.kategori,
            is_active: p.is_active !== false,
            rows: [],
        }))
    }

    const skus = [...new Set(items.map((i) => i.sku))]
    const [{ data: master }, stockRes] = await Promise.all([
        admin.from('inventory').select('sku,nama_barang,satuan,basis').in('sku', skus),
        idLokasi
            ? admin.from('v_stock').select('sku,stock').eq('id_lokasi', idLokasi).in('sku', skus)
            : Promise.resolve({ data: null as { sku: string; stock: number }[] | null, error: null }),
    ])
    const stok = new Map<string, number>(
        ((stockRes.data ?? []) as { sku: string; stock: number }[]).map((s) => [s.sku, Number(s.stock) || 0]),
    )

    return paket.map((p) => ({
        id_paket: p.id,
        nama_paket: p.nama_paket,
        tipe: p.tipe,
        anak: p.anak,
        jenis: p.jenis,
        porsi: Number(p.porsi) || 0,
        harga: hargaMap.get(p.id) ?? 0,
        kategori: p.kategori,
        is_active: p.is_active !== false,
        rows: (items ?? [])
            .filter((i) => i.id_paket === p.id)
            .map((i) => {
                const m = (master ?? []).find((x) => x.sku === i.sku) as { sku: string; nama_barang: string; satuan: string | null; basis: string | null } | undefined
                const basis = m?.basis === 'ANAK' || m?.basis === 'PAKET' ? m.basis : 'PORSI'
                return {
                    id_paket: i.id_paket as string,
                    sku: i.sku as string,
                    nama_barang: (m?.nama_barang ?? i.sku) as string,
                    basis,
                    satuan: (m?.satuan ?? null) as string | null,
                    stock: stok.get(i.sku as string) ?? 0,
                }
            }),
    }))
}

// Terapkan satu daftar bahan ke semua varian aktif dalam satu keluarga paket.
// Daftar per-varian ditimpa; varian nonaktif tidak disentuh. Order lama aman
// (order_items = snapshot qty + HPP).
export async function setResepKeluarga(
    admin: SupabaseClient,
    input: { ids: string[]; skus: string[] },
): Promise<ResepResult> {
    const fail = (error: string, status = 400): ResepResult => ({ ok: false, error, status })

    const ids = [...new Set((input.ids ?? []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()))]
    const skus = [...new Set((input.skus ?? []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()))]
    if (!ids.length) return fail('Pilih paket terlebih dahulu')

    const { data: paket, error: ePaket } = await admin
        .from('paket')
        .select('id')
        .in('id', ids)
        .eq('kategori', 'PAKET')
        .eq('is_active', true)
    if (ePaket) return fail(ePaket.message, 500)
    if ((paket ?? []).length !== ids.length) {
        return fail('Ada paket yang tidak aktif / bukan paket')
    }

    if (skus.length) {
        const { data: master, error: eMaster } = await admin.from('inventory').select('sku').in('sku', skus)
        if (eMaster) return fail(eMaster.message, 500)
        const ada = new Set((master ?? []).map((m) => m.sku as string))
        const hilang = skus.find((s) => !ada.has(s))
        if (hilang) return fail(`Item tidak ditemukan: ${hilang}`)
    }

    const { error: eDel } = await admin.from('paket_items').delete().in('id_paket', ids)
    if (eDel) return fail(eDel.message, 500)

    if (skus.length) {
        const rows = ids.flatMap((id_paket) => skus.map((sku) => ({ id_paket, sku })))
        const { error: eIns } = await admin.from('paket_items').insert(rows)
        if (eIns) return fail(eIns.message, 500)
    }
    return { ok: true }
}

export async function addResep(
    admin: SupabaseClient,
    input: ResepDigunakan
): Promise<ResepResult> {
    const fail = (error: string, status = 400): ResepResult => ({ ok: false, error, status })

    if (!input.id_paket) return fail('Pilih paket terlebih dahulu')
    if (!input.sku) return fail('Pilih barang yang akan digunakan')

    const { data: paket } = await admin
        .from('paket')
        .select('id,kategori')
        .eq('id', input.id_paket)
        .eq('is_active', true)
        .single()
    if (!paket || paket.kategori !== 'PAKET') return fail('Paket tidak ditemukan / tidak aktif')

    const { data: barang } = await admin
        .from('inventory')
        .select('sku')
        .eq('sku', input.sku)
        .single()
    if (!barang) return fail(`Item tidak ditemukan: ${input.sku}`)

    const { data: dup } = await admin
        .from('paket_items')
        .select('id_paket')
        .eq('id_paket', input.id_paket)
        .eq('sku', input.sku)
        .maybeSingle()
    if (dup) return fail('Bahan ini sudah ada di resep')

    const { error } = await admin
        .from('paket_items')
        .insert({
            id_paket: input.id_paket,
            sku: input.sku,
        })
    if (error) return fail(error.message)
    return { ok: true }
}


// Hapus baris resep. Order lama aman (order_items = snapshot qty + HPP).
export async function deleteResep(
    admin: SupabaseClient,
    key: { id_paket: string; sku: string }
): Promise<ResepResult> {
    const fail = (error: string, status = 400): ResepResult => ({ ok: false, error, status })

    if (!key.id_paket || !key.sku) return fail('Pilih paket dan barang')

    const { data, error } = await admin
        .from('paket_items')
        .delete()
        .eq('id_paket', key.id_paket)
        .eq('sku', key.sku)
        .select('id_paket')
    if (error) return fail(error.message)
    if (!data?.length) return fail('Resep tidak ditemukan')
    return { ok: true }
}
