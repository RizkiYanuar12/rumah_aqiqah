# UAT RAMS

Status: **lolos semua** (UAT 16 Des 2026). Disusun 15 Des 2026; diperbarui 21 Des 2026.
Ditandai juga di `progress.md` §19/§20.

## Prasyarat

- Login CSO cabang **BDG-RAYA**.
- Grid harga jual + HPP terisi & berlaku hari ini untuk: HEWAN (Betina/Jantan A–E), MASAKAN A–E, NASIBOX, DEKORASI, ONGKIR.

## A. Dialog custom & simpan order

1. [x] `/closing/tambah` → PAKET AQIQAH PRASMANAN **Tipe C** (jenis NULL) → Custom: HEWAN tidak "harga jual belum diset"; Jenis default `Betina`.
2. [x] Ganti Jenis `Betina → Jantan` → hanya baris HEWAN berubah; baris MASAK tidak tertukar.
3. [x] Ubah Tipe baris HEWAN `A → B` → harga menyesuaikan grid; dua baris HEWAN A & B punya harga berbeda.
4. [x] Tambah Masak A + Masak B → dua baris MASAK dengan harga 250.000 / 260.000.
5. [x] Tambah Nasi Box → **tanpa** select Tipe; harga 16.500/porsi; qty mengikuti porsi.
6. [x] Pilih varian yang sudah ada → opsi "(dipilih)"/pesan "Varian ini sudah dipilih"; tidak ada baris ganda.
7. [x] Ubah varian ke kombinasi yang sudah dipakai → ditolak dengan petunjuk; tidak ada baris hilang.
8. [x] DevTools Console bersih: tidak ada "Encountered two children with the same key".
9.  [x] Hitungan "N dipilih" sama dengan jumlah baris yang tampil.
10. [x] "Pakai custom" → ringkasan komponen/porsi/total benar.
11. [x] Simpan order → `order_line_components` berisi 2 HEWAN (jenis/tipe beda), 2 MASAKAN, 1 NASIBOX; `hpp_satuan` tiap baris sesuai varian.
12. [x] Order non-custom paket sama → harga paket normal, tanpa error "Semua komponen harus punya harga jual aktif".

## B. Edit order & Bayar-H1

13. [x] `/orders/[id]/ubah` order hasil A → varian A/B ter-prefill terpisah; ubah qty satu baris → simpan → baris lain tetap.
14. [x] Edit Bayar-H1 (metode/diskon/jarak) → komposisi & varian tidak berubah; total ≥ terbayar; simpan sukses.
15. [x] Order BATAL / stok sudah dilepas → read-only sesuai aturan.

## C. Resep paket

16. [x] `/resep/[idPaket]` PAKET AQIQAH PRASMANAN Tipe C → HEWAN HPP **925.000** (Betina C), bukan "Belum diset"; warning kuning hilang.
17. [x] "Total HPP / paket" = Σ(qty × HPP) semua baris, **bukan Rp0**.
18. [x] Tambah HEWAN Betina A + Betina B → dua baris, HPP beda, tidak ditolak unique.
19. [x] Tambah MASAK A + B → dua baris, subtext "Masak A"/"Masak B", HPP 250.000/260.000.
20. [x] Ubah qty satu baris → Simpan → hanya baris itu berubah.
21. [x] Hapus satu baris varian → varian lain tetap.
22. [x] Paket dengan `paket.jenis='baby boy'` → HPP HEWAN muncul (fallback Betina).
23. [x] `/resep/harga-jual`: set HPP/harga jual HEWAN Betina A & B dan MASAKAN A & B → tersimpan dan tampil di grid.

## D. PO

24. [x] PO Hewan dari order A+B → dua item, HPP sesuai varian (bukan tipe paket yang sama).
25. [x] PO Masak dari order Masak A+B → dua item, HPP 250.000/260.000.
26. [x] Simpan lalu buka ulang PO → harga tetap; ubah status PAID → expense tercatat sekali per baris PO.

## E. Regresi

27. [x] Order normal (satu HEWAN) tetap: total = harga_paket, alokasi komponen tidak dobel.
28. [x] `/laporan-penjualan` tidak dobel hitung dua baris HEWAN (COA sama); total konsisten.

## Verifikasi DB (setelah A11)

```sql
select nama_komponen, kategori_komponen, jenis, tipe, qty, harga_satuan, hpp_satuan
from public.order_line_components
where id_baris in (select id_baris from public.order_lines where order_id = <ID>)
order by kategori_komponen, nama_komponen;
```

## Prioritas bila waktu terbatas

A1, A2, A8, A9, C16, C17 (langsung menyasar bug yang dilaporkan), lalu C18–C19, D24–D25.

---

# UAT 18 Des 2026 — Add-on per cabang & hapus order berbayar

Status: **belum dijalankan**.

## Prasyarat

- Migrasi sudah dijalankan & diverifikasi: `migrasi_addon_crud.sql`, `migrasi_addon_hapus_permanen.sql`, `migrasi_hapus_order_lunas.sql` (RPC `hapus_order_batch(bigint[], boolean)` berisi guard `PERLU_KONFIRMASI_LUNAS`).
- Login CSO/BM cabang **BDG-RAYA**; siapkan akun cabang lain (mis. **BOGOR**) untuk uji isolasi.
- Data uji: order LUNAS dengan stok belum dilepas (mis. #35/#38), satu order belum bayar, satu order `SELESAI`, satu order yang `stok_dilepas_at` sudah terisi.

## A. Menu & akses

1. [ SUKSES ] Menu "Add-on & Upgrade" tampil di grup Pengadaan & Dapur untuk CSO/BM; tidak tampil untuk SEO/inventory/finance.
2. [ SUKSES ] `/resep/addon` di BDG-RAYA menampilkan 8 add-on.
3. [ SUKSES ] Login BOGOR → daftar kosong (add-on BDG-RAYA tidak bocor); add-on baru BOGOR tidak muncul di BDG-RAYA.

## B. CRUD add-on

4. [ SUKSES ] Tambah add-on (nama, harga jual, HPP, deskripsi) → muncul di tabel; DB: `lokasi` = cabang sesi.
5. [ SUKSES ] Edit nama/harga/HPP/deskripsi → tersimpan; `updated_at` berubah.
6. [ SUKSES ] Tidak ada lagi tombol Nonaktifkan/Aktifkan; baris aktif hanya **Edit · Arsipkan · Hapus**.
7. [ SUKSES ] Harga kosong/negatif ditolak.
8. [ SUKSES ] Nama duplikat di cabang yang sama → ditolak "sudah ada di cabang".

## C. Arsip & pulihkan

9. [ SUKSES ] Arsipkan → hilang dari daftar default, tampil lewat segmen "Arsip" atau checkbox "Tampilkan arsip"; Pulihkan mengembalikan.
10. [ SUKSES ] Add-on arsip tidak muncul di form closing.
11. [ SUKSES ] Pulihkan saat ada baris aktif bernama sama → ditolak dengan pesan jelas.

## D. Nama yang sudah diarsipkan

12. [ SUKSES ] Tambah nama yang sama dengan arsip → ditolak; panel "sudah ada di arsip" + tombol Pulihkan muncul.
13. [ SUKSES ] Klik Pulihkan dari panel → arsip aktif kembali, tidak ada duplikat.
14. [ SUKSES ] Hint di bawah input nama muncul saat mengetik nama arsip.
15. [ SUKSES ] Rename add-on aktif ke nama arsip → ditolak.

## E. Hapus permanen & histori

16. [ SUKSES  ] Add-on baru tanpa order → Hapus → baris master hilang dari DB dan dari filter arsip.
17. [ SUKSES ] Hapus "Buah" (dipakai order #35/#36/#39) → master hilang dari `additional_upgrade`, tetapi `order_lines` order lama tetap berisi `additional_upgrade_id` yang sama (tidak null), `nama_item='Buah'`, `harga_satuan=4000`.
18. [ SUKSES ] Buka `/orders/39/ubah` → "Buah" & "Mix Ayam & Telur" tetap tampil; simpan perubahan (metode/diskon/jadwal) sukses, bukan "Add-on tidak valid".
19. [ SUKSES ] PO Lainnya order tersebut tidak error (fallback HPP 0 tidak membuat crash).
20. [ SUKSES ] `/laporan-penjualan` tetap menghitung baris order lama tanpa error.

## F. Hapus order berbayar

21. [ SUKSES ] Order #35/#38 (LUNAS, stok belum dilepas) → checkbox hapus aktif; dialog menampilkan warning khusus + input ketik `HAPUS`; tombol nonaktif sampai diketik.
22. [ SUKSES ] Konfirmasi → order & `pembayaran` hilang; order lenyap dari daftar, `/laporan-penjualan`, dan arus kas.
23. [ SUKSES ] Batal/tutup dialog → tidak ada perubahan.
24. [ SUKSES ] Order belum bayar → alur lama (tanpa ketik `HAPUS`) tetap bisa dihapus.
25. [ SUKSES ] Order `SELESAI` → checkbox disabled / API 409.
26. [  ] Order dengan `stok_dilepas_at` terisi → ditolak 409.
27. [ ] Order berbayar dengan VA `PENDING` yang gagal dibatalkan → 409 pesan VA, tidak terhapus.
28. [ ] Panggil API langsung tanpa `konfirmasi_bayar` untuk order berbayar → 409 `PERLU_KONFIRMASI_LUNAS`, tidak terhapus.

## G. Tampilan & filter (redesign)

29. [ ] Kartu statistik benar: **Total Add-on Aktif** = baris aktif non-arsip, **HPP Belum Diisi** = baris aktif dengan HPP 0, **Arsip** = baris dengan `deleted_at`.
30. [ ] HPP 0 tampil badge amber "Belum diset · Rp 0"; HPP > 0 tampil nominal.
31. [ ] Pencarian memfilter nama dan deskripsi (case-insensitive); dikosongkan → semua tampil.
32. [ ] Segmen Semua/Aktif/Arsip memfilter sesuai status; segmen "Arsip" tetap menampilkan arsip walau checkbox mati.
33. [ ] Checkbox "Tampilkan arsip" hanya memengaruhi segmen "Semua"; angka di label = jumlah arsip.
34. [ ] Empty state sesuai konteks: tanpa data, pencarian tidak cocok, atau arsip kosong.
35. [ ] Layout mengikuti mockup pada lebar desktop (1366px & 1920px): tombol Tambah sejajar judul, tabel mengisi lebar, teks tabel/tombol/badge terbaca.

## Verifikasi DB

```sql
-- FK ke additional_upgrade harus sudah tidak ada
select conname from pg_constraint
where conrelid = 'public.order_lines'::regclass
  and confrelid = 'public.additional_upgrade'::regclass;

-- add-on per cabang
select id, nama_produk, lokasi, is_active, deleted_at
from public.additional_upgrade
order by lokasi, nama_produk;

-- histori tetap utuh setelah master dihapus
select order_id, additional_upgrade_id, nama_item, harga_satuan, hpp_satuan
from public.order_lines
where additional_upgrade_id is not null
order by order_id;

-- pembayaran order yang dihapus harus kosong
select * from public.pembayaran where order_id in (35, 38);
```

## Prioritas bila waktu terbatas

E17, E18, F21, F28, D12.

---

# UAT Komponen BIDAN, grouping kategori, dan PO Lainnya (19 Des 2026)

Status: **belum dijalankan**. Migrasi lookup kategori & privilege vendor (21 Des) sudah dijalankan: `BIDAN` kini kategori sah, dan PO Lainnya terpicu oleh komponen BIDAN. Migrasi privilege BIDAN dan PO pengantaran juga sudah dijalankan sebelumnya.

## Prasyarat

- Login CSO/BM cabang BDG-RAYA.
- Siapkan dua komponen kategori BIDAN, misalnya `Bidan Babyboy` dan `Bidan Babygirl`, dengan HPP/harga jual berbeda.
- Siapkan vendor ber-privilege `BIDAN`, vendor tanpa privilege BIDAN, dan vendor ber-privilege `PENGANTARAN`.
- Siapkan order dengan komponen BIDAN, order bertanggal kirim tanpa ongkir pelanggan, dan order yang memiliki dekorasi.

## A. Katalog komponen dan grouping

1. [ ] `/resep/harga-jual` menampilkan satu header kategori BIDAN dengan jumlah komponen yang benar.
2. [ ] Bidan Babyboy dan Bidan Babygirl tampil di bagian BIDAN sebagai baris terpisah, masing-masing dengan HPP, harga jual, dan tombol aksi sendiri.
3. [ ] Filter BIDAN dan pencarian nama menampilkan komponen yang cocok; jumlah pada header mengikuti hasil filter.
4. [ ] Tambah komponen BIDAN dengan nama berbeda berhasil (constraint `komponen_kategori_check` sudah diganti FK 21 Des); nama duplikat tanpa membedakan kapitalisasi ditolak.
5. [ ] Ubah HPP/harga jual Bidan Babyboy lalu simpan; nilai Bidan Babygirl tidak berubah, dan sebaliknya.
6. [ ] Arsipkan komponen BIDAN yang tidak dipakai paket; komponen aktif lain dan histori harga/order tetap utuh.

## B. Komposisi paket dan order

7. [ ] Tambahkan komponen BIDAN ke resep paket yang sesuai; komponen muncul di komposisi dan total HPP paket bertambah sesuai qty × HPP.
8. [ ] Komponen BIDAN Babyboy/Babygirl hanya masuk pada paket/varian yang dipilih; HPP dan harga jual memakai master cabang yang aktif pada tanggal order.
9. [ ] Simpan order paket tersebut; `order_line_components` menyimpan nama, kategori BIDAN, qty, harga jual, dan snapshot HPP yang benar.
10. [ ] Edit order sebelum H-1; komponen BIDAN tetap tampil dan perubahan yang diizinkan tersimpan tanpa mengubah order lain.

## C. PO Bidan

11. [ ] PO Lainnya untuk order dengan komponen BIDAN menampilkan item Bidan dengan harga beli dari HPP master yang berlaku.
12. [ ] Vendor ber-privilege BIDAN dapat dipilih; vendor tanpa privilege BIDAN tidak ditawarkan atau ditolak oleh API.
13. [ ] Simpan PO, buka ulang, dan pastikan vendor, item, qty, dan harga tetap benar.
14. [ ] Ubah status ke PAID; pengeluaran tercatat satu kali. Ubah kembali ke UNPAID; pengeluaran yang terkait PO tersebut tersinkron dengan benar.

## D. PO Pengantaran

15. [ ] Order dengan jadwal kirim dan ongkir pelanggan gratis tetap menawarkan komponen kurir di PO Lainnya.
16. [ ] Order tanpa jadwal kirim tidak menawarkan komponen kurir.
17. [ ] Ongkir Dekorasi hanya ditawarkan bila order berisi komponen dekorasi.
18. [ ] Harga beli kurir memakai `hpp_components_price.hpp_satuan` cabang/tanggal order; jangan memakai `harga_jual` sebagai biaya PO.
19. [ ] Vendor PENGANTARAN bisa dipilih; vendor tanpa privilege itu ditolak. Simpan dan tandai PAID; pengeluaran tercatat satu kali.

## E. Regresi PO Lainnya dan PO lain

20. [ ] Dekorasi, Fotografer, dan add-on yang sudah didukung tetap bisa dibuat melalui PO Lainnya setelah tabel PO dekorasi/fotografer dihapus.
21. [ ] Vendor privilege tidak cocok ditolak; PO Hewan dan PO Masak tetap bisa dibuat dan diproses seperti sebelumnya.
22. [ ] Console browser bersih dan tidak ada item/expense PO yang terduplikasi setelah simpan, buka ulang, atau ubah status.

## Prioritas bila waktu terbatas

A1-A5, B7-B9, C11-C14, D15-D19, E20-E21.

---

# UAT Lookup Kategori & Privilege Vendor (21 Des 2026)

Status: **belum dijalankan**. Migrasi sudah dijalankan: `migrasi_kategori_komponen_lookup.sql`, `migrasi_vendor_privilege_lookup.sql`, `migrasi_cleanup_komponen_orphan.sql`.

## Prasyarat

- Login CSO/BM cabang BDG-RAYA.
- Akses Supabase SQL Editor untuk uji tambah kategori/privilege uji.

## A. Kategori data-driven

1. [ ] `/resep/harga-jual` → Tambah Komponen: dropdown kategori berisi semua baris `kategori_komponen` aktif (termasuk `BIDAN`, `ONGKIR`, `DEKORASI`, `FOTOGRAFER`).
2. [ ] Tambah kategori uji:
   ```sql
   insert into public.kategori_komponen (kode, nama_komponen, coa_id)
   values ('UJI', 'Uji', (select id from public.coa where nama_coa = 'Pendapatan Lain-lain' limit 1));
   ```
   Refresh halaman → `UJI` muncul di dropdown **tanpa deploy**.
3. [ ] Buat komponen berkategori `UJI` → tersimpan; badge tampil `UJI` dengan tone abu-abu (fallback), tidak error.
4. [ ] Komponen baru memakai `coa_id` kategorinya; bila `coa_id` null, order tetap bisa disimpan dengan COA `Pendapatan Lain-lain`.
5. [ ] Set `is_active=false` kategori uji → hilang dari dropdown setelah refresh; komponen lama tetap valid.

## B. Privilege vendor

6. [ ] `insert into public.vendor_privilege (kode, nama) values ('UJI_PRIV', 'Uji');` → privilege bisa dipasang ke vendor.
7. [ ] Pasang privilege yang tidak ada di `vendor_privilege` → ditolak trigger dengan pesan jelas.
8. [ ] Privilege dengan `is_active=false` ditolak saat dipasang ke vendor.

## C. PO BIDAN

9. [ ] Order dari paket berkomposisi BIDAN → menu PO Lainnya muncul walau tanpa add-on/ongkir.
10. [ ] PO Lainnya menampilkan item Bidan; hanya vendor ber-privilege `BIDAN` ditawarkan.
11. [ ] Simpan → PAID → pengeluaran tercatat sekali; surat PO tidak berubah (nama/qty/harga).
12. [ ] Komponen BIDAN dengan `po_privilege` kosong (sementara) tetap terdeteksi lewat fallback kategori.

## D. Vendor snack

13. [ ] PO Lainnya dengan item `Buah` → vendor ber-privilege `SNACK` (`Ayunita Cake`, `Buah`) muncul di dropdown dan bisa dipilih; item ongkir (PENGANTARAN) yang dicentang bersamaan tetap ditandai tidak cocok.

## Verifikasi DB

```sql
-- orphan Bidan Baby Boy harus hilang
select count(*) from public.komponen where id = 'd419f520-0cf8-452e-87be-96ebe834adac';

-- kategori & COA
select k.kode, k.nama_komponen, c.nama_coa, k.is_active
from public.kategori_komponen k left join public.coa c on c.id = k.coa_id
order by k.kode;

-- privilege vendor
select kode, is_khusus, is_active from public.vendor_privilege order by kode;
```

## Prioritas bila waktu terbatas

A1, A2, C9, C10, C11.

---

# UAT Rename Status Order BELUM_DIPROSES (21 Des 2026)

Status: **belum dijalankan**. Migrasi `migrasi_status_order_belum_diproses.sql` sudah dijalankan (CHECK, default, data orders, dan `status_history`). Lanjutan 21 Des: nilai diubah ke `BELUM DIPROSES` (spasi) lewat `migrasi_status_spasi_belum_diproses.sql` (closing, orders, status_history) — **jalankan migrasi itu bersamaan dengan deploy**.

1. [ ] Buat order baru → `orders.status` = `BELUM DIPROSES` (bukan `PENDING`).
2. [ ] `/orders`: tab dan badge menampilkan "Belum Diproses"; filter tab menyaring dengan benar.
3. [ ] Dropdown "Ubah status" menampilkan label "Diproses / Selesai / Batal" dan perubahan tersimpan.
4. [ ] `status_history` mencatat `BELUM DIPROSES` pada `from_status`/`to_status`.
5. [ ] `/closing` menampilkan "Belum Diproses" untuk order tersebut; `/laporan-penjualan` badge status konsisten.
6. [ ] Pembayaran/VA tetap memakai `status_payment='PENDING'` (tidak berubah).

---

# UAT Expense PO & Filter BATAL (22 Des 2026)

Status: **belum dijalankan**. Migrasi `migrasi_expense_po_cascade.sql` sudah dijalankan & diverifikasi read-only 22 Des 2026 (orphan 0, total expense 0, kolom FK live hanya `id_po`/`id_po_masak`/`id_po_lainnya`). Cek live: `orders` 0 baris, expense 0 baris, `coa` 14, `lokasi` 10, `orders.jadwal_kirim` ada, `orders.waktu_kirim` tidak ada.

## Prasyarat

- Kode sudah **ter-deploy** (tanpa deploy, tanggal PO tetap hari bayar & filter BATAL belum aktif).
- Login CSO/BM cabang **BDG-RAYA**; master paket/HPP/harga jual berlaku.
- Karena tabel transaksi live kosong, UAT membuat order baru.

## A. Tanggal expense PO = tanggal transaksi order

1. [ ] Buat order baru (`/closing/tambah`) dengan tanggal transaksi **20 Des 2026** (bukan hari ini), email customer terisi, cabang BDG-RAYA.
2. [ ] Di `/orders`, buat PO Hewan/Masak untuk order itu → pilih vendor → set status **PAID**.
3. [ ] `pengeluaran_operasional_cabang.tanggal_pengeluaran` baris PO = **2026-12-20**, bukan tanggal hari ini.
4. [ ] `/laporan-penjualan` filter 20 Des–20 Des: Akrual, HPP, dan Pengeluaran Operasional sama-sama > 0; laba bersih tidak minus gara-gara expense.

## B. Hapus order berbayar → PO + expense ikut terhapus

5. [ ] Order dari A belum `SELESAI` dan `stok_dilepas_at` masih NULL.
6. [ ] Centang order di `/orders` → hapus → dialog memuat **"biaya PO ke vendor ikut terhapus"** dan mewajibkan ketik `HAPUS`.
7. [ ] Konfirmasi → order hilang; baris `po_hewan`/`po_masak` order itu hilang.
8. [ ] Baris expense yang berasal dari PO itu ikut hilang (bukti `ON DELETE CASCADE`).
9. [ ] `/laporan-penjualan` filter 20 Des: Pengeluaran Operasional 0, Akrual 0, Laba Bersih 0.

## C. Expense manual tidak ikut terhapus

10. [ ] Buat pengeluaran manual Rp100.000 tanggal 20 Des di `/keuangan/pengeluaran`.
11. [ ] `/laporan-penjualan` filter 20 Des: Pengeluaran Operasional = Rp100.000 walau tanpa order.
12. [ ] Buat lalu hapus order lain yang **tanpa PO** → Rp100.000 tetap ada.

## D. Order BATAL tidak masuk laporan

13. [ ] Buat order baru lalu batalkan (status `BATAL`).
14. [ ] `/laporan-penjualan` dan `/laporan-penjualan/detail`: order BATAL **tidak tampil** dan tidak menyumbang akrual/HPP/realisasi.
15. [ ] Kas masuk order BATAL yang pernah lunas tidak dihitung; pastikan refund tercatat (jika tidak, grafik memang kehilangan kas itu — tradeoff yang disepakati).

## Verifikasi DB

```sql
-- FK expense -> PO harus confdeltype 'c' (cascade)
select conname, confdeltype
from pg_constraint
where conrelid = 'public.pengeluaran_operasional_cabang'::regclass and contype = 'f';

-- orphan harus 0 setelah migrasi
select count(*) from public.pengeluaran_operasional_cabang
where id_po is null and id_po_masak is null and id_po_lainnya is null
  and description like 'Pembelian % PO %';

-- tanggal expense PO vs tanggal transaksi order (contoh PO hewan)
select e.id_expense, e.tanggal_pengeluaran, o.tanggal_transaksi
from public.pengeluaran_operasional_cabang e
join public.po_hewan p on p.id = e.id_po
join public.orders o on o.id_pesanan = p.id_pesanan
order by e.id_expense desc limit 5;
```

## Prioritas bila waktu terbatas

A1–A4, B5–B9 (bukti cascade), D13–D14.
