# Daftar Uji Terima (UAT) RAMS

Terakhir diperbarui: 23 Desember 2026.

Cara membaca:

- `[x]` atau `[ SUKSES ]` = sudah diuji dan hasilnya sesuai.
- `[ ]` = belum diuji.
- "Ditolak" = sistem menampilkan pesan dan aksi tidak dilanjutkan.
- "Tim IT" = bagian teknis; langkah yang butuh akses langsung ke data dikerjakan mereka.

Arti singkatan:

- **VA (Virtual Account)**: nomor rekening sementara untuk customer membayar.
- **PO**: surat pesanan pembelian ke vendor/pemasok.
- **HPP**: harga pokok barang.
- **H-1**: sehari sebelum tanggal kirim.
- **Porsi**: ukuran isi paket.

Prasyarat umum:

- Login sebagai staf cabang **BDG-RAYA** (CSO/BM), kecuali disebut lain.
- Harga hewan, masakan, nasi box, dekorasi, dan ongkir untuk cabang itu sudah terisi.
- Untuk uji antar-cabang, siapkan akun cabang lain (mis. **BOGOR**).

---

## 1. Pesanan khusus & varian hewan/masakan (16 Des 2026) — sudah lolos semua

Prasyarat: login CSO BDG-RAYA; harga hewan (jantan/betina tipe A–E), masakan A–E, nasi box, dekorasi, dan ongkir sudah terisi.

### A. Membuat pesanan khusus

1. [x] Buka Tambah Pesanan → pilih paket Prasmanan tipe C → buka "Khusus". Harga hewan muncul (bukan "harga belum diset"), jenis hewan default Betina.
2. [x] Ganti jenis Betina → Jantan: hanya baris hewan berubah; baris masakan tidak tertukar.
3. [x] Ubah tipe hewan A → B: harga menyesuaikan; dua baris hewan A dan B tampil dengan harga berbeda.
4. [x] Tambah Masak A + Masak B: dua baris masakan dengan harga berbeda.
5. [x] Tambah Nasi Box: tidak ada pilihan tipe; harga per porsi; jumlah mengikuti porsi.
6. [x] Memilih varian yang sudah dipilih: muncul tanda "(dipilih)"; tidak ada baris dobel.
7. [x] Mengubah varian ke kombinasi yang sudah dipakai: ditolak dengan petunjuk; tidak ada baris yang hilang.
8. [x] Tidak ada pesan error merah di konsol browser.
9. [x] Jumlah "N dipilih" sama dengan jumlah baris yang tampil.
10. [x] Klik "Pakai custom": ringkasan komponen, porsi, dan total benar.
11. [x] Simpan pesanan: rincian tersimpan sesuai varian yang dipilih.
12. [x] Pesanan biasa (tanpa custom) pada paket yang sama: harga paket normal, tanpa error.

### B. Ubah pesanan & pembayaran H-1

13. [x] Buka pesanan hasil A → varian tampil terpisah; ubah jumlah satu baris → simpan → baris lain tidak berubah.
14. [x] Ubah pembayaran sehari sebelum kirim (metode, diskon, jarak): isi paket tidak berubah; total tidak kurang dari yang sudah dibayar; simpan berhasil.
15. [x] Pesanan batal atau yang stoknya sudah keluar: hanya bisa dilihat, tidak bisa diubah.

### C. Resep paket

16. [x] Halaman resep paket Prasmanan tipe C: HPP hewan muncul (bukan "belum diset"), peringatan kuning hilang.
17. [x] "Total HPP per paket" = jumlah (banyaknya × HPP) semua baris, bukan Rp0.
18. [x] Tambah hewan Betina A + Betina B: dua baris, HPP berbeda, tidak ditolak sebagai duplikat.
19. [x] Tambah Masak A + B: dua baris dengan keterangan "Masak A"/"Masak B" dan HPP berbeda.
20. [x] Ubah jumlah satu baris → simpan: hanya baris itu yang berubah.
21. [x] Hapus satu baris varian: varian lain tetap.
22. [x] Paket berjenis "baby boy": HPP hewan tetap muncul.
23. [x] Halaman Harga Jual: isi HPP/harga hewan dan masakan: tersimpan dan tampil di daftar.

### D. Surat Pesanan (PO)

24. [x] PO Hewan dari pesanan A+B: dua item, HPP sesuai varian (bukan tipe paket yang sama).
25. [x] PO Masak dari pesanan Masak A+B: dua item dengan HPP berbeda.
26. [x] Simpan lalu buka ulang PO: harga tetap; tandai lunas → biaya tercatat sekali per baris PO.

### E. Regresi

27. [x] Pesanan normal (satu hewan): total = harga paket; pembagian komponen tidak dobel.
28. [x] Laporan penjualan tidak menghitung dobel dua baris hewan; total konsisten.

---

## 2. Menu Add-on & hapus pesanan berbayar (18 Des 2026)

Prasyarat: login CSO/BM BDG-RAYA; siapkan akun cabang lain (mis. BOGOR); siapkan pesanan lunas yang stoknya belum keluar, pesanan belum bayar, pesanan selesai, dan pesanan yang stoknya sudah keluar.

### A. Menu & akses

1. [ SUKSES ] Menu "Add-on & Upgrade" tampil untuk CSO/BM; tidak tampil untuk SEO, inventory, finance.
2. [ SUKSES ] Di BDG-RAYA tampil 8 add-on.
3. [ SUKSES ] Login BOGOR: daftar kosong (add-on BDG-RAYA tidak bocor); add-on baru BOGOR tidak muncul di BDG-RAYA.

### B. Tambah, ubah, hapus

4. [ SUKSES ] Tambah add-on (nama, harga jual, HPP, deskripsi): muncul di tabel dan tercatat untuk cabang yang sedang login.
5. [ SUKSES ] Edit nama/harga/HPP/deskripsi: tersimpan; tanggal diubah ikut berubah.
6. [ SUKSES ] Tidak ada lagi tombol Nonaktifkan/Aktifkan; baris aktif hanya punya **Edit · Arsipkan · Hapus**.
7. [ SUKSES ] Harga kosong atau negatif ditolak.
8. [ SUKSES ] Nama dobel di cabang yang sama ditolak dengan pesan "sudah ada di cabang".

### C. Arsip & pulihkan

9. [ SUKSES ] Arsipkan: hilang dari daftar biasa, tampil lewat bagian "Arsip" atau centang "Tampilkan arsip"; Pulihkan mengembalikan.
10. [ SUKSES ] Add-on yang diarsipkan tidak muncul saat membuat pesanan.
11. [ SUKSES ] Pulihkan saat ada baris aktif bernama sama: ditolak dengan pesan jelas.

### D. Nama yang sudah diarsipkan

12. [ SUKSES ] Menambah nama yang sama dengan arsip: ditolak; muncul panel "sudah ada di arsip" + tombol Pulihkan.
13. [ SUKSES ] Klik Pulihkan dari panel: arsip aktif kembali, tidak dobel.
14. [ SUKSES ] Petunjuk di bawah kolom nama muncul saat mengetik nama arsip.
15. [ SUKSES ] Mengganti nama add-on aktif menjadi nama arsip: ditolak.

### E. Hapus permanen & riwayat

16. [ SUKSES ] Add-on baru tanpa pesanan: Hapus → benar-benar hilang.
17. [ SUKSES ] Hapus add-on "Buah" (dipakai pesanan lama): hilang dari daftar add-on, tetapi pesanan lama tetap menampilkan "Buah" dengan harga lamanya.
18. [ SUKSES ] Buka pesanan lama: "Buah" & "Mix Ayam & Telur" tetap tampil; simpan perubahan lain berhasil, bukan pesan "Add-on tidak valid".
19. [ SUKSES ] Surat PO pesanan itu tidak error.
20. [ SUKSES ] Laporan penjualan tetap menghitung pesanan lama tanpa error.

### F. Hapus pesanan berbayar

21. [ SUKSES ] Pesanan lunas yang stoknya belum keluar: centang hapus aktif; dialog menampilkan peringatan khusus + wajib ketik `HAPUS`; tombol nonaktif sampai diketik.
22. [ SUKSES ] Konfirmasi: pesanan & catatan pembayarannya hilang dari daftar, laporan, dan arus kas.
23. [ SUKSES ] Batal/tutup dialog: tidak ada perubahan.
24. [ SUKSES ] Pesanan belum bayar: tetap bisa dihapus seperti biasa (tanpa ketik `HAPUS`).
25. [ SUKSES ] Pesanan selesai: tidak bisa dicentang / ditolak.
26. [ SUKSES ] Pesanan yang stoknya sudah keluar: ditolak.
27. [  ] Pesanan berbayar dengan VA aktif yang gagal ditutup: ditolak dengan pesan VA, pesanan tidak terhapus.
28. [  ] Menghapus lewat jalur langsung tanpa konfirmasi pembayaran: ditolak, tidak terhapus.

### G. Tampilan & filter

29. [  ] Kartu ringkasan benar: total add-on aktif, HPP belum diisi, jumlah arsip.
30. [  ] HPP 0 tampil tanda kuning "Belum diset · Rp 0"; HPP terisi tampil nominal.
31. [  ] Pencarian menyaring nama dan deskripsi (huruf besar/kecil tidak dibedakan); dikosongkan: semua tampil.
32. [  ] Tombol Semua/Aktif/Arsip menyaring sesuai status; "Arsip" tetap menampilkan arsip walau centang mati.
33. [  ] Centang "Tampilkan arsip" hanya berpengaruh di bagian "Semua"; angka di label = jumlah arsip.
34. [  ] Tampilan kosong sesuai konteks: belum ada data, pencarian tidak cocok, atau arsip kosong.
35. [ ] Tata letak sesuai rancangan pada layar lebar (1366 & 1920): tombol Tambah sejajar judul, tabel selebar halaman, teks terbaca.

---

## 3. Komponen Bidan, pengelompokan, & PO Lainnya (19 Des 2026)

Prasyarat: login CSO/BM BDG-RAYA; siapkan dua komponen Bidan (mis. Babyboy & Babygirl) dengan harga berbeda; vendor berizin BIDAN, vendor tanpa izin BIDAN, dan vendor berizin PENGIRIMAN; siapkan pesanan berkomponen BIDAN, pesanan dengan jadwal kirim tanpa ongkir, dan pesanan berdekorasi.

### A. Katalog & pengelompokan

1. [ ] Halaman Harga Jual menampilkan satu judul kelompok BIDAN dengan jumlah komponen yang benar.
2. [ ] Bidan Babyboy dan Babygirl tampil di kelompok BIDAN sebagai baris terpisah, masing-masing dengan HPP, harga, dan tombol aksi sendiri.
3. [ ] Filter BIDAN dan pencarian nama menampilkan yang cocok; jumlah di judul mengikuti hasil filter.
4. [ ] Tambah komponen BIDAN dengan nama berbeda berhasil; nama dobel (beda huruf besar/kecil) ditolak.
5. [ ] Ubah HPP/harga Bidan Babyboy lalu simpan: nilai Babygirl tidak berubah, dan sebaliknya.
6. [ ] Arsipkan komponen BIDAN yang tidak dipakai paket: hilang dari katalog, harga & riwayat pesanan tetap utuh.
7. [ ] Hapus permanen komponen yang tidak dipakai paket/pesanan: benar-benar hilang dari data.
8. [ ] Hapus/arsip komponen yang masih dipakai resep paket atau pernah dipakai pesanan: ditolak dengan pesan jelas.
9. [ ] Menu Add-on tidak berubah perilakunya (Arsipkan dan Hapus permanen tetap terpisah).

### B. Komposisi paket & pesanan

10. [ ] Tambahkan komponen BIDAN ke resep paket: muncul di isi paket, total HPP paket bertambah sesuai jumlah.
11. [ ] Komponen Bidan Babyboy/Babygirl hanya masuk ke paket/varian yang dipilih; harga mengikuti data cabang pada tanggal pesanan.
12. [ ] Simpan pesanan paket itu: rincian menyimpan nama, kelompok BIDAN, jumlah, harga jual, dan HPP yang benar.
13. [ ] Ubah pesanan sebelum H-1: komponen BIDAN tetap tampil dan perubahan yang diizinkan tersimpan tanpa mengubah pesanan lain.

### C. PO Bidan

14. [ ] PO Lainnya untuk pesanan berkomponen BIDAN menampilkan item Bidan dengan harga beli sesuai HPP yang berlaku.
15. [ ] Vendor berizin BIDAN bisa dipilih; vendor tanpa izin tidak ditawarkan atau ditolak.
16. [ ] Simpan PO, buka ulang: vendor, item, jumlah, dan harga tetap benar.
17. [ ] Tandai lunas: biaya tercatat sekali. Kembalikan ke belum bayar: biaya yang terkait PO ikut tersinkron.

### D. PO Pengiriman

18. [ ] Pesanan yang punya jadwal kirim tetapi ongkir customer gratis tetap menawarkan komponen kurir di PO Lainnya.
19. [ ] Pesanan tanpa jadwal kirim tidak menawarkan komponen kurir.
20. [ ] Ongkir dekorasi hanya ditawarkan bila pesanan memuat komponen dekorasi.
21. [ ] Harga beli kurir memakai harga pokok cabang/tanggal pesanan, bukan harga jual ke customer.
22. [ ] Vendor pengiriman bisa dipilih; vendor tanpa izin ditolak. Simpan dan tandai lunas: biaya tercatat sekali.

### E. Regresi PO Lainnya dan PO lain

23. [ ] Dekorasi, Fotografer, dan add-on yang sudah didukung tetap bisa dibuat lewat PO Lainnya.
24. [ ] Vendor yang izinnya tidak cocok ditolak; PO Hewan dan PO Masakan tetap bisa dibuat dan diproses seperti sebelumnya.
25. [ ] Tidak ada error di konsol browser dan tidak ada item/biaya PO yang dobel setelah simpan, buka ulang, atau ubah status.

---

## 4. Daftar kategori & izin vendor (21 Des 2026)

Prasyarat: login CSO/BM BDG-RAYA; tim IT siap menambah data uji sementara.

### A. Kategori sebagai data

1. [ ] Halaman Harga Jual → Tambah Komponen: pilihan kategori berisi semua kategori aktif (termasuk BIDAN, ONGKIR, DEKORASI, FOTOGRAFER).
2. [ ] Tim IT menambah satu kategori uji: setelah halaman dimuat ulang, kategori itu muncul tanpa memasang aplikasi ulang.
3. [ ] Buat komponen berkategori uji: tersimpan; tanda kategori tampil dengan warna netral, tanpa error.
4. [ ] Komponen baru memakai pendapatan milik kategorinya; bila kategori belum punya pendapatan, pesanan tetap bisa disimpan dengan "Pendapatan Lain-lain".
5. [ ] Nonaktifkan kategori uji: hilang dari pilihan setelah muat ulang; komponen lama tetap valid.

### B. Izin vendor

6. [ ] Tim IT menambah satu izin uji: izin bisa dipasang ke vendor.
7. [ ] Memasang izin yang tidak terdaftar: ditolak dengan pesan jelas.
8. [ ] Izin yang nonaktif ditolak saat dipasang ke vendor.

### C. PO Bidan

9. [ ] Pesanan dari paket berisi BIDAN: menu PO Lainnya muncul walau tanpa add-on/ongkir.
10. [ ] PO Lainnya menampilkan item Bidan; hanya vendor berizin BIDAN ditawarkan.
11. [ ] Simpan → lunas → biaya tercatat sekali; isi surat PO tidak berubah (nama/jumlah/harga).
12. [ ] Komponen BIDAN yang belum diberi izin khusus tetap terdeteksi lewat kelompoknya.

### D. Vendor snack

13. [ ] PO Lainnya dengan item Buah: vendor snack (Ayunita Cake, Buah) muncul dan bisa dipilih; item ongkir yang dicentang bersamaan tetap ditandai tidak cocok.

---

## 5. Nama status "Belum Diproses" (21 Des 2026)

Prasyarat: perubahan nama status sudah dijalankan bersamaan dengan versi baru aplikasi.

1. [ ] Buat pesanan baru: status tampil "Belum Diproses" (bukan "Pending").
2. [ ] Daftar Pesanan: tab dan label menampilkan "Belum Diproses"; filter tab bekerja.
3. [ ] Menu "Ubah status" menampilkan Diproses/Selesai/Batal dan perubahan tersimpan.
4. [ ] Riwayat status mencatat "Belum Diproses".
5. [ ] Halaman Closing menampilkan "Belum Diproses" untuk pesanan itu; laporan penjualan konsisten.
6. [ ] Status pembayaran/VA tetap "Pending" (tidak ikut berubah).

---

## 6. Tanggal biaya PO & pesanan batal (22 Des 2026)

Prasyarat: versi baru aplikasi sudah terpasang; login CSO/BM BDG-RAYA; data paket/harga siap.

### A. Tanggal biaya PO = tanggal transaksi pesanan

1. [ ] Buat pesanan baru dengan tanggal transaksi **20 Des 2026** (bukan hari ini), email customer terisi, cabang BDG-RAYA.
2. [ ] Buat PO Hewan/Masak untuk pesanan itu: pilih vendor, lalu tandai lunas.
3. [ ] Biaya PO tercatat bertanggal **20 Des**, bukan tanggal hari ini.
4. [ ] Laporan penjualan filter 20–20 Des: pendapatan, HPP, dan biaya operasional sama-sama lebih dari 0; laba bersih tidak minus gara-gara biaya.

### B. Hapus pesanan berbayar: PO & biaya ikut terhapus

5. [ ] Pesanan dari A belum selesai dan stoknya belum keluar.
6. [ ] Centang pesanan di Daftar Pesanan → hapus → dialog menyebut "biaya PO ke vendor ikut terhapus" dan wajib ketik `HAPUS`.
7. [ ] Konfirmasi: pesanan hilang; surat PO-nya juga hilang.
8. [ ] Biaya yang berasal dari PO itu ikut hilang.
9. [ ] Laporan filter 20 Des: biaya operasional 0, pendapatan 0, laba bersih 0.

### C. Biaya manual tidak ikut terhapus

10. [ ] Buat biaya manual Rp100.000 tanggal 20 Des di halaman Pengeluaran.
11. [ ] Laporan filter 20 Des: biaya operasional Rp100.000 walau tanpa pesanan.
12. [ ] Buat lalu hapus pesanan lain yang tanpa PO: Rp100.000 tetap ada.

### D. Pesanan batal tidak masuk laporan

13. [ ] Buat pesanan baru lalu batalkan.
14. [ ] Laporan penjualan (ringkasan & detail): pesanan batal tidak tampil dan tidak menambah pendapatan/HPP/pembayaran.
15. [ ] Dana yang pernah masuk untuk pesanan batal tidak dihitung; refund dicatat terpisah (bila tidak, grafik memang kehilangan dana itu).

---

## 7. Hapus pesanan & nomor pembayaran (23 Des 2026)

### A. Pesanan yang stoknya sudah keluar

1. [x] Pesanan dengan stok yang sudah keluar: stok benar-benar berkurang di gudang (sudah dicek).
2. [ ] Di Daftar Pesanan, centang hapus untuk pesanan itu tidak aktif.
3. [ ] Mencoba menghapus lewat jalur langsung: ditolak, pesanan tetap ada.

### B. Nomor pembayaran (VA) yang masih aktif

4. [ GAGAL 23 Des, SUDAH DIPERBAIKI, PERLU DIUJI ULANG ] Membuat VA lalu menghapus pesanannya: pesanan terhapus padahal nomor VA masih aktif di layar NICEPAY.
   - Uji ulang setelah versi baru terpasang: menghapus pesanan yang VA-nya masih aktif harus **ditolak** dengan pesan, pesanan tetap ada, dan VA harus ditutup dulu.
5. [ ] Hapus pesanan berbayar tanpa mengetik `HAPUS`: ditolak.

### C. Setelah pesanan dihapus, data yang harus bersih (dicek tim IT)

- Pesanan dan seluruh rinciannya (isi paket, masakan, bahan, barang), catatan pembayaran, catatan transaksi pembayaran, surat PO (hewan/masakan/lainnya), dan biaya PO terkait.
- Yang **sengaja tersisa**: riwayat notifikasi pembayaran (tautannya dilepas), riwayat status, catatan pergerakan stok, dan data closing customer.

### D. Kapan tanda "Dibatalkan" pada catatan transaksi pembayaran muncul?

- Hanya bila nomor VA ditutup saat pesanannya **tidak** dihapus: mengganti VA, membatalkan pesanan (status Batal), atau setelah pembayaran diterima.
- Bila pesanan dihapus, catatan transaksinya ikut terhapus, jadi tanda "Dibatalkan" tidak pernah terlihat.
- Karena itu tanda "Dibatalkan" **tidak bisa** dipakai untuk memastikan VA sudah mati; pastikan langsung di layar NICEPAY.

---

## 8. Laporan penjualan: hanya pesanan lunas & tanggal kirim tiba (23 Des 2026)

Prasyarat: login CSO/BM cabang BDG-RAYA; siapkan satu pesanan belum dibayar, satu pesanan lunas yang tanggal kirimnya masih besok, dan satu pesanan lunas yang tanggal kirimnya hari ini atau sudah lewat.

1. [ ] Pesanan yang belum dibayar tidak muncul di halaman Laporan Penjualan maupun Detail Penjualan.
2. [ ] Pesanan lunas tetapi tanggal kirim masih besok belum muncul.
3. [ ] Pesanan lunas dan tanggal kirim sudah tiba (hari ini/lewat) muncul di ringkasan, grafik, tab Paket, dan Detail Penjualan.
4. [ ] Kartu ringkasan berlabel "Pendapatan" (bukan "Pendapatan Akrual").
5. [ ] Tab Penagihan dan grafik Arus Kas tidak berubah: pesanan belum lunas tetap tampil di Penagihan, dan uang yang sudah masuk tetap tercatat di Arus Kas.
6. [ ] Pesanan Batal tidak muncul di laporan mana pun (termasuk pembanding periode lalu).

## Prioritas bila waktu terbatas

1. Bagian 7 (hapus pesanan & VA) dan uji ulang nomor 4.
2. Bagian 6 (tanggal biaya PO, bukti biaya ikut terhapus, pesanan batal).
3. Bagian 2-F nomor 26–28 (hapus pesanan berbayar/VA).
4. Bagian 3-A nomor 1–5, 3-B nomor 10–12, 3-C nomor 14–17.

---

# UAT closer pilihan dari Staff dan Agen (24 Des 2026)

Status: **belum dijalankan**. Jalankan `migrasi_agent_closer.sql` sebelum deploy kode.

1. [ ] Form `/closing/tambah` menampilkan seluruh closer non-vendor aktif dari master `agent`, sesuai cabang order.
2. [ ] Nama closer wajib dipilih; nama duplikat dibedakan dengan email.
3. [ ] Pilih closer dari CSV lalu simpan closing; surat order dan kolom Closer di daftar Closing menampilkan nama pilihan, bukan nama pembuat login.
4. [ ] Pilih Agen, Mitra, Branch Head, atau Operational Officer lalu simpan; `orders.closer_master_id` dan `orders.closer_nama` sesuai pilihan.
5. [ ] `Branch Head` dan `Operational Officer` ditampilkan sebagai privilege persis dari CSV, tanpa dipetakan ke BM/CSO.
6. [ ] `orders.closer_id` tetap menyimpan user login pembuat; filter SEO dan endpoint otorisasi order tetap mengikuti user login.
7. [ ] API menolak closer kosong, ID tidak valid, closer nonaktif, privilege Vendor, dan closer yang hanya terdaftar untuk cabang lain.
8. [ ] Order lama tanpa snapshot tetap menampilkan nama closer lama sebagai fallback.
9. [ ] Migrasi mengisi 70 baris non-vendor dari CSV; tidak membuat baris untuk privilege Vendor dan tidak membuat duplikat saat dijalankan ulang.
10. [ ] Tabel `agent` tidak menyimpan `auth_user_id` dan tidak mengimpor user dari Auth.
11. [ ] Kolom `agent.kantor` berisi `lokasi.id_lokasi` valid; nama kantor di UI diambil dari relasi `lokasi`, bukan teks CSV.

## Prioritas bila waktu terbatas

1, 3-8.
