# Panduan UAT Pengguna RAMS

Panduan ini membantu staf mencoba aplikasi RAMS langkah demi langkah. UAT adalah uji penggunaan: staf menjalankan pekerjaan seperti biasanya, lalu mencatat apakah hasilnya sesuai harapan.

## 1. Aturan Aman Sebelum Mulai

1. Gunakan alamat aplikasi dan akun uji yang diberikan koordinator.
2. Utamakan lingkungan testing/staging. Jangan mencoba data percobaan di aplikasi produksi.
3. Gunakan nama, nomor telepon, dan alamat pelanggan fiktif. Jangan masukkan data pelanggan asli.
4. Jangan membuat pembayaran nyata atau VA NICEPAY produksi. Pembayaran hanya diuji di sandbox atau dengan arahan koordinator.
5. Jangan menghapus order yang sudah dibayar, sudah melepas stok, atau sudah memiliki PO yang dikirim ke vendor.
6. Jangan mengubah harga master, resep, stok, vendor, atau biaya operasional produksi hanya untuk mencoba-coba.
7. Jika cabang di bagian atas aplikasi salah, menu tidak bisa dibuka, atau data cabang lain terlihat, berhenti dan catat temuan. Jangan lanjut menyimpan order.

Perubahan data yang sudah disimpan bisa memengaruhi laporan, stok, pembayaran, atau vendor. Untuk mencoba alur yang berbeda, buat data uji baru selama koordinator menyatakan aman.

## 2. Cara Mencatat Hasil

Untuk setiap langkah, pilih salah satu:

- **Lulus** — hasil sama dengan yang diharapkan.
- **Gagal** — hasil berbeda, ada pesan error, atau tombol tidak bekerja.
- **Terhalang** — tidak bisa diuji karena akun, data, atau akses belum tersedia.
- **Lewati** — skenario memang tidak berlaku untuk role Anda.

Tuliskan hasil singkat dan nomor UAT. Jika gagal, sertakan tangkapan layar yang tidak menampilkan data pribadi, nama menu, waktu kejadian, role, serta kode cabang. Jangan kirim kata sandi, kode OTP, token, atau data pembayaran sensitif.

## 3. Persiapan Akun dan Data Uji

Minta koordinator menyiapkan:

- Akun untuk role yang akan diuji.
- Kode cabang yang sesuai untuk CSO dan Branch Manager.
- Satu paket aktif dengan harga cabang yang sudah tersedia.
- Contoh paket yang mencakup Hewan/Masak dan, bila ada, Nasi Box, Bidan, Dekorasi, atau add-on.
- Vendor uji untuk PO Hewan, PO Masak, dan PO Lainnya.
- Data stok uji dan akun Inventory bila alur stok ikut diuji.
- Pembayaran sandbox bila menguji VA.

Kode cabang aktif saat panduan dibuat: `BDG-RAYA` (Bandung Raya), `BOGOR`, `CIREBON`, `JKT-RAYA` (Jakarta Raya), `PADANG`, `PALEMBANG`, `SEMARANG`, `SOLO`, dan `TANGERANG-RAYA`.

**Gerbang uji cabang selain Bandung:** sebelum menguji akun CSO/BM cabang lain, pastikan koordinator sudah memasangkan akun dengan cabangnya dan closer aktif tersedia untuk cabang tersebut. Pada pemeriksaan terakhir, mayoritas akun CSO/BM belum memiliki lokasi pada akses akun, dan data closer yang terbaca masih tercatat di BDG-RAYA. Jika kondisi ini belum dibenahi, tandai skenario cabang sebagai **Terhalang**, bukan langsung mengubah data.

## 4. Ringkasan Menu Menurut Role

| Role | Menu utama yang diuji |
|---|---|
| SEO | Closing, Pesanan. SEO dapat membuat order untuk cabang aktif yang dipilih. |
| CSO | Closing, Data Closer, Pesanan, PO, stok cabang/pengajuan, Komposisi Paket, Harga Jual Komponen, Add-on & Upgrade, Data Vendor, Pengeluaran. Akses data dibatasi ke cabang akun. |
| Branch Manager | Closing, Data Closer, Pesanan, PO, stok cabang/pengajuan, Komposisi Paket, Add-on & Upgrade, Data Vendor, Laporan Penjualan, Pengeluaran. Akses data dibatasi ke cabang akun. |
| Inventory | Dashboard Stok, Stok Pusat, Stok Semua Cabang, Pengajuan/History, Pergerakan Barang. |
| Finance | Laporan Penjualan, Detail Penjualan, Pengeluaran. |
| Branch Operation | Laporan Penjualan dan Detail Penjualan sesuai hak yang diberikan. |

Menu yang tidak tersedia untuk role Anda boleh ditandai **Lewati**. Jika seharusnya tersedia tetapi hilang, tandai **Gagal** dan catat role serta cabang.

## 5. UAT-01 — Masuk dan Memastikan Cabang

1. Buka alamat aplikasi yang diberikan koordinator.
2. Masuk memakai akun uji.
3. Periksa nama dan role akun pada bagian atas halaman.
4. Periksa nama cabang pada bagian atas halaman.
5. Klik menu yang memang tersedia untuk role Anda.

**Harapan:** akun berhasil masuk, role benar, CSO/BM melihat cabang miliknya, dan menu sesuai role. CSO/BM tidak dapat memilih cabang lain. SEO dapat memilih cabang aktif ketika membuat order.

**Catat jika gagal:** akun salah role, cabang kosong/salah, menu hilang, akses ditolak, atau data dari cabang lain muncul.

## 6. UAT-02 — Kelola Data Closer (CSO/Branch Manager)

1. Buka **Transaksi & Order → Data Closer**.
2. Pastikan nama cabang di halaman sesuai dengan akun yang dipakai.
3. Tambah closer uji dengan nama fiktif, pilih peran (Agen, Mitra, Branch Head, atau Operational Officer), dan isi email uji bila perlu.
4. Simpan, lalu cari berdasarkan nama dan peran. Pastikan closer tampil satu kali.
5. Ubah nama atau peran, simpan, lalu pastikan data terbaru terlihat.
6. Nonaktifkan closer uji. Pastikan status berubah dan closer tidak tersedia untuk closing baru.
7. Aktifkan kembali closer dan pastikan ia tersedia lagi untuk closing.
8. Hasil yang diharapkan: perubahan berlaku hanya di cabang akun; order terdahulu tetap menampilkan snapshot nama closer.

Jangan menonaktifkan closer produksi untuk pengujian. Gunakan data uji yang baru dibuat.

## 7. UAT-03 — Membuat Closing dan Pesanan

1. Buka **Transaksi & Order → Closing**, lalu pilih **Tambah Closing**.
2. Isi nama pelanggan uji, nomor telepon uji, jenis pelanggan, alamat, dan kota.
3. Pilih sumber informasi. Jika sumber meminta detail kemitraan, pilih juga detailnya.
4. Pilih closer sesuai langkah UAT-03.
5. Isi data anak yang diminta form dengan data fiktif; gunakan lebih dari satu anak hanya bila skenario memang menguji beberapa anak.
6. Pilih paket yang sudah disiapkan koordinator.
7. Pilih jenis/tipe hewan, pilihan masakan, dan tambahan yang relevan dengan paket.
8. Isi jadwal kirim, waktu tiba, tanggal penyembelihan, metode pembayaran, dan jarak bila diminta.
9. Periksa ringkasan harga sebelum menyimpan.
10. Tekan **Simpan Closing + Order** satu kali dan tunggu hasilnya.
11. Buka daftar Closing atau Pesanan dan cari data uji yang baru dibuat.

**Harapan:** sistem menolak isian wajib yang kosong dengan pesan yang jelas. Setelah tersimpan, closing dan order tampil satu kali, cabang sesuai, total harga masuk akal, dan status awal **Belum Diproses**.

**Variasi uji:** bila koordinator menyediakan data, ulangi dengan paket biasa, paket Nasi Box, komponen Bidan, add-on, Dekorasi, atau Fotografer. Jangan membuat pesanan duplikat jika penyimpanan pertama belum jelas berhasil.

## 7. UAT-03 — Mencari dan Memilih Closer

1. Pada form Closing, buka pilihan **Nama Closer**.
2. Ketik sebagian nama closer pada kolom pencarian yang muncul di dalam dropdown.
3. Bersihkan pencarian, lalu ketik role, misalnya `Agen`, `Mitra`, `Branch Head`, atau `Operational Officer`.
4. Pilih closer dari hasil yang sesuai.
5. Simpan closing dan buka kembali ringkasannya.

**Harapan:** pencarian memfilter berdasarkan nama dan role; daftar hasil menunjukkan nama, role, dan cabang; pilihan yang diklik tampil di field; nama closer tersimpan pada order dan daftar Closing.

**Catat jika gagal:** hasil tidak berubah saat mengetik, role tidak ditemukan, pilihan salah cabang, atau nama closer setelah disimpan berbeda dari pilihan.

## 8. UAT-04 — Melihat dan Mengubah Pesanan

1. Buka **Transaksi & Order → Pesanan**.
2. Cari order uji menggunakan nama pelanggan atau nomor order.
3. Buka rincian dan cocokkan paket, tambahan, jumlah, harga, pembayaran, serta jadwal.
4. Sebelum H-1, ubah satu data yang diizinkan pada order uji lalu simpan.
5. Jika menguji H-1, coba ubah jadwal/pembayaran yang tersedia dan pastikan komposisi paket terkunci.
6. Coba tanggal jadwal kirim yang tidak valid hanya pada data uji; baca pesan validasinya lalu batalkan perubahan.

**Harapan:** perubahan yang diizinkan tersimpan pada order yang sama. Sejak H-1, komposisi paket tidak bisa diubah. Setelah stok dilepas atau order Batal, bagian yang terkunci tidak bisa diubah.

## 9. UAT-05 — Pembayaran

1. Buka rincian order uji yang belum dibayar.
2. Uji pencatatan pembayaran manual hanya dengan data uji dan sesuai arahan Finance.
3. Jika menguji VA, gunakan sandbox dan ikuti instruksi koordinator; jangan memakai kredensial atau transaksi NICEPAY produksi.
4. Buka kembali rincian pembayaran dan periksa total, status, metode, dan sisa tagihan.

**Harapan:** jumlah pembayaran tercatat satu kali; status menjadi sesuai jumlah yang sudah dibayar; sisa tagihan benar. Jangan menguji refund atau pembayaran nyata tanpa skenario Finance yang disiapkan.

## 10. UAT-06 — Status Order, Batal, dan Stok

1. Untuk order uji yang belum melepas stok, ubah status sesuai pilihan yang tersedia.
2. Jika tersedia order uji khusus pembatalan, ubah status menjadi **Batal**.
3. Periksa kembali stok/riwayat yang disediakan untuk pengujian.
4. Jangan mencoba membatalkan order pelanggan nyata.

**Harapan:** status berubah dan riwayat tercatat. Jika stok belum keluar, pembatalan melepaskan hold. Jika stok sudah keluar, pembatalan mengembalikan stok dan mencatat pembalikan. Order yang sudah selesai atau stoknya sudah dilepas tidak boleh dihapus lewat alur biasa.

## 11. UAT-07 — Membuat dan Memeriksa PO

1. Buka menu **PO** dari order uji yang sesuai.
2. Pilih jenis PO yang tersedia: Hewan, Masak, atau Lainnya.
3. Periksa item, jumlah, vendor, harga, tanggal, dan catatan sebelum menyimpan.
4. Simpan PO, tutup, lalu buka lagi PO yang sama.
5. Pastikan data tetap sama dan tidak ada PO/item ganda.
6. Uji perubahan status pembayaran vendor hanya menggunakan PO uji yang disetujui koordinator.

**Harapan:** item PO sesuai komponen order; harga mengikuti HPP/master yang berlaku kecuali alur memang menyediakan perubahan harga; vendor dan jumlah tersimpan; biaya hanya tercatat satu kali saat PO lunas.

**Variasi PO Lainnya:** bila data uji tersedia, periksa Snack Box/Buah/add-on, Bidan, Dekorasi, Fotografer, dan Pengantaran. Komponen kurir dapat muncul untuk order berjadwal kirim meski ongkir pelanggan gratis. Pastikan item dan vendor sesuai skenario yang disetujui.

## 12. UAT-08 — Stok dan Pengajuan Barang

1. Login sebagai Inventory atau role cabang yang berwenang.
2. Buka **Stok Cabang** atau **Pengajuan Barang**.
3. Cari barang uji, lalu periksa stok tersedia.
4. Buat pengajuan hanya jika ada skenario transfer uji yang sudah disiapkan.
5. Login ke role penerima/Inventory sesuai skenario dan periksa status pengajuan atau transfer.
6. Periksa riwayat pergerakan barang.

**Harapan:** barang, jumlah, cabang asal/tujuan, dan status benar. Jangan mengubah saldo stok langsung atau menggunakan barang produksi untuk percobaan.

## 13. UAT-09 — Master Paket, Komponen, Add-on, dan Vendor

Lakukan hanya dengan data master uji yang disediakan. Jangan mengubah harga atau vendor produksi.

1. Buka **Komposisi Paket** atau **Harga Jual Komponen** sesuai role.
2. Periksa nama komponen, kategori, HPP, harga jual, varian, cabang, dan masa berlaku.
3. Jika diminta menambah/mengubah data, gunakan nama yang jelas bertanda `UAT` dan ikuti tanggal yang ditetapkan koordinator.
4. Buka ulang data untuk memastikan simpan berhasil.
5. Untuk add-on/vendor, periksa bahwa daftar sesuai cabang akun.

**Harapan:** perubahan hanya memengaruhi data yang dipilih dan cabang yang benar. Harga berlaku sesuai tanggal; komponen yang sudah dipakai order/resep tidak boleh dihapus jika sistem menolaknya. Hapus/arsip master tidak boleh merusak tampilan order lama.

## 14. UAT-10 — Laporan dan Pengeluaran

1. Login sebagai Finance atau Branch Manager sesuai hak akses.
2. Buka **Laporan Penjualan** dan pilih periode uji.
3. Cocokkan ringkasan, grafik, paket, detail penjualan, HPP, dan pembayaran dengan order uji.
4. Periksa bahwa order Batal tidak dihitung sebagai pendapatan laporan.
5. Jika ada pengeluaran uji, buka **Pengeluaran**, periksa cabang, akun biaya, nominal, dan tanggal.
6. Jangan buat biaya nyata hanya untuk menguji tampilan.

**Harapan:** laporan cabang menampilkan data sesuai cakupan akun; pendapatan penjualan hanya muncul bila order memenuhi aturan status pembayaran dan tanggal kirim; rincian dan total tidak terhitung ganda.

## 15. UAT-11 — Batas Akses Antar Cabang

1. Login sebagai CSO/BM cabang yang sudah disiapkan.
2. Periksa nama cabang pada header.
3. Buka Closing, Pesanan, stok, add-on/vendor, dan menu lain yang tersedia.
4. Cari data uji dari cabang sendiri.
5. Pastikan data cabang lain tidak tampil dan tidak bisa diubah.
6. Minta koordinator menguji akun cabang kedua untuk memastikan pemisahan cabang.

**Harapan:** CSO/BM hanya melihat dan mengubah data cabangnya. SEO mengikuti aturan akses SEO dan dapat memilih cabang saat membuat order. Jika header kosong/salah atau data cabang lain terlihat, hentikan tes dan laporkan sebagai temuan akses.

## 16. Format Laporan Temuan

Salin bagian ini untuk setiap masalah:

```text
ID UAT:
Tanggal dan waktu:
Role:
Kode cabang:
Menu/halaman:
Langkah yang dilakukan:
Hasil yang diharapkan:
Hasil yang muncul:
Status: Gagal / Terhalang
Nomor order uji (jika ada):
Lampiran tangkapan layar tanpa data pribadi:
```

Jangan mengirim password, OTP, token, kunci aplikasi, nomor kartu/VA aktif, atau data pelanggan asli.

## 17. Rekap Pelaksanaan

| ID UAT | Role | Cabang | Status | Catatan singkat |
|---|---|---|---|---|
| UAT-01 |  |  |  |  |
| UAT-02 |  |  |  |  |
| UAT-03 |  |  |  |  |
| UAT-04 |  |  |  |  |
| UAT-05 |  |  |  |  |
| UAT-06 |  |  |  |  |
| UAT-07 |  |  |  |  |
| UAT-08 |  |  |  |  |
| UAT-09 |  |  |  |  |
| UAT-10 |  |  |  |  |
| UAT-11 |  |  |  |  |
