import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { TIPE_BAYAR, METODE_PEMBAYARAN } from './status'
import { listAdditionalUpgrade } from './addons'
import { hitungHargaJualKomponen, jarakKenaOngkir, kmKelebihanDekorasi, normKategori, pilihHargaHpp, pilihHargaJualUnit, tanggalAcuan, type HppPriceRow } from '../hpp'
import { mapHargaPaket } from '../harga-paket'
import type { HargaJualGridRow } from '../hpp-types'
import type { LineComponent, RincianIn, RincianOk } from './types'
import { terapkanPilihan, type KomposisiRow } from './pilihan'

// Validasi dari DB + hitung total di server. Satu sumber hitung untuk create & edit.
export async function resolveRincian(
  admin: SupabaseClient,
  input: RincianIn,
  idLokasi?: string,
  checkStock = true,
  // Stok yang sudah dipegang order ini (path edit): validasi hanya selisihnya,
  // agar ubah-tanpa-naik-qty tidak ditolak stok yang sedang ia pegang sendiri.
  oldHeld?: Map<string, number>,
  // Add-on lama yang sudah dinonaktifkan tetap boleh dipertahankan saat edit.
  allowedAddonIds?: Set<string>,
  tanggalTransaksi?: string | Date,
): Promise<{ ok: true; r: RincianOk } | { ok: false; error: string }> {
  const bad = (error: string) => ({ ok: false as const, error })

  if (!input.paket_id) return bad('Paket wajib dipilih')
  if (!Number.isInteger(input.qty) || input.qty < 1) return bad('Qty paket minimal 1')
  if (!input.olahan_daging || !input.olahan_jeroan) return bad('Olahan daging + jeroan wajib dipilih')
  if (!(TIPE_BAYAR as readonly string[]).includes(input.tipe_pembayaran)) return bad('Tipe pembayaran tidak valid')
  if (!(METODE_PEMBAYARAN as readonly string[]).includes(input.metode_pembayaran)) return bad('Metode Pembayaran tidak valid')
  if (!(input.diskon >= 0)) return bad('Diskon tidak valid')
  const jarakHewan = input.jarak_kirim_hewan ?? null
  const jarakDekorasi = input.jarak_kirim_dekorasi ?? null
  if (jarakHewan != null && (!Number.isFinite(jarakHewan) || jarakHewan < 0)) return bad('Jarak kirim hewan tidak valid')
  if (jarakDekorasi != null && (!Number.isFinite(jarakDekorasi) || jarakDekorasi < 0)) return bad('Jarak kirim dekorasi tidak valid')

  // Custom: daftar komponen eksplisit menggantikan komposisi paket.
  const komponenCustom: { hpp_components_id: string; qty: number }[] = []
  for (const k of input.komponen_custom ?? []) {
    const id = String(k?.hpp_components_id ?? '').trim()
    if (!id) return bad('Komponen custom tidak valid')
    if (!Number.isInteger(k?.qty) || k.qty < 1) return bad('Qty komponen custom harus bilangan bulat ≥ 1')
    if (komponenCustom.some((x) => x.hpp_components_id === id)) return bad('Komponen custom duplikat')
    komponenCustom.push({ hpp_components_id: id, qty: k.qty })
  }
  const modeCustom = komponenCustom.length > 0

  const { data: paketRow } = await admin
    .from('paket')
    .select('id,nama_paket,kategori,porsi,tipe,jenis')
    .eq('id', input.paket_id)
    .eq('is_active', true)
    .single()
  if (!paketRow || paketRow.kategori !== 'PAKET') return bad('Paket tidak ditemukan / tidak aktif')

  const tanggal = tanggalAcuan(tanggalTransaksi)
  const hargaPaket = idLokasi
    ? (await mapHargaPaket(admin, idLokasi, [input.paket_id], tanggal)).get(input.paket_id)
    : null
  // Custom tidak butuh harga paket (total = Σ harga komponen).
  if (!modeCustom && hargaPaket == null) return bad('Harga paket belum diatur untuk cabang ini')
  const paketMaster = { ...paketRow, harga: hargaPaket ?? 0 }
  const porsiCustom = input.porsi_custom ?? (Number(paketRow.porsi) || 0)
  if (modeCustom && (!Number.isInteger(porsiCustom) || porsiCustom < 1)) {
    return bad('Porsi custom harus bilangan bulat ≥ 1')
  }
  const override = new Map<string, number>()
  if (!modeCustom) {
    for (const o of input.hpp_overrides ?? []) {
      if (!o?.hpp_components_id) continue
      if (!Number.isFinite(o.qty) || o.qty <= 0) return bad('Qty komponen HPP tidak valid')
      override.set(o.hpp_components_id, Number(o.qty))
    }
  }
  let komposisiDb: { hpp_components_id: string; qty: number }[] | null
  if (modeCustom) {
    komposisiDb = komponenCustom
  } else {
    const { data } = await admin
      .from('paket_hpp_komponen')
      .select('hpp_components_id,qty')
      .eq('id_paket', input.paket_id)
    komposisiDb = (data ?? null) as { hpp_components_id: string; qty: number }[] | null
  }
  const paketComponents: LineComponent[] = []
  const warnings: string[] = []
  if (komposisiDb?.length) {
    // Urutan penting: swap pilihan user harus SEBELUM fetch harga/grid, agar
    // komponen terpilih (mis. Hewan Jantan) ikut di-fetch harganya.
    let komposisi: KomposisiRow[] = komposisiDb
    const ids0 = [...new Set(komposisi.map((k) => k.hpp_components_id))]
    const { data: master0 } = await admin
      .from('komponen')
      .select('id,nama_komponen,kategori,coa_id,alternatif_grup,is_active')
      .in('id', ids0)
    let master = master0 ?? []
    if (modeCustom) {
      const hilang = komponenCustom.find((k) => {
        const m = master.find((x) => x.id === k.hpp_components_id) as { is_active?: boolean } | undefined
        return !m || m.is_active === false
      })
      if (hilang) return bad('Komponen custom tidak ditemukan / tidak aktif')
    }
    if (!modeCustom && input.pilihan_komponen?.length) {
      const grups = [...new Set(master.filter((m) => m.alternatif_grup).map((m) => m.alternatif_grup as string))]
      if (!grups.length) return bad('Paket ini tidak punya pilihan komponen')
      const { data: members } = await admin
        .from('komponen')
        .select('id,nama_komponen,kategori,coa_id,alternatif_grup,is_active')
        .in('alternatif_grup', grups)
        .eq('is_active', true)
      const hasil = terapkanPilihan(komposisi, members ?? [], input.pilihan_komponen)
      if (!hasil.ok) return bad(hasil.error)
      komposisi = hasil.komposisi
      if (komposisi.some((k) => !master.some((m) => m.id === k.hpp_components_id))) {
        master = [...master, ...(members ?? [])]
      }
    }
    const ids = [...new Set(komposisi.map((k) => k.hpp_components_id))]
    const [{ data: hargaKomponen }, { data: gridHarga }] = await Promise.all([
      idLokasi
        ? admin
            .from('hpp_components_price')
            .select('hpp_components_id,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
            .eq('id_lokasi', idLokasi)
            .in('hpp_components_id', ids)
        : Promise.resolve({ data: [] as HppPriceRow[] }),
      idLokasi
        ? admin
            .from('harga_jual_komponen')
            .select('hpp_components_id,tipe,porsi,harga_jual,berlaku_mulai,berlaku_sampai')
            .eq('id_lokasi', idLokasi)
            .in('hpp_components_id', ids)
        : Promise.resolve({ data: [] as HargaJualGridRow[] }),
    ])
    const tipe = (paketMaster as { tipe?: string | null }).tipe ?? ''
    const porsiPaket = modeCustom ? porsiCustom : Number((paketMaster as { porsi?: number | null }).porsi) || 0
    const custom = modeCustom || override.size > 0
    for (const k of komposisi) {
      const m = master.find((x) => x.id === k.hpp_components_id)
      const qtyPerPaket = override.get(k.hpp_components_id) ?? Number(k.qty)
      paketComponents.push({
        nama_komponen: m?.nama_komponen ?? 'Komponen',
        kategori_komponen: m?.kategori ?? 'LAINNYA',
        coa_id: (m as { coa_id?: string | null } | undefined)?.coa_id ?? null,
        qty: qtyPerPaket * input.qty,
        harga_satuan: 0,
        hpp_satuan: pilihHargaHpp(hargaKomponen as HppPriceRow[] | null, k.hpp_components_id, tanggal),
        hpp_components_id: k.hpp_components_id,
      })
    }

    // Harga jual per komponen: satu rumus dengan client (hitungHargaJualKomponen).
    const grid = (gridHarga ?? []) as HargaJualGridRow[]
    let gridLengkap = true
    for (const c of paketComponents) {
      const kategori = normKategori(c.kategori_komponen)
      const hasil = hitungHargaJualKomponen({
        hpp_components_id: c.hpp_components_id ?? '',
        kategori: c.kategori_komponen,
        tipe,
        porsi: porsiPaket,
        hargaKomponen: hargaKomponen as HppPriceRow[] | null,
        grid,
        tanggal,
      })
      if (hasil.ok) {
        c.harga_satuan = hasil.harga_satuan
        continue
      }
      if (kategori === 'ONGKIR' || kategori === 'DEKORASI') {
        warnings.push(`Harga jual ${c.nama_komponen} belum diset untuk cabang ini`)
        continue
      }
      gridLengkap = false
    }

    const forceSum = (target: number) => {
      const qpp = (c: LineComponent) => c.qty / input.qty
      const raw = paketComponents.map((c) => c.harga_satuan * qpp(c))
      const rounded = raw.map((v) => Math.round(v))
      let diff = Math.round(target) - rounded.reduce((s, v) => s + v, 0)
      const order = [...paketComponents.keys()].sort((a, b) => {
        const ah = normKategori(paketComponents[a].kategori_komponen) === 'HEWAN' ? 1 : 0
        const bh = normKategori(paketComponents[b].kategori_komponen) === 'HEWAN' ? 1 : 0
        return bh - ah || raw[b] - raw[a]
      })
      let i = 0
      while (diff !== 0 && order.length) {
        const idx = order[i % order.length]
        if (rounded[idx] + Math.sign(diff) >= 0) {
          rounded[idx] += Math.sign(diff)
          diff -= Math.sign(diff)
        }
        i++
        if (i > order.length * 1000) break
      }
      paketComponents.forEach((c, idx) => {
        const per = qpp(c)
        if (per > 0) c.harga_satuan = rounded[idx] / per
      })
    }

    if (custom) {
      // Order custom: semua komponen wajib punya harga jual aktif.
      const hilang = paketComponents.find((c) => !c.harga_satuan)
      if (hilang) return bad(`Komponen ${hilang.nama_komponen} belum punya harga jual aktif — tidak bisa dipilih`)
      if (modeCustom) {
        // Total paket = Σ harga jual komponen (tanpa forceSum).
        paketMaster.harga = paketComponents.reduce((s, c) => s + c.harga_satuan * (c.qty / input.qty), 0)
        if (!paketComponents.some((c) => normKategori(c.kategori_komponen) === 'HEWAN')) {
          warnings.push('Belum ada komponen hewan di order custom ini')
        }
      }
    } else if (!gridLengkap) {
      // Grid belum lengkap: alokasi proporsional HPP (Σ bobot 0 → merata).
      const target = Number(paketMaster.harga)
      const bobot = paketComponents.map((c) => (c.qty / input.qty) * c.hpp_satuan)
      const totalBobot = bobot.reduce((s, v) => s + v, 0)
      paketComponents.forEach((c, i) => {
        const qtyPerPaket = c.qty / input.qty
        if (qtyPerPaket <= 0) return
        c.harga_satuan =
          totalBobot > 0
            ? (target * bobot[i]) / totalBobot / qtyPerPaket
            : target / paketComponents.length / qtyPerPaket
      })
      forceSum(target)
      warnings.push(
        'Harga jual komponen belum lengkap untuk tipe/porsi ini — pendapatan dialokasikan proporsional HPP',
      )
    } else {
      // Non-custom: Σ jual komponen dipaksa = harga paket (integer rupiah), sisa ke HEWAN.
      forceSum(Number(paketMaster.harga))
    }
  }

  // Ongkir: hewan = satu baris flat bila > 20 km; dekorasi = qty km kelebihan bila > 10 km
  // dan order memuat komponen DEKORASI. Custom yang sudah memilih ongkir tidak ditambah lagi.
  const ongkirLines: LineComponent[] = []
  const kelebihanDekorasi = kmKelebihanDekorasi(jarakDekorasi)
  const butuhOngkirHewan = jarakKenaOngkir(jarakHewan)
  const butuhOngkirDekorasi =
    kelebihanDekorasi != null && paketComponents.some((c) => normKategori(c.kategori_komponen) === 'DEKORASI')
  const sudahAdaOngkir = (nama: string) =>
    paketComponents.some((c) => normKategori(c.kategori_komponen) === 'ONGKIR' && c.nama_komponen === nama)

  if (butuhOngkirHewan || butuhOngkirDekorasi) {
    const { data: ongkirMasters } = await admin
      .from('komponen')
      .select('id,nama_komponen,kategori,coa_id')
      .eq('is_active', true)
    const tambahOngkir = async (nama: string, qty: number) => {
      const master = (ongkirMasters ?? []).find(
        (m) => normKategori(m.kategori as string | null) === 'ONGKIR' && m.nama_komponen === nama,
      )
      if (!master) {
        warnings.push(`Komponen ${nama} belum ada — ongkir tidak ditambahkan`)
        return
      }
      const { data: ongkirPrice } = idLokasi
        ? await admin
            .from('hpp_components_price')
            .select('hpp_components_id,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
            .eq('id_lokasi', idLokasi)
            .eq('hpp_components_id', master.id)
        : { data: [] as HppPriceRow[] }
      const harga = pilihHargaJualUnit(ongkirPrice as HppPriceRow[] | null, master.id, tanggal)
      if (!harga) {
        warnings.push(`Harga jual ${master.nama_komponen} belum diset untuk cabang ini`)
        return
      }
      ongkirLines.push({
        nama_komponen: master.nama_komponen,
        kategori_komponen: 'ONGKIR',
        coa_id: (master as { coa_id?: string | null }).coa_id ?? null,
        qty,
        harga_satuan: harga,
        hpp_satuan: pilihHargaHpp(ongkirPrice as HppPriceRow[] | null, master.id, tanggal),
        hpp_components_id: master.id,
      })
    }
    if (butuhOngkirHewan && !sudahAdaOngkir('Ongkir')) await tambahOngkir('Ongkir', 1)
    if (butuhOngkirDekorasi && kelebihanDekorasi != null && !sudahAdaOngkir('Ongkir Dekorasi')) {
      await tambahOngkir('Ongkir Dekorasi', kelebihanDekorasi)
    }
  }

  const { data: olahan } = await admin
    .from('olahan')
    .select('id_olahan,nama_olahan,kategori')
    .in('id_olahan', [input.olahan_daging, input.olahan_jeroan])
    .eq('is_active', true)
  const olahanDaging = olahan?.find((o) => o.id_olahan === input.olahan_daging && o.kategori === 'OLAHAN_DAGING')
  const olahanJeroan = olahan?.find((o) => o.id_olahan === input.olahan_jeroan && o.kategori === 'OLAHAN_TULANG_JEROAN')
  if (!olahanDaging || !olahanJeroan) return bad('Olahan tidak valid (daging + tulang/jeroan)')

  const additionalUpgradeRows: RincianOk['additionalUpgradeRows'] = []
  for (const a of input.addons) {
    if (!a?.id_paket || !Number.isInteger(a.qty) || a.qty < 1) return bad('Qty add-on minimal 1')
  }
  if (input.addons.length) {
    const addonMaster = await listAdditionalUpgrade(admin, false)
    for (const a of input.addons) {
      const p = addonMaster.find((x) => x.id === a.id_paket)
      if (!p || (!p.is_active && !allowedAddonIds?.has(p.id))) return bad('Add-on tidak valid')
      additionalUpgradeRows.push({ id: p.id, nama_produk: p.nama_produk, harga_jual: p.harga_jual, hpp: p.hpp, qty: a.qty })
    }
  }

  // (olahan_item, qty_per_porsi × porsi × qty). Resep paket: basis item (inventory.basis)
  // PORSI = porsi efektif x qty pesanan, ANAK = jumlah anak closing, PAKET = qty pesanan.
  const bomNeed = new Map<string, number>()
  const porsiEfektif = modeCustom ? porsiCustom : (Number(paketRow.porsi) || 1)
  let anakCount = 0
  if (input.closing_id != null) {
    const { count } = await admin
      .from('anak')
      .select('id', { count: 'exact', head: true })
      .eq('closing_id', input.closing_id)
    anakCount = count ?? 0
  }
  const { data: resep } = await admin
    .from('paket_items')
    .select('id_paket,sku,inventory(basis)')
    .in('id_paket', [input.paket_id, ...input.addons.map((a) => a.id_paket)])
  // Guard anti lolos sunyi: paket utama wajib punya resep (add-on tanpa resep tetap lolos).
  if (!(resep ?? []).some((r) => r.id_paket === input.paket_id)) {
    return bad('Paket belum punya resep — isi di menu Resep dulu')
  }
  const qtyBaris = new Map<string, number>([[input.paket_id, input.qty]])
  for (const a of input.addons) qtyBaris.set(a.id_paket, (qtyBaris.get(a.id_paket) ?? 0) + a.qty)
  for (const r of resep ?? []) {
    const inv = Array.isArray(r.inventory) ? r.inventory[0] : r.inventory
    const basis = (inv as { basis?: string } | null)?.basis === 'ANAK'
      ? 'ANAK'
      : (inv as { basis?: string } | null)?.basis === 'PAKET'
        ? 'PAKET'
        : 'PORSI'
    const qBaris = qtyBaris.get(r.id_paket) ?? 0
    const q = basis === 'ANAK' ? anakCount : basis === 'PAKET' ? qBaris : porsiEfektif * qBaris
    if (q) bomNeed.set(r.sku, (bomNeed.get(r.sku) ?? 0) + q)
  }
  const { data: bumbu } = await admin
    .from('olahan_item')
    .select('sku,qty_per_porsi')
    .in('id_olahan', [input.olahan_daging, input.olahan_jeroan])
  for (const o of bumbu ?? []) {
    const q = Number(o.qty_per_porsi) * porsiEfektif * input.qty
    if (q) bomNeed.set(o.sku, (bomNeed.get(o.sku) ?? 0) + q)
  }

  const bomSkus = [...bomNeed.keys()]
  const paketBomRows: RincianOk['paketBomRows'] = []
  if (bomSkus.length && idLokasi) {
    const [{ data: bomMaster }, { data: bomStock }] = await Promise.all([
      admin.from('inventory').select('sku,nama_barang').in('sku', bomSkus),
      admin.from('stock_lokasi').select('sku,stock,hpp_average').eq('id_lokasi', idLokasi).in('sku', bomSkus),
    ])
    for (const [sku, need] of bomNeed) {
      const m = bomMaster?.find((x) => x.sku === sku)
      const st = bomStock?.find((x) => x.sku === sku)
      const kurang = need - (oldHeld?.get(sku) ?? 0)
      if (checkStock && (!st || Number(st.stock) < kurang)) {
        return bad(`Stok kurang: ${m?.nama_barang ?? sku} (sisa ${Number(st?.stock) || 0}, butuh ${need})`)
      }
      paketBomRows.push({ sku, qty: need, hpp: Number(st?.hpp_average) || 0 })
    }
  } else {
    for (const [sku, need] of bomNeed) paketBomRows.push({ sku, qty: need, hpp: 0 })
  }

  const total = Number(paketMaster.harga) * input.qty + additionalUpgradeRows.reduce((s, a) => s + a.harga_jual * a.qty, 0)
  const inventoryRows: RincianOk['inventoryRows'] = []
  const invIn = Array.isArray(input.inventory) ? input.inventory : []
  if (invIn.length) {
    const skus = [...new Set(invIn.map((v) => v?.sku).filter(Boolean))]
    const [{ data: invMaster }, { data: invStock }] = await Promise.all([
      admin.from('inventory').select('sku,nama_barang').in('sku', skus),
      idLokasi
        ? admin.from('stock_lokasi').select('sku,stock,hpp_average').eq('id_lokasi', idLokasi).in('sku', skus)
        : Promise.resolve({ data: [] as { sku: string; stock: number; hpp_average: number | null }[] }),
    ])
    for (const v of invIn) {
      if (!v?.sku || !Number.isInteger(v.qty) || v.qty < 1) return bad('Qty item inventory minimal 1')
      if (!(v.harga >= 0)) return bad('Harga item inventory tidak valid')
      const m = invMaster?.find((x) => x.sku === v.sku)
      if (!m) return bad(`Item tidak ditemukan: ${v.sku}`)
      const st = (invStock as { sku: string; stock: number; hpp_average: number | null }[] | null)?.find(
        (x) => x.sku === v.sku,
      )
      if (idLokasi && checkStock) {
        const kurang = v.qty - (oldHeld?.get(v.sku) ?? 0)
        if (!st || Number(st.stock) < kurang) return bad(`Stok kurang: ${m.nama_barang} (sisa ${Number(st?.stock) || 0})`)
      }
      // HPP dari rata-rata stok lokasi tujuan; harga jual tetap input manual.
      inventoryRows.push({
        sku: v.sku,
        nama_barang: m.nama_barang,
        qty: v.qty,
        harga: Number(v.harga),
        hpp: Number(st?.hpp_average) || 0,
      })
    }
  }

  const grand =
    total +
    inventoryRows.reduce((s, v) => s + v.harga * v.qty, 0) +
    ongkirLines.reduce((s, l) => s + l.harga_satuan * l.qty, 0)
  if (input.diskon > grand) return bad('Diskon melebihi total')

  return {
    ok: true,
    r: { paketMaster, olahanDaging, olahanJeroan, additionalUpgradeRows, inventoryRows, paketBomRows, paketComponents, ongkirLines, harga_final: grand - input.diskon, warnings },
  }
}