import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { TIPE_BAYAR, METODE_PEMBAYARAN } from './status'
import { listAdditionalUpgrade } from './addons'
import { adalahOngkirHewan, hargaOngkirHewan, hitungHargaJualKomponen, jarakKenaOngkir, jenisHewanTampilan, jenisKambingEfektif, kategoriBisnisKomponen, kategoriHargaPerUnit, kmKelebihanDekorasi, normKategori, pilihHargaHpp, pilihHargaHppKomponen, pilihHargaJualUnit, tanggalAcuan, type HppPriceRow } from '../hpp-types'
import { mapHargaPaket } from '../harga-paket'
import type { HargaJualGridRow } from '../hpp-types'
import type { AddonSnapshot, LineComponent, RincianIn, RincianOk } from './types'
import { terapkanPilihan, type KomposisiRow } from './pilihan'

// Validasi dari DB + hitung total di server. Satu sumber hitung untuk create & edit.
export async function resolveRincian(
  admin: SupabaseClient,
  input: RincianIn,
  idLokasi?: string,
  checkStock = true,
  // v_stok_tersedia sudah mengurangi cadangan order belum rilis, termasuk order
  // yang sedang diedit. oldHeld menambahkan cadangan sendiri agar validasi hanya
  // memeriksa selisih perubahan.
  oldHeld?: Map<string, number>,
  // Snapshot add-on lama: tetap boleh dipertahankan saat edit walau master
  // sudah dinonaktifkan atau dihapus permanen.
  addonSnapshot?: Map<string, AddonSnapshot>,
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
  const ongkirHewanManual = input.ongkir_nominal_hewan ?? null
  if (jarakHewan != null && (!Number.isFinite(jarakHewan) || jarakHewan < 0)) return bad('Jarak kirim hewan tidak valid')
  if (jarakDekorasi != null && (!Number.isFinite(jarakDekorasi) || jarakDekorasi < 0)) return bad('Jarak kirim dekorasi tidak valid')
  if (ongkirHewanManual != null && (!Number.isFinite(ongkirHewanManual) || ongkirHewanManual < 0)) {
    return bad('Nominal ongkir hewan tidak valid')
  }

  // Custom: daftar komponen eksplisit menggantikan komposisi paket.
  // ID sama boleh muncul lagi bila varian (jenis/tipe) berbeda.
  const komponenCustom: { hpp_components_id: string; qty: number; jenis: string; tipe: string }[] = []
  for (const k of input.komponen_custom ?? []) {
    const id = String(k?.hpp_components_id ?? '').trim()
    const jenis = String(k?.jenis ?? '').trim()
    const tipe = String(k?.tipe ?? '').trim()
    if (!id) return bad('Komponen custom tidak valid')
    if (jenis.length > 20 || tipe.length > 10) return bad('Varian komponen custom tidak valid')
    if (!Number.isInteger(k?.qty) || k.qty < 1) return bad('Qty komponen custom harus bilangan bulat ≥ 1')
    if (komponenCustom.some((x) => x.hpp_components_id === id && x.jenis === jenis && x.tipe === tipe)) {
      return bad('Komponen custom duplikat')
    }
    komponenCustom.push({ hpp_components_id: id, qty: k.qty, jenis, tipe })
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
  // 'baby boy'/'baby girl' adalah label anak, bukan jenis kambing.
  const jenisHewan = jenisKambingEfektif(paketRow.jenis, input.jenis_hewan)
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
      .select('hpp_components_id,qty,jenis,tipe')
      .eq('id_paket', input.paket_id)
    komposisiDb = (data ?? null) as KomposisiRow[] | null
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
      if (grups.length) {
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
    }
    const ids = [...new Set(komposisi.map((k) => k.hpp_components_id))]
    const [{ data: hargaKomponen }, { data: gridHarga }] = await Promise.all([
      idLokasi
        ? admin
            .from('hpp_components_price')
            .select('hpp_components_id,jenis,tipe,hpp_satuan,harga_jual,berlaku_mulai,berlaku_sampai')
            .eq('id_lokasi', idLokasi)
            .in('hpp_components_id', ids)
        : Promise.resolve({ data: [] as HppPriceRow[] }),
      idLokasi
        ? admin
            .from('harga_jual_komponen')
            .select('hpp_components_id,jenis,tipe,porsi,harga_jual,berlaku_mulai,berlaku_sampai')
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
      const kategori = m?.kategori ?? 'LAINNYA'
      // Varian per baris (custom) menimpa varian level order; terakhir fallback master.
      const jenis =
        kategori === 'HEWAN'
          ? String(k.jenis ?? '').trim() ||
            jenisHewan ||
            jenisHewanTampilan(paketRow.jenis, hargaKomponen as HppPriceRow[] | null, k.hpp_components_id)
          : ''
      const tipeBaris = String(k.tipe ?? '').trim() || tipe
      const namaTampil =
        kategori === 'HEWAN'
          ? `Hewan ${jenis} ${tipeBaris}`.trim()
          : kategori === 'MASAKAN'
            ? `Masak ${tipeBaris}`.trim()
            : (m?.nama_komponen ?? 'Komponen')
      paketComponents.push({
        nama_komponen: namaTampil,
        kategori_komponen: kategori,
        coa_id: (m as { coa_id?: string | null } | undefined)?.coa_id ?? null,
        qty: qtyPerPaket * input.qty,
        harga_satuan: 0,
        hpp_satuan: pilihHargaHppKomponen(
          hargaKomponen as HppPriceRow[] | null,
          k.hpp_components_id,
          tanggal,
          kategori,
          jenis,
          tipeBaris,
        ),
        hpp_components_id: k.hpp_components_id,
        jenis,
        tipe: tipeBaris,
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
        jenis: c.jenis ?? '',
        tipe: c.tipe || tipe,
        porsi: porsiPaket,
        hargaKomponen: hargaKomponen as HppPriceRow[] | null,
        grid,
        tanggal,
      })
      if (hasil.ok) {
        c.harga_satuan = hasil.harga_satuan
        continue
      }
      if (kategoriHargaPerUnit(kategori)) {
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

  for (const c of paketComponents) {
    const kategori = normKategori(c.kategori_komponen)
    if (['HEWAN', 'MASAKAN', 'NASIBOX'].includes(kategori) && !(c.hpp_satuan > 0)) {
      warnings.push(`HPP ${c.nama_komponen} belum tersedia untuk cabang ini`)
    }
  }

  // Ongkir: hewan = satu baris flat bila jarak > 15 km atau nominal manual diisi;
  // dekorasi = qty km kelebihan bila > 10 km dan order memuat komponen DEKORASI.
  // Custom yang sudah memilih ongkir tidak ditambah lagi.
  const ongkirLines: LineComponent[] = []
  const kelebihanDekorasi = kmKelebihanDekorasi(jarakDekorasi)
  const butuhOngkirHewan =
    jarakKenaOngkir(jarakHewan) || (ongkirHewanManual != null && ongkirHewanManual > 0)
  const butuhOngkirDekorasi =
    kelebihanDekorasi != null && paketComponents.some((c) => kategoriBisnisKomponen(c.kategori_komponen, c.nama_komponen) === 'DEKORASI')
  const sudahAdaOngkir = (nama: string) =>
    paketComponents.some(
      (c) =>
        kategoriBisnisKomponen(c.kategori_komponen, c.nama_komponen) === 'ONGKIR' &&
        (adalahOngkirHewan(nama)
          ? adalahOngkirHewan(c.nama_komponen)
          : c.nama_komponen === nama),
    )

  if (butuhOngkirHewan || butuhOngkirDekorasi) {
    const { data: ongkirMasters } = await admin
      .from('komponen')
      .select('id,nama_komponen,kategori,coa_id')
      .eq('is_active', true)
    const tambahOngkir = async (nama: string, qty: number) => {
      const master = (ongkirMasters ?? []).find(
        (m) =>
          kategoriBisnisKomponen(m.kategori as string | null, m.nama_komponen as string | null) === 'ONGKIR' &&
          (adalahOngkirHewan(nama)
            ? adalahOngkirHewan(m.nama_komponen)
            : m.nama_komponen === nama),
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
      const hargaMaster = pilihHargaJualUnit(ongkirPrice as HppPriceRow[] | null, master.id, tanggal)
      const harga = adalahOngkirHewan(nama)
        ? hargaOngkirHewan(ongkirHewanManual, jarakHewan, hargaMaster)
        : hargaMaster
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
        jenis: '',
        tipe: '',
      })
    }
    if (butuhOngkirHewan && !sudahAdaOngkir('Ongkir')) await tambahOngkir('Ongkir', 1)
    if (butuhOngkirDekorasi && kelebihanDekorasi != null && !sudahAdaOngkir('Ongkir Dekorasi')) {
      await tambahOngkir('Ongkir Dekorasi', kelebihanDekorasi)
    }
  }

  // Olahan tambahan (tumis/ayam/telur): id opsional; kelayakan per paket ditegakkan di layer pemanggil.
  const olahanTumisId = typeof input.olahan_tumis === 'string' ? input.olahan_tumis.trim() : ''
  const olahanAyamId = typeof input.olahan_ayam === 'string' ? input.olahan_ayam.trim() : ''
  const olahanTelurId = typeof input.olahan_telur === 'string' ? input.olahan_telur.trim() : ''
  const olahanIds = [input.olahan_daging, input.olahan_jeroan, olahanTumisId, olahanAyamId, olahanTelurId].filter(
    (v): v is string => Boolean(v),
  )
  const { data: olahan } = await admin
    .from('olahan')
    .select('id_olahan,nama_olahan,kategori')
    .in('id_olahan', olahanIds)
    .eq('is_active', true)
  const olahanDaging = olahan?.find((o) => o.id_olahan === input.olahan_daging && o.kategori === 'OLAHAN_DAGING')
  const olahanJeroan = olahan?.find((o) => o.id_olahan === input.olahan_jeroan && o.kategori === 'OLAHAN_TULANG_JEROAN')
  if (!olahanDaging || !olahanJeroan) return bad('Olahan tidak valid (daging + tulang/jeroan)')
  const olahanTumis = olahanTumisId
    ? olahan?.find((o) => o.id_olahan === olahanTumisId && o.kategori === 'OLAHAN_TUMIS')
    : undefined
  const olahanAyam = olahanAyamId
    ? olahan?.find((o) => o.id_olahan === olahanAyamId && o.kategori === 'OLAHAN_AYAM')
    : undefined
  const olahanTelur = olahanTelurId
    ? olahan?.find((o) => o.id_olahan === olahanTelurId && o.kategori === 'OLAHAN_TELUR')
    : undefined
  if (olahanTumisId && !olahanTumis) return bad('Olahan tumis tidak valid')
  if (olahanAyamId && !olahanAyam) return bad('Olahan ayam tidak valid')
  if (olahanTelurId && !olahanTelur) return bad('Olahan telur tidak valid')

  // Kelayakan olahan berdasarkan nama paket (uppercase, trim); server recheck, jangan percaya frontend.
  const paketNamaNorm = String((paketMaster as { nama_paket?: string }).nama_paket ?? '').trim().toUpperCase()
  const isSultana = paketNamaNorm === 'PAKET SULTANA'
  const isNgemix = paketNamaNorm === 'PAKET NGE-MIX'
  const tumisEligible = !isSultana
  // `Isi Box Nge-Mix` (grup NGEMIX) yang sudah ada menentukan OLAHAN_AYAM vs OLAHAN_TELUR.
  const { data: ngemixMembers } = await admin
    .from('komponen')
    .select('id,nama_komponen')
    .in('id', input.pilihan_komponen ?? [])
    .eq('is_active', true)
  const ngemixBoxNama =
    (ngemixMembers ?? [])
      .map((m) => String((m as { nama_komponen?: string }).nama_komponen ?? ''))
      .find((n) => /ngemix/i.test(n)) ?? ''
  const ngemixAyamSelected = /ngemix\s+ayam/i.test(ngemixBoxNama)
  const ngemixTelurSelected = /ngemix\s+telur/i.test(ngemixBoxNama)
  const ayamEligible = isSultana || (isNgemix && ngemixAyamSelected)
  const telurEligible = isNgemix && ngemixTelurSelected
  if (!tumisEligible && olahanTumisId) return bad('Olahan tumis tidak tersedia untuk paket ini')
  if (!ayamEligible && olahanAyamId) return bad('Olahan ayam tidak tersedia untuk paket ini')
  if (!telurEligible && olahanTelurId) return bad('Olahan telur tidak tersedia untuk paket ini')
  // Ngemix ayam/telur saling eksklusif (satu `Isi Box Nge-Mix`).
  if (olahanAyamId && olahanTelurId) return bad('Pilih salah satu: olahan ayam atau telur')

  const additionalUpgradeRows: RincianOk['additionalUpgradeRows'] = []
  for (const a of input.addons) {
    if (!a?.id_paket || !Number.isInteger(a.qty) || a.qty < 1) return bad('Qty add-on minimal 1')
  }
  if (input.addons.length) {
    const addonMaster = await listAdditionalUpgrade(admin, false, idLokasi)
    for (const a of input.addons) {
      const p = addonMaster.find((x) => x.id === a.id_paket)
      if (p) {
        if (!p.is_active && !addonSnapshot?.has(p.id)) return bad('Add-on tidak valid')
        additionalUpgradeRows.push({ id: p.id, nama_produk: p.nama_produk, harga_jual: p.harga_jual, hpp: p.hpp, qty: a.qty })
        continue
      }
      // Master sudah dihapus permanen: pakai snapshot baris order lama.
      const snap = addonSnapshot?.get(a.id_paket)
      if (!snap) return bad('Add-on tidak valid')
      additionalUpgradeRows.push({
        id: a.id_paket,
        nama_produk: snap.nama_produk,
        harga_jual: snap.harga_jual,
        hpp: snap.hpp,
        qty: a.qty,
      })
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
    .in('id_olahan', olahanIds)
  for (const o of bumbu ?? []) {
    const q = Number(o.qty_per_porsi) * porsiEfektif * input.qty
    if (q) bomNeed.set(o.sku, (bomNeed.get(o.sku) ?? 0) + q)
  }

  const bomSkus = [...bomNeed.keys()]
  const paketBomRows: RincianOk['paketBomRows'] = []
  if (bomSkus.length && idLokasi) {
    const [{ data: bomMaster }, { data: bomStock }] = await Promise.all([
      admin.from('inventory').select('sku,nama_barang').in('sku', bomSkus),
      admin.from('v_stok_tersedia').select('sku,stock_tersedia,hpp_average').eq('id_lokasi', idLokasi).in('sku', bomSkus),
    ])
    for (const [sku, need] of bomNeed) {
      const m = bomMaster?.find((x) => x.sku === sku)
      const st = bomStock?.find((x) => x.sku === sku)
      const kurang = need - (oldHeld?.get(sku) ?? 0)
      if (checkStock && (!st || Number(st.stock_tersedia) < kurang)) {
        return bad(`Stok kurang: ${m?.nama_barang ?? sku} (sisa ${Number(st?.stock_tersedia) || 0}, butuh ${need})`)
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
        ? admin.from('v_stok_tersedia').select('sku,stock_tersedia,hpp_average').eq('id_lokasi', idLokasi).in('sku', skus)
        : Promise.resolve({ data: [] as { sku: string; stock_tersedia: number; hpp_average: number | null }[] }),
    ])
    for (const v of invIn) {
      if (!v?.sku || !Number.isInteger(v.qty) || v.qty < 1) return bad('Qty item inventory minimal 1')
      if (!(v.harga >= 0)) return bad('Harga item inventory tidak valid')
      const m = invMaster?.find((x) => x.sku === v.sku)
      if (!m) return bad(`Item tidak ditemukan: ${v.sku}`)
      const st = (invStock as { sku: string; stock_tersedia: number; hpp_average: number | null }[] | null)?.find(
        (x) => x.sku === v.sku,
      )
      if (idLokasi && checkStock) {
        const kurang = v.qty - (oldHeld?.get(v.sku) ?? 0)
        if (!st || Number(st.stock_tersedia) < kurang) return bad(`Stok kurang: ${m.nama_barang} (sisa ${Number(st?.stock_tersedia) || 0})`)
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
    r: {
      paketMaster,
      olahanDaging,
      olahanJeroan,
      ...(olahanTumis ? { olahanTumis } : {}),
      ...(olahanAyam ? { olahanAyam } : {}),
      ...(olahanTelur ? { olahanTelur } : {}),
      additionalUpgradeRows,
      inventoryRows,
      paketBomRows,
      paketComponents,
      ongkirLines,
      harga_final: grand - input.diskon,
      warnings,
    },
  }
}
