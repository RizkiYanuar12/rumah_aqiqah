# Progress RAMS (Rumah Aqiqah Management System)

Terakhir update: 10 Des 2026.

Status umum: aplikasi build sukses (41 halaman statis); seluruh migrasi tercatat sudah tereksekusi; beberapa alur masih menunggu UAT browser/API produksi. Sumber acuan: `AGENTS.md` untuk aturan domain yang terkunci, `PRD.md` untuk requirement.

Struktur progress ini disusun ulang pada 30 Nov 2026. Entri lama yang sudah punya pengganti di `AGENTS.md` atau di ringkasan kondisi terkini di bawah dihapus; histori yang masih relevan dirangkum, bukan diduplikasi.

## 1. Kondisi terkini (ringkas)

- Perubahan 10 Des 2026 (kode selesai; redeploy + UAT produksi belum): batas body webhook NICEPAY kini diterapkan pada stream, bukan hanya header. Helper `bacaStreamTerbatas` (`lib/payments/notifikasi.ts`) membaca `req.body` sampai 8KB lalu `reader.cancel()`; `app/api/webhook/nicepay/route.ts` membangun ulang `Request` dari byte terbatas lalu `.formData()` (urlencoded/multipart tetap didukung), sehingga payload chunked tanpa `content-length` tidak lagi diparse penuh sebelum ditolak. Cek `content-length` dan cek ukuran `notif.raw` dipertahankan. Race dedup, IP allowlist, dan overpay `INVALID` sengaja tidak diubah. Validasi: `node lib/payments/nicepay-webhook.check.mts`, `node lib/payments/notifikasi.check.ts`, `tsc --noEmit --incremental false`, ESLint 3 file, `npm run build` (45 halaman) lolos; UAT produksi belum.
- Perubahan 10 Des 2026 (lanjutan, kode selesai; redeploy + UAT produksi belum): badge notifikasi gagal finance (`hitungNotifikasiGagal`, `lib/payments/notifikasi-server.ts`) kini hanya menghitung baris dengan `merchant_token_valid = true`. Notifikasi `REJECTED` karena token tidak cocok tetap ditulis di `payment_gateway_notifications` (audit utuh) tetapi tidak menaikkan badge; `FAILED` dan penolakan lain tetap dihitung. Baris token invalid tetap menumpuk (bloat) — cleanup/retensi belum dibuat. `app/api/webhook/nicepay/route.ts` tidak diubah. Validasi: `node lib/payments/nicepay-webhook.check.mts`, `node lib/payments/notifikasi.check.ts`, `tsc --noEmit --incremental false`, ESLint file terkait, `npm run build` (45 halaman) lolos; UAT produksi belum.
- Perubahan 9 Des 2026 (kode selesai; redeploy + UAT produksi belum): hardening webhook NICEPAY tanpa custom header. `verifikasiTokenNotifikasi` kini memakai `tokenSamaAman` (`timingSafeEqual`) dari `lib/payments/notifikasi.ts`; `app/api/webhook/nicepay/route.ts` memvalidasi `content-length`, IP allowlist opsional (`NICEPAY_CALLBACK_IP_ALLOWLIST`), bentuk notifikasi (`bentukNotifikasiValid`: tXid, amt > 0, status 0/1), token, dan pencocokan transaksi **sebelum** menulis `payment_gateway_notifications`. Notifikasi ditolak dicatat ringkas (`REJECTED`, `payload` `{}`), notifikasi yang sudah `PROCESSED` dibalas `DUPLIKAT_NOTIFIKASI`. Rate limit in-app dan custom header sengaja tidak dipakai (allowlist + token dianggap cukup; docs NICEPAY tidak mendefinisikan custom header). Validasi: `node lib/payments/nicepay-webhook.check.mts`, `node lib/payments/notifikasi.check.ts`, `tsc --noEmit --incremental false`, ESLint 4 file, `npm run build` (45 halaman) lolos. Env lokal `NICEPAY_DB_PROCESS_URL` sudah diarahkan ke `https://rumah-aqiqah.vercel.app/api/webhook/nicepay`; env Vercel production sudah diset, redeploy + UAT VA Rp1 belum.
- Perubahan 8 Des 2026: perbaikan "HPP/harga jual tidak muncul" pada komponen unit (`FOTOGRAFER`/`DEKORASI`/`ONGKIR`). Akar masalah: baris `hpp_components_price` dengan `berlaku_mulai` di masa depan disaring dari tampilan, lalu simpan bertanggal hari ini meng-INSERT periode open-ended yang beririsan → 500 dari EXCLUDE `hpp_components_price_no_overlap`. `setHppPrice` (`lib/hpp.ts`) kini memakai `pilihAksiHpp` (`lib/hpp-types.ts`): bila ada baris open-ended belum berlaku, baris itu di-update/digeser (bukan insert); bila sudah aktif, ditutup di X-1 lalu insert; riwayat yang beririsan dipangkas. Halaman `/resep/harga-jual` menampilkan baris belum berlaku dengan label "Belum berlaku (mulai …)", kolom harga unit membaca `hpp_components_price.harga_jual` (bukan grid kosong), dan badge unit tidak lagi "0 Varian". Perhitungan harga order (`pilihHargaHpp`/`pilihHargaJualUnit`) tidak diubah. Validasi: `node lib/hpp-types.check.ts`, `tsc --noEmit --incremental false`, ESLint 6 file, `npm run build` (42 static pages) lolos; UAT browser/DB belum.

- Perbaikan lanjutan 8 Des 2026: HPP komponen unit (`DEKORASI`/`FOTOGRAFER`/`ONGKIR`) tidak muncul di komposisi paket. Akar masalah: `listHppPaket` (`lib/hpp.ts`) memakai `tipe` paket untuk semua komponen, padahal baris unit disimpan `tipe=''` sehingga `pilihHargaHpp` tidak menemukannya. Ditambah helper `pilihHargaHppKomponen`/`pilihHppBerikut` di `lib/hpp-types.ts` (unit mengabaikan jenis/tipe) yang dipakai di `listHppPaket`, `lib/orders/resolve.ts` (snapshot HPP order), dan `lib/po.ts` (harga PO). Halaman komposisi kini menampilkan harga yang belum berlaku sebagai "Belum berlaku (mulai …)" alih-alih "Belum diset"; FormHarga juga mengizinkan harga jual untuk `FOTOGRAFER`. Validasi: `node lib/hpp-types.check.ts`, `tsc --noEmit`, ESLint 6 file, `npm run build` (42 halaman) lolos; UAT browser belum.
- Perubahan 8 Des 2026: form closing kini mengarahkan (scroll + fokus) ke field invalid pertama yang benar-benar ada. `FIELD_TARGET` dilengkapi (`email`, `ayam`, `telur`, `kota`→`cabang`) dan `focusFirstError` mengiterasi semua error plus resolver `anak.{i}.{field}`; ringkasan error dan grup radio jenis kelamin anak diberi id/`tabIndex` sebagai target. Validasi: `tsc --noEmit`, ESLint 2 file, `npm run build` (42 halaman) lolos; UAT browser belum.
- Perubahan 8 Des 2026: alur lupa/reset kata sandi berbasis Supabase Auth (tautan email). `app/(auth)/lupa-password` memanggil `resetPasswordForEmail`; `app/(auth)/auth/confirm/route.ts` menukar `code` (PKCE) atau `token_hash`+`type` menjadi sesi recovery; `app/(auth)/reset-password` memanggil `updateUser({ password })` (min 8 + angka + simbol via `lib/auth/password.ts`) lalu sign out ke `/login`. `app/login` dipindah ke `app/(auth)/login` (+ tautan "Lupa kata sandi?"). `PUBLIC_ROUTES` ditambah `/lupa-password`, `/reset-password`. Validasi: `tsc --noEmit`, ESLint 6 file, `npm run build` (45 halaman) lolos. SMTP Supabase belum aktif (Resend direncanakan) dan Redirect URL `/auth/confirm` belum diset, jadi UAT email belum dijalankan.
- Perubahan 8 Des 2026: halaman login menampilkan notice `?reset=1` dan `/lupa-password` menampilkan pesan `?error=link` (lewat `useSearchParams` + Suspense); ditambah `lib/auth/password.check.ts`. Smoke test `next start` port 3100: `/login`, `/lupa-password`, `/reset-password` 200, dan `/auth/confirm` tanpa token redirect ke `/lupa-password?error=link`. Pengiriman email belum diuji karena SMTP/URL dashboard belum dikonfigurasi.
- Verifikasi migrasi (4 Des 2026): seluruh migrasi yang sebelumnya "belum dijalankan" kini **sudah tereksekusi di DB** dan dicek read-only lewat REST/OpenAPI — `vendor_tunggal` (tabel `vendor` 26 baris; `vendor_hewan`/`vendor_masak` hilang), `vendor_dekorasi` (3 vendor `DEKORASI`), `po_dekorasi` + `po_fotografer` (tabel + kolom `id_po_*` di `pengeluaran_operasional_cabang`), `komponen_fotografer` (baris `Fotografer` + `coa_id`), `pengajuan_pindah_stok_saat_kirim` (RPC terima/setujui/batalkan), `pengajuan_partial` (kolom `qty_disetujui`/`qty_dikirim`/`qty_diterima`, RPC `kirim_pengajuan`), `ekspedisi` (tabel `ekspedisi`), `reference_no_unique` (index `payment_gateway_transactions_reference_no_key`, dikonfirmasi user), dan `fix_rpc_overload` (signature `bigint` saja). UAT browser/API tetap belum dijalankan.
- Perubahan 3 Des 2026: riwayat pengajuan inventory kini satu kartu per batch (semua item digabung) dan satu badge status. Batch campuran terima+tolak memakai status turunan `DITERIMA_SEBAGIAN` (helper `statusBatchPengajuan` di `lib/inventory/pengajuan-badge.ts`) dan hanya muncul di tab "Diterima Sebagian"; label + hitungan tab yang sebelumnya kosong ikut diperbaiki. Filter tanggal kini memakai `created_at` baris pertama batch dan ikut mengubah kartu statistik + angka tab + pagination. Tombol "Export Rekap" (history) dan "Unduh CSV" (pergerakan) dihapus; diganti tombol "Unduh Stok Pusat" di `/inventory/pusat` yang membuka modal preview stok akhir bulan (SKU, Nama, Stok) dengan filter bulan dan unduh CSV. Endpoint baru `GET /api/inventory/pusat/stok-bulanan?bulan=YYYY-MM` (role inventory) menghitung stok akhir bulan dari stok sekarang dikurangi mutasi MASUK/KELUAR setelah bulan itu (BATAL hanya penanda); edit stok manual tanpa mutasi membuat angka historis bersifat perkiraan. Tanpa perubahan DB/migrasi. Kategori pergerakan transfer diperjelas: MASUK di cabang kini `DITERIMA_CABANG` ("Diterima cabang", arah PUSAT → cabang), MASUK di PUSAT `KEMBALI_PUSAT` ("Stok kembali PUSAT"); penanda `BATAL` pengajuan tidak lagi ditampilkan di mode transfer agar tidak dobel hitung (baris pengembalian tetap terlihat). Validasi: `node lib/inventory/pengajuan-badge.check.ts`, `node lib/inventory/pergerakan.check.ts`, `tsc --noEmit`, ESLint 5 file, `npm run build` (39 rute) lolos; UAT browser belum.
- Perubahan 3 Des 2026 (kode selesai, migrasi SUDAH dijalankan & terverifikasi 4 Des 2026): PO Dekorasi & Fotografer ditambahkan mengikuti pola PO Hewan/Masak (`po_dekorasi`, `po_fotografer`, kolom `id_po_dekorasi`/`id_po_fotografer` di pengeluaran cabang, route API, halaman daftar, tombol di orders, menu cso/bm). Vendor gabung ke `public.vendor` dengan `privileges text[]` (`HEWAN`/`MASAK`/`DEKORASI`/`FOTOGRAFER`); `migrasi_vendor_dekorasi.sql` menambah privilege & menggabungkan `vendor_dekorasi`, `migrasi_po_dekorasi.sql` + `migrasi_po_fotografer.sql` membuat tabel PO/expense. Fotografer juga dijadikan komponen HPP unit/paket seperti Dekorasi: `lib/hpp-types.ts`, `lib/hpp.ts`, `harga-jual/_components/logic.ts`, `lib/orders/resolve.ts` diperluas; `migrasi_komponen_fotografer.sql` menambah master komponen `FOTOGRAFER` (tanpa seed HPP/harga jual, diisi user lewat UI). **Risiko bisnis yang disetujui:** COA expense PO dekorasi/fotografer = `440 Pendapatan Lain-lain` (akun pendapatan). Migrasi vendor_dekorasi → po_dekorasi → po_fotografer → komponen_fotografer sudah dijalankan; UAT browser belum.
- Perubahan 3 Des 2026 (kode selesai, migrasi SUDAH dijalankan & terverifikasi 4 Des 2026): vendor PO digabung ke satu `public.vendor` dengan `privileges text[]` (`HEWAN`/`MASAK`), menggantikan `vendor_hewan`/`vendor_masak`. `migrasi_vendor_tunggal.sql` menduplikasi 23 baris menjadi 21 vendor (2 vendor dual-privilege: Farm Agrosurya, Solusi Domba), memetakan ID lama, memindahkan FK `po_hewan`/`po_masak` ke `vendor(id)`, lalu men-drop tabel lama. API `/api/vendor` kini memfilter `.contains('privileges', [jenis])`; `KONFIG_PO.tabelVendor` = `vendor`. Migrasi sudah dieksekusi (tabel `vendor` 26 baris; `vendor_hewan`/`vendor_masak` hilang), sehingga `/api/vendor` aman. Validasi kode: `node lib/po.check.ts`, `tsc --noEmit`, ESLint 3 file, `npm run build` (39 rute) lolos. UAT belum.
- Perubahan 2 Des 2026 (sudah dieksekusi di SQL Editor): `v_stock.is_low` kini hanya `true` bila `stock > 0 and min_stock is not null and stock <= min_stock`, sehingga stok `0` tetap **Habis** saja dan tidak ikut terhitung Menipis di badge, API peringatan, KPI dashboard, maupun status tabel. Aturan memang absolut per baris `stock_lokasi` (`id_lokasi`, `sku`), bukan persentase; PUSAT dan tiap cabang menyimpan `min_stock`-nya masing-masing. SQL + rollback ada di `migrasi_v_stock_min_stock_absolut.sql`; `security_invoker=true` dan grant (`SELECT` hanya `postgres`/`service_role`) dipertahankan. Verifikasi read-only: 28 baris `v_stock`, 0 mismatch dengan rumus baru, tidak ada baris stok ≤ 0 (kasus nol belum teruji data nyata).
- Perubahan terakhir (2 Des 2026): alur pengajuan restock dipisah jadi 3 fase — **approval** (`setujui_pengajuan`) memotong stok PUSAT & menulis mutasi `KELUAR` (stok "terkunci" untuk cabang, cabang belum bertambah); **Kirim** tetap status `DIKIRIM` + metadata; **Terima** oleh CSO/BM cabang memanggil RPC baru `terima_pengajuan` yang menambah stok cabang via `barang_masuk()` memakai HPP dari mutasi `KELUAR`. Inventory bisa membatalkan hanya saat `DISETUJUI`: stok kembali ke PUSAT via `barang_masuk('PUSAT',...)` + mutasi penanda `BATAL`; tombol/API/RPC menolak `DIKIRIM`. Guard batch+SKU tersedia untuk baris lama yang stok cabangnya sudah dikredit saat approval. Topbar menambah badge `DIKIRIM` untuk pusat dan cabang; history menambah tombol Batalkan mode pusat dan label "Export Rekap". Migrasi `migrasi_pengajuan_pindah_stok_saat_kirim.sql` dan lanjutan `migrasi_pengajuan_partial.sql` (qty parsial + RPC `kirim_pengajuan`) sudah tereksekusi; UAT alur & badge belum. SOP operasional: cabang wajib klik Terima saat barang tiba (WA tetap kanal manual; tidak ada auto-receive). Validasi kode: `node lib/inventory/pengajuan-badge.check.ts`, `tsc --noEmit --incremental false`, ESLint 7 file, dan `npm run build` lolos.
- Perubahan sebelumnya (1 Des 2026): form closing/order bisa mengisi **nominal ongkir hewan manual** (`hargaKirimHewan`). Nilai > 0 menimpa tarif master (`hargaOngkirHewan`), kosong/0 = otomatis dari jarak. Berlaku di create closing, edit order, dan Bayar-H1; nilai disimpan hanya di baris `order_lines`/`order_line_components` kategori `Ongkos Kirim` (tanpa kolom atau migrasi baru). Di UI nominal diisi lewat popup wajib yang terbuka saat jarak melewati 15 km (saat transisi, dan saat halaman edit dibuka bila jaraknya sudah > 15 km); tombol "Ubah" membuka ulang popup. Popup tidak muncul untuk order read-only (BATAL / stok sudah dilepas).
- Sebelumnya: route inventory all-branch diubah dari `/inventory/cabang-stock` menjadi `/inventory/stock-cabang`, bersama label "Stok Semua Cabang" dan deskripsi "Monitoring stok seluruh cabang".
- Sebelumnya lagi: tab finance "Penagihan", daftar transaksi berbayar saja, donut biaya operasional, dan grafik laba rugi ditambahkan di `/laporan-penjualan`.
- Semua aturan bisnis yang masih berlaku (branch attribution, H-1, ongkir, HPP, COA, inventory release) ada di `AGENTS.md`; progress ini tidak mengulang detail tersebut.

## 2. Akses, peran, dan menu

- Guard nyata: `requireRole()` untuk halaman dan `requireApiRole()` untuk API di `lib/auth/auth.ts`. `canAccess()` di `lib/auth/access.ts` masih terdefinisi tetapi tidak dipakai sebagai enforcement runtime.
- `ROUTE_ACCESS` saat ini dipakai `app/(app)/layout.tsx` untuk membangun item topbar; `proxy.ts` hanya menyegarkan sesi Supabase.
- Role dan route:
  - `seo`: `/closing`, `/orders`.
  - `cso`: `/closing`, `/orders`, PO, `/inventory/cabang`, `/inventory/pergerakan`, `/inventory/history`, `/resep`, `/resep/harga-jual`, `/keuangan/pengeluaran`.
  - `inventory`: `/inventory/dashboard`, `/inventory/pusat`, `/inventory/stock-cabang`, `/inventory/history`, `/inventory/pergerakan`.
  - `branch_manager`: `/closing`, `/orders`, PO, `/inventory/cabang`, `/inventory/pergerakan`, `/inventory/history`, `/resep`, `/laporan-penjualan`, `/laporan-penjualan/detail`.
  - `branch_operation`, `finance`: `/laporan-penjualan`, `/laporan-penjualan/detail`; finance juga `/keuangan/pengeluaran`.
- Topbar:
  - `finance`: Dashboard Penjualan, Detail Penjualan, Keuangan, Transaksi & Order.
  - `branch_operation`: Dashboard Penjualan, Detail Penjualan.
  - `inventory`: Dashboard Stok, Stok (`/inventory/pusat`, `/inventory/stock-cabang`), Pengajuan & History.
  - Role lain memakai grup generik; item difilter lewat `byHref` sehingga tidak ada tautan ke route yang tidak diizinkan.
- Dua route inventory sengaja berbeda:
  - `/inventory/cabang` — "Stok Cabang", untuk CSO/BM, scope `auth.id_lokasi`, bisa ubah stok dan ajukan restock.
  - `/inventory/stock-cabang` — "Stok Semua Cabang", untuk inventory, monitoring seluruh cabang non-PUSAT, read-only.
  - Tombol "Buat Pengajuan Baru" di `/inventory/history` tetap menuju `/inventory/cabang`.

## 3. Closing dan order

- Identitas customer (`nama_customer`, `no_hp`, `customer_email`, `alamat`) hanya di `closing`; `orders` menyimpan `closing_id`. Email customer wajib, divalidasi di form, `POST /api/closing`, `PATCH /api/closing/[id]`, dan sebelum pembuatan VA.
- Attribusi order mengikuti cabang customer: `orders.id_lokasi` dan `closing.wilayah` dari cabang yang dipilih saat closing, bukan lokasi pembuat.
- Sejak H-1, paket/komposisi/jadwal inti terkunci; `Pembayaran & jadwal` tetap editable selama stok belum dilepas. Edit rincian memakai RPC `ubah_order_rincian`; edit Bayar-H1 memakai `ubah_order_bayar_h1`.
- `PATCH /api/orders/[id]` memilih jalur H-1 atau normal berdasarkan `sudah_h1` dan `stok_dilepas_at`. Status BATAL selalu read-only.
- UAT aturan H-1 dasar (12 skenario) sudah dinyatakan lolos; UAT edit Bayar-H1 (hitung ulang ongkir/harga, VA aktif, batas pembayaran) masih tertunda.

## 4. Pembayaran dan NICEPAY

- Registrasi VA memakai `/direct/v2/registration` (Payment API Direct) dan menghasilkan `vacctNo`; endpoint Checkout lama tidak dipakai. `callBackUrl` sudah dihapus karena memicu `8003`.
- `dbProcessUrl` produksi diarahkan ke `https://rumah-aqiqah.vercel.app/api/webhook/nicepay` (env Vercel production sudah diset; redeploy + UAT VA Rp1 belum). Ngrok hanya untuk UAT lokal; VA lama berlaku 24 jam sehingga tunnel perlu dipertahankan sampai expired saat cutover.
- Guard `EMAIL_CUSTOMER_KOSONG` dijalankan sebelum membatalkan VA lama, sehingga email kosong tidak membuat VA aktif hilang.
- VA yatim tanpa `va_number` ditutup lokal tanpa cancel NICEPAY; transaksi sisi NICEPAY dibersihkan manual bila perlu.
- Webhook `POST /api/webhook/nicepay` publik; hardening kode selesai 9 Des 2026 (validasi sebelum insert, token `timingSafeEqual`, allowlist IP opsional, dedup). Sisa: set `NICEPAY_CALLBACK_IP_ALLOWLIST` di Vercel, redeploy, dan UAT VA produksi.
- Dashboard NICEPAY masih perlu diarahkan ke endpoint permanen aplikasi baru sebelum aplikasi lama dimatikan.
- Notifikasi pembayaran gagal (`REJECTED/FAILED` 7 hari) tersedia via `GET /api/pembayaran/notifikasi` untuk finance dan tampil sebagai badge di menu `/orders`.

## 5. Inventory

- Stok order berupa soft hold di `order_items`; stok fisik baru dikurangi saat `orders.stok_dilepas_at` diisi oleh `proses_lepas_stok_h1()` lewat cron 00:00 WIB (17:00 UTC).
- Tersedia = `v_stok_tersedia.stock_tersedia = stock - hold_qty`. Pusat dan `stock-cabang` menampilkan kolom "Dipesan" dan "Tersedia".
- Peringatan stok PUSAT: `GET /api/inventory/peringatan`, badge merah di menu Stock Pusat, banner yang bisa ditutup dan muncul lagi saat jumlah low stock naik.
- `inventory/pergerakan` menampilkan transfer untuk role inventory; `keluar_barang_cabang` dan `pengeluaran_gudang` tetap NONAKTIF.
- `migrasi_revoke_anon_select.sql` sudah tereksekusi: 23 objek publik tidak lagi bisa dibaca oleh `anon`/`PUBLIC` (probe `42501`), aplikasi memakai `service_role`.
- Keputusan pengajuan tetap partial success; RPC atomik `putuskan_pengajuan_batch` dibatalkan dan migration-nya dihapus.

## 6. HPP, resep, harga jual, dan COA

- Tabel aktif: `komponen`, `hpp_components_price`, `harga_jual_komponen`, `paket_hpp_komponen`, `paket_items`, `order_line_components`, `order_items`, `coa`.
- `paket_items` hanya resep nama-saja; jumlah mengikuti `inventory.basis`. `paket.hpp` tidak ada dan tidak boleh ditambahkan.
- HEWAN dan MASAKAN adalah master tunggal dengan varian di `jenis`/`tipe`; Nasi Box, ONGKIR, DEKORASI tetap baris terpisah.
- `order_line_components` menyimpan satu baris pendapatan per komponen (`harga_satuan`) dan snapshot HPP (`hpp_satuan`). Jangan membuat `order_hpp_details`.
- Klasifikasi COA dipakai dari `nama_coa`, bukan ID hardcoded. Mapping pendapatan/HPP ada di `lib/orders/persist.ts` dan `lib/po-konfigurasi.ts`.
- Halaman `/resep`, `/resep/[idPaket]`, `/resep/harga-jual`, `/resep/tambah` memakai layout mockup dan modal massal untuk HPP/harga jual.

## 7. Laporan dan finance

- `/laporan-penjualan` dan `/laporan-penjualan/detail` tersedia untuk `branch_manager`, `branch_operation`, `finance`. Finance selalu konsolidasi semua cabang; BO terikat satu cabang lewat `?lokasi=`.
- `/laporan-penjualan/detail` punya filter cabang/produk/cari, pagination 20, dan unduh CSV. Dashboard utama tidak punya tombol unduh atau preset rentang; filter tanggal tetap ada.
- `laporan-branch.tsx` dipecah menjadi hook + tab: `use-laporan-branch.ts`, `tab-ringkasan.tsx`, `tab-cabang.tsx`, `tab-paket.tsx`, `tab-laba-rugi.tsx`, `tab-penagihan.tsx`, dan komponen grafik.
- Finance: tab Ringkasan dan Penagihan; tab Per Cabang/Paket disembunyikan. Ringkasan menampilkan kartu pendapatan akrual, realisasi, HPP, pengeluaran, laba kotor/bersih + margin, Arus Kas, Biaya Operasional (donut), Laba Rugi, Tagihan, dan daftar transaksi.
- Daftar "Transaksi Terbaru" finance hanya order dengan `nominal_bayar > 0`; KPI/tagihan/grafik tetap memakai semua order.
- Tab Penagihan: kartu belum dibayar, telat bayar (proksi `tanggal_kirim`), pelunasan 30 hari berjalan; tabel satu baris per order belum lunas dengan pagination 10.
- Helper `daftarTagihanBelumDibayar` dan `hitungTagihanBelumDibayar` ada di `lib/laporan.ts`; status bayar bersumber dari `v_status_pembayaran_order`.

## 8. Database dan migrasi terverifikasi

- `orders.id_pesanan` dan FK terkait sudah BIGINT (`migrasi_id_pesanan_int.sql`).
- Release stok H-1 aktif: `v_stok_tersedia`, `orders.stok_dilepas_at`, `orders.stok_rilis_error`, RPC `lepas_stok_order`, `proses_lepas_stok_h1`, cron `GET /api/cron/lepas-stok`.
- Kunci H-1 aktif: `sudah_h1`, trigger `trg_orders_kunci_h1`, `trg_rincian_kunci_h1`, RPC `ubah_order_rincian`, `hapus_order_gagal`.
- Edit Bayar-H1 aktif: `ubah_order_bayar_h1` dengan flag `rams.bypass_kunci_h1`; rute `/api/orders/[id]/jadwal` sudah tidak ada.
- Migrasi komponen varian (`migrasi_komponen_jenis.sql`) tereksekusi; 15 varian lama digabung ke HEWAN/MASAKAN.
- RLS publik sudah dikunci lewat `migrasi_revoke_anon_select.sql`; `authenticated` tidak disentuh agar realtime pengajuan tetap jalan.
- Vendor tunggal + PO Dekorasi/Fotografer sudah aktif (diverifikasi 4 Des 2026): `public.vendor` dengan `privileges text[]`, `po_dekorasi`, `po_fotografer`, kolom `id_po_dekorasi`/`id_po_fotografer` di `pengeluaran_operasional_cabang`; `vendor_hewan`/`vendor_masak`/`vendor_dekorasi` sudah di-drop.
- Pengajuan partial aktif (diverifikasi 4 Des 2026): kolom `qty_disetujui`/`qty_dikirim`/`qty_diterima`, RPC `setujui_pengajuan`, `kirim_pengajuan`, `terima_pengajuan`, `batalkan_pengajuan` (overload `3/4` arg; semua `service_role`).
- `ekspedisi` aktif (diverifikasi 4 Des 2026): tabel `public.ekspedisi`, RLS + akses `service_role`.
- `migrasi_reference_no_unique.sql` sudah dijalankan (diverifikasi 4 Des 2026): index `payment_gateway_transactions_reference_no_key` ada.
- `migrasi_fix_rpc_overload.sql` sudah dijalankan (diverifikasi 4 Des 2026): `buat_va_pending`/`catat_bayar` hanya signature `bigint`.

## 9. Validasi terakhir (4 Des 2026)

- `npx.cmd tsc --noEmit --incremental false` — lolos.
- `npm.cmd run build` — sukses (Next.js 16.3.8, 41 static pages, seluruh rute baru terdaftar).
- ESLint tidak dijalankan ulang pada verifikasi ini karena perubahan hanya `progress.md`.

Validasi sebelumnya (30 Nov 2026):

- `npx.cmd tsc --noEmit` — lolos.
- `npx.cmd eslint components/app-topbar.tsx lib/auth/access.ts app/(app)/inventory/stock-cabang/page.tsx app/(app)/inventory/stock-cabang/daftar-cabang-stock.tsx` — lolos.
- `npm.cmd run build` — sukses, 36 rute; `/inventory/stock-cabang` terdaftar dan `/inventory/cabang-stock` tidak ada.
- Sebelumnya pada sesi yang sama: `node lib/laporan.check.ts` ok; ESLint 8 file finance ok; build sukses sebelum rename route.

## 10. Sisa kerja umum dan risiko

- UAT edit Bayar-H1 (hitung ulang ongkir/harga, VA aktif, batas pembayaran) belum dijalankan.
- Sisa kerja yang spesifik untuk finance — Jurnal.id, UI finance, NICEPAY, notifikasi, dan webhook — dirangkum di §11.
- `progress.md` historis sudah dipangkas; bila ada keputusan lama yang ternyata tidak tercakup di `AGENTS.md` atau ringkasan ini, tambahkan kembali secara eksplisit, bukan sebagai duplikasi.

## 11. Finance: sisa kerja

### Belum diimplementasikan (kode)

- Modul akuntansi/keuangan formal P3: jurnal, buku besar, neraca, dan laporan keuangan formal (`PRD.md:45-46`). Grafik Laba Rugi yang ada saat ini adalah ringkasan operasional per COA, bukan laporan keuangan formal.
- Integrasi Jurnal.id / outbox: belum dibuat. Menunggu API dan webhook Mekari aktif serta nama akun di Jurnal.id yang diverifikasi. Tidak ada file `jurnal*` atau env `JURNAL_*` di repo.
- Perlakuan overpay `INVALID` belum diputuskan: dilewati dari jurnal atau dicatat `Dr Bank / Cr Utang Lain-lain` (`lib/payments/pembayaran.ts`).

### Sudah ada kode, belum UAT

- UI finance terbaru di `/laporan-penjualan`: daftar transaksi hanya order berbayar, tab Penagihan, donut Biaya Operasional, dan grafik Laba Rugi.
- Scope konsolidasi semua cabang, KPI margin, picker lokasi hanya di `/keuangan/pengeluaran`, dan badge notifikasi pembayaran gagal di menu `/orders`.
- UAT produksi NICEPAY: Buat VA → nomor tampil → BATAL; bayar VA uji lalu cek `payment_gateway_notifications` dan status order. URL ngrok bersifat sementara dan harus diperbarui di `.env` bila tunnel restart.
- Webhook NICEPAY: hardening kode selesai 9 Des 2026 (validasi sebelum insert, token `timingSafeEqual`, allowlist IP opsional, dedup; lihat §1). Sisa: set `NICEPAY_CALLBACK_IP_ALLOWLIST` di Vercel, redeploy, dan UAT VA produksi.

### Sudah terpenuhi di kode

- FR-05b: finance boleh mencatat pembayaran manual/cash (`app/(app)/orders/page.tsx:115`, `app/api/orders/[id]/pembayaran/route.ts:7-9`), tetapi tidak boleh membuat VA.
- FR-12: follow-up pembayaran invalid tetap manual via WA sesuai keputusan permanen PRD; tidak ada integrasi WA yang direncanakan.

## 12. Hapus pesanan belum bayar lewat checkbox (30 Nov 2026 - selesai kode, migrasi tereksekusi & terverifikasi; UAT belum)

- Aturan: order bisa dihapus hanya bila `status_bayar = 'BELUM_BAYAR'` dan `status <> 'SELESAI'`. BATAL belum bayar boleh dihapus; order berbayar/final ditolak 409. Role: SEO order buatannya, CSO/BM order cabangnya; finance tidak ada checkbox.
- `migrasi_hapus_order_batch.sql` (sudah dijalankan di Supabase SQL Editor): RPC `hapus_order_batch(bigint[])`, `SECURITY DEFINER`, service_role saja, maks 20 ID. Notifikasi gateway dilepas tautannya, bukan dihapus; `payment_gateway_transactions` dan `pembayaran` dihapus eksplisit; child order dihapus lewat `hapus_order_gagal` dengan `rams.bypass_kunci_h1` aktif dalam satu transaksi.
- `POST /api/orders/hapus-batch`: validasi ID + scope + kriteria, membatalkan VA aktif lewat `tutupVaAktif()` sebelum memanggil RPC. Cancel gagal → 409 tanpa penghapusan.
- UI `/orders`: checkbox per kartu, "Pilih semua yang tampil", bar aksi `N pesanan dipilih`, dialog konfirmasi eksplisit, selection di-reset saat filter/cari/sort berubah, dan state lokal diperbarui setelah sukses.
- Tidak ada guard trigger Table Editor; penghapusan harus lewat UI/RPC ini agar tidak kena `ERR_KUNCI_H1` / `23502`.
- Validasi: `npx.cmd tsc --noEmit` bersih; ESLint 4 file tersentuh bersih; `npm.cmd run build` sukses (37 rute, termasuk `/api/orders/hapus-batch`).
- Verifikasi DB (30 Nov 2026, read-only via OpenAPI service-role): `/rpc/hapus_order_batch` dan `/rpc/hapus_order_gagal` terdaftar (keduanya `true`). Tidak ada RPC dijalankan saat verifikasi.
- UAT tersisa: order PENDING/DIPROSES/BATAL belum bayar terhapus; paid/SELESAI ditolak; VA aktif dibatalkan; notifikasi tetap ada; scope per role; dialog batal tidak mengubah data.

## 13. ReferenceNo NICEPAY & diagnosis VA cancel (30 Nov 2026 - selesai kode, migrasi sudah dijalankan 4 Des 2026)

- Generator `referenceNo` dipindah ke modul murni `lib/payments/reference.ts`: format `RAQ{orderId}{HEX8}`, alfanumerik, unik per percobaan VA, <40 karakter. Dipanggil dari `lib/payments/pembayaran.ts` saat membuat VA. `lib/payments/reference.check.ts` meng-assert format, panjang, dan keunikan.
- `migrasi_reference_no_unique.sql` (sudah dijalankan; index `payment_gateway_transactions_reference_no_key` dikonfirmasi lewat `pg_indexes`): unique index partial `payment_gateway_transactions.reference_no` dengan preflight duplikat dan rollback.
- `Order Number` di dashboard NICEPAY adalah `referenceNo` merchant, bukan nomor VA dan bukan `id_pesanan`. Format lama berupa UUID→desimal 39 digit; sekarang lebih mudah dilacak.
- Diagnosis VA uji: VA Permata Rp1 (`8625000009985562`) dan VA BNI Rp1.000 (`8848000009397370`) keduanya sukses registrasi `0000` lalu berstatus `cancel` di inquiry (`resultMsg cancel`, status `4`). DB lokal dihapus, tetapi data NICEPAY tetap ada — penghapusan DB tidak pernah menghapus transaksi di NICEPAY.
- Dashboard sudah menemukan VA BNI setelah filter diperbaiki: `Payment Method = Virtual Account`, `Trx Status = Total`, `Bank = BNI`, rentang waktu create/cancel 30 Nov 2026. Filter `Payment Method = Total` + `Previous cancellation/cancellation` tidak menemukan VA.
- MID produksi `RMHAQIQAH2`, environment produksi, dan m-key valid (bukan penyebab). MMS `Service Info → VA` menunjukkan field mismatch (`Amount Type = In Use`, `Min/Max Amount = Normal Account`), sehingga perlu verifikasi NICEPAY CS; laporan lengkap sudah disiapkan.
- Validasi: `node lib/payments/reference.check.ts` ok; `npx.cmd tsc --noEmit` bersih; ESLint 3 file bersih; `npm.cmd run build` sukses (37 rute).
- UAT tersisa: buat VA baru dan cek `reference_no` di DB sama dengan Order Number di dashboard NICEPAY; pastikan webhook/inquiry tetap cocok dengan format baru.

## 14. Keputusan desain PO Dekorasi & Fotografer (4 Des 2026)

- **Harga PO memakai `hpp_satuan` (harga pokok/master), bukan `harga_jual`.** Disengaja: order customer memakai `harga_jual` dan PO ke vendor memakai harga pokok, selisihnya menjadi laba perusahaan (`lib/po.ts:166-174`). Ini bukan bug.
- **Re-open / re-save memakai data live, bukan snapshot.** Harga dihitung ulang dari master setiap PO dibuka/disimpan (`lib/po.ts:230,252-258,315`). Disengaja. Upsert `onConflict: 'id_pesanan'` menjamin satu baris PO per order; `no_po` dan `status`/`paid_at` lama dipertahankan (`lib/po.ts:329-342`). Bila status `PAID`, expense di `pengeluaran_operasional_cabang` ikut ditulis ulang dengan total terbaru (`lib/po.ts:348-357`).
- **Tidak ada fitur hapus PO dan tidak perlu ditambahkan saat ini.** PO 1:1 dengan order dan ikut terhapus lewat FK `ON DELETE CASCADE` bila order dihapus; koreksi dilakukan lewat re-save atau `PATCH status UNPAID` yang menghapus expense. Status PO hanya `UNPAID`/`PAID`. Menambah hapus/void PO terpisah adalah requirement baru, bukan kekurangan.

## 15. Unduh PDF PO/Surat & tombol tutup popup ongkir (10 Des 2026)

- **Unduh PDF PO dan Surat Detail Order memakai `window.print()`** (`app/(app)/orders/_components/po-dokumen.tsx`, `app/(app)/orders/_components/surat-order.tsx`): hasilnya PDF vektor dari browser, sesuai preview, teks bisa dipilih. CSS print di `app/globals.css` hanya menampilkan dokumen `[data-cetak]`; elemen lain disembunyikan dengan `display:none` (bukan `visibility:hidden` yang menyisakan layout), dan wrapper dialog `[data-cetak-wrapper]` dikembalikan ke `position:static` agar tidak tercetak ulang di setiap halaman. `.no-print` tetap disembunyikan.
- **Helper raster `lib/utils/pdf-unduh.ts` beserta dependency `jspdf` dan `html-to-image` sudah dihapus.** Pendekatan jsPDF (`toPng` → `addImage`) menyisipkan PNG, bukan teks vektor, sehingga bisa terpotong; 3 halaman identik sebelumnya berasal dari wrapper `fixed`, bukan dari `window.print()`.
- **Popup "Nominal ongkir hewan" kini punya tombol X** (`app/(app)/closing/_components/order-form.tsx`). `onOpenChange` diubah agar menerima close (sebelumnya hanya menerima open), sehingga `Dialog.Close`/Escape/klik backdrop bisa menutup. Menutup tidak mereset `hargaKirimHewan`/`ongkirInput`; buka lagi via `Ubah`, dan peringatan "ongkir belum diset" tetap muncul bila tarif master tidak tersedia.
- Validasi: `npx.cmd tsc --noEmit --incremental false` lolos; ESLint dua komponen lolos; `npm.cmd run build` sukses (45 rute). UAT browser (print preview/Save as PDF Surat & PO, dokumen multi-halaman, tombol X popup) belum dijalankan.

## 16. Perbaikan "Jadwal Sampai" (4 Des 2026)

- **Format disepakati: field tetap jam saja; tanggalnya mengikuti `waktu_kirim`.** Ini menghindari perubahan UX ke date-time, tetapi artinya kedatangan tidak bisa dijadwalkan di hari berikutnya.
- **Akar masalah lama:** `waktuTiba` (`"14:54"`) dibandingkan mentah dengan `waktuKirim` (`"2026-12-16T10:54"`), sehingga `"14:54" < "2026-..."` selalu benar. `min` pada `<input type="time">` juga diisi datetime penuh (tidak valid), payload create memakai `new Date("14:54").toISOString()` (Invalid Date), dan halaman edit mengisi time input dengan datetime penuh.
- **Helper bersama** di `lib/closing.ts`: `waktuIsoWIB(datetimeLocal)` dan `waktuTibaIso(waktuKirim, jamTiba)` (tanggal kirim + jam tiba + offset `+07:00`). Dipakai create (`form-closing-baru.tsx`) dan edit (`form-ubah-order.tsx`); assert-nya ada di `lib/closing.check.mts`.
- **UI** (`order-form.tsx`, `order-sections.tsx`): validasi membandingkan jam tiba dengan `waktuKirim.slice(11,16)`; `min` time input memakai jam kirim; ditambah hint "Tanggal mengikuti jadwal kirim". Inisialisasi edit (`orders/[id]/ubah/page.tsx`) mengambil `HH:mm` WIB.
- **Trust boundary** (`app/api/closing/route.ts`, `app/api/orders/[id]/route.ts`): menolak `waktu_tiba < waktu_kirim` dengan `field: 'tiba'`, status 400. RPC `ubah_order_rincian` langsung masih belum memvalidasi urutan (tidak ada migrasi baru); semua jalur aplikasi lewat API yang sudah memvalidasi.
- Validasi: `node lib/closing.check.mts` lolos; `tsc --noEmit` lolos; ESLint 9 file lolos; `npm.cmd run build` sukses (41 static pages). UAT browser belum dijalankan.

## 17. Perbaikan hitungan "Jumlah Hewan Terjual" (4 Des 2026)

- **Akar masalah:** kartu CRM dan statistik Daftar Order menghitung `qty × (paket.jumlah_hewan ?? 0)`. Paket "AQIQAH GAK PAKET RIBET" punya `jumlah_hewan = NULL` di data lama (order #29/closing #62), sehingga hasilnya 0.
- **Sumber kebenaran:** master `paket.jumlah_hewan`. Helper `ekorOrderLine/ekorOrder` di `lib/closing.ts` menghitung `qty × (jumlah_hewan ?? 1)`; fallback 1 hanya untuk NULL, sesuai `coalesce(jumlah_hewan, 1)` di `migrasi_paket_komponen.sql`. Nilai `0` eksplisit tetap 0. Dipakai di `daftar-closing.tsx` dan `daftar-orders.tsx`; assert di `lib/closing.check.mts`.
- Data master GAK PAKET RIBET sudah diisi user (A/B=1, C/D/E=2; terverifikasi read-only). Sinkronisasi data (4 Des 2026, via Supabase admin, preview + update per-id + verifikasi): 17 baris `paket_hpp_komponen` HEWAN/MASAKAN disamakan ke `paket.jumlah_hewan` (termasuk GAK PAKET RIBET C/D/E, NEWBORN BABY CARE D, PAKET EKSTRA SATE & GULE D, dan MASAKAN PAKET AQIQAH PRASMANAN D); SYUKURAN AQIQAH SERU MASAKAN dikecualikan. Hasil verifikasi: mismatch_count 0. `KHITAN BERKAH AQIQAH D` dan `PAKET CERIA D` tetap tanpa komposisi HEWAN (gap family, tidak dibuatkan komposisi).
- Validasi: `node lib/closing.check.mts` lolos; `tsc --noEmit` lolos; ESLint 4 file lolos; `npm.cmd run build` sukses (41 static pages). UAT browser belum dijalankan.

## 18. Pengeluaran operasional CSO/BM + sync Jurnal.id (4 Des 2026, kode selesai; migrasi & konfigurasi Jurnal belum)

- **Akses/scope**: `branch_manager` diberi akses `/keuangan/pengeluaran` (`lib/auth/access.ts`); page/API menerima `finance,cso,branch_manager`. CSO/BM dikunci ke `id_lokasi` sesi; Finance bisa semua cabang/filter. API trust boundary: CSO/BM hanya create/update/delete baris manual miliknya (`created_by === userId`) di cabang sendiri; Finance bisa kelola semua manual. Baris dari PO (`id_po*`) tetap dikunci lewat halaman PO.
- **CRUD UI** (`pengeluaran-client.tsx`): form tambah/edit, COA dipilih langsung, nominal/keterangan/tanggal. Aksi Edit/Hapus hanya untuk baris manual yang boleh dikelola dan belum `SYNCED`. Badge status Jurnal: Menunggu sync/Terkirim/Gagal/Belum disync; Finance/owner bisa "Sync" ulang saat FAILED. CSO/BM tidak melihat filter cabang.
- **API**: `POST /api/pengeluaran` buat + set `PENDING` + kick sync realtime; `PATCH /api/pengeluaran` edit manual, reset sync ke `PENDING`; `DELETE` blokir jika `SYNCED` (butuh reversal) atau bukan owner; `POST /api/pengeluaran/sync` retry manual. API toleran jika kolom sync belum ada (fallback sebelum migrasi).
- **Sync Jurnal.id** (`lib/jurnal/pengeluaran-sync.ts`): realtime fire-and-forget setelah simpan/update. Jika `JURNAL_API_URL/JURNAL_API_KEY` belum dikonfigurasi → status `SKIPPED`. Jika ada, POST payload idempotent (`external_id = jurnal_idempotency_key`) dan simpan `SYNCED/FAILED` + error. Mapping payload masih generik; sesuaikan dengan kontrak Mekari Jurnal sebelum produksi.
- **Migrasi additive** `migrasi_pengeluaran_jurnal_sync.sql`: tambah `updated_by/updated_at/jurnal_id/jurnal_sync_status/jurnal_sync_error/jurnal_synced_at/jurnal_idempotency_key`, check/index/unique, backfill baris lama ke `SKIPPED`. **Belum dijalankan**.
- **Keputusan tersisa/risiko**: kredensial & endpoint Mekari Jurnal belum ada; mapping COA lokal → akun Jurnal belum diverifikasi; baris SYNCED diblokir hapus/edit (perlu flow reversal jika diinginkan); realtime tanpa queue punya risiko proses mati (mitigasi: status PENDING+retry endpoint; cron retry belum dibuat). UAT browser/role belum dijalankan.
- Validasi: `tsc --noEmit` lolos; ESLint file terkait lolos; `npm.cmd run build` sukses (42 static pages, termasuk `/api/pengeluaran/sync`).
