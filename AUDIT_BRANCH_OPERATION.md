# Audit Branch Operation — DDL & Mapping CSV

Tujuan: menyiapkan laporan finance Branch Operation dari transaksi sistem baru. CSV `BK Penjualan...Sep 2026` hanya rujukan susunan kolom, **bukan** sumber import. Baris `Kategori Transaksi = Qurban` diabaikan (PRD fokus Akikah).

## 0. Hasil audit aktual (6 Nov 2026)

Sumber: Query A–F + OpenAPI PostgREST.

**Skema yang sudah tersedia**
- `order_line_components`: `id`, `id_baris` (FK `order_lines`), `nama_komponen`, `kategori_komponen`, `coa_id` (FK `coa.kode_coa`), `qty`, `harga_satuan`, `hpp_satuan`, `hpp_components_id` (FK `hpp_components`).
- `order_items.id_komponen` sudah ada + FK ke `order_line_components.id`.
- `hpp_components` = master komponen (tanpa harga). Harga ada di `hpp_components_price` (`hpp_components_id`, `id_lokasi`, `hpp_satuan`, `berlaku_mulai`, `berlaku_sampai`).
- `paket_hpp_componets` (**salah ketik**, seharusnya `paket_hpp_components`): `id_paket`, `hpp_components_id`, `qty`.
- `sic_mappings`: `sumber_informasi` unik → `kategori_sic`.
- `pengeluaran_operasional_cabang`: `id_expense`, `id_lokasi`, `coa_id`, `amount`, `description`, `tanggal_pengeluaran`, `created_by`.
- `pembayaran.nama_bank` ada (tidak terlihat di output Query A yang terpotong).

**Kondisi data**
- `orders`, `order_lines`, `order_items`, `pembayaran` = **0 baris**. `closing` = 1 baris tanpa order (orphan).
- `order_line_components` = 0; `paket_hpp_componets` = 0; `sic_mappings` = 0; `pengeluaran_operasional_cabang` = 0.
- `coa` = 8 baris (4001/4002 pendapatan; 5001–5006 beban).
- `hpp_components` = 22; `hpp_components_price` = 22 (banyak nilai placeholder 1.200.000, perlu validasi).
- `lokasi` = 2 (PUSAT, BDG-RAYA); CSV punya 9 cabang.
- `harga_paket` = 71 (harga per lokasi); `paket.jumlah_hewan` masih NULL semua.

**Gap yang mengunci laporan**
1. Aplikasi belum menulis `order_line_components` sama sekali → alokasi COA/pendapatan/HPP komponen kosong.
2. `order_items.id_komponen` belum pernah diisi → relasi inventory ke komponen kosong.
3. Nama tabel `paket_hpp_componets` typo dan isinya kosong.
4. `sic_mappings` kosong; CSV membutuhkan 9 mapping.
5. Master cabang belum lengkap (9 cabang CSV).
6. `coa` belum mewakili 10 kategori revenue CSV; perlu mapping atau seed kode tambahan.
7. Transaksi kosong + 1 closing orphan → laporan belum bisa diuji.
8. Index laporan belum ada (`order_lines.order_id`, `order_items.order_id/id_baris`, `order_line_components.id_baris`, `orders(id_lokasi,tanggal_transaksi)`).
9. `orders.varian` default DB `Aqiqah`, kode insert `aqiqah` → perlu normalisasi.
10. `orders.harga_final` int4 (risiko overflow; non-blocker laporan).

**Keputusan yang sudah dikunci (6 Nov 2026)**
- Revenue per line: COA `4001` untuk paket, `4002` untuk add-on; label kategori CSV disimpan di `order_line_components.kategori_komponen`.
- Harga jual paket: gunakan `harga_paket` per `id_lokasi`; fallback `paket.harga` bila belum ada baris.
- Nama Closer: `auth.users.user_metadata` (display name); Jabatan tidak wajib tampil.
- Closing orphan: hapus (data uji), bukan dibuatkan order.

## 1. Checklist audit (sebelum ubah kode/SQL)

- [x] Jalankan Query A: daftar kolom + tipe + nullable semua tabel Branch Operation.
- [x] Jalankan Query B: semua constraint (PK/FK/UNIQUE/CHECK) dan pastikan FK mengarah ke tabel yang benar.
- [x] Jalankan Query C: index yang sudah ada; cek kebutuhan `(id_lokasi, tanggal_transaksi, status)` dan line-level.
- [x] Jalankan Query D: jumlah baris tiap tabel; pastikan tabel transaksi tidak kosong/tercampur data uji.
- [x] Jalankan Query E: cakupan NULL pada kolom kunci (`orders.id_lokasi`, `closer_id`, `diskon`, `harga_final`, `order_items.hpp_snapshot`, `order_lines.hpp_satuan`).
- [x] Jalankan Query F: nilai unik master (`lokasi`, `coa`, `sic_mappings`, `hpp_components`); bandingkan dengan nilai CSV.
- [x] Konfirmasi grain tabel `order_line_components`: per order line/komponen; sudah ada kolom penghubung COA/HPP.
- [x] Konfirmasi `order_items.id_komponen` sudah ada + FK; index belum ada.
- [ ] Konfirmasi sumber nama `Closer` dan `Jabatan` (auth.users / public.users / user_metadata).
- [ ] Konfirmasi apakah `orders.varian` (kategori transaksi) benar-benar terisi untuk data baru.
- [ ] Konfirmasi apakah `Diskon` disimpan order-level (`orders.diskon`) atau perlu alokasi per line.

## 2. DDL audit queries (jalankan di Supabase SQL Editor)

### Query A — kolom & tipe
```sql
select table_name, ordinal_position, column_name, data_type,
       udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'orders','order_lines','order_items','order_olahan','closing','pembayaran',
    'coa','order_line_components','sic_mappings','hpp_components',
    'paket_hpp_components','pengeluaran_operasional_cabang','lokasi','users'
  )
order by table_name, ordinal_position;
```

### Query B — constraint & FK
```sql
select tc.table_name, tc.constraint_type, tc.constraint_name,
       kcu.column_name,
       ccu.table_name as foreign_table, ccu.column_name as foreign_column
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on kcu.constraint_name = tc.constraint_name
 and kcu.table_schema = tc.table_schema
left join information_schema.constraint_column_usage ccu
  on ccu.constraint_name = tc.constraint_name
 and ccu.table_schema = tc.table_schema
where tc.table_schema = 'public'
  and tc.table_name in (
    'orders','order_lines','order_items','order_olahan','closing','pembayaran',
    'coa','order_line_components','sic_mappings','hpp_components',
    'paket_hpp_components','pengeluaran_operasional_cabang'
  )
order by tc.table_name, tc.constraint_type, tc.constraint_name;
```

### Query C — index
```sql
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'orders','order_lines','order_items','pembayaran',
    'coa','order_line_components','sic_mappings','hpp_components',
    'paket_hpp_components','pengeluaran_operasional_cabang'
  )
order by tablename, indexname;
```

### Query D — jumlah baris
```sql
select 'orders' as tabel, count(*) from public.orders
union all select 'order_lines', count(*) from public.order_lines
union all select 'order_items', count(*) from public.order_items
union all select 'closing', count(*) from public.closing
union all select 'pembayaran', count(*) from public.pembayaran
union all select 'coa', count(*) from public.coa
union all select 'order_line_components', count(*) from public.order_line_components
union all select 'sic_mappings', count(*) from public.sic_mappings
union all select 'hpp_components', count(*) from public.hpp_components
union all select 'paket_hpp_components', count(*) from public.paket_hpp_components
union all select 'pengeluaran_operasional_cabang', count(*) from public.pengeluaran_operasional_cabang;
```

### Query E — NULL pada kolom kunci
```sql
select
  count(*) as total,
  count(*) filter (where id_lokasi is null) as tanpa_lokasi,
  count(*) filter (where closer_id is null) as tanpa_closer,
  count(*) filter (where harga_final is null) as tanpa_harga_final,
  count(*) filter (where tanggal_transaksi is null) as tanpa_tgl_transaksi,
  count(*) filter (where waktu_kirim is null) as tanpa_tgl_kirim
from public.orders;
```
```sql
select
  count(*) as total_items,
  count(*) filter (where hpp_snapshot is null) as hpp_null,
  count(*) filter (where qty is null) as qty_null
from public.order_items;
```
```sql
select
  count(*) as total_lines,
  count(*) filter (where harga_satuan is null) as harga_null,
  count(*) filter (where hpp_satuan is null) as hpp_satuan_null
from public.order_lines;
```

### Query F — master values vs CSV
```sql
select id_lokasi, nama, jenis, is_active from public.lokasi order by id_lokasi;
select * from public.coa order by 1;
select * from public.sic_mappings order by 1;
select * from public.hpp_components order by 1;
```

## 3. Mapping kolom CSV → sumber DB

Grain CSV = **satu baris per produk/line**, bukan per order. Kolom order-level berulang di banyak baris.

| # | Kolom CSV | Sumber DB | Status | Catatan / aksi |
|---|-----------|-----------|--------|----------------|
| 1 | ID Order | `orders.id_pesanan` | Ada | DB memakai UUID; CSV memakai ID numerik legacy. Tidak ada kolom `external_order_id`. |
| 2 | Cabang | `orders.id_lokasi` → `lokasi.nama` | Ada | Master `lokasi` baru berisi PUSAT/BDG-RAYA; CSV punya 9 cabang → lengkapi master. |
| 3 | Closer | `orders.closer_id` → `auth.users` | Parsial | `public.users` tidak menyimpan nama; perlu sumber nama (auth/user_metadata) atau kolom baru. |
| 4 | Jabatan | belum ada | **Gap** | Tidak ada kolom jabatan; perlu master/pemetaan user→jabatan bila wajib tampil. |
| 5 | Customer | `orders.nama_customer` | Ada | Snapshot di order. |
| 6 | Telpon | `orders.no_hp` | Ada | Format CSV bercampur; normalisasi bila ditampilkan. |
| 7 | Kategori Transaksi | `orders.varian` | Perlu audit | Kode menulis `varian='aqiqah'`; pastikan kolom ada & konsisten. Qurban diabaikan. |
| 8 | Tanggal Input | `orders.created_at` | Ada | Konversi ke WIB saat tampil. |
| 9 | Tanggal Transaksi | `orders.tanggal_transaksi` | Ada | — |
| 10 | Tanggal Kirim | `orders.waktu_kirim` | Ada | — |
| 11 | Nama Produk | `order_lines.nama_item` | Ada | — |
| 12 | COA | `order_line_components.coa_id` → `coa.kode_coa` | **Gap kode** | Relasi sudah ada; aplikasi belum menulis `order_line_components`. |
| 13 | Produk Kategori | `order_lines.kategori` / `jenis_baris` | Parsial | Nilai DB: `PAKET`, `Additional & Upgrade`; CSV: `Rumah Aqiqah`, `Food`, `Rumah Qurban`. Butuh pemetaan. |
| 14 | Diskon | `orders.diskon` | Ada | Order-level; CSV mengulang per line. Jangan jumlahkan per baris. |
| 15 | Nominal Total | `orders.harga_final` | Ada | Order-level. |
| 16 | Nominal Bayar | `v_status_pembayaran_order.total_terbayar` | Ada | Sumber hitung tunggal. |
| 17 | Jenis Pembayaran | `orders.tipe_pembayaran` | Ada | Nilai DB: `TUNAI`/`CICILAN`. |
| 18 | Status Pembayaran | `v_status_pembayaran_order.status_bayar` | Ada | — |
| 19 | Tipe Pembayaran | `orders.metode_pembayaran` + `pembayaran.nama_bank`/`bank_tujuan` | Ada | CSV berisi bank konkret (BCA/BNI/…); ambil dari baris pembayaran. |
| 20 | SIC | `closing.sumber_informasi` | Ada | Join `orders.closing_id → closing.id`. |
| 21 | Kategori SIC | `sic_mappings.kategori_sic` | **Gap data** | Tabel ada, **0 baris**; seed 9 mapping dari CSV. |
| 22 | Harga Produk | `order_lines.harga_satuan` | Ada | — |
| 23 | Qty | `order_lines.qty` | Ada | — |
| 24 | Total Transaksi | `order_lines.harga_satuan * qty` | Derivasi | Tidak ada kolom total tersimpan; hitung saat query. |
| 25 | HPP | `order_items.hpp_snapshot` + `order_line_components.hpp_satuan` | **Gap kode** | Schema ada; aplikasi belum menulis komponen/HPP snapshot. |
| 26 | Total HPP | derivasi | **Gap kode** | `Σ(qty × hpp_snapshot)` + HPP tambahan `order_line_components`; cegah double counting. |

## 4. Gap prioritas sebelum implementasi laporan

1. **Tulis snapshot komponen saat order dibuat/diubah** — `order_line_components` + `order_items.id_komponen` (paling kritis).
2. **Perbaiki nama tabel** `paket_hpp_componets` → `paket_hpp_components` (rename, tabel kosong).
3. **Seed master**: 9 cabang CSV, 9 mapping `sic_mappings`, mapping COA revenue, validasi `hpp_components_price` (banyak placeholder 1.200.000), isi `paket_hpp_components`.
4. **Harga per cabang**: putuskan dan pakai `harga_paket` (71 baris per lokasi) vs `paket.harga` di `resolve.ts`.
5. **Index laporan**: `order_lines(order_id)`, `order_items(order_id)`, `order_items(id_baris)`, `order_line_components(id_baris)`, `orders(id_lokasi,tanggal_transaksi)`.
6. **Bersihkan/isi closing orphan** (`closing` 1 baris tanpa order) dan uji 1 transaksi end-to-end sebelum laporan.
7. **Nama & jabatan closer** belum tersedia penuh di DB.
8. **Grain report** harus diputuskan: header order atau line produk (CSV line-level, banyak kolom order-level berulang).

## 5. File yang perlu diubah setelah audit

- `lib/orders/types.ts` — tipe komponen revenue/HPP per line.
- `lib/orders/resolve.ts` — hitung komponen paket dari `paket_hpp_components` × `hpp_components_price` per `id_lokasi`/tanggal; putuskan sumber harga.
- `lib/orders/persist.ts` — insert `order_line_components` dan set `order_items.id_komponen`.
- `lib/orders/update.ts` — ganti komponen lama saat edit rincian.
- `lib/orders/create.ts` — teruskan data komponen/hasil resolve.
- SQL migrasi baru — rename tabel typo, index, seed master, view laporan.
- `app/api/branch-operation/route.ts` — API laporan (baru).
- Halaman UI Branch Operation — tabel/filter/ringkasan (baru).
- `lib/auth/access.ts` — akses role finance/branch_manager/branch_operation.
- `AUDIT_BRANCH_OPERATION.md` — update hasil audit aktual.
