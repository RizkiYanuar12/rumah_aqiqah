# Progress RAMS (Rumah Akikah Management System)

Terakhir update: 14 Nov 2026 (Fase 2 Rute B — pilihan komponen saat order SELESAI kode; SQL Fase 1 sukses; tinggal uji manual UI — lihat Â§38.5). Sumber acuan: `PRD.md`. Istilah resmi: **Closing** (tabel `closing`; `leads` usang).

## 1. PRD dibaca
- MVP = alur Order inti: SEO input closing Ã¢â€ â€™ CSO input order + VA/Cash Ã¢â€ â€™ produksi manual via WA Ã¢â€ â€™ laporan BM.
- Out of scope awal: integrasi WA/Qontak, analitik prediktif, migrasi historis, pengajuan stock ke pusat, Qurban.
- Gap vs PRD (per 23 Okt): VA/Cash + webhook (FR-04/05) **sudah ada** (M1 NICEPAY, Ã‚Â§13Ã¢â‚¬â€œÃ‚Â§14) Ã¢â‚¬â€ PRD masih sebut "Nespay", implementasi NICEPAY. Yang belum: FR-06 auto-`diproses`, FR-08 dashboard Ã¢â€ â€™ Ã‚Â§16.

## 2. Desain lokasi/stock (diputuskan)
- `lokasi(id_lokasi, nama, jenis PUSAT|CABANG, is_active)` Ã¢â‚¬â€ seed: PUSAT + BDG-RAYA (ejaan resmi id lokasi; nama tampil `Bandung Raya` dari DB).
- `inventory` = master (`sku, nama_barang, satuan`); angka per lokasi di `stock_lokasi(id_lokasi, sku, stock, hpp_average, min_stock)`. Ejaan resmi: **dengan `k`**.
- Lokasi user di `auth.users.app_metadata.id_lokasi` (Opsi A), set via SQL Editor; wajib re-login setelah ubah.
- Aturan: sama di semua cabang Ã¢â€ â€™ `inventory`; beda per cabang Ã¢â€ â€™ `stock_lokasi`.

## 3. Status DB aktual
- Ada: `lokasi(PUSAT+BDG-RAYA), inventory, stock_lokasi, paket(+jumlah_hewan, sebagian NULL), paket_items, olahan(+kategori), olahan_item, closing(+email_customer, +kota, +kode_pos, +wilayah), orders(+closing_id, +id_lokasi, +customer_email), order_lines, order_olahan, order_items, pembayaran(+va_number, +gateway_ref, +sumber, +nama_pembayar, +nama_bank), users(id+role, tanpa id_lokasi Ã¢â‚¬â€ benar), status_history, pengajuan`.
- View/function kunci M1: `v_status_pembayaran_order` (sumber hitung tunggal, `security_invoker=on`), RPC `buat_va_pending` + `catat_bayar` (hanya service role, `revoke execute` sudah dijalankan).
- Transaksional (`closing/orders/lines/history`) kosong Ã¢â‚¬â€ mulai bersih 8 Okt 2026.
- Dibuang: `orders.sumber_informasi` (selalu NULL), `orders.closer_id` (kosong), tabel `closers` (tak terpakai; pelaku = `created_by/cso_id/changed_by Ã¢â€ â€™ users`).
- Status & jenis UPPERCASE (dikunci 13 Okt 2026, DB dimigrasi manual): `orders.status`/`closing.status` = PENDING/DIPROSES/SELESAI/BATAL/BARU (sumber: `lib/orders/status.ts`, `lib/closing.ts`); `mutasi_stock.jenis` = MASUK/KELUAR/BATAL. Trigger Bagian 6 ikut uppercase.
- Stok otomatis via TRIGGER (aktif 13 Okt 2026, `migrasi_v2_2_fungsi.sql` Bagian 6): `trg_order_items_stok` potong saat item ditulis / kembalikan saat item dihapus; `trg_orders_batal_stok` kembalikan semua saat status Ã¢â€ â€™ `batal` (tolak dari `terkirim`/`selesai`, tolak keluar dari `batal`). App (`lib/orders/`) TIDAK panggil RPC Ã¢â‚¬â€ hanya tulis `order_items` + validasi ramah di depan (create: penuh; edit: selisih vs stok yang dipegang). `keluar_barang_cabang` NONAKTIF (pemakaian ganda = potong 2x). Desain stok simple: `paket_items` = box per varian (Sultana = box sultana + bento, qty = porsi); kambing milik vendor, di luar stok.
- Duplikat no HP tidak ditolak (repeat customer valid) Ã¢â‚¬â€ warning + riwayat di `POST /api/closing`.
- `rename_sku_sertifikat.sql` tidak perlu (dibuang dari daftar pending).

## 4. Closing Ã¢â‚¬â€ halaman `/closing` (CRM, selesai)
- `lib/closing.ts`: `SUMBER[9]`, `STATUS[4]`, `NO_HP`, validator, fragmen select sentral (`ORDER_LINES_SELECT`, `CLOSING_ORDERS_SELECT` Ã¢â‚¬â€ tambah field cukup 1 tempat; hasil query di-cast ke tipe kartu), helper `tenggatLabel()` + `statusClosing()` (self-check 7/7).
- Daftar = **tabel** (ID 8-char + Customer + No. HP + Status + SEO + Sumber + Nilai; search nama/HP/ID/SEO; filter status derivasi; sort; expand rincian + link `Kelola di Pesanan`; tanpa paginasi; brand marun-emas, `max-w-7xl`).
- Status closing = derivasi order (kolom DB tidak dibaca UI): kosong/semua-pendingÃ¢â€ â€™baru, ada yang jalanÃ¢â€ â€™diproses, semua-selesaiÃ¢â€ â€™selesai, semua-batalÃ¢â€ â€™batal.
- Kartu statistik status (5) + seksi Ekor Terjual / Omset: CSO = agregat lokasi (nama dari DB), SEO = per-SEO (label interim email via `listUsers`); ekor = `ÃŽÂ£ order non-batal Ã¢â€ â€™ lines PAKET Ã¢â€ â€™ qty Ãƒâ€” jumlah_hewan`; selalu tampil (nol saat kosong).
- `POST /api/closing`: sekali simpan closing+order; email `email_customer ?? email`.
- `form-closing-baru.tsx` + `form-ubah-order.tsx` digabung ke `closing/_components/order-form.tsx` (satu mesin: state, total, layout; wrapper tipis berisi kartu customer + validasi ekstra + fetch + redirect). Section reuse (`Paket/Olahan/Addon/Bayar/TotalBar` di `order-sections.tsx`) tetap.
- `components/app-sidebar.tsx`: logo `/logo.png` 627Ãƒâ€”318 + `object-contain`.

## 5. Auth + akses (selesai)
- `lib/auth/auth.ts`: `requireRole()` (halaman Ã¢â€ â€™ redirect) + `requireApiRole()` (API Ã¢â€ â€™ 401/403 JSON) via `getClaims()`, return `{ userId, role, idLokasi }`.
- `lib/supabase/admin.ts` ada (service-role, server-only). List page + API baca via admin client + filter kode (pola baku; user-client terbukti rapuh untuk nested RLS).
- `lib/auth/access.ts` = satu-satunya definisi menu + hak (`ROUTE_ACCESS`, `ROUTE_LABELS`, `HOME_BY_ROLE`, `canAccess`); dipakai layout sidebar + `proxy.ts`. SEO: `/closing + /orders`. CSO: `/closing + /orders + /inventory/cabang` (+ `/resep` saat menu resep dieksekusi).
- `status_history(order_id Ã¢â€ â€™ orders.id_pesanan cascade, from/to/changed_by)` Ã¢â‚¬â€ dibuat via Dashboard, FK cascade terverifikasi.

## 6. Pesanan Ã¢â‚¬â€ halaman `/orders` (operasi, selesai)
- Status bebas 5 nilai (tanpa `canTransition`; dead code dihapus). Otorisasi: ubah status `cso,branch_manager`; ubah isi `seo,cso`; Finance/BM read-only (kontrol disembunyikan bila tak berhak).
- Scope baca: SEO = buatannya (`cso_id=self`); CSO = se-`id_lokasi` (tanpa lokasi Ã¢â€ â€™ semua); Finance/BM = semua.
- `Semua` = semua status pesanan (chip per-status tetap ada; badge deadline + pill tenggat hanya order aktif). Strip pipeline: chip Semua/status/Terlambat (klik = filter). Subjudul ikut filter. Deadline chip hanya order aktif.
- Kartu nota lengkap: nama + badge + tenggat, strip paket + olahan, kontak 1 baris (email/alamat/Masuk di expand), Total, tombol item/Ubah, kontrol status, rincian harga di expand (subtotal paket + add-on + diskon + total).
- Daftar selalu segar: pola render-adjust sinkron props + update optimistik `ubahStatus` (lint repo melarang setState di effect).
- API: `PATCH /api/orders/[id]/status` (status + tulis history, scope lokasi CSO) dan `PATCH /api/orders/[id]` (edit isi penuh, tolak terminal 400; SEO hanya miliknya 403).
- `lib/orders/`: satu sumber hitung (`resolve.ts` Ã¢â€ â€™ `resolveRincian`), tulis (`persist.ts` Ã¢â€ â€™ `insertRincian`), buat (`create.ts` Ã¢â€ â€™ `createOrderFromDetail`), edit (`update.ts` Ã¢â€ â€™ `updateOrderRincian`), status (`status.ts` Ã¢â€ â€™ konstanta), tipe (`types.ts`); `/orders/[id]/ubah` = form sama + prefill (customer read-only, terminal Ã¢â€ â€™ notice).
- Live join `paket(tipe,anak,porsi,jenis,jumlah_hewan)` di `order_lines` (tanpa migrasi).

## 7. Keputusan penting (log ringkas 8 Okt 2026)
- Admin-client + filter kode sebagai pola baca (ganti user-client yang gagal nested RLS untuk CSO).
- `BDG-RAYA` ejaan resmi; file migrasi disamakan; DB konvergen tanpa migrasi data.
- Kolom/tabel mati dibuang; `siap_produksi` dibuang (sinyal lunas Ã¢â€ â€™ badge bayar + panel bayar; auto `diproses` saat lunas **tidak** dijalankan Ã¢â‚¬â€ Ã‚Â§13b.7/Ã‚Â§14a.6).
- Closing = CRM ringkas, Pesanan = dapur detail (pembeda dikunci setelah sempat konvergen).
- Semua build hijau; lint = sisa pre-existing (`forbidden/page.tsx`, `hooks/use-mobile.ts`, stub `forgotpassword`, `_headers` di `server.ts`) Ã¢â‚¬â€ disepakati dibiarkan.
- [14 Okt 2026] Integrasi WA/Qontak DIBATALKAN permanen (PRD Ã‚Â§4) Ã¢â‚¬â€ koordinasi produksi & follow-up bayar via WA manual selamanya; jangan usulkan lagi.

## 8. Todo (23 Okt 2026)
1. Uji end-to-end (data kosong Ã¢â€ â€™ input 1 closing dulu): login SEO buat closing+order Ã¢â€ â€™ login CSO lihat se-lokasi Ã¢â€ â€™ ubah isi (tambah add-on, cek `harga_final`) Ã¢â€ â€™ ubah status bebas Ã¢â€ â€™ cek `orders.status` + 1 baris `status_history`; Finance PATCH status (403); SEO buka order CSO (tak tampil di list; PATCH 403).
2. Prasyarat via Dashboard: jalankan `migrasi_v2_2_fungsi.sql` Bagian 2 (`mutasi_stock, pengeluaran_gudang, v_stock, RPC`) + `migrasi_pengajuan_restock.sql` Ã‚Â§Ã‚Â§1cÃ¢â‚¬â€œ2Ã¢â‚¬â€œ5 (CHECK 6 status; `batalkan_pengajuan` tidak dipakai app Ã¢â‚¬â€ inventory tidak boleh batal) + verifikasi definisi live `setujui_pengajuan`.
3. Fase B: `/inventory/cabang` read-only (FR-02) Ã¢â‚¬â€ SELESAI 12 Okt 2026 (API `cabang/route.ts` + `page.tsx` + `daftar-inventory.tsx` tabel/filter/badge; `tsc` bersih). Sisa verifikasi manual: CSO cocok `v_stock`, SEO 403.
4. Data master: isi `paket.jumlah_hewan` yang masih NULL (ekor varian itu = 0); diskusi label per-SEO (pengganti email interim).
5. Fase E (pembayaran) + Fase D (VA) Ã¢â‚¬â€ **SELESAI sebagai M1 NICEPAY**, lihat Ã‚Â§13Ã¢â‚¬â€œÃ‚Â§14. Sisa: checklist uji manual sandbox Ã‚Â§14c.
6. [Pengajuan restock Pusat Ã¢â€ â€™ Cabang Ã¢â‚¬â€ SELESAI kode, tinggal jalankan SQL + uji] Arah: cabang meminta, pusat mengirim. Skema: `pengajuan` satu baris per item (`id_pengajuan` PK, `id_lokasi`, `status`, `created_by` uuid polos, `sku`, `qty`, `nama_barang` snapshot) Ã¢â‚¬â€ **6 status** (lihat Ã‚Â§15.3). App: `lib/inventory/pengajuan.ts`, `POST/GET /api/pengajuan` (cso se-lokasi; inventory semua), `PATCH /api/pengajuan/[id]` (inventory: setuju/kirim/tolak; cso: terima; inventory tanpa batal), `DELETE /api/pengajuan` (cso tarik), `/inventory/history` (CSO form ketik-nama + saran dropdown; inventory daftar + aksi). Sisa: jalankan SQL (fungsi) + uji matriks (buat Ã¢â€ â€™ setuju Ã¢â€ â€™ kirim Ã¢â€ â€™ terima Ã¢â€ â€™ cek `stock_lokasi` dua sisi + mutasi; tolak; inventory batal 400; stok pusat kurang; CSO lokasi lain 403).

## 9. Berikutnya (23 Okt 2026)
- Prioritas 1: **uji manual M1 NICEPAY** (Ã‚Â§14c checklist) Ã¢â‚¬â€ butuh tunnel ngrok + sandbox.
- Priority 2: jalankan SQL yang tertunda (`migrasi_v2_2_fungsi.sql` Ã‚Â§2, `migrasi_pengajuan_restock.sql`) + koreksi buku ERROR-1 (Ã‚Â§12). `rename_sku_sertifikat.sql` & `migrasi_closing_billing.sql` tidak perlu.
- Prioritas 3: NICEPAY prod (`isProduction: true` + `.env` prod + uji webhook prod) Ã¢â‚¬â€ jangan sentuh sebelum semua uji sandbox hijau.
- Prioritas 4: selisih PRD yang belum tertutup Ã¢â‚¬â€ FR-06 auto-`diproses`, FR-08 dashboard (Ã‚Â§16).
- Prasyarat (belum dijalankan): Bagian 2 `migrasi_v2_2_fungsi.sql`.

## 10. Resep paket & pengisian sekali (dikunci 13 Okt 2026)

- Butir `paket_items` = pasangan (id_paket, sku), `qty` = kebutuhan per 1 paket (mis. box per porsi Ãƒâ€” porsi varian). Add-on ikut aturan sama (add-on juga baris `paket`). Bumbu olahan lewat `olahan_item` (kunci id_olahan, rumus per porsi) Ã¢â‚¬â€ dikosongkan dulu, no-op aman.
- Aturan isi: Sultana = 2 baris (BOX NASI SULTANA GDG-009 + Box Bento GDG-006, masing-masing Ãƒâ€” porsi); varian lain = 1 baris box-nya Ãƒâ€” porsi. SKU boleh dipakai ulang antar varian (sharing ditangani `group by sku` di trigger/`resolveRincian`); box tanpa baris `stock_lokasi` ditolak fail-closed (`Stok tidak cukup`).
- Pengisi = Inventory/admin, sekali via Dashboard **atau** menu `/resep` (CRUD, role cso Ã¢â‚¬â€ Ã‚Â§15.2). Kambing milik vendor, di luar stok. Box master: GDG-006Ã¢â‚¬â€œ011 (Bento, Gold, Magenta, Sultana, V.01, V.03).
- Perubahan resep hanya memengaruhi order baru (`order_items` lama = snapshot qty + HPP).
- Menu `/resep` (CSO saja) Ã¢â‚¬â€ **naik ke CRUD SUDAH SELESAI** (lihat Ã‚Â§15.2). `PUT` tidak dipakai; validasi paket aktif + SKU ada + qty > 0 + anti-duplikat (id_paket, sku); riwayat tak bisa dirusak dari menu ini.
- Terbuka: isi `olahan_item` saat dapur serahkan takaran; prasyarat tetap Query 1 Ã¢â€ â€™ 0 baris + cakupan resep/stok per varian sebelum uji potong. ~~Guard tolak order bila paket tanpa resep~~ Ã¢â€ â€™ **SUDAH** (`lib/orders/resolve.ts`).

## 11. Gudang Pusat Ã¢â€ â€™ menu Stock (SELESAI kode 15 Okt 2026, tinggal uji manual)
- Konsolidasi: form + tabel + riwayat kini satu menu `/inventory/stock` (role inventory). Tombol **+ Tambah Data** membuka modal (`Dialog` `@base-ui/react`, sudah di-deps) berisi form adaptif (mode Terdaftar/Baru, SKU auto GDG-plus-1, validasi inline, satu tombol Simpan). Menu `/inventory/pusat` DIHAPUS total (rute + akses + `HOME_BY_ROLE`); API `app/api/inventory/pusat` tetap (dipakai halaman Stock).
- `lib/inventory/pusat.ts` (`catatMasuk` unifikasi baru/existing, `ubahMinStock` upsert, `hapusStokLokasi` stok-0); `lib/inventory/inventory.ts` resolver shared; tabel ada pencarian + Hapus baris stok-0 + banner menipis/habis.
- Kolom **Satuan** di tabel Stock (dari `v_stock`, tanpa ubah query) + field Satuan selalu tampil di modal: terisi otomatis saat nama cocok master; barang baru Ã¢â€ â€™ ikut insert master (default `Pcs`); barang terdaftar Ã¢â€ â€™ update master bila diubah.
- Sisa uji: inventory Tambah Data (baru + existing), Setujui pengajuan cabang, CSO 403, hapus baris-0.

## 12. Error & koreksi buku (ditemukan 16 Okt 2026)
- [ERROR-1 Ã¢â‚¬â€ bypass approval, buku inkonsisten] 2 pengajuan DITERIMA 15 Okt (Kertas Nasi GDG-021 Ãƒâ€”100, BOX SULTANA GDG-009 Ãƒâ€”500) status jalan penuh tapi **nol mutasi transfer** di kedua sisi; stok PUSAT utuh (184.500/4.700 = angka seed). Dugaan: flip status manual via Dashboard saat testing, lewat tanpa RPC `setujui_pengajuan`. Perlu jurnal koreksi manual (PUSAT KELUAR + cabang MASUK) setelah 3 fakta dikonfirmasi: tombol-UI vs manual? fisik sampai cabang? GDG-009 cabang=500 itu stok lama atau transfer ini?
- [ERROR-2 Ã¢â‚¬â€ versi fungsi live belum pasti] `migrasi_v2_2_fungsi.sql` Ã‚Â§Ã‚Â§2Ã¢â‚¬â€œ4 + `migrasi_pengajuan_restock.sql` Ã‚Â§Ã‚Â§1cÃ¢â‚¬â€œ2Ã¢â‚¬â€œ5 (termasuk fix `stok_lokasi`Ã¢â€ â€™`stock_lokasi`, `barang_masuk` + `tanggal_exp`, CHECK 6 status; RPC `batalkan_pengajuan` tidak dipakai app) sudah dikoreksi di repo tapi **belum di-run** di Dashboard. Verifikasi: cek definisi live `setujui_pengajuan` (ada blok keluar/terima? ejaan apa?) + uji 1 pengajuan qty-1 via UI.
- [OPEN] Seed Bagian B oleh user via Dashboard jalan (MASUK 16 Okt masuk); catat: qty GDG-031/GDG-032 beda dari `seed_normalisasi_pusat.sql` Ã¢â‚¬â€ pastikan disengaja. Transfer cabang MASUK `tanggal_exp` NULL (audit terputus di transfer; diterima sadar, carry-over opsional).
- Aturan main: ubah status pengajuan hanya via tombol app, jangan flip manual di Dashboard (langkah kirim/terima lolos tanpa RPC sehingga bypass tidak ketahuan).

## 13. M1 Ã¢â‚¬â€ Integrasi NICEPAY non-SNAP (VA) Ã¢â‚¬â€ 21 Okt 2026
### 13a. Riset NICEPAY non-SNAP (hasil uji sandbox, dasar implementasi)
- **Standar akun: non-SNAP** (`iMid` + `merchantKey`, jalur `/nicepay/direct/v2/*`). Bukan SNAP Ã¢â€ â€™ **tidak ada** `X-TIMESTAMP`/`X-SIGNATURE`; asumsi lama salah.
- Base URL: dev `https://dev.nicepay.co.id/nicepay` + `/direct/v2/{registration,inquiry,cancel}`; prod `https://www.nicepay.co.id/nicepay` (dipilih SDK lewat `isProduction`).
- **Token (SHA256 hex)** Ã¢â‚¬â€ request: `SHA256(timeStamp + iMid + referenceNo + amt + merchantKey)`; cancel: `Ã¢â‚¬Â¦+tXid+Ã¢â‚¬Â¦`; **notifikasi: `SHA256(iMid + tXid + amt + merchantKey)` Ã¢â‚¬â€ tanpa timestamp**. Notifikasi tidak punya signature Ã¢â€ â€™ token notifikasi satu-satunya bukti transfer.
- `timeStamp` = `yyyyMMddHHmmss` **WIB**. SDK (`helper.getTimestampOldFormat()`) memakai **waktu lokal server** Ã¢â€ â€™ wajib `process.env.TZ = 'Asia/Jakarta'` (Vercel = UTC Ã¢â€ â€™ token meleset 7 jam). Gejala: `transTm` dari NICEPAY beda 7 jam = TZ salah.
- Registrasi: `POST /direct/v2/registration`, `payMethod '02'` (VA; `'01'` = kartu), `currency 'IDR'`, `amt` **string**, `referenceNo`, `goodsNm`, `billingNm/Phone/Email/Addr/City/State/PostCd/Country`, `dbProcessUrl`, `bankCd 'CENA'`, `vacctValidDt/Tm`. Sukses = `resultCd '0000'`; respons field **camelCase**: `tXid`, `vacctNo` (bukan `txId`/`vaccNo`), `transTm`, `referenceNo`, `amt`, `bankCd`.
- **`referenceNo` TIDAK unik di NICEPAY** Ã¢â€ â€™ idempotensi wajib di sisi kita.
- Inquiry: `POST /direct/v2/inquiry` (`tXid`+`referenceNo`+`amt`). **`resultCd '0000'` BUKAN penanda lunas**; penentu = `status` (`0` paid, `1` reversal, `3` unpaid, `4` expired/cancel). `depositDt` ada di inquiry (tidak ada di notifikasi).
- Cancel: `POST /direct/v2/cancel` (`tXid`+`amt`, `cancelType '1'`) Ã¢â€ â€™ sukses **hanya kalau VA belum pernah dibayar**; kalau sudah Ã¢â€ â€™ `resultCd '9330'` (VA sudah dibayar) Ã¢â€ â€™ cukup tutup lokal, bukan error fatal.
- Notifikasi: `POST` **form-urlencoded** ke `dbProcessUrl`, User-Agent `Jakarta Commons-HttpClient/3.1`, field: `merchantToken, goodsNm, referenceNo, transTm, tXid, amt, vacctNo, instmntType, billingNm, matchCl, vacctValidDt, payMethod, bankCd, currency, instmntMon, vacctValidTm, transDt, status`; `status '0'` = deposit, `matchCl '1'` = nominal cocok. **Datang ~90 detik** setelah bayar Ã¢â€ â€™ butuh jalur Inquiry manual ("Cek status").
- Masa berlaku: `vacctValidDt` **10 tahun (2036) DITERIMA** Ã¢â€ â€™ "VA tidak ada expired" bisa diwujudkan.
- Sandbox `IONPAYTEST` = **auto-paid**: registrasi Ã¢â€ â€™ inquiry `status 3` Ã¢â€ â€™ `status 0` dalam hitungan detik (harus siap-siap-order di DB).
- SDK `nodejs-nicepay@1.1.1` (`node_modules/nodejs-nicepay/lib/`): `SecondApiVersion.requestAPI(body, endPoint)` menambah sendiri `timeStamp`+`iMid`+`merchantToken` (jadi **jangan kirim manual**); `requestPayment` = SNAP kartu (tak dipakai); `helper.generateMerchantToken` = hash SHA256 hex (dipakai ulang untuk token notifikasi); `Helper` **tidak** diekspor `index.js` Ã¢â€ â€™ satu-satunya jalan ke hash = `secondVersion.helper`; `clientSecret` Ã¢â€°Â  `merchantKey` (token pakai `merchantKey`; `clientSecret`/`privateKey` hanya untuk access token SNAP); `requestAPI` reject dengan objek response axios (`err.status`, `err.data`) Ã¢â€ â€™ **cek `resultCd` selalu**, jangan andalkan HTTP status.
- Cara uji: ngrok + `next dev`; `NICEPAY_DB_PROCESS_URL` harus menunjuk tunnel hidup (repo masih menyimpan URL ngrok lama).

### 13b. Keputusan yang dikunci (21 Okt 2026)
1. Opsi A timestamp: `process.env.TZ = 'Asia/Jakarta'` di `lib/payments/nicepay.ts` (bukan fungsi timestamp sendiri).
2. `merchantKey` (bukan `clientSecret`) di constructor `SecondApiVersion`; `isProduction` dari env `NICEPAY_IS_PROD === '1'`.
3. Panggil NICEPAY lewat `requestAPI` (token & timestamp dihitung SDK) Ã¢â€ â€™ **tidak** menulis `merchantToken`/`tokenCancel`/`timeStamp` sendiri. Helper buatan sendiri hanya: `tokenNotifikasi`, `verifikasiTokenNotifikasi`, `parseNotifikasi`.
4. `gateway_ref` transfer = **`trx:<tXid>`** (deviasi dari rancangan `sha256(tXid|amt|transDt|transTm)`) Ã¢â€ â€™ notifikasi & inquiry menghasilkan kunci idempotensi sama Ã¢â€ â€™ tak bisa dobel catat. Bayar manual = `manual:<uuid>`.
5. Role: **buat VA** = `seo`,`cso`,`branch_manager`; **catat bayar** = `seo`,`cso`,`branch_manager`,**`finance`** (PRD FR-05b butuh Finance untuk cash). Finance **tidak** boleh buat VA.
6. VA dibuat otomatis saat `metode_pembayaran === 'VA'`; **gagal VA tidak menggagalkan pesanan** Ã¢â€ â€™ response `warning`.
7. Status order **tidak** diubah otomatis saat lunas; `status_history` tidak disentuh M1.
8. `closing.kota`/`kode_pos` tetap NOT NULL (wajib di form + API); `closing.wilayah` diisi `auth.idLokasi`. `migrasi_closing_billing.sql` tidak perlu.

### 13c. Kontrak DB (diverifikasi 21 Okt 2026 via probe, bukan asumsi)
- RPC `public.buat_va_pending(p_order_id uuid, p_total numeric, p_reference_no text, p_raw jsonb) Ã¢â€ â€™ uuid` Ã¢â‚¬â€ exception `ORDER_TIDAK_ADA|BATAL|SUDAH_LUNAS|NOMINAL_INVALID`; membuat baris `PENDING` (`sumber='VA'`), **tidak** mengisi `va_number`/`gateway_ref` (diisi app setelah NICEPAY sukses).
- RPC `public.catat_bayar(p_order_id uuid, p_total numeric, p_sumber text, p_gateway_ref text, p_verified_by uuid, p_nama_pembayar text, p_nama_bank text, p_va_number text, p_raw jsonb) Ã¢â€ â€™ text` Ã¢â‚¬â€ kode hasil `OK|LUNAS|DUPLIKAT|LEBIH_BAYAR|BATAL|ORDER_TIDAK_ADA|NOMINAL_INVALID|SUMBER_INVALID`; `p_sumber` hanya `MANUAL|VA`; `DUPLIKAT` = `gateway_ref` sudah dipakai.
- View `v_status_pembayaran_order` Ã¢â‚¬â€ kolom persis: `id_pesanan, tipe_pembayaran, harga_final, total_terbayar, sisa_bayar, status_bayar` (probe 9 kandidat kolom: `sudah`/`total_bayar`/`sisa` **tidak ada**). `total_terbayar` = ÃŽÂ£`PAID&PAYMENT` Ã¢Ë†â€™ ÃŽÂ£`PAID&REFUND`; baris `PENDING` tidak dihitung Ã¢â€ â€™ **sumber hitung tunggal** (dipakai app + kedua RPC) Ã¢â€ â€™ jangan diubah.
- **Grant sudah dikunci**: `has_function_privilege('anon', Ã¢â‚¬Â¦) = false` untuk kedua RPC (verifikasi via query; probe: anon Ã¢â€ â€™ HTTP 401 `permission denied`) Ã¢â€ â€™ RPC hanya boleh lewat service role. `revoke execute` **sudah** dijalankan di DB.
- **Auth header**: secret key baru (`sb_secret_Ã¢â‚¬Â¦`) **wajib lewat header `apikey`** (Bearer saja Ã¢â€ â€™ 401); `createAdminClient()` (supabase-js) aman. Key lama (sudah dihapus) masih ada di `.env` Ã¢â€ â€™ harus diganti.
- Tabel `orders`/`closing`/`pembayaran` = **0 baris** (siap uji); `lokasi` 2 (PUSAT, BDG-RAYA); `users` 2 (role di `app_metadata`, kolom `users` cuma `id/role/is_active`).
- Yang belum: `alter view public.v_status_pembayaran_order set (security_invoker = on);` + `notify pgrst, 'reload schema';` (view masih owner-security Ã¢â€ â€™ anon bisa baca `id_pesanan`+nominal + sisa).

### 13d. Kode yang ada sekarang
- `lib/payments/nicepay.ts` Ã¢â‚¬â€ lapisan protokol: client SDK, `tokenNotifikasi`/`verifikasiTokenNotifikasi`/`parseNotifikasi`, `callApi` (pola `okCodes`, `['0000','9330']` untuk cancel), `buatVa`/`inquiry`/`batalVa`, tipe `NicepayResult` (`{ok:true,data}` | `{ok:false,error,status,code?}` Ã¢â‚¬â€ gaya repo `OrderResult`). Sisa 2 lint: `import { Currency }` tak terpakai + `require` tanpa disable comment.
- `lib/payments/pembayaran.ts` Ã¢â‚¬â€ lapisan bisnis: `sisaTagihan` (view, `null` kalau order tak ada), `vaAktif` (baris PENDING), `dataBilling` (closingÃ¢â€ â€™orderÃ¢â€ â€™lokasi), `buatVirtualAccount` (reuse VA aktif Ã¢â€ â€™ `buatVa` Ã¢â€ â€™ RPC `buat_va_pending` Ã¢â€ â€™ update `va_number`+`gateway_ref`), `tutupVaAktif` (cancel NICEPAY + `INVALID` lokal; baris tidak dihapus), `catatPembayaranManual` (validasi sisa Ã¢â€ â€™ RPC `catat_bayar`), `catatTransferVa` (verifikasi token Ã¢â€ â€™ RPC `catat_bayar` Ã¢â€ â€™ tutup VA bila LUNAS), `cekStatusVa` (inquiry Ã¢â€ â€™ notifikasi sintetis Ã¢â€ â€™ catat), `gatewayRefTrx` = `trx:<tXid>`.
- Pengecahan nama field (bug yang sudah diperbaiki, jangan dibalik): `tXid` (bukan `txId`), `vacctNo` (bukan `vaccNo`), `vacctValidTm` (bukan `vaccValidTm`), `>` (bukan `>>` untuk batas nominal).

### 13e. Sisa pekerjaan M1
1. **Route** (belum ada, nol importer): `POST /api/orders/[id]/va` (seo/cso/bm), `POST /api/orders/[id]/pembayaran` (`action: manual|cek_status`), `POST /api/webhook/nicepay` (form-urlencoded, **selalu 200**), exemption `/api/webhook/*` di `proxy.ts`, auto-VA + `warning` di `POST /api/closing`.
2. **UI**: badge Lunas/Sisa, panel VA (nomor VA, tombol Buat VA / Catat bayar / Cek status), riwayat pembayaran.
3. **DB**: jalankan `alter view Ã¢â‚¬Â¦ set (security_invoker = on)` + `notify pgrst`; (opsional) file migrasi SQL untuk rekonstruksi RPC bila DB baru.
4. **Uji**: closing metode VA Ã¢â€ â€™ VA otomatis; inquiry sebelum/sesudah bayar; notifikasi duplikat Ã¢â€ â€™ 1 baris; manual > sisa Ã¢â€ â€™ `LEBIH_BAYAR`; manual sebagian Ã¢â€ â€™ `ON_PROGRESS`; order BATAL Ã¢â€ â€™ ditolak; CSO lokasi lain Ã¢â€ â€™ 403; finance catat bayar boleh / buat VA 403; webhook token salah Ã¢â€ â€™ tidak tercatat; anon panggil RPC Ã¢â€ â€™ 401 Ã¢Å“â€œ sudah terverifikasi.
5. **Belum terbukti**: uji sandbox sungguhan (registrasi VA Ã¢â€ â€™ `resultCd '0000'`, `vacctNo` 16 digit, `transTm` = jam WIB) + print `raw` 1Ãƒâ€” untuk memastikan nama field respons inquiry (`billingNm` vs `payerName`).

## 14. M1 Ã¢â‚¬â€ Kode pembayaran selesai (22 Okt 2026) Ã¢â‚¬â€ MENUNGGU UJI MANUAL
> Status: `tsc` bersih Ã‚Â· `eslint` bersih (sisa 2 error pre-existing) Ã‚Â· `next build` sukses. Semua route & UI sudah ada; **belum pernah dites end-to-end** (butuh tunnel ngrok + sandbox).

### 14a. Keputusan yang dikunci (22 Okt 2026)
1. **Default metode bayar tetap `VA`** Ã¢â€ â€™ tiap closing baru otomatis daftar VA ke NICEPAY.
2. **`no_hp` format lokal `08Ã¢â‚¬Â¦`**: `NO_HP = /^08\d{8,10}$/` (lib/closing.ts:25 Ã¢â€ â€™ total 10Ã¢â‚¬â€œ12 digit, bukan `+62Ã¢â‚¬Â¦`) Ã¢â€ â€™ cocok dengan `billingPhone` NICEPAY. Pesan error "No HP diawali 08 dan minimal 10 angka" + `maxLength={14}` **konsisten** dengan regex. PENTING: format ini **tidak boleh balik** ke `+62` tanpa update regex + `pattern` input + pesan error. (Catatan Ã‚Â§14f soal selisih wording Ã¢â‚¬â€ sudah resolved: regex yang benar `^08\d{8,10}$`, bukan `^08\d{10,12}$`.)
3. **`kode_pos` & `no_hp` tetap `text`** (bukan int): nol di depan & format 5 digit harus utuh (`01100` Ã¢â€ â€™ int jadi `1100`). Jaminan digits-only datang dari regex, bukan tipe kolom.
4. **`closing.kota` & `closing.kode_pos` = NOT NULL** (probe) Ã¢â€ â€™ wajib diisi form; `closing.wilayah` nullable Ã¢â€ â€™ diisi `auth.idLokasi`.
5. **Role**: buat VA = `seo,cso,branch_manager`; catat bayar = +`finance` (PRD FR-05b). Finance tak boleh buat VA.
6. **Status order TIDAK diubah otomatis saat lunas** (Ã‚Â§13b.7) Ã¢â€ â€™ sinyal lunas = badge + panel; FR-06 "siap produksi" belum.
7. **Revoke SELECT sudah dijalankan user** (22 Okt): `closing, orders, order_lines, order_olahan, pembayaran, v_order_totals, v_status_pembayaran_order` Ã¢â€ â€™ anon 401 Ã¢Å“â€œ (probe publishable key). View sudah `security_invoker=on` (probe 13c usang). Tabel master/operasional (`inventory, paket, stock_lokasi, mutasi_stock, v_stock, pengajuan, users, status_history, order_items, lokasi, olahan, olahan_item, pengeluaran_gudang`) **masih publik** Ã¢â‚¬â€ revoke opsional (tidak merusak app: semua baca via service role).
8. **Auto-VA pakai `buatVirtualAccount`** (bisnis), BUKAN `buatVa` (protokol) Ã¢â‚¬â€ `buatVa` tak sentuh DB (tak ada baris `pembayaran`, tak idempoten, tak bisa dibatalkan).

### 14b. File yang berubah (22 Okt 2026)
- `lib/closing.ts` Ã¢â‚¬â€ `NO_HP` (08-based) + `KODE_POS` (5 digit) + `isKotaValid` (tak boleh kosong) + `isKodePosValid`. **Pesan validasi TIDAK disimpan sebagai konstanta** (keputusan user 22 Okt: "jangan hard code") Ã¢â€ â€™ kalimat ditulis langsung di dalam `if`/`return` di form & API. Aturan (regex + validator) tetap terpusat di sini supaya tak melenceng; kalimat ada 2x (form & API) dan harus kept in sync manual.
- `app/(app)/closing/tambah/form-closing-baru.tsx` Ã¢â‚¬â€ field Kota + Kode Pos, body POST kirim `kota` + **`kode_pos`** (bukan `kodePos`). **Opsi 3 (22 Okt)**: atribut `pattern` **dihapus** (bubble native "Please match the requested format." tak informatif) Ã¢â€ â€™ validasi format pindah ke JS: pesan inline di bawah field saat `onBlur` (`aria-invalid` + `aria-describedby`), `maxLength`/`inputMode="numeric"` tetap; `validateExtra` jadi jaring kedua saat submit. `required` tetap (bubble "Please fill out this field" cuma untuk field kosong).
- `app/api/closing/route.ts` Ã¢â‚¬â€ validator kota/kode_pos (400), trim, `insert` closing ikut `kota,kode_pos,wilayah=auth.idLokasi`, **auto-VA** saat `metode_pembayaran==='VA'` (gagal Ã¢â€ â€™ `warning`, tak menggagalkan pesanan), response `+va_number`.
- `app/api/orders/[id]/va/route.ts` (BARU) Ã¢â‚¬â€ POST, role seo/cso/bm, scope (SEO=cso_id self, CSO=same id_lokasi), tolak `BATAL`, `buatVirtualAccount` Ã¢â€ â€™ `{va_number,total_bayar,reused}`.
- `app/api/orders/[id]/pembayaran/route.ts` (BARU) Ã¢â‚¬â€ POST, role seo/cso/bm/finance, `action:'manual'` Ã¢â€ â€™ `catatPembayaranManual` (nominal = sisa, nama, bank), `action:'cek_status'` Ã¢â€ â€™ `cekStatusVa`; balas `{ok,code,message,sisa_bayar}`.
- `app/api/webhook/nicepay/route.ts` (BARU) Ã¢â‚¬â€ POST form-urlencoded, tanpa sesi, **selalu 200** (NICEPAY retry kalau non-200), verifikasi `merchantToken` (satu-satunya bukti), order = `referenceNo` (= `id_pesanan`), idempoten `trx:<tXid>`.
- `lib/auth/access.ts` Ã¢â‚¬â€ `PUBLIC_ROUTES += '/api/webhook'` (proxy tak boleh demand sesi untuk webhook).
- `lib/payments/types.ts` (BARU) Ã¢â‚¬â€ tipe bersama (`PembayaranRow`, `Tagihan`, `KodeBayar`, `NicepayResult`, `VaInput`, `NotifikasiVa`, Ã¢â‚¬Â¦) dipisah dari `pembayaran.ts`/`nicepay.ts` (yang `server-only`) Ã¢â€ â€™ tak boleh diimpor client component. Hanya `types.ts` yang diekspor; `pembayaran.ts` **import saja, tanpa re-export**.
- `lib/payments/pembayaran.ts` Ã¢â‚¬â€ `+tagihanBatch` & `+riwayatBatch` (1 query per sumber, bukan per order); `PembayaranRow` += `nama_pembayar/nama_bank/created_at`.
- `lib/payments/nicepay.ts` Ã¢â‚¬â€ `isProduction: false` **hardcoded** (ikut docs NICEPAY; env `NICEPAY_IS_PROD` dihapus dari `.env`); `require()` diberi disable comment (SDK CJS tanpa tipe).
- `app/(app)/orders/_components/panel-bayar.tsx` (BARU) Ã¢â‚¬â€ badge lunas/sisa, nomor VA + salin, tombol **Buat VA**/**Cek status**, form **Catat bayar** (nominal default = sisa), riwayat pembayaran.
- `app/(app)/orders/page.tsx` Ã¢â‚¬â€ `metode_pembayaran` ikut select; 2 query batch pembayaran Ã¢â€ â€™ props; `canPay`/`canMakeVa` per role.
- `app/(app)/orders/daftar-orders.tsx` Ã¢â‚¬â€ badge **Lunas** di samping pill status + `<PanelBayar>` di blok Rincian.
- `app/(app)/closing/page.tsx` + `daftar-closing.tsx` Ã¢â‚¬â€ 1 baris ringkas per order (`lunas`/`sisa RpÃ¢â‚¬Â¦` + `VA Ã¢â‚¬Â¦`) supaya nomor VA kelihatan dari daftar Closing.
- `.env` Ã¢â‚¬â€ **tanpa** `NICEPAY_IS_PROD` (isProduction hardcoded di kode). Ã¢Å¡Â Ã¯Â¸Â File ini sempat rusak (Add-Content menyambung baris `NICEPAY_DB_PROCESS_URL`) Ã¢â€ â€™ sudah dirapikan; **jangan pakai `Add-Content` untuk .env**.

### 14c. Uji manual yang MASIH harus dijalankan ( Checklist )
1. Tunnel ngrok hidup Ã¢â€ â€™ `NICEPAY_DB_PROCESS_URL` (`/api/webhook/nicepay`).
2. CSO Ã¢â€ â€™ Closing baru (no HP `08Ã¢â‚¬Â¦`, kota, kode pos 5 digit, metode VA) Ã¢â€ â€™ `va_number` terisi; VA tampil di `/closing` + `/orders`.
3. Sandbox `IONPAYTEST` auto-paid Ã¢â€ â€™ **Cek status** Ã¢â€ â€™ badge Lunas; riwayat 1 baris `PENDING` (VA) + 1 baris `PAID`.
4. Notifikasi duplikat Ã¢â€ â€™ tetap 1 baris (`gateway_ref` unik).
5. Notifikasi `merchantToken` salah Ã¢â€ â€™ tidak tercatat, tetap 200.
6. Catat bayar > sisa Ã¢â€ â€™ `LEBIH_BAYAR`; sebagian Ã¢â€ â€™ `ON_PROGRESS`; order `BATAL` Ã¢â€ â€™ ditolak.
7. Finance: catat bayar boleh / buat VA 403. CSO lokasi lain 403.
8. Probe anon `GET /rest/v1/orders` Ã¢â€ â€™ 401 Ã¢Å“â€œ (sudah terbukti).

### 14d. Sisa pekerjaan (belum dikerjakan)
1. **SQL opsional** (user, Dashboard): `alter table public.closing add constraint closing_no_hp_check check (no_hp ~ '^08[0-9]{8,10}$'), add constraint closing_kode_pos_check check (kode_pos ~ '^[0-9]{5}$');` (tabel 0 baris Ã¢â€ â€™ aman; regex **wajib selaras** dengan kode `^08\d{8,10}$`) + `notify pgrst, 'reload schema';`.
2. **`orders.harga_final` int4** Ã¢â€ â€™ batas Rp 2.147.483.647; order Grosir/Reseller yang lewat itu akan overflow Ã¢â€ â€™ `alter column harga_final type numeric(14,2)` (keputusan user belum).
3. **Revoke SELECT** tabel master/operasional (opsional, Ã‚Â§14a.7).
4. **Fallback `billingPhone`**: kalau sandbox menolak `08Ã¢â‚¬Â¦`, normalisasi ke `62Ã¢â‚¬Â¦` di `dataBilling` (1 baris).
5. **NICEPAY prod** (belum; jangan sentuh sebelum semua uji sandbox hijau): (a) `lib/payments/nicepay.ts` Ã¢â€ â€™ `isProduction: true` (1 literal Ã¢â‚¬â€ `Config` milih `www.nicepay.co.id`, selama `false` sistem selalu kena endpoint dev), (b) `.env`: `NICEPAY_MERCHANT_ID`/`NICEPAY_MERCHANT_KEY` prod + `NICEPAY_DB_PROCESS_URL` prod, (c) uji webhook prod sekali (notifikasi sungguhan + inquiry), (d) rotasi/retir secret sandbox.
6. **PRD FR-06** "order masuk tahap produksi" Ã¢â‚¬â€ badge lunas sudah jadi sinyal; auto-`diproses` belum (Ã‚Â§13b.7).
7. **Rotasi secret** bila dianggap bocor: `SUPABASE_SERVICE_KEY` & `NICEPAY_MERCHANT_KEY` pernah tercetak prefix-nya di output terminal (22 Okt 2026).

### 14e. Fix hydration error (22 Okt 2026)
Error: *"Hydration failed because the server rendered text didn't match the client"* (ditunjuk di `order-sections.tsx`, padahal itu turunan dari `OrderForm` Ã¢â€ â€™ `BayarSection` yang nilainya datang dari draft). **3 sumber mismatch**, semuanya diperbaiki:
1. **`hooks/use-draft.ts`** (penyebab langsung) Ã¢â‚¬â€ `useState(() => baca(key))` membaca `localStorage` **di inisialisasi state** Ã¢â€ â€™ render pertama client Ã¢â€°Â  HTML server. Diganti `useSyncExternalStore` (server & render pertama client sama-sama pakai `getServerSnapshot` = tanpa draft; snapshot = **string mentah** supaya referensial stabil; parsing saat render). Bonus: sinkron antar-tab sungguhan (event `storage` + event lokal `EV_DRAFT`) Ã¢â‚¬â€ hook lama cuma menulis, tak pernah membaca perubahan tab lain meski docstring menjanjikan.
2. **`lib/utils/format.ts` `fmtDate`** Ã¢â‚¬â€ `toLocaleDateString('id-ID')` tanpa `timeZone` Ã¢â€ â€™ server (Vercel **UTC**) vs browser (**WIB**) beda tanggal: `2026-10-22T20:00Z` Ã¢â€ â€™ 22/10 (UTC) vs 23/10 (WIB). Ditambah `timeZone: 'Asia/Jakarta'`.
3. **`lib/closing.ts` `tenggatLabel` + `daftar-orders.tsx` `terlambat` + `inventory/stock/daftar-stock.tsx` `statusExp`** Ã¢â‚¬â€ `new Date().toDateString()` = "hari" lokal server vs browser Ã¢â€ â€™ badge H-1/H-2 bisa beda. Dibuat helper `hariWIB()` (hari dalam zona WIB, ada di **`lib/closing.ts:64`** Ã¢â‚¬â€ bukan `lib/utils/format.ts`) Ã¢â€ â€™ deterministik di semua zona.
- **Bonus (bug prod, bukan hydration)**: `app/(app)/orders/[id]/ubah/page.tsx` `toLocalInput` pakai `getFullYear/getHours` (zona server) Ã¢â€ â€™ di prod (UTC) jadwal geser **7 jam** saat ditampilkan di form. Diganti konversi eksplisit UTC+7.
- Bukti determinisme: `hariWIB`/`fmtDate`/`tenggatLabel` menghasilkan output **identik** di TZ `UTC`, `Asia/Jakarta`, `America/New_York` (dicek via `node --experimental-strip-types`).

### 14f. Pesan validasi per kolom (22 Okt 2026) Ã¢â‚¬â€ Opsi B
Semua pesan validasi form **pindah ke kolomnya masing-masing** (bukan satu area di bawah form). `TotalBar` (order-sections.tsx:601) kini hanya untuk error **global** (balasan API, "Jaringan bermasalah").
- **Kontrak baru**: `order-form.tsx` Ã¢â€ â€™ `export type FieldErrors = Record<string, string>`; `validateExtra?: (v) => FieldErrors` (ganti `string | null`); prop baru `onFieldErrors?: (errs) => void`.
- **`order-form.tsx`**: `ownErrors()` Holds validasi milik OrderForm (paket, daging, jeroan, kirim, tiba, tanggal, metode) Ã¢â€ â€™ peta; `submit()` merge `ownErrors()` + `validateExtra()` Ã¢â€ â€™ kalau ada isinya: `setFieldErrors` + `onFieldErrors` + **tidak submit**; `clearErr(key)` supaya pesan hilang begitu field diperbaiki.
- **`order-sections.tsx`**: `PaketSection` +`error`; `OlahanSection` +`errorDaging`/`errorJeroan`; `BayarSection` +`errorMetode`/`errorTanggal`/`errorKirim`/`errorTiba` Ã¢â‚¬â€ tiap slot `<p className="text-sm text-red-600">` + `aria-invalid` + `aria-describedby`.
- **`form-closing-baru.tsx`**: 2 state `errHp`/`errPos` Ã¢â€ â€™ **satu** `fieldErrors` (peta, kunci = nama field); `<p>` per kolom di `nama, no_hp, alamat, kota, kode_pos, jenis_customer` (+ `sumber`, `email` tanpa pesan); `validateExtra` Ã¢â€ â€™ peta.
- **`form-ubah-order.tsx`**: `validateExtra` dihapus (validasi metode kini di `OrderForm`).
- **API** (`app/api/closing/route.ts`): balasan 400 field-level sekarang `{ error, field }` Ã¢â€ â€™ wrapper menandai **kolom yang tepat** (`setFieldErrors({ [field]: error })`), pesan tetap muncul di bawah form juga.
- Kalimat "minimal 10 angka" vs regex Ã¢â‚¬â€ **SELESAI**: regex di kode `NO_HP = /^08\d{8,10}$/` (total 10Ã¢â‚¬â€œ12 digit) + `maxLength={14}` + pesan "diawali 08 dan minimal 10 angka" Ã¢â€ â€™ konsisten. (Catatan lama yang menyebut `^08\d{10,12}$` usang.)

## 15. Refactor `lib/` + fitur yang belum terdokumentasi (22 Okt 2026)
### 15.1. Restrukturisasi `lib/` (pecah file, logika preservasi)
8 file flat di HEAD (`access`, `auth`, `format`, `order-status`, `orders`, `inventory`, `pusat`, `pengajuan`) dihapus Ã¢â€ â€™ 5 subfolder baru (`auth/`, `inventory/`, `orders/`, `payments/`, `utils/`; `supabase/` sudah ada). Perbandingan baris-per-baris dengan `git show HEAD:<path>`: identik (kecuali `resolve.ts` yang sudah punya guard resep).
- `lib/access.ts` Ã¢â€ â€™ `lib/auth/access.ts` (`ROUTE_ACCESS`, `ROUTE_LABELS`, `COMMON_ROUTES`, `PUBLIC_ROUTES`, `HOME_BY_ROLE`, `publicRoute()`, `canAccess()`).
- `lib/auth.ts` Ã¢â€ â€™ `lib/auth/auth.ts` (`requireRole` + `requireApiRole`, `server-only`).
- `lib/format.ts` Ã¢â€ â€™ `lib/utils/format.ts` (`fmtRp`, `fmtNum`, `fmtDate` + `timeZone:'Asia/Jakarta'`).
- `lib/order-status.ts` Ã¢â€ â€™ `lib/orders/status.ts` (`ORDER_STATUS`, `TIPE_BAYAR`, `METODE_PEMBAYARAN` Ã¢â‚¬â€ **client-safe**, tanpa `server-only`).
- `lib/orders.ts` Ã¢â€ â€™ `lib/orders/{create,persist,resolve,status,types,update}.ts`: `create.ts` = `createOrderFromDetail()`; `persist.ts` = `insertRincian()` + `cleanupOrder()`; `resolve.ts` = `resolveRincian()` (satu sumber hitung + cek stok + guard resep); `update.ts` = `updateOrderRincian()`; `types.ts` = `OrderResult`, `RincianOk`, `AddonIn`, `InventoryIn`, `RincianIn`, `OrderDetailIn`, `EditRincianIn`.
- `lib/inventory.ts` Ã¢â€ â€™ `lib/inventory/inventory.ts` (`cocokkanSku()` pure + `resolveSku()` namaÃ¢â€ â€™SKU master).
- `lib/pusat.ts` Ã¢â€ â€™ `lib/inventory/pusat.ts` (`catatMasuk`, `ubahMinStock`, `hapusStokLokasi` Ã¢â‚¬â€ **nama fn bukan `hapusStokPusat`**).
- `lib/pengajuan.ts` Ã¢â€ â€™ `lib/inventory/pengajuan.ts` (lihat 15.3).
- `lib/payments/{nicepay,pembayaran,types}.ts` Ã¢â‚¬â€ **baru langsung di subfolder** (tak pernah flat); lihat Ã‚Â§14b.

### 15.2. CRUD Resep Ã¢â‚¬â€ SUDAH IMPLEMENTASI FULL (bukan read-only lagi)
- `lib/resep.ts` (BARU): `listResep()` (paket PAKET aktif + `paket_items` + master `inventory` + stok `v_stock` per lokasi), `addResep()` (validasi paket aktif/PAKET, SKU ada, qty integer Ã¢â€°Â¥1, anti-duplikat `(id_paket,sku)`), `updateResepQty()` (qty saja, **tanpa PUT**), `deleteResep()`.
- `app/api/resep/route.ts` (BARU): `GET` (cso, filter `q`, `limit` 1Ã¢â‚¬â€œ30), `POST`, `PATCH`, `DELETE` Ã¢â‚¬â€ **semua role `cso`**.
- `app/(app)/resep/[idPaket]/page.tsx` + `form-resep.tsx`: tabel bahan (SKU/nama/qty/satuan/stok), edit-inline qty, tombol Hapus, form Tambah + saran SKU (debounce 300 ms, Ã¢â€ â€˜Ã¢â€ â€œ/Enter/Escape).
- `app/(app)/resep/daftar-resep.tsx`: grouping per nama paket + badge **"N tanpa resep Ã¢â‚¬â€ order ditolak"** + link "Edit resep".
- **Guard anti lolos sunyi** (butir Ã‚Â§10 "Terbuka" Ã¢â‚¬â€ SUDAH): `lib/orders/resolve.ts:68` Ã¢â€ â€™ order ditolak `Paket belum punya resep - isi di menu Resep dulu`. Add-on tanpa resep tetap lolos (sesuai komentar).

### 15.3. Alur pengajuan restock Ã¢â‚¬â€ 6 status (bukan 3)
Status: `DIAJUKAN Ã¢â€ â€™ DISETUJUI Ã¢â€ â€™ DIKIRIM Ã¢â€ â€™ DITERIMA`, plus `DITOLAK` & `DIBATALKAN` (CHECK di `migrasi_pengajuan_restock.sql` baris 31). `DIBATALKAN` hanya untuk data lama; app tidak lagi menulis status ini.
- `lib/inventory/pengajuan.ts`: `buatPengajuan()`, `setujuiPengajuan()` (RPC), `kirimPengajuan()` (DISETUJUIÃ¢â€ â€™DIKIRIM, **tanpa** gerakan stok), `tolakPengajuan()`, `terimaPengajuan()` (DIKIRIMÃ¢â€ â€™DITERIMA), `batalPengajuan()` (CSO tarik, hanya saat DIAJUKAN).
- `app/api/pengajuan/[id]/route.ts` PATCH `aksi`: `setuju`/`kirim`/`tolak` (role inventory) + `terima` (role cso, lokasi sama Ã¢â€ â€™ 403 bila beda). `batal` bukan aksi yang valid.
- `app/api/pengajuan/route.ts` Ã¢â‚¬â€ `DELETE` (BARU): CSO tarik pengajuannya (`?id=`).
- Pisah responsibility: **Setujui & Kirim = pusat (inventory)**; **Terima = cabang (CSO)**; **Batalkan = CSO pemilik saat DIAJUKAN**. Inventory tidak boleh membatalkan.

### 15.4. API & komponen lain yang belum pernah didokumentasikan
- `app/api/inventory/search/route.ts` (BARU): `GET ?q=&limit=` (role seo/cso), scoping `stock_lokasi` per `id_lokasi`, join `inventory(sku,nama_barang,satuan)`, sanitasi karakter `or()` (`%(),` dibuang), limit 1Ã¢â‚¬â€œ50. Dipakai form resep & form pengajuan sebagai dropdown saran.
- `app/(app)/inventory/_components/`: `form-stok.tsx` (modal "Tambah Data" adaptif: mode Terdaftar/Baru, SKU auto, satuan, tanggal exp, validasi inline), `input-cls.ts` (`inputCls` Ã¢â‚¬â€ class string input bersama), `status-stock.ts` (`StockKind` normal/low/habis, `PILL_STOCK`, `KIND_LABEL` Aman/Menipis/Habis, `emptyMsg()`, `statusStock()`).
- `app/(app)/orders/_components/panel-bayar.tsx` (BARU): badge `LUNAS`/`ON_PROGRESS`/`BELUM_BAYAR` + "Sisa RpÃ¢â‚¬Â¦", blok VA (nomor + Salin + Cek status), form **Catat bayar** (nominal default = sisa, nama, bank), tombol **Buat Virtual Account** (hanya saat `metode==='VA'` && belum ada VA && belum lunas), riwayat pembayaran (tanggal, nominal, sumber `transfer VA`/`manual`, nama, bank, pill `PAID`/`PENDING`). Dirender hanya di dalam blok "Rincian" (`daftar-orders.tsx:536`).
- `app/api/closing/route.ts`: kolom `kota`,`kode_pos`,`wilayah` ikut select+insert; validator field-level (400 `{error, field}`); **auto-VA** saat `metode_pembayaran==='VA'` Ã¢â€ â€™ gagal = `warning` (tak menggagalkan pesanan); response `+va_number`; `warnings[]` (no-HP duplikat digabung dengan warning VA).
- `app/(app)/closing/tambah/page.tsx`: tambah query `lokasi(nama, jenis)` Ã¢â‚¬â€ **hasilnya tak dipakai** (dead query, belum dibersihkan).

## 16. Selisih vs PRD (per 23 Okt 2026)
- **Nespay Ã¢â€ â€™ NICEPAY**: PRD Ã‚Â§5 FR-05 masih menyebut Nespay; implementasi = **NICEPAY non-SNAP** (Ã‚Â§13a). PRD belum diperbarui Ã¢â‚¬â€ koreksi dokumentasi, bukan kode.
- **FR-04 (VA/Cash)** Ã¢Å“â€œ ter-cover (VA NICEPAY + catat bayar manual).
- **FR-05 (webhook)** Ã¢Å“â€œ ter-cover (notifikasi NICEPAY + Inquiry manual "Cek status").
- **FR-05b (konfirmasi Cash)** Ã¢Å“â€œ ter-cover (catat bayar manual oleh finance/cso).
- **FR-06** Ã¢Å“â€” **belum**: badge lunas = sinyal, auto-`diproses` belum (Ã‚Â§13b.7, Ã‚Â§14d.6).
- **FR-08 (dashboard Branch Manager)** Ã¢Å“â€” belum; **FR-11 (reset password mandiri pengguna)** Ã¢Å“â€” belum (Could Have; tanpa modul Admin)
- **FR-01/02/03/07/12** Ã¢Å“â€œ ter-cover.
- **FR-ADD (draft)** ter-cover parsial (add-on + `harga_final` sudah ada; status desain masih DRAFT di PRD Ã‚Â§5).

## 17. M2 Ã¢â‚¬â€ Normal VA per-attempt (23 Okt 2026)
> Keputusan: **bukan** Static/Fix Open. MID hanya mendukung `Created VA Type = Normal`, jadi setiap customer mau bayar dibuat VA baru.

- 1 VA = 1 percobaan bayar; nominal = sisa tagihan saat VA dibuat; berlaku 1x24 jam.
- VA lama dibatalkan lebih dulu lewat `/direct/v2/cancel`; kalau NICEPAY balas `9330` (sudah dibayar), lakukan inquiry/rekonsiliasi sebelum membuat VA baru.
- Setelah pembayaran VA/manual (termasuk sebagian), VA aktif dinonaktifkan; pembayaran berikutnya wajib VA baru.
- Pembayaran telat ke VA lama tetap dicari lewat `va_number` (baris `INVALID`), supaya uang tidak hilang. Selisih lebih bayar dicatat `INVALID` dengan `gateway_ref=overpay:<tXid>`.
- Order `BATAL` ikut membatalkan VA aktif.
- Tidak ada kolom/tabel baru; `va_customer_id`, endpoint static, dan migrasi DB tidak dipakai.
- UI: tombol **Buat VA** / **Ganti VA**, riwayat menandai `kelebihan bayar` / `order batal`.
- Status: `tsc` bersih; lint hanya error pre-existing. **Belum E2E**; checklist: VA pertama Ã¢â€ â€™ ganti VA Ã¢â€ â€™ bayar Ã¢â€ â€™ webhook Ã¢â€ â€™ pembayaran manual sebagian Ã¢â€ â€™ VA baru untuk sisa Ã¢â€ â€™ duplikat/overpay Ã¢â€ â€™ cancel gagal Ã¢â€ â€™ order BATAL.

## 18. ~~Rencana~~ Ã¢â‚¬â€ VA cicilan + verifikasi pembayaran VA lama (DIGANTI Ã‚Â§19)
> Status: **DIBATALKAN 26 Okt 2026**. Rencana VERIFY/antrean setujui-tolak tidak dipakai.
> Diganti **Opsi A: VA cicilan tanpa VERIFY** Ã¢â‚¬â€ lihat Ã‚Â§19.
> Fokus: VA saja. Pembayaran cash/transfer manual tetap seperti sekarang.

### 18.1. Keputusan yang disepakati
1. Customer memilih nominal cicilan; **staff** yang menginput nominal.
2. Tidak ada VA otomatis saat closing/order dibuat.
3. Satu VA aktif per order. Jika staff membuat VA baru, VA lama dibatalkan lebih dulu.
4. Tidak ada VA otomatis setelah pembayaran; staff membuat VA berikutnya.
5. Nominal: `> 0` dan `<= sisa`; tidak ada minimum khusus.
6. VA berlaku 1 hari (sampai 23:59:59 WIB besok).
7. Pembayaran ke VA aktif: webhook langsung sah, sisa berkurang, tanpa verifikasi staff.
8. Pembayaran ke VA lama/expired: ditahan sebagai `VERIFY`; belum mengurangi sisa.
9. Verifikasi: `finance` + `branch_manager`; setuju/tolak.
10. Setuju: pembayaran masuk, sisa berkurang, kelebihan dicatat, VA aktif ditutup.
11. Tolak: sisa tetap, dana ditandai perlu refund manual.
12. Webhook jalur utama; Ã¢â‚¬Å“Cek statusÃ¢â‚¬Â manual cadangan; belum ada cron.
13. Pembayaran telat ke VA lama tetap dicatat (setelah verifikasi), tidak hilang.
14. UI antrean verifikasi: **belum final**; saran panel order + badge daftar order (opsi 1).

### 18.2. Alur target
1. Order dibuat dengan metode VA Ã¢â€ â€™ **tidak ada VA**.
2. Customer setuju bayar Rp X Ã¢â€ â€™ staff input X di panel.
3. Server validasi; cancel VA aktif (jika ada); buat VA Nicepay nominal X; RPC `buat_va_pending` dengan `p_total = X`.
4. Customer bayar VA X.
5. Webhook:
   - VA aktif Ã¢â€ â€™ `catat_bayar` otomatis; tutup VA; sisa turun.
   - VA lama/expired Ã¢â€ â€™ insert baris `VERIFY`; **jangan** panggil `catat_bayar`; **jangan** tutup VA aktif.
6. Jika webhook telat/gagal untuk VA aktif Ã¢â€ â€™ staff klik Ã¢â‚¬Å“Cek statusÃ¢â‚¬Â Ã¢â€ â€™ inquiry Ã¢â€ â€™ catat.
7. Finance/BM melihat antrean `VERIFY` Ã¢â€ â€™ setujui/tolak.
8. Setuju Ã¢â€ â€™ catat pembayaran `applied = min(total, sisa)`; catat overpay; tutup VA aktif; update baris `VERIFY`.
9. Tolak Ã¢â€ â€™ update baris `VERIFY`; tandai perlu refund; VA aktif tetap.
10. Staff buat VA berikutnya saat customer mau bayar lagi.

### 18.3. Perubahan kode yang direncanakan
- `lib/payments/pembayaran.ts`
  - `buatVirtualAccount(admin, orderId, nominal?)`:
    - `nominal` opsional; `undefined` = sisa penuh (kompatibel dengan pemanggil lama).
    - validasi `Number.isFinite`, bulat, `> 0`, `<= sisa` **sebelum** cancel.
    - setelah cancel, baca ulang sisa; tolak `NOMINAL_INVALID` jika `nominal > sisa` baru.
    - gunakan `nominal` untuk `buatVa` dan `p_total`.
  - `catatTransferVa`:
    - bedakan VA aktif vs VA lama/expired.
    - VA aktif: perilaku sekarang (auto `catat_bayar`, tutup VA).
    - VA lama: insert baris `VERIFY` (`gateway_ref` mis. `hold:<tXid>`, `raw_payload.kind='LATE_VA'`), tidak mengubah sisa, tidak menutup VA aktif.
    - idempoten: `hold:<tXid>` unik; webhook duplikat tidak dobel.
  - `cekStatusVa`: tetap untuk VA aktif; **belum** mencakup VA lama. Opsi lanjutan: cek per baris VA lama / tombol di riwayat.
  - Fungsi baru `verifikasiPembayaranVa(admin, orderId, idBayar, aksi, verifiedBy)`:
    - hanya untuk baris `VERIFY`.
    - setuju: hitung `applied = min(total_bayar, sisa)`; catat PAID via `catat_bayar`/insert; catat overpay; tutup VA aktif; update baris `VERIFY`.
    - tolak: update baris `VERIFY` + `raw_payload.kind='LATE_VA_REJECTED'`; sisa tetap; VA aktif tetap.
- `app/api/orders/[id]/va/route.ts`
  - terima `body.total` opsional; kirim ke `buatVirtualAccount`.
- `app/api/orders/[id]/pembayaran/route.ts`
  - tambah action `verifikasi_va` (atau route baru) dengan `id_bayar` + `aksi: 'setuju'|'tolak'`; guard `finance`/`branch_manager`.
- `app/api/closing/route.ts`
  - hapus/disable auto-VA di sekitar baris 159; `va_number` null; warning lain tetap.
- `app/(app)/orders/_components/panel-bayar.tsx`
  - input **Nominal VA** untuk role pembuat VA; default/placeholder = VA aktif atau sisa; validasi client.
  - tombol Buat/Ganti VA mengirim `{ total }`.
  - blok **VERIFY** untuk finance/BM: nominal, VA, waktu, tombol Setujui/Tolak.
  - label riwayat: `va:` = penerbitan VA, `trx:` = transfer VA, `hold:` = menunggu verifikasi, `overpay:` = kelebihan; sembunyikan/beri label VA `INVALID` yang sudah diganti.
  - badge Ã¢â‚¬Å“Perlu verifikasiÃ¢â‚¬Â (jika opsi 1).
- `progress.md`
  - update status setelah implementasi, bukan sekarang.

### 18.4. Data/DB
- `v_status_pembayaran_order` hanya menghitung `PAID&PAYMENT` Ã¢â€ â€™ baris `VERIFY` aman tidak menambah sisa.
- Jangan pakai `PENDING` untuk baris `VERIFY`: `vaAktif` menganggap PENDING sebagai VA aktif dan unique partial index bisa bentrok. Perlu status baru `VERIFY` (atau mekanisme setara) + update CHECK constraint/UI/query. **Migrasi diperlukan** untuk status ini; belum ada file migrasi.
- RPC `buat_va_pending` perlu dicek: apakah menerima `0 < p_total <= sisa`. Jika memaksa `p_total = sisa`, perlu migrasi untuk melonggarkan. Ini prasyarat eksekusi.
- `catat_bayar` tetap dipakai untuk mencatat pembayaran yang disetujui; idempotensi lewat `gateway_ref`.
- Baris `VERIFY` harus punya `gateway_ref` unik (mis. `hold:<tXid>`) agar webhook duplikat tidak dobel.
- Tidak perlu tabel cicilan baru.

### 18.5. Edge case yang harus dijaga
- Nominal `> sisa`, `<= 0`, atau desimal Ã¢â€ â€™ tolak.
- VA lama sudah dibayar saat staff klik Ganti VA Ã¢â€ â€™ inquiry/rekonsiliasi; jangan buat VA baru dengan nominal basi.
- VA aktif sudah dibayar saat webhook VA lama masuk Ã¢â€ â€™ VA lama ditahan; VA aktif ditutup setelah verifikasi disetujui.
- Dua pembayaran masuk berurutan Ã¢â€ â€™ andalkan `catat_bayar`/`LEBIH_BAYAR` dan idempotensi.
- Pembayaran lama > sisa Ã¢â€ â€™ `applied = sisa`, selisih overpay.
- Order `BATAL` Ã¢â€ â€™ VA aktif ditutup; pembayaran VA lama yang masuk **belum diputuskan** (saran: tahan/refund, jangan auto).
- VA expired tetapi masih PENDING lokal Ã¢â€ â€™ anggap tidak aktif; pembayaran ditahan.
- Webhook gagal untuk VA lama Ã¢â€ â€™ belum ada jalur Ã¢â‚¬Å“Cek statusÃ¢â‚¬Â; catat sebagai risiko/pekerjaan lanjutan.
- Manual cash/transfer tetap menutup VA aktif seperti sekarang.

### 18.6. Uji yang direncanakan
- Closing VA Ã¢â€ â€™ tidak ada VA otomatis.
- Staff buat VA Rp1 jt dari sisa Rp3,1 jt Ã¢â€ â€™ bayar Ã¢â€ â€™ webhook Ã¢â€ â€™ sisa Rp2,1 jt; tidak ada VA otomatis.
- Staff buat VA Rp2,1 jt Ã¢â€ â€™ bayar Ã¢â€ â€™ lunas.
- Ganti VA sebelum bayar Ã¢â€ â€™ VA lama `INVALID`, VA baru aktif.
- VA aktif dibayar Ã¢â€ â€™ auto `PAID`.
- VA lama dibayar setelah diganti Ã¢â€ â€™ baris `VERIFY`; sisa tidak berubah; setuju Ã¢â€ â€™ sisa turun, VA aktif ditutup; tolak Ã¢â€ â€™ sisa tetap.
- Overpay: VA lama Rp3,1 jt setelah sisa Rp2,1 jt Ã¢â€ â€™ applied Rp2,1 jt + overpay Rp1 jt.
- Duplikat webhook Ã¢â€ â€™ tidak dobel.
- Webhook gagal Ã¢â€ â€™ Ã¢â‚¬Å“Cek statusÃ¢â‚¬Â VA aktif mencatat.
- Order `BATAL` Ã¢â€ â€™ VA aktif ditutup.
- Role: finance/BM bisa verifikasi; role lain tidak.
- `npx tsc --noEmit`, `npm run build`, `npm run lint`.

### 18.7. Belum diputuskan
1. Lokasi antrean verifikasi: panel order + badge (saran), halaman khusus, atau keduanya.
2. Status DB untuk `VERIFY`/approved/rejected: status baru vs `raw_payload.kind` + status existing.
3. Perlakuan pembayaran VA lama saat order `BATAL`.
4. Apakah Ã¢â‚¬Å“Cek statusÃ¢â‚¬Â perlu diperluas ke VA lama.
5. Nama aksi/route verifikasi.

### 18.8. Checklist eksekusi
- [ ] Probe RPC `buat_va_pending` untuk nominal parsial.
- [ ] Migrasi status verifikasi (jika diperlukan).
- [ ] Backend `buatVirtualAccount` + API VA.
- [ ] Hapus auto-VA closing.
- [ ] `catatTransferVa` dua jalur (aktif vs lama).
- [ ] Fungsi + API verifikasi.
- [ ] UI nominal VA + antrean verifikasi + label riwayat.
- [ ] Uji sandbox + build/lint.
- [ ] Update progress.md setelah implementasi.

## 19. VA cicilan tanpa VERIFY Ã¢â‚¬â€ dieksekusi 26 Okt 2026
> Keputusan product 26 Okt: pilih **Opsi A**. Verifikasi `VERIFY`/antrean Finance dibatalkan (tidak ada migrasi status). Pembayaran ke VA lama tetap otomatis tercatat seperti Ã‚Â§17 Ã¢â‚¬â€ uang tidak ditahan.

- `lib/payments/pembayaran.ts`:
  - `buatVirtualAccount(admin, orderId, nominalDiminta?)` Ã¢â‚¬â€ tanpa nominal = sisa penuh; nominal eksplisit harus integer `>0` dan `<= sisa` (validasi sebelum **dan** sesudah cancel VA lama, karena sisa bisa turun bila VA lama ternyata sudah dibayar). `p_total` + `buatVa.amount` memakai nominal itu. Tidak ada reuse Ã¢â€ â€™ `reused: false`; `replaced` tetap.
  - `cekStatusVa(admin, orderId, idBayar?)` Ã¢â‚¬â€ `idBayar` diisi = cek VA lama/nonaktif lewat barisnya sendiri; kalau sudah dibayar, pencatatan otomatis sama dengan webhook (`trx:<tXid>`, overpay, tutup VA aktif). Tanpa `idBayar` = VA aktif (perilaku lama).
  - `catatTransferVa` awalnya tidak berubah: VA lama sudah otomatis dicatat lewat `va_number`. Perubahan metadata pengirim ada di Ã‚Â§20.
- API: `POST /api/orders/[id]/va` menerima `{ total }` opsional; `POST /api/orders/[id]/pembayaran` `action:'cek_status'` menerima `id_bayar` opsional. `POST /api/closing` **tidak lagi** membuat VA otomatis (`va_number: null`).
- UI `panel-bayar.tsx`: input **Nominal VA (boleh cicilan)** + tombol Buat/Ganti VA mengirim nominal; tombol **Cek dana masuk** (VA aktif) & **Cek dana VA lama** (baris riwayat VA `INVALID`) memanggil inquiry NICEPAY; hasil dibedakan **"Dana masuk Ã¢â‚¬â€ pembayaran tercatat"** vs **"Belum ada dana masuk (NICEPAY: belum dibayar/Ã¢â‚¬Â¦)"**, bukan lagi "OK"; label riwayat `VA dibuat` / `tidak aktif`.
- `cekStatusVa` mengembalikan `paid` + `status` NICEPAY; API meneruskannya supaya UI bisa membedakan dana masuk vs belum.
- Prasyarat: jalankan `cek_buat_va_pending.sql` (read-only). Kalau RPC memaksa `p_total = sisa`, longgarkan dulu sebelum uji cicilan.
- Verifikasi kode: `tsc` bersih Ã‚Â· lint/build belum dijalankan ulang setelah perubahan ini.
- Uji manual belum: closing VA Ã¢â€ â€™ tanpa VA; buat VA Rp1 jt dari sisa Rp3,1 jt Ã¢â€ â€™ bayar Ã¢â€ â€™ sisa Rp2,1 jt; buat VA kedua Ã¢â€ â€™ lunas; ganti VA Ã¢â€ â€™ VA lama `INVALID`; bayar VA lama Ã¢â€ â€™ tercatat otomatis (webhook) atau lewat Cek status VA lama; overpay Ã¢â€ â€™ baris `overpay:`; duplikat tidak dobel; Finance buat VA 403.

## 20. Metadata pengirim VA + bank_tujuan (26 Okt 2026)
> NICEPAY non-SNAP **tidak mengirim nama/bank pengirim**. `billingNm` = nama customer, `bankCd` = bank VA. Nama pembayar default = `billingNm`; bank pengirim tetap manual. Jangan memakai `bankCd` sebagai bank pengirim.

- `lib/payments/pembayaran.ts`:
  - `catatTransferVa`: cek `trx:<tXid>` lebih dulu; kalau sudah ada Ã¢â€ â€™ `DUPLIKAT` tanpa memanggil RPC (metadata manual tidak tertimpa). RPC baru dipanggil dengan `p_nama_pembayar = billingNm` (default customer), `p_nama_bank = null`.
  - Setelah pencatatan, isi `bank_tujuan` baris `trx:<tXid>` dari `va.bank_tujuan ?? notif.bankCd` hanya bila masih `null`.
  - `catatKelebihan`: `nama_pembayar = billingNm`, `nama_bank = null` (bankCd tidak dipakai sebagai bank pengirim).
  - `cekStatusVa`: `bankCd` memakai `va.bank_tujuan` dulu, fallback `raw.bankCd` NICEPAY (bukan string kosong).
- API `POST /api/orders/[id]/pembayaran` `action:'isi_pengirim'`: validasi baris `sumber='VA'`, `status_payment='PAID'`, milik order; simpan `nama_pembayar`/`nama_bank` + penanda `raw_payload.pengirim` (`nama`, `bank`, `oleh`, `at`). Hanya metadata, tidak mengubah total/status.
- UI `panel-bayar.tsx`: riwayat menggabungkan baris `va:<tXid>` yang sudah punya `trx:<tXid>`; baris VA menampilkan pembayar dari `raw_payload.pengirim` Ã¢â€ â€™ `nama_pembayar` Ã¢â€ â€™ nama customer, sedangkan bank hanya dari marker manual. Tombol **Isi/Ubah pengirim** muncul untuk VA `PAID`; form manual dilabeli **Nama/Bank pengirim**.
- Backfill bank lama: jalankan `backfill_bank_tujuan.sql` (isi `bank_tujuan` baris `trx:` dari baris `va:` pasangannya).
- Verifikasi kode: `tsc --noEmit` bersih Ã‚Â· eslint file terkait bersih Ã‚Â· `next build` bersih (26 Okt 2026).
- Uji manual belum: VA paid Ã¢â€ â€™ isi pengirim Ã¢â€ â€™ refresh tetap ada; webhook/cek ulang tidak menimpa; baris `va:` yang sudah dibayar tidak dobel di riwayat; `bank_tujuan` baris `trx:` terisi; backfill idempoten.
- Ditunda: dropdown bank pengirim (butuh daftar kode bank + konfirmasi MID).

## 21. Bank VA BCA/Mandiri + pembayar default customer (26 Okt 2026)
> Keputusan user: nama customer dipakai sebagai **pembayar default VA**, tetap bisa diedit lewat tombol **Isi/Ubah pengirim**. Auto-VA saat closing tetap mati.

- `lib/payments/types.ts`: `VA_BANKS` (`CENA`=BCA, `BMRI`=Mandiri), tipe `VaBank`, `isVaBank()`, `vaBankLabel()`; `VaInput.bankCd`.
- `lib/payments/nicepay.ts`: `bankCd` dari input, bukan hardcode `BMRI`.
- `lib/payments/pembayaran.ts`: `buatVirtualAccount(..., bankCd='CENA')`; `bank_tujuan = va.data.bankCd || bankCd`; `catatTransferVa` & `catatKelebihan` mengisi `nama_pembayar` dari `billingNm`, `nama_bank = null`.
- `app/api/orders/[id]/va/route.ts`: terima `bank`, validasi hanya `CENA|BMRI`, default BCA, teruskan ke `buatVirtualAccount`.
- UI `panel-bayar.tsx`: dropdown **Bank VA** (BCA/Mandiri); kontrol VA tampil untuk semua order belum lunas (termasuk `TRANSFER`); riwayat VA menampilkan pembayar default customer, bank pengirim hanya dari marker manual; tombol Isi/Ubah pengirim tetap.
- `daftar-orders.tsx`: kirim `namaCustomer` ke `PanelBayar` sebagai fallback baris lama.
- Tidak ada migrasi SQL. Baris lama dengan `nama_pembayar` null memakai fallback nama customer di UI.
- Verifikasi: `tsc`, eslint, `next build` bersih 26 Okt 2026. Uji manual belum.

## 22. Inventory tidak boleh batalkan pengajuan (26 Okt 2026)
> Keputusan user: role inventory hanya **Setujui/Tolak** pada `DIAJUKAN` dan **Kirim** pada `DISETUJUI`. Pembatalan hanya oleh CSO pemilik saat `DIAJUKAN`.

- `daftar-pengajuan.tsx`: hapus tombol **Batalkan** di `DIAJUKAN`, `DISETUJUI`, dan `DIKIRIM` untuk `mode='pusat'`; `putuskan()` tidak lagi menerima `batal`.
- `PATCH /api/pengajuan/[id]`: aksi `batal` dihapus; payload `{aksi:'batal'}` sekarang `400` (`Aksi harus setuju/kirim/tolak`).
- `lib/inventory/pengajuan.ts`: `batalkanPusat()` dihapus; error RPC `batalkan_pengajuan` tidak mungkin lagi muncul dari UI.
- `DELETE /api/pengajuan` tidak berubah: CSO tetap bisa menarik pengajuan `DIAJUKAN` milik lokasinya.
- Inventory kini melihat baris `DITOLAK` (tab filter + daftar), sebagai jejak keputusan; `DIBATALKAN` data lama tetap disembunyikan.
- Tidak ada migrasi SQL. Fungsi `batalkan_pengajuan` boleh tetap ada/tidak dijalankan karena tidak dipanggil app.
- Verifikasi: `tsc --noEmit` Ã‚Â· eslint 3 file terkait Ã‚Â· `next build` bersih (26 Okt 2026).
- Uji manual belum: inventory tidak melihat tombol Batalkan; `PATCH {aksi:'batal'}` Ã¢â€ â€™ 400; Setujui/Tolak/Kirim tetap jalan; CSO Batalkan/Terima tetap jalan.

## 23. Alasan + aktor penolakan pengajuan (26 Okt 2026)
> Pusat wajib mengisi alasan saat menolak; UUID user inventory yang login disimpan di `pengajuan.ditolak_oleh`.

- Migrasi `migrasi_pengajuan_restock.sql` Ã‚Â§1d (jalankan ulang, idempotent):
  - `alasan_tolak text`
  - `ditolak_oleh uuid references auth.users(id) on delete set null`
  - `ditolak_at timestamptz`
  - `notify pgrst, 'reload schema'`
- `lib/inventory/pengajuan.ts`: `tolakPengajuan(admin, { id, alasan, oleh })` Ã¢â‚¬â€ trim, wajib 1Ã¢â‚¬â€œ500 karakter, update status + metadata. `oleh` selalu dari `auth.userId` server, bukan body client.
- `PATCH /api/pengajuan/[id]`: aksi `tolak` menerima `alasan`; alasan kosong/terlalu panjang Ã¢â€ â€™ 400.
- UI `daftar-pengajuan.tsx`: tombol **Tolak** membuka textarea alasan + Kirim/Batal (Escape menutup). Baris `DITOLAK` menampilkan alasan dan email penolak; data lama tanpa alasan memakai fallback.
- `page.tsx`: select `alasan_tolak/ditolak_oleh/ditolak_at`; email penolak di-resolve dari `auth.admin.getUserById()` (bukan `public.users`).
- Verifikasi kode: `tsc --noEmit` Ã‚Â· eslint 4 file Ã‚Â· `next build` bersih (26 Okt 2026).
- Troubleshooting 26 Okt: daftar kosong padahal baris ada = migrasi Ã‚Â§1d belum dijalankan (`ERROR 42703: column pengajuan.alasan_tolak does not exist`). `page.tsx` kini menampilkan error query, bukan diam-diam kosong.
- Uji manual belum: jalankan migrasi; inventory tolak tanpa alasan Ã¢â€ â€™ tombol tidak aktif/400; tolak dengan alasan Ã¢â€ â€™ DB terisi + CSO melihat alasan/email; user auth dihapus Ã¢â€ â€™ `ditolak_oleh` null, alasan tetap.

## 24. Notifikasi pengajuan masuk cabang Ã¢â€ â€™ pusat (RENCANA, belum dieksekusi)
> Keputusan 28 Okt 2026: **polling saja** (tanpa Realtime/Redis) agar hemat free tier Supabase. Penerima: role `inventory` (pusat). Fokus: pengajuan restock berstatus `DIAJUKAN`.

- Sumber event: `POST /api/pengajuan` oleh CSO Ã¢â€ â€™ baris `pengajuan` status `DIAJUKAN`.
- UI: badge jumlah + toast Ã¢â‚¬Å“X pengajuan baruÃ¢â‚¬Â di `/inventory/history` saat count naik; baseline di-reset setelah aksi setuju/tolak/kirim.
- Polling 45Ã¢â‚¬â€œ60 detik; hentikan saat `document.hidden`; refetch saat tab kembali visible.
- Query ringan: count `DIAJUKAN` + list existing; jangan ambil semua kolom tiap polling.
- Index disarankan: `pengajuan(status, created_at)` atau `(status, id_lokasi, created_at)`.
- Tanpa Redis pada fase ini; pertimbangkan hanya jika volume naik dan query count terukur mahal.
- Catatan: `pengajuan` = 1 baris per item. Badge memakai jumlah baris `DIAJUKAN`; jika notifikasi harus per batch, perlu count `distinct batch_id` via RPC.
- File rencana:
  - `app/(app)/inventory/history/daftar-pengajuan.tsx` Ã¢â‚¬â€ interval, baseline, badge/toast, pause saat hidden.
  - `app/(app)/inventory/history/page.tsx` Ã¢â‚¬â€ initial count/rows.
  - `app/api/pengajuan/route.ts` Ã¢â‚¬â€ GET opsional `?status=DIAJUKAN` atau endpoint count ringan.
- Checklist eksekusi:
  - [ ] Tambah query count/status.
  - [ ] Implement polling + baseline + toast/badge.
  - [ ] Tambah index DB.
  - [ ] Uji: CSO buat pengajuan Ã¢â€ â€™ pusat dapat notifikasi; approve Ã¢â€ â€™ badge turun; tab hidden berhenti polling; tidak ada notifikasi ganda.
- Status: **digantikan §25 (Realtime, bukan polling) + dilengkapi §56** — lihat §56 untuk policy RLS, banner, dan verifikasi.


## 25. Notifikasi sidebar badge & tabel pengajuan (dieksekusi)
- Role inventory: badge pending DIAJUKAN di sidebar via NotifikasiProvider (realtime + initial fetch; polling/listener redundant dihapus).
- Tab filter di history pengajuan (mode pusat) menampilkan Semua paling kanan.
- Nama tab menu inventory (role inventory) menjadi Pengajuan Restock; cso tetap History Pengajuan.
- Judul halaman masih History Pengajuan (opsional ganti ke Pengajuan Restock).
- Cleanup dead exports isJenisCustomerValid, isSumberValid.

### Role yang ada (app_metadata.role / ROUTE_ACCESS)
- seo
- cso
- inventory
- finance
- branch_manager
- branch_operation

## 26. Branch Operation - rencana integrasi penuh
### Ruang cakupan
- Revenue accrued (orders.harga_final), revenue realized (join v_status_pembayaran_order), COGS (order_items.qty * hpp_snapshot), gross profit, net profit (expenses baru), filter date/cabang, RLS branch sendiri.

### Arah eksekusi
1. Standardisasi role key branch_operation (DB app_metadata/JWT + access.ts + API allow arrays + requireRole).
2. Migrasi DB: index orders(id_lokasi,status,tanggal_transaksi), order_items(order_id,sku), stock_lokasi(id_lokasi,sku).
3. Buat view v_branch_operasi dengan group cabang + periode; optional materialized view jika volume tinggi.
4. Buat tabel expenses(id_expense,id_lokasi,kategori,amount,description,occurred_at) + RLS.
5. API report /api/branch-operation (service/admin) dengan filter tanggal/cabang dan summary + detail.
6. UI Branch Operation: cards revenue accrued/paid, COGS, profit, status breakdown, date range, export CSV/PDF.
7. Sidebar menu + ROUTE_ACCESS/HOME_BY_ROLE branch_operation.
8. Uji RLS: branch operation hanya lihat cabang sendiri; branch_manager tetap lihat semua (sesuai akses).
9. Dokumentasi PRD/progress kriteria penerimaan branch operation.

### Status
- Ditambahkan ke plan eksekusi 29 Okt 2026.
- Per 6 Nov 2026: SIC DB-driven untuk closing sudah diimplementasikan; view/API/UI laporan Branch Operation belum.

## 27. Branch Operation Ã¢â‚¬â€ desain database dan migrasi awal (2 Nov 2026)
> Update berdasarkan keputusan desain dan konfirmasi user. Bagian ini mencatat tabel/kolom yang sudah dibuat serta keputusan yang masih berupa rencana; belum berarti API, UI, RLS, atau laporan Branch Operation sudah diimplementasikan.

### Tabel baru yang sudah dibuat
- coa Ã¢â‚¬â€ master Chart of Accounts untuk klasifikasi pendapatan/pengeluaran.
- order_line_components Ã¢â‚¬â€ detail komponen pada baris transaksi; digunakan untuk alokasi pendapatan dan pencatatan HPP tambahan per komponen. Struktur kolom aktual belum diaudit di progress ini.
- sic_mappings Ã¢â‚¬â€ master sumber informasi + kategori_sic. Per 6 Nov 2026 closing memakai id_sumber_informasi UUID sebagai FK ke sic_mappings.id; tidak lagi mencocokkan teks. kemitraan Ã¢â‚¬â€ detail sumber informasi untuk Kemitraan (id_sumber_informasi FK ke sic_mappings.id). closing.id_detail_sumber_informasi FK ke kemitraan.id. Tabel ini menggantikan nama sumber_informasi_detail.
- hpp_components Ã¢â‚¬â€ master komponen HPP untuk komponen dalam paket maupun add-on di luar paket. HPP satuan diinput manual oleh user. Kategori yang dibuat: HEWAN, MASAKAN, DEKORASI, ONGKIR, JASA.
- paket_hpp_components Ã¢â‚¬â€ relasi komposisi HPP antara paket dan hpp_components.
- pengeluaran_operasional_cabang Ã¢â‚¬â€ pencatatan pengeluaran operasional per cabang dengan referensi lokasi, coa, dan auth.users.

### Perubahan tabel existing yang sudah dibuat/dikonfirmasi
- orders.closer_id sudah tersedia dengan tipe UUID. User mengonfirmasi relasinya menggunakan auth.users(id), bukan public.users(id). Kolom ini merepresentasikan satu penanggung jawab order (CSO, SEO, atau Branch Manager); satu user dapat menangani banyak order. Jangan menambahkan FK duplikat sebelum memeriksa constraint aktual.
- order_lines.jenis_baris sudah ditambahkan sebagai TEXT NOT NULL DEFAULT 'PAKET', dengan nilai yang diizinkan: PAKET, ADDON_INVENTORY, ADDON_NON_INVENTORY.

### Keputusan bisnis dan perhitungan HPP
- paket.harga tetap menjadi harga jual paket yang diinput manual oleh user. Harga jual tidak otomatis berubah mengikuti HPP komponen.
- paket.hpp direncanakan dihapus setelah dependensi aplikasi/database diperiksa; HPP total paket diperoleh dari komposisi paket_hpp_components Ãƒâ€” HPP manual pada hpp_components. Penghapusan kolom belum dikonfirmasi selesai.
- hpp_components.hpp_satuan adalah nilai acuan manual yang dapat diperbarui. Transaksi harus menyimpan snapshot agar perubahan master tidak mengubah histori transaksi.
- HPP inventory tetap bersumber dari order_items.hpp_snapshot.
- order_line_components.hpp_satuan dimaksudkan untuk HPP tambahan di luar biaya inventory, bukan total HPP komponen.
- order_line_components menyimpan snapshot alokasi pendapatan dan HPP komponen saat transaksi.
- Hindari double counting antara HPP inventory dan hpp_satuan.

### Relasi inventory ke komponen transaksi
- order_items memiliki id_baris dan hpp_snapshot.
- Per 6 Nov 2026 kolom order_items.id_komponen UUID sudah ada dan FK ke order_line_components.id.
- Aplikasi belum menulis id_komponen maupun order_line_components saat order dibuat.

### Pekerjaan lanjutan
- [ ] Audit constraint aktual orders.closer_id.
- [ ] Audit struktur lengkap coa, order_line_components, sic_mappings, hpp_components, paket_hpp_components, dan pengeluaran_operasional_cabang.
- [ ] Putuskan dan implementasikan relasi order_items.id_komponen setelah audit.
- [ ] Audit dependensi paket.hpp, baru hapus setelah seluruh pemakaian dimigrasikan.
- [x] Pastikan paket_hpp_components menyimpan komposisi dan kuantitas.
- [ ] Implementasikan snapshot komponen pendapatan/HPP ketika order dibuat.
- [ ] Implementasikan RLS untuk pengeluaran operasional dan laporan sesuai cabang/role.
- [ ] Implementasikan view/query, API, UI, filter tanggal/cabang, dan laporan Branch Operation.
- [ ] Uji perhitungan pendapatan, HPP inventory, HPP tambahan, laba kotor, dan laba bersih.

### Catatan status
- Tabel dan kolom yang disebut sudah dibuat berdasarkan konfirmasi user pada 2 Nov 2026; SQL definisi lengkap dan constraint aktual belum semuanya diperiksa.
- Branch Operation masih dalam tahap desain database/migrasi awal.

## 28. Branch Operation Ã¢â‚¬â€ SIC DB-driven & audit aktual (6 Nov 2026)
### Yang sudah selesai
- Audit CSV Salinan dari BK Penjualan_Tanggal Transaksi _ Paid_Sep 2026 - Sheet1.csv terhadap skema DB. CSV hanya acuan bentuk laporan; bukan data import. Baris Qurban diabaikan.
- DB aktual:
  - closing memakai id_sumber_informasi dan id_detail_sumber_informasi (UUID); kolom teks sumber_informasi sudah tidak ada. Tabel closing kosong.
  - sic_mappings berisi 10 sumber: Shopee Food, Gofood, Agen, Instagram, Twitter, Facebook, TikTok, Google, Website, Kemitraan.
  - kemitraan berisi 3 detail: Event, Rumah Sakit, Kebidanan. ID sumber Kemitraan = 1b9ed1fd-3a79-42ae-9a9b-8a31396d5272.
  - order_items.id_komponen dan order_line_components sudah tersedia.
- Kode SIC DB-driven selesai:
  - lib/closing.ts: hapus hardcode SUMBER_INFORMASI; tambah tipe SumberInformasiOpt dan KemitraanOpt.
  - lib/sumber-informasi.ts (baru): loader listSumberInformasi, listKemitraan, dan validasi resolveSumberInformasi.
  - app/(app)/closing/tambah/page.tsx + form-closing-baru.tsx: dropdown dari DB, value UUID, detail Kemitraan muncul kondisional dan wajib.
  - app/api/closing/route.ts: validasi sumber aktif + detail harus milik sumber; insert kedua UUID; GET join sic_mappings dan kemitraan.
  - app/(app)/closing/page.tsx + daftar-closing.tsx: select/join dan tampilkan label sumber + detail.
- Verifikasi:
  - npx.cmd tsc --noEmit lolos.
  - npm.cmd run lint belum hijau karena 3 error existing di app/(app)/notifikasi-provider.tsx, app/forbidden/page.tsx, dan hooks/use-mobile.ts; tidak berasal dari perubahan SIC.

### Keputusan yang dikunci
- Sumber informasi memakai UUID sic_mappings.id; tidak ada hardcode dan tidak mencocokkan teks.
- Detail hanya untuk sumber yang punya baris kemitraan; API menolak detail yang bukan milik sumber terpilih.
- Closing orphan dihapus; backfill teks tidak diperlukan karena closing kosong.
- Revenue: COA 4001 paket, 4002 add-on.
- Harga jual paket: harga_paket per id_lokasi, fallback paket.harga.
- Nama Closer: auth.users.user_metadata; Jabatan tidak wajib.

### Blocker / data belum siap
- paket_hpp_components sudah terisi (Kambing, Masak, Nasi Box, Dekorasi; `PAKET NGE-MIX` sengaja dilewat) Ã¢â€ â€™ komposisi HPP siap diuji.
- hpp_components_price BDG-RAYA sudah disi (lokasi lain disi lewat master; PUSAT tidak dipakai).
- Aplikasi belum menulis snapshot order_line_components, order_items.id_komponen, dan harga_paket.
- Belum ada transaksi (orders/order_lines/order_items/pembayaran kosong), jadi laporan belum bisa diuji end-to-end.
- migrasi_branch_operation.sql belum sinkron dengan DB aktual: belum seed kemitraan, daftar SIC berbeda dari 10 baris aktual, dan masih menyimpan komentar backfill lama.
- AUDIT_BRANCH_OPERATION.md masih menyebut closing.sumber_informasi teks di beberapa bagian.

### Next step (urut)
1. Sinkronkan migrasi_branch_operation.sql + AUDIT_BRANCH_OPERATION.md dengan skema aktual: kemitraan, 10 SIC, FK UUID, hapus rencana backfill teks.
2. Uji manual closing: buat closing untuk sumber biasa dan Kemitraan; pastikan detail wajib, daftar menampilkan label + detail, API menolak UUID sumber/detail yang tidak valid.
3. [x] (DB) Lengkapi master HPP: isi komposisi paket_hpp_components, sinkronkan hpp_components_price, verifikasi harga_paket per cabang dan fallback paket.harga.
4. Implementasi snapshot order: tulis order_line_components (alokasi 4001/4002), order_items.id_komponen, HPP snapshot; pastikan tidak double counting dengan order_items.hpp_snapshot.
5. Bangun laporan Branch Operation: query/view, API filter tanggal + cabang, UI Finance, akses role finance/branch_operation/branch_manager, RLS cabang, export.
6. Uji end-to-end dengan beberapa transaksi contoh, lalu update PRD + progress dengan kriteria penerimaan laporan.

## 29. Branch Operation Ã¢â‚¬â€ snapshot order (7 Nov 2026)
### Yang sudah selesai
- lib/orders/types.ts: tipe LineComponent + RincianOk.paketComponents.
- lib/orders/resolve.ts: baca paket_hpp_components Ã¢â€ â€™ hpp_components Ã¢â€ â€™ hpp_components_price; harga dipilih yang berlaku pada tanggal transaksi per id_lokasi, fallback 0. Mapping kosong tidak menggagalkan order.
- lib/orders/persist.ts: tulis order_line_components:
  - satu baris pendapatan per order line (COA 4001 paket, 4002 add-on/inventory);
  - satu baris HPP per komponen paket (hpp_components_id + hpp_satuan);
  - add-on additional_upgrade dicatat sebagai komponen HPP sendiri (hpp_satuan = additional_upgrade.hpp, tanpa hpp_components_id);
  - add-on inventory tidak dicatat sebagai komponen HPP untuk mencegah double counting dengan order_items.hpp_snapshot.
- cleanupOrder + update.ts: hapus/rebuild order_line_components bersama rincian lain.

### Keputusan
- Harga HPP memakai tanggal transaksi; jika tidak ada harga berlaku Ã¢â€ â€™ 0.
- order_items.id_komponen masih null: belum ada mapping SKU inventory Ã¢â€ â€™ komponen HPP.

### Verifikasi
- tsc --noEmit bersih Ã‚Â· next build bersih (7 Nov 2026).
- Lint: hanya error/warning pre-existing (bukan file snapshot).

### Sisa
- paket_hpp_components sudah terisi dari master; snapshot HPP tinggal diuji melalui order.
- additional_upgrade.hpp masih 0 Ã¢â€ â€™ komponen HPP add-on tercatat bernilai 0.
- Belum uji insert order end-to-end (tabel transaksi masih kosong).
- Laporan Branch Operation (view/API/UI/RLS/export) belum dibuat.

## 30. Payment gateway/VA (7 Nov 2026)
### Yang sudah selesai
- VA 8001 Order registration error disebabkan host NicePay lama; lib/payments/nicepay.ts memakai isCloudServer: true sekarang. Payload persis order Rora sukses di dev-services.nicepay.co.id.
- app/api/orders/[id]/pembayaran/route.ts: close_id -> closer_id; sebelumnya PostgREST error memunculkan Order tidak ditemukan.
- Inquiry NICEPAY valid: tXid IONPAYTEST02202611072128216032, status 0 (paid), amount 1200000.
### Sisa
- Verifikasi klik Cek dana masuk lalu cek catat pembayaran.
- Uji order end-to-end setelah master HPP lengkap.

## 31. Branch Operation Ã¢â‚¬â€ UI/struktur (7 Nov 2026)
- Pendekatan: workspace cabang, scoping id_lokasi, KPI + daftar tugas menaut ke /orders dan /inventory/cabang; hindari duplikasi detail order.
- Struktur minimal jika dibuat dedicated:
  - app/(app)/branch_operation/page.tsx
  - lib/branch-operation.ts
- Role branch_operation disamakan kebutuhan dengan cso pada /orders, /inventory/cabang, /inventory/history; perlu tambah sidebar/access.

## 32. Payment gateway/VA Ã¢â‚¬â€ verifikasi manual (7 Nov 2026)
- Status: berhasil (paid masuk).
- Bukti flow: VA sandbox 1111111000024286, inquiry status 0 (paid), nominal 1.200.000 tercatat dan endpoint Cek dana masuk lulus.
- Catatan: catatan pembayaran VA + perbaikan kolom pembayaran closer_id sudah diverifikasi.

## 33. Paket HPP Components Ã¢â‚¬â€ komposisi HPP paket (13 Nov 2026)
### Keputusan
- coa_id diambil dari hpp_components, bukan null.
- Komposisi paket default hanya komponen HEWAN dan MASAKAN.
- DEKORASI dan ONGKIR tidak masuk komposisi paket.
- Qty user bisa override saat order; master tetap sebagai default, bukan komposisi standar baru tiap custom.
- Jika hpp_components_price tidak ditemukan untuk lokasi/tanggal, HPP dicatat 0 + warning, tanpa hard-fail di awal.
- Akses master komposisi/harga: cso, branch_manager, branch_operation, finance. Tidak ada role admin khusus.
- paket.hpp sudah tidak ada di schema aktual; gunakan paket_hpp_components + hpp_components_price.

### Kode yang perlu diubah
- lib/orders/types.ts: input hpp_qty_overrides opsional.
- lib/orders/resolve.ts: coa_id dari master; override qty; warning jika harga missing.
- lib/orders/persist.ts: tulis coa_id per komponen.
- lib/auth/access.ts + API: guard role internal untuk master komposisi/harga.
- UI: master komposisi paket dan override qty di form order.

### Checklist awal
- [x] Putuskan coa_id dari hpp_components.
- [x] Putuskan komponen dekorasi/ongkir tidak di masukkan ke paket.
- [x] Putuskan qty override saat order.
- [x] Putuskan awal boleh HPP 0 + warning.
- [x] Putuskan role internal tanpa admin.
- [x] Implementasi schema/migrasi seed hpp_components, paket_hpp_components, hpp_components_price.
- [x] Implementasi override input dan tampilan warning.
- [x] Implementasi API/UI master komposisi dan harga komponen.
- [x] Verifikasi tsc, lint, build.
- [ ] Uji order dengan qty standar, override, dan harga missing.

### Next step (update)
1. [x] Isi hpp_components semua komponen kambing/masak beserta COA-nya.
2. [x] Jalankan SQL auto-map untuk paket tipe A-E + jenis betina/jantan (masak A-E per tipe, Nasi Box per label, Dekorasi Syukuran).
3. [x] Buat UI master komponen dan mode manual untuk paket yang perlu override atau komponen tambahan.
4. Pastikan minimal 2 komponen per paket dan hindari duplikat (id_paket,hpp_components_id).
5. Verifikasi tsc, lint, dan build.

## 34. COA aqiqah terbaru (13 Nov 2026, rencana)
- Diberikan daftar 15 COA terbaru: 7 pendapatan (`410.0...`, `410.01...`, `410.08...`, `410.09...`, `410.10...`, `410.11...`, `410.20...`) dan 8 HPP (`510.00...`, `510.01.001...`, `510.01.002...`, `510.01.010...`, `510.01.011...`, `510.01.012...`, `510.01.013...`, `510.01.015...`).
- Putusan: `kode_coa` memakai kode penuh bukan level (`13`/`15`); `nama_coa` = nama akun kiri; `kategori` = tipe akun paling kanan; gunakan data terbaru saja (reset/replace `public.coa`).
- Putusan pendapatan: paket & masak pakai `Penjualan Aqiqah`; add-on/additional masuk `Pendapatan Paket Nasi Box`; barang inventory masuk `Rumah Tangga Catering`.
- Putusan HPP: `hpp_components` di-remap berdasar kategori/nama (`HEWAN`Ã¢â€ â€™`Pembelian Hewan`, `MASAKAN`Ã¢â€ â€™`Biaya Masak`, box/nasiÃ¢â€ â€™`Biaya Nasi Box`, `ONGKIR`Ã¢â€ â€™`Ongkos Angkut`, lainÃ¢â€ â€™`Rumah Tangga Catering`).
- SQL reset+seed+remap sudah disiapkan; sisanya: jalankan SQL di Supabase, lalu update `lib/orders/persist.ts` `coaRevenue()` sesuai nama baru, lalu uji insert order dan build.

## 35. UI Branch Operation (13 Nov 2026)
- Halaman `/branch_operation` (server) membaca `v_branch_operasi_detail` lewat admin client; grain = **per `order_line_components`** (satu baris per komponen pendapatan).
- SQL: `migrasi_branch_operation.sql` Ã‚Â§6 membuat `v_branch_operasi_detail` (order-level berulang + produk/COA/qty/harga/HPP); perlu dijalankan di Supabase.
- UI: KPI Pendapatan Akrual, Realisasi, Total HPP, Pengeluaran, Laba Kotor, Laba Bersih; tabel detail per komponen; filter tanggal transaksi + cabang; export CSV dengan kolom mengikuti laporan BK Penjualan.
- Akses: `finance`, `branch_manager`, `branch_operation`. `HOME_BY_ROLE.finance` dipindah ke `/branch_operation`; `branch_operation` home ke halaman yang sama.
- Scoping: `finance`, `branch_manager`, dan `branch_operation` tidak butuh `id_lokasi`; semuanya melihat semua cabang (filter cabang bebas).
- `lib/auth/access.ts` + `components/app-sidebar.tsx`: route, label menu, label role `BO`.
- Verifikasi: `tsc --noEmit`, eslint file terkait, dan `next build` hijau (13 Nov 2026).
- Belum: API khusus (saat ini query server langsung), RLS tabel/view, uji dengan transaksi nyata, export PDF.

## 36. Harga paket per cabang + rencana porsi/custom (13 Nov 2026)
### Selesai (kode)
- Harga paket dipindah dari `paket.harga` ke `harga_paket` per `id_lokasi/tanggal`: helper `lib/harga-paket.ts` (`pilihHargaPaket`, `mapHargaPaket`); `resolveRincian` ambil harga cabang; `listResep`/halaman closing/ubah order/resep pakai harga cabang; tambah paket tulis `harga_paket` untuk lokasi user (`lib/resep.ts`, `app/api/resep/paket/route.ts`).
- `migrasi_harga_paket.sql` disiapkan (hapus `harga_paket` PUSAT, backfill lokasi aktif non-PUSAT dari `paket.harga`, verifikasi, drop `paket.harga`, reload schema). **Belum dijalankan di DB.**
- Data DB: baris `harga_paket` untuk `PUSAT` dihapus (read/write via service); tersisa `BDG-RAYA` 71 baris.
- Verifikasi: `npx.cmd tsc --noEmit` dan `npm.cmd run build` hijau.

### Keputusan harga/porsi (diskusi)
- Standard (`qty_porsi == paket.porsi`): total paket = `harga_paket.harga_jual`.
- Custom (`qty_porsi != paket.porsi`, `<`/`>`): total dihitung dari harga jual per komponen (bukan bagi porsi di level komponen). Qty komponen harus **integer**; jika pecah Ã¢â€ â€™ tolak (contoh: `Alat Makan 2 x 50 / 100 = 1`).
- Non-custom final = paket + additional upgrade + inventory tambahan manual - diskon. Custom final = komponen jual custom + additional upgrade + inventory tambahan manual - diskon.
- Custom Ã¢â‚¬Å“Ini AjaÃ¢â‚¬Â = hewan + masak. Ã¢â‚¬Å“Ngemix/SultanaÃ¢â‚¬Â = hewan + masak + nasi box. Hewan custom di-input di order (tipe/jenis/qty, bisa campur).
- Sertifikat + Map keluar bersamaan dari inventory gudang (`paket_items`/`order_items`), qty default = **jumlah anak**. Komponen inventory lain scale porsi dengan validasi integer.
- Breakdown pelaporan BO/finance: **non-custom dan custom** tetap dipecah per komponen (harga jual, qty, total HPP) di `order_line_components`.
- `susun_rincian_order` RPC legacy tidak dipakai app Ã¢â€ â€™ tidak diubah. Order lama dibiarkan.
- **[Terkunci 14 Nov 2026, Ã‚Â§37]** Harga jual per komponen = **per cabang (`id_lokasi`) + `berlaku_mulai/sampai`**. **Non-custom (B, 3a)**: `harga_satuan` jual/komponen = alokasi proporsional berbasis **`hpp_satuan Ãƒâ€” qty`**, ÃŽÂ£ dipaksa = `harga_paket.harga_jual` (sisa pembulatan integer Ã¢â€ â€™ komponen **HEWAN**). **Masak custom** = harga **total per (tipe, porsi)** (contoh: tipe C, 80 porsi, qty=1 Ã¢â€ â€™ 420.000). **Nasi box (4b)** = `hpp_components_id` (FK `hpp_components`, kategori nasi box), **`harga_per_porsi Ãƒâ€” porsi`** (qty=porsi). **Ongkir/dekorasi** masuk skema. Acuan masak = komponen **Ã¢â‚¬Å“Masak A/B/C/D/EÃ¢â‚¬Â** (`hpp_components_id` per tipe).

### Blocker sebelum implementasi porsi/custom
1. Tabel/kolom anak aktual dan relasi ke closing/order (usulan `anak.closing_id`; schema publik belum punya tabel `anak`/`children`/`closing_anak`/`data_anak`). `jumlah_anak` = count anak aktif?
2. ~~Master harga jual custom~~ Ã¢â€ â€™ **TERKUNCI Ã‚Â§37** (reuse `hpp_components` + `hpp_components_price.harga_jual` + `harga_jual_masak`; bukan 3 tabel terpisah).
3. Payload hewan custom: format `hewan[]=[{tipe,jenis_kelamin,qty}]`; konfirmasi boleh campur tipe/jenis.
4. ~~Harga jual masak custom~~ Ã¢â€ â€™ **TERKUNCI Ã‚Â§37** (total per **tipe+porsi**).
5. ~~Breakdown harga jual non-custom~~ Ã¢â€ â€™ **TERKUNCI Ã‚Â§37** (alokasi proporsional `hpp_satuanÃƒâ€”qty`, ÃŽÂ£=`harga_paket`, sisaÃ¢â€ â€™HEWAN).
6. Identifier sertifikat+map final: inventory `nama_barang` mengandung `sertifikat` atau `map` Ã¢â€ â€™ qty anak; konfirmasi Map Sertifikat ikut anak.
7. Total rupiah integer normal; qty komponen integer (sudah).

### Next step (porsi/custom)
1. Kunci blocker tersisa **1,3,6** (tabel/relasi anak + `jumlah_anak`, payload hewan custom campur?, identifier sertifikat+map). Blocker 2,4,5 Ã¢â€ â€™ Ã‚Â§37.
2. **DB (eksekusi Ã‚Â§37)**: migrasi `hpp_components_price.harga_jual` + anti-overlap; `CREATE TABLE harga_jual_masak` (acuan Ã¢â‚¬Å“Masak AÃ¢â‚¬â€œEÃ¢â‚¬Â `hpp_components_id`, `id_lokasi,tipe,porsi,harga_jual,berlaku_*`) + index/anti-overlap; seed contoh/acuan 2026 per cabang. (Opsional/tertunda) jalankan `migrasi_harga_paket.sql`, COA reset Ã‚Â§34, BO view Ã‚Â§6 di Supabase.
3. Implementasi: loader harga jual (perluas `lib/hpp.ts` + loader masak), `lib/pricing-porsi.ts`, `lib/orders/resolve.ts` (custom dari master #2/#3; non-custom alokasi B/3a, isi `harga_satuan` komponen, sisaÃ¢â€ â€™HEWAN), `lib/orders/persist.ts` (pendapatan per komponen, selaraskan `coaRevenue()` ke COA Ã‚Â§34), scale inventory/HPP + sertifikat+map per anak + reject pecah, API payload, UI porsi/custom/hewan/preview.
4. Verifikasi: `tsc --noEmit`, eslint target, `next build`; uji non-custom ÃŽÂ£=`harga_paket` (sisaÃ¢â€ â€™HEWAN), custom integer-valid, custom pecahÃ¢â€ â€™tolak, masak (tipe,porsi) total, nasi `harga_per_porsiÃƒâ€”porsi`, ongkir/dekorasi, breakdown BO/finance.

## 37. Harga jual per komponen â€” rencana DB (terkunci 14 Nov 2026)
> Keputusan diskusi: (1)=B non-custom (proporsional hpp_satuanÃ—qty), (2) per cabang+erlaku_*, (3) masak = total per (tipe,porsi), (4b) nasi box = hpp_components_id + harga_per_porsiÃ—porsi, (5) ongkir/dekorasi masuk, masak acuan "Masak Aâ€“E" (hpp_components_id + 	ipe+porsi), sisa pembulatan non-custom â†’ HEWAN. Belum dieksekusi (SQL/kode).

### Prinsip
- **Reuse, minim tabel baru**: hpp_components tetap master komponen (HEWAN/MASAKAN/NASIBOX/ONGKIR/DEKORASI, pegang coa_id). Harga jual per komponen **tidak** digandakan jadi 3 tabel; cukup perluas tabel harga HPP + 1 tabel baru khusus masak (grain porsi).
- Harga jual **per cabang** (id_lokasi FK lokasi) + **erlaku_mulai/berlaku_sampai** (pola harga_paket/hpp_components_price). **Anti-overlap** per grain efektif (EXCLUDE range / trigger) + index lookup.
- Snapshot laporan: grain qty, harga_satuan (jual), hpp_satuan, hpp_components_id, coa_id per komponen â†’ order_line_components (view BO _branch_operasi_detail sudah konsumsi). COA revenue selaraskan Â§34 (migrasi_coa_reset.sql, 410.*) â€” coaRevenue() di lib/orders/persist.ts masih nama lama.

### Skema
1. **hpp_components â€” TIDAK DIUBAH.** Acuan hpp_components_id untuk semua (termasuk nasi box 4b & masak Aâ€“E).
2. **hpp_components_price â€” ALTER (reuse)**
   - Kolom existing (dipakai lib/hpp.ts): hpp_components_id, id_lokasi, hpp_satuan, berlaku_mulai, berlaku_sampai.
   - Tambah: harga_jual numeric(14,2) NULL = harga jual **per satuan** komponen porsi-invarian/unit: **HEWAN/ONGKIR/DEKORASI** = per unit (qty 1); **NASI BOX** = harga_per_porsi (custom: 	otal = harga_per_porsi Ã— qty_porsi, qty=porsi, contoh 16.500Ã—80=1.320.000); **MASAKAN = NULL** (jual masak di #3).
   - hpp_satuan tetap = biaya (HPP). Unique efektif + **anti-overlap** erlaku_* per (hpp_components_id, id_lokasi). Index (id_lokasi, hpp_components_id, berlaku_mulai, berlaku_sampai).
3. **harga_jual_masak â€” CREATE (1 tabel baru, grain beda: tipe+porsi)**
   - id uuid PK default gen_random_uuid(), hpp_components_id uuid NOT NULL REFERENCES hpp_components(id) (acuan komponen "Masak A/B/C/D/E" per tipe), id_lokasi text NOT NULL REFERENCES lokasi(id_lokasi), 	ipe text NOT NULL, porsi int NOT NULL CHECK (porsi>0), harga_jual numeric(14,2) NOT NULL CHECK (harga_jual>=0) = **total utk (tipe,porsi)**, qty=1 (contoh tipe C, 80 porsi â†’ 420.000), erlaku_mulai date NOT NULL, erlaku_sampai date NULL, audit (created_at/updated_at).
   - UNIQUE (hpp_components_id, id_lokasi, tipe, porsi, berlaku_mulai) + **anti-overlap** rentang per (hpp_components_id, id_lokasi, tipe, porsi).
   - Index: (id_lokasi, tipe, porsi, berlaku_mulai), (id_lokasi, hpp_components_id, tipe, porsi, berlaku_mulai). Konvensi seed: hpp_components_id = komponen hpp_components "Masak {tipe}" (Aâ€“E) + kolom 	ipe = tipe tsb.
4. **Ongkir/dekorasi/nasi box/hewan**: lewat hpp_components + hpp_components_price.harga_jual per cabang/berlaku (tanpa tabel baru).

### Rumus & snapshot
- **Custom** (qty_porsi != paket.porsi): total = Î£ jual komponen. Hewan/ongkir/dekorasi = harga_jual per unit (#2); nasi box = harga_per_porsi Ã— qty_porsi (#2, qty=porsi); masak = total per (tipe,porsi) (#3, qty=1). Qty komponen **integer**, pecah â†’ tolak.
- **Non-custom (B, 3a)**: total jual = harga_paket.harga_jual (sumber tetap). w_i = hpp_satuan_i Ã— qty_i; jual_i = round(harga_paket Ã— w_i/Î£w); **sisa = harga_paket - Î£jual_i ditempel ke komponen HEWAN** â†’ Î£ persis = harga_paket. Fallback Î£w=0 â†’ bobot merata/qty. Sisa pembulatan deterministik (HEWAN/terbesar).
- Tulis order_line_components **per komponen** (pendapatan terpecah; ganti 1 baris pendapatan total persist.ts:93 & harga_satuan:0 komponen HPP 
esolve.ts:75-79). order_items.hpp_snapshot inventory tetap; hindari double counting add-on inventory (pola existing).

### Eksekusi (kode + seed selesai 10 Nov 2026; validasi komposisi tertunda)
- [x] **DB-1/2** `migrasi_harga_jual_komponen.sql`: ALTER `hpp_components_price` + `harga_jual numeric(14,2)` (khusus ONGKIR/DEKORASI); CREATE `harga_jual_komponen(id uuid, hpp_components_id FK, id_lokasi FK, tipe, porsi int>0, harga_jual numeric(14,2)>=0, berlaku_mulai/sampai, timestamps)`; UNIQUE `(hpp_components_id,id_lokasi,tipe,porsi,berlaku_mulai)`; index lookup; RLS enable; pre-flight `RAISE` nama komponen hilang; seed 2 periode (2026, 2027) semua komponen x tipe x porsi; SELECT validasi Sigma vs `harga_paket`; `notify pgrst`.
  - **Deviasi plan**: satu tabel grid untuk semua komponen porsi-scaled (HEWAN/MASAKAN/NASI BOX), bukan `harga_jual_masak` terpisah; tanpa `EXCLUDE gist` (pakai UNIQUE + selector `berlaku_mulai` terbaru).
  - **Status DB (10 Nov 2026)**: tabel `harga_jual_komponen` dibuat manual user lalu disamakan ke kode (rename dari `harga_jual_component`, `berlaku_hingga` -> `berlaku_sampai`, `id bigint`); UNIQUE `harga_jual_komponen_unique` + NOT NULL ditambahkan sebelum migrasi. `migrasi_coa_reset.sql` **dilewati** (4 COA pendapatan inti sudah ada); `Pendapatan Lain-lain` (440.00.000.000) sengaja belum dibuat -> `coa_id` add-on/inventory/Dekorasi = null.
  - **Seed jalan**: **190 baris BDG-RAYA** (38/tipe, 2 periode, semua kombinasi tipe). Cross-product dipertahankan karena order **custom** bebas pilih komponen (mis. `Masak B` di paket tipe A). Nama aktual: `Hewan Betina/Jantan A-E`, `Masak A-E`, 4 `Nasi Box - *`; **tidak ada komponen ONGKIR** (hanya `Dekorasi`, harga jual per unit diisi manual lewat form HPP karena dipakai paket).
  - **Koreksi data (10 Nov 2026)**: silang huruf≠tipe (HEWAN/MASAKAN) dihapus lalu periode **2027** dihapus (pertahankan **2026** saja) → **35 baris BDG-RAYA** (7 komponen × 5 tipe: Betina/Jantan/Masak huruf=tipe + 4 Nasi Box; 1 periode 2026-01-01). UI `/resep/harga-jual` default tampil baris **aktif terbaru** per (komponen,tipe,porsi) + toggle “Tampilkan riwayat”.
- [x] **Kode-1** `lib/hpp-types.ts` + `lib/hpp.ts`: `HargaJualGridRow`, `barisHargaAktif`, `pilihHargaHpp` (refactor), `pilihHargaJualUnit` (ongkir/dekorasi), `pilihHargaJualRow` (exact tipe+porsi, fallback tipe sama terbaru), `listHargaJualGrid`, `setHargaJual`, `deleteHargaJual`, `setHppPrice` + `harga_jual?`.
- [x] **Kode-2** `lib/orders/resolve.ts`: select `tipe,jenis`; muat grid + `harga_jual`; harga jual per komponen: HEWAN/MASAKAN = total grid, **NASI BOX = round(grid/porsi) x qty** (qty = porsi), ONGKIR/DEKORASI = `pilihHargaJualUnit`. Non-custom grid lengkap -> Sigma dipaksa = `harga_paket`, selisih -> HEWAN; grid tak lengkap -> fallback proporsional `hpp_satuan x qty` + warning; custom (`hpp_overrides` ada) -> semua komponen wajib harga, tanpa force.
- [x] **Kode-3** `lib/orders/persist.ts`: `coaRevenue` -> map kategori (HEWAN=`Penjualan Aqiqah`, MASAKAN=`Pendapatan Masak`, NASI BOX=`Pendapatan Nasi Box`, ONGKIR=`Pendapatan Ongkos Kirim Reguler`, DEKORASI/LAINNYA=`Pendapatan Lain-lain`); pendapatan per komponen (bukan 1 baris total); fallback 1 baris PAKET (COA HEWAN) bila tanpa komposisi.
- [x] **Kode-4** `types.ts` (`tipe/jenis` di `paketMaster`, `warnings`), `create.ts`/`update.ts` return `warnings`; API: `/api/hpp` roles 4 + `harga_jual` di PUT, BARU `/api/hpp/jual` (POST upsert + DELETE); `closing` POST & `orders` PATCH teruskan warnings.
- [x] **UI** BARU `/resep/harga-jual` (server + `daftar-harga-jual.tsx`: tabel + filter komponen/tipe, edit inline, hapus, form tambah); `form-hpp.tsx` input harga jual untuk ONGKIR/DEKORASI; `lib/auth/access.ts` + `requireRole` resep 4 role; menu otomatis dari `ROUTE_ACCESS`.
- [x] **UI multi-lokasi** (10 Nov 2026): `branch_operation` & `finance` tidak lagi terikat `id_lokasi` sesi. `lib/auth/auth.ts` (`ROLES_SEMUA_LOKASI`, `bolehSemuaLokasi`) + `components/pilih-lokasi.tsx`; selector `?lokasi=` di `/resep`, `/resep/[idPaket]`, `/resep/harga-jual`; API `/api/hpp/jual` (POST/DELETE) & `/api/hpp` PUT menerima `id_lokasi` dari body untuk role tsb. `tsc` + `build` hijau.
- [x] **Verifikasi kode**: `npx.cmd tsc --noEmit` dan `npm.cmd run build` hijau. Selector + rate nasi + ongkir dicek via script assert sementara (tidak dikomit): fallback porsi custom, exact match, Sigma 2.090.000 (Ini Aja A + masak A + box 40).
- [x] **Jalankan SQL** (10 Nov 2026): `migrasi_harga_jual_komponen.sql` sukses (ALTER `harga_jual`, seed 190 baris, validasi lapor, notify). `migrasi_coa_reset.sql` dilewati. Pre-flight 19 nama komponen lolos.
- [ ] **Blocker validasi**: `paket_hpp_components` masih **0 baris** -> SELECT Sigma vs `harga_paket` dan cek qty `NASI BOX = porsi` belum bisa dijalankan (paket: 81 total, 61 kategori PAKET, 50 aktif bertipe; sisanya `tipe` null -> tidak memakai grid, jatuh ke fallback proporsional + warning). ~~Isi komposisi via `/resep/[paket]`~~ â†’ **ditangani Ã‚Â§38** (seed SQL per keluarga paket; langkah 1Ã¢â‚¬â€œ2).
- [ ] **Uji manual** (setelah komposisi terisi): closing Ini Aja/Ngemix/Sultana, 2027 Ngemix Ayam (28.000/porsi), grid dikosongkan -> fallback + warning, custom porsi box 50 -> 825.000, laporan BO/finance per COA.
- **Tertunda (di luar 37, blocker 36)**: tabel/relasi `anak` + `jumlah_anak` (1), payload hewan custom campur (3), identifier sertifikat+map (6).

## 38. Komposisi paket HPP + pilihan komponen saat order (14 Nov 2026 — keputusan terkunci, belum dieksekusi)
> Latar: `paket_hpp_components` masih 0 baris; skema `harga_jual_komponen` dipertanyakan karena faktor jenis hewan. Hasil analisis data harga jual user (tabel 2026) + daftar paket + deskripsi paket dari DB.

### 38.1 Keputusan skema (dibungkus ulang)
- **Skema `harga_jual_komponen` TIDAK diubah.** Faktor jenis hewan sudah tertangani via identitas komponen terpisah (`Hewan Betina A–E` / `Hewan Jantan A–E`); grid (tipe, porsi, periode) per komponen. Tidak ada kolom `jenis` baru di grid maupun di `hpp_components` (Opsi B dibatalkan — filter jenis sudah unik via nama komponen).
- **Nasi box tanpa jenis** (box fisik sama untuk paket betina/jantan). Bukti: selisih harga paket Jantan−Betina di semua varian/tipe persis = selisih Hewan saja (A 550rb, B 500rb, C 400rb, D 600rb, E 900rb).
- **Periode 2027 sudah tidak ada** (dihapus dari DB 10 Nov) — file `migrasi_harga_jual_komponen.sql` masih menanam 2026+2027 + blok Ngemix Ayam 2027 → perlu patch agar re-run tidak menghidupkan 2027 lagi.
- Baris grid redundan (HEWAN/MASAKAN × semua tipe, hanya 1 yang relevan per komponen) membingungkan di UI `/resep/harga-jual` → cleanup.

### 38.2 Breakdown keluarga paket (deskripsi + bukti Σ vs harga)
Semua angka komponen dari seed grid (Hewan Betina A 1.110.000 dst., Masak 320/320/420/520/620, Box Ini Aja 660rb–1,98jt, Ngemix 800rb–2,4jt, Sultana 2,02jt–6,06jt).
- **AQIQAH GAK PAKET RIBET** (A–E, betina+jantan, 10 paket): Hewan + Masak saja, **tanpa box** — Σ cocok 10/10 persis (A betina 1.430.000 = 1.110+320, dst.).
- **PAKET INI AJA** (20 paket): Hewan + Masak + **Box Ini Aja** (qty = porsi) — Σ cocok semua.
- **PAKET SULTANA** (20 paket): Hewan + Masak + **Box Sultana** — Σ cocok semua.
- **PAKET NGE-MIX** (20 paket): Hewan + Masak + **Box Ngemix (Telur/Ayam = pilihan saat order)** — Σ cocok dgn `paket.harga`, tapi **`harga_paket` NULL untuk semua 20 baris** (paket dibuat 10 Nov, setelah backfill harga_paket) → order NGE-MIX akan ditolak `'Harga paket belum diatur'` → perlu backfill dari `paket.harga`.
- **SYUKURAN AQIQAH SERU C**: 2×Hewan Betina C + Masak C + Box Ini Aja qty 80 = **5.480.000 persis**; harga = basis BETINA (jenis null di DB).
- **Porsi ganda** (INI AJA/NGE-MIX/SULTANA porsi 80/120/160/200/240): harga **persis 2× base** dan `jumlah_hewan` = 2 → komposisi qty hewan/masak = `jumlah_hewan`, box = `porsi` (konfirmasi user: ya).
- **Keluarga gap — tidak dekomposabel** (ada extra jasa/dekorasi/souvenir/sate-gule yang belum jadi komponen): SYUKURAN A (gap 1,3jt — gule+sate), KHITAN BERKAH D (gap 510rb — layanan sirkum/roti buaya), NEWBORN BABY CARE B/D (gap 760rb/420rb — layanan baby care), PRASMANAN C/D (gap 3,83jt/2,66jt — alat prasmanan+pramusaji; **ada hewannya** per user), CERIA B/D (B gap 1,83jt; **D harga 7,22jt < Σ jantan 7,8jt**), SATE & GULE B/D (B gap 770rb; D harga 5,9jt < Σ betina 7,0jt).
- **Keluarga gap = Opsi A: TIDAK di-seed** komposisinya → jatuh ke alokasi proporsional + warning (status quo), sampai komponen JASA/DEKORASI diputuskan.

### 38.3 Rute B — fitur pilihan komponen saat order (dipilih user)
- Alasan: NGE-MIX bisa Telur/Ayam dan paket jenis-null (KHITAN/PRASMANAN/SYUKURAN/SATE&GULE) fleksibel betina/jantan — pilihan ditentukan **saat order**, bukan saat paket dibuat.
- Desain: `hpp_components.alternatif_grup text null` — `HEWAN-A…E` (pasangan Betina/Jantan), `NGEMIX` (Box Telur+Ayam). `paket_hpp_components` = komponen default.
- `resolve.ts` menerima `pilihan_komponen` (grup→komponen, validasi anggota grup aktif), swap **sebelum** pricing; snapshot `order_line_components` memakai komponen terpilih; API closing POST + orders PATCH teruskan; form order: selector **"Jenis hewan"** hanya untuk paket `jenis = null`, **"Isi box Nge-Mix"** untuk NGE-MIX; paket jenis terkunci tidak menampilkan pilihan hewan.
- **Harga TIDAK berubah oleh pilihan** (keputusan user: paket jenis-null jangan buat harga jual naik) — Σ tetap dipaksa = `harga_paket` (`forceSum` existing); pilihan hanya mengubah breakdown/label pelaporan.
- Default komposisi flexible = **Betina** (terbukti dari SYUKURAN C).

### 38.4 Pre-flight sebelum kode — SELESAI 11 Nov 2026 (probe REST)
- **Nama tabel komposisi terkonfirmasi**: `paket_hpp_komponen` (kolom `id, id_paket, hpp_components_id, qty numeric`). `paket_hpp_components` TIDAK ADA (404); `resolve.ts:53` & seluruh `lib/hpp.ts` sudah benar — yang salah nama di SQL/progress lama. SQL sudah diperbaiki.
- Isi DB: `harga_jual_komponen` 35 baris BDG-RAYA (periode 2026 saja, 2027 sudah terhapus) — seed `migrasi_harga_jual_komponen.sql` sudah pernah jalan; patch 2027 tetap dilakukan agar file idempoten-bersih.
- `harga_paket`: 61 baris BDG-RAYA, `berlaku_mulai=2026-11-05`, `berlaku_sampai` null; **NGE-MIX = 0 baris** → wajib backfill (kolom `paket.harga` masih ada).
- `hpp_components` = 21 komponen aktif: 10 HEWAN (Hewan Betina/Jantan A–E), 5 MASAKAN (Masak A–E), 4 NASI BOX (Ini Aja/Ngemix Telur/Ngemix Ayam/Sultana), 1 DEKORASI, 1 ONGKIR.
- `pilihHargaJualRow` (lib/hpp.ts:47-61): exact (tipe, porsi) → fallback baris tipe sama terbaru → porsi ganda & SYUKURAN C tetap dihitung benar.
- Target seed terverifikasi: 10 RIBET + 20 INI AJA + 20 SULTANA + 20 NGE-MIX + 1 SYUKURAN C = 71 paket → 203 baris komposisi.
- **Temapan**: user sudah isi 6 baris komposisi NEWBORN BABY CARE via UI tapi SALAH mapping (tipe B betina diisi komponen A; tipe D jantan diisi komponen A; box qty=porsi benar). Dibiarkan — di luar cakupan seed, dilaporkan ke user.

### 38.5 Urutan eksekusi (SQL dulu, koding belakangan)
1. [x] Patch `migrasi_harga_jual_komponen.sql` (buang 2027 + blok Ngemix Ayam 2027 + perbaiki nama tabel di blok validasi → `paket_hpp_komponen`) — selesai 11 Nov 2026.
2. [x] File baru `migrasi_paket_komponen.sql` — selesai 11 Nov 2026: pre-flight tabel, cleanup grid redundan (no-op), `alternatif_grup`, backfill `harga_paket` NGE-MIX, seed `paket_hpp_komponen` 203 baris (RIBET/INI AJA/SULTANA/NGE-MIX/SYUKURAN C) via temp table `harapan38`, validasi Σ vs `harga_paket` (BDG-RAYA, fail keras bila ≠ 0), laporan `lapor38`.
3. [x] **SQL Fase 1 SUKSES di Supabase (14 Nov 2026)** — user menjalankan, validasi Σ = 0. Dua perbaikan saat eksekusi:
   - ERROR 42703 `id_paket`: `target38` dibuat dari `select p.*` padahal PK `paket` = `id` → tambah alias `select p.id as id_paket, p.*`.
   - Validasi P0001 SYUKURAN C selisih −420.000 (= 1×Masak C kelebihan): aturan seed `Masak qty = jumlah_hewan` salah utk SYUKURAN C (jumlah_hewan=2 tapi komposisi benar 2×Hewan + **1×Masak**) → qty masak SYUKURAN AQIQAH SERU dipatok 1; keluarga lain tetap `jumlah_hewan` (validasi lolos 71 baris).
4. [x] **Fase 2 kode (Rute B) SELESAI 14 Nov 2026** — pilihan komponen saat order:
   - `lib/orders/pilihan.ts` (BARU, pure + client-safe): `terapkanPilihan(komposisi, members, pilihan)` — swap `hpp_components_id` baris komposisi, qty dipertahankan, pilihan = default = no-op; id asing/tanpa grup/duplikat grup/grup tak cocok → error. Self-check assert 8/8 (script sementara, tidak dikomit).
   - `lib/orders/types.ts`: `RincianIn.pilihan_komponen?: string[]`.
   - `lib/orders/resolve.ts`: restrukturisasi — fetch master `hpp_components` (+`alternatif_grup`) **sebelum** harga/grid; saat pilihan ada: 1 query members grup aktif → swap → BARU fetch harga/grid dengan id final (urutan krusial, komponen terpilih ikut ke-fetch harganya). `forceSum` existing menjamin Σ tetap = `harga_paket` — harga tidak berubah oleh pilihan. Tanpa pilihan = no-op, nol query ekstra.
   - API: `POST /api/closing` + `PATCH /api/orders/[id]` parse `pilihan_komponen` (trim/dedupe, `Array.isArray` guard karena tipe supabase `Json` → `unknown[]`).
   - `lib/hpp.ts` + `lib/hpp-types.ts`: `listAlternatif()` (1 query anggota grup aktif) + `AlternatifOpt`.
   - UI: `order-form.tsx` (`OrderFormValues.pilihan`, state draft, reset saat ganti paket; grup selector dihitung dari komposisi paket + alternatif; `pilihanAktif` = default terisi supaya radio terpilih; `pilihanLabel` hanya saat ≠ default). `order-sections.tsx`: `GrupPilihan` + `labelKomponenPilihan()` ("Hewan Betina C"→Betina, "Nasi Box - Ngemix Ayam"→Ayam); selector radio di `PaketSection` bawah kartu grup paket — **"Jenis hewan"** hanya paket `jenis = null`, **"Isi box Nge-Mix"** untuk grup NGEMIX (muncul hanya bila member ≥2); `OrderSummary` +`pilihanLabel` kecil di blok paket (ikut dialog review).
   - Wrapper: `form-closing-baru.tsx` + `form-ubah-order.tsx` kirim `pilihan_komponen` di body; loader `closing/tambah/page.tsx` & `orders/[id]/ubah/page.tsx` fetch `listAlternatif`.
   - **Prefill ubah order (bug laten dicegah)**: `ubah/page.tsx` dulu memprefill `hppQty` dari SEMUA snapshot `order_line_components` → dengan swap, id Jantan ikut jadi `hpp_overrides` = order jadi custom saat re-submit. Kini `hppQty` hanya id komposisi default; id non-default → `pilihan[grup]`.
   - Verifikasi: `tsc --noEmit` bersih · lint hanya 3 error pre-existing (notifikasi-provider/forbidden/use-mobile) · `next build` sukses (14 Nov 2026).
5. [ ] Uji manual (UI, user): INI AJA A betina (Σ 2.090.000, tanpa warning); NGE-MIX A jantan pilih Ayam (total tetap 2.780.000); SYUKURAN C pilih Jantan (total tetap 5.480.000); porsi ganda INI AJA A betina 80 (hewan qty 2, Σ 4.180.000); KHITAN D → warning alokasi; edit order → pilihan tersimpan & prefill benar; paket jenis terkunci (NGE-MIX betina) tanpa selector jenis hewan.

## 39. Halaman harga-jual: HPP + edit baris grid (15 Nov 2026 - kode selesai, tinggal uji manual)

Permintaan: di /resep/harga-jual (roles cso/BM/BO/finance) BO juga bisa menentukan HPP, bisa edit porsi/tipe/tanggal
mulai/berlaku per baris, dan kolom tanggal mulai & berlaku dipisah (tidak digabung satu kolom).

### 39.1 Keputusan (Opsi 2 - tanpa kolom baru)
- HPP tetap satu rumah di master hpp_components_price (grain komponen+lokasi+periode) - TIDAK ditambah kolom
  hpp_satuan ke harga_jual_komponen (terhindar redundansi: nilai sama diulang ~5 baris porsi per komponen).
  Semantik benar: HPP = biaya per unit komponen; jumlah pemakaian sudah ditentukan komposisi paket.
- hpp_components_price tetap hidup: (a) HPP semua komponen utk snapshot order (esolve.ts pilihHargaHpp),
  (b) harga jual PER UNIT ONGKIR/DEKORASI (pilihHargaJualUnit, tidak muat di grain tipe+porsi grid), (c) tampilan komposisi.
- esolve.ts TIDAK diubah sama sekali.

### 39.2 Kode
- lib/hpp-types.ts: HppPriceView (client-safe utk UI), NilaiGrid, alidasiBarisGrid() (pure - validasi baris
  grid: tipe wajib+uppercase, porsi int ≥ 1, harga ≥ 0, format tanggal YYYY-MM-DD, sampai ≥ mulai; sampai kosong = null).
  Self-check assert 8/8 (script sementara 
ode --experimental-strip-types, tidak dikomit).
- lib/hpp.ts:
  - listHppPrice(admin, idLokasi) BARU - baca semua baris master satu lokasi.
  - setHargaJual refactor: validasi via alidasiBarisGrid, cek komponen/lokasi via helper cekKomponenLokasi
    (perilaku sama, tanpa duplikasi).
  - ubahHargaJual(admin, {..., kunci_lama: {tipe, porsi, berlaku_mulai}}) BARU - cari id baris lama lalu UPDATE
    semua kolom by id (termasuk kunci unik tipe/porsi/berlaku_mulai). Bentrokan unique (23505) →
    "Kombinasi komponen, tipe, porsi, dan tanggal mulai sudah ada".
- pp/api/hpp/jual/route.ts POST: body kunci_lama ada → ubahHargaJual, else setHargaJual (upsert). DELETE tetap.
- pp/(app)/resep/harga-jual/page.tsx: fetch listHppPrice paralel, pass hppRows ke komponen.
- daftar-harga-jual.tsx:
  - Bagian BARU **HPP Komponen** (Card di atas grid): 1 baris per komponen aktif - HPP satuan (prefill nilai aktif
    via arisMasterAktif), harga jual/unit hanya utk ONGKIR+DEKORASI, tanggal mulai (default hari ini) → PUT /api/hpp
    (setHppPrice existing: periode baru, baris lama jadi riwayat).
  - Grid: kolom jadi Komponen | Tipe (input) | Porsi (input) | Harga jual (input) | Tanggal mulai (date) | Berlaku
    s.d. (date) | Aksi - semua editable; Simpan kirim kunci_lama (nilai asli baris) → edit kunci unik aman;
    kosong s.d. = berlaku terus. Catatan "ubah periode = hapus lama tambah baru" dihapus.
- Verifikasi: 	sc --noEmit bersih, 
ext build sukses, lint hanya 3 error pre-existing (15 Nov 2026).

### 39.3 Uji manual (user)
- [ ] HPP Komponen: ubah HPP satu komponen → muncul periode baru; closing berikutnya pakai HPP baru; baris lama masih ada.
- [ ] ONGKIR/DEKORASI: isi HPP + harga jual/unit → closing paket dgn dekorasi memakai harga per unit.
- [ ] Grid: edit porsi & tanggal mulai baris → baris ter-update (bukan baris baru); ubah porsi ke nilai yang sudah ada
      → muncul pesan bentrok; Hapus tetap jalan.

## 40. Redesign tampilan role branch operation (15 Nov 2026 - kode selesai, tinggal uji manual)

Permintaan: redesign tampilan BO, tombol "Simpan" diganti pola "Edit", plus ide sidebar desktop.

### 40.1 Keputusan (user konfirmasi)
- Cakupan: semua halaman BO (/branch_operation, /resep, /resep/harga-jual).
- Pola edit: baris read-only teks, klik Edit -> field jadi input + Simpan/Batal (Hapus masuk mode edit).
- Sidebar: A - ikon per menu + label grup + collapse rail ikon (trigger sudah ada di layout).
- Tambahan: preset tanggal 7/30 hari & bulan ini; sticky header tabel + baris total di laporan BO.

### 40.2 Kode
- components/app-sidebar.tsx: ICON map (lucide-react) per href (Closing=ClipboardList, Pesanan=ShoppingBag,
  Inventory Cabang=Boxes, Pengajuan Restock=History, Stock Pusat=Warehouse, Resep=ChefHat, Harga Jual=Tag,
  Branch Operation=BarChart3); render per GRUP label (SidebarGroupLabel): Operasional / Resep & Harga / Laporan
  (grup kosong otomatis ter-skip). Badge pengajuan pakai SidebarMenuBadge bawaan (auto-hidden saat rail).
- daftar-harga-jual.tsx: BarisHpp & BarisHarga read-only dulu (HPP/harga diformat mtRp, periode ditampilkan),
  tombol Edit membuka mode input (state di-reset dari props saat buka) + Simpan/Batal; Hapus di mode edit saja.
- lib/utils/format.ts: 	anggalWib() + entangHari(hari, sampai) BARU (pure) utk preset filter.
  Self-check assert 4/4 (script sementara).
- laporan-branch.tsx: chip preset Semua/7 hari/30 hari/Bulan ini (aktif = marun); input tanggal manual me-reset
  preset; thead sticky (bg-card) dalam container max-h-[70vh] overflow-auto; tfoot sticky: Total N baris, Qty,
  Total Transaksi, Total HPP (memo subtotal).
- /resep (daftar-resep) tidak diubah - sudah pakai bahasa desain sama.
- Verifikasi: 	sc bersih, 
ext build sukses, lint hanya 3 error pre-existing (15 Nov 2026).

### 40.3 Uji manual (user)
- [ ] /resep/harga-jual: baris read-only; Edit -> Batal tanpa perubahan; Simpan tetap update; Hapus hanya muncul di mode edit.
- [ ] /branch_operation: chip 7/30/Bulan ini mengisi filter; ganti tanggal manual mematikan chip; tabel sticky header
      saat scroll; baris total cocok dg filter.
- [ ] Sidebar: ikon + label grup tampil; collapse (rail ikon) masih mengarahkan menu; badge pengajuan hilang saat rail.

## 41. Redesign halaman /branch_operation mengikuti mockup (15 Nov 2026 - kode selesai, tinggal uji manual)

### 41.1 Apa yang berubah
- Header: "Selamat datang, {nama user}! 👋" + subjudul; kanan: pill rentang preset (Semua/7/30/Bulan Ini,
  dropdown) + tombol "Unduh Laporan" maroon (export CSV tetap sama).
- KPI 6 kartu: label, nilai fmtRp, catatan "↑ x% dari periode lalu" (dihitung dari periode sama sebelum rentang,
  per order unik; periode lalu 0 -> "Periode lalu Rp 0"; tanpa rentang -> "Isi tanggal untuk membandingkan"),
  ikon badge marun (TrendingUp/Wallet/PieChart/Receipt/TrendingUp/Star).
- "Tren Pendapatan": grafik garis + area SVG buatan tangan (tanpa dependensi chart), dropdown 7/14/30 hari,
  sumbu Y "Rp n jt/rb", sumbu X tanggal; data = total order unik per hari (tanpa double count baris komponen).
- "Insight Operasional": pendapatan tertinggi (periode grafik), produk terlaris (akumulasi qty per nama_produk
  pada filter), cabang aktif (distinct lokasi vs daftar lokasi).
- "Transaksi Terbaru": tabel sticky header, kolom Tanggal/ID Order/Cabang/Customer/Produk/Qty/Pendapatan/HPP/
  Laba Kotor/Status (badge SELESAI/DIPROSES/PENDING/BATAL dari orders.status), pagasi 5/halaman + "Menampilkan
  x-y dari n transaksi"; "Lihat semua" -> /orders.
- Filter card tetap (tanggal dari/sampai + cabang); preset kini tinggal di pill header (chip lama dibuang).

### 41.2 Kode
- lib/laporan.ts BARU (pure): tipe BranchDetailRow/ExpenseRow/LokasiOpt + 
um, 	anggal, hitungTotal
  (per-order unik), persen. Self-check assert 8/8 (total tak double count, HPP akumulasi, naik/turun/nol).
- pp/(app)/branch_operation/laporan-branch.tsx: rewrite penuh mengikuti mockup; GrafikPendapatan (SVG).
- pp/(app)/branch_operation/page.tsx: fetch orders(id_pesanan,status) + kirim statusMap & 
amaUser
  (nama dari user list by userId requireRole).
- Verifikasi: 	sc bersih, 
ext build sukses, lint hanya 3 error pre-existing (15 Nov 2026).

### 41.3 Uji manual (user)
- [ ] KPI % berubah sesuai rentang; pill preset mengisi filter; "Semua" mengosongkan.
- [ ] Grafik 7/14/30 hari & titik tertinggi cocok dengan data; dropdown pindah rentang.
- [ ] Insight: pendapatan tertinggi, produk terlaris, cabang aktif benar.
- [ ] Tabel: status badge benar (SELESAI/DIPROSES/PENDING/BATAL), pagasi & sticky header jalan.
- [ ] Unduh Laporan menghasilkan CSV (kolom sama seperti sebelumnya).

### 41.4 Perbaikan tampilan (15 Nov 2026, berdasarkan screenshot user)
- Grafik: label tanggal disampel ~7 label (langkahLabel = ceil(n/7)) — mode 30 hari tidak bertumpuk lagi.
- Layout chart/insight: lg:grid-cols-3 + items-start (chart 2 kolom, insight 1 kolom) — kartu insight
  menyusut mengikuti konten, ruang kosong kanan hilang; grafik lebih lebar.

## 42. Gabung 2 tabel harga-jual jadi 1 tabel (15 Nov 2026 - kode selesai, tinggal uji manual)

Permintaan: halaman /resep/harga-jual menampilkan 2 tabel (HPP Komponen + Grid Harga Jual) - terasa redundan
(komponen dobel + 2 kolom "Tanggal mulai" dengan arti berbeda). Digabung jadi SATU tabel.

### 42.1 Bentuk tabel (parent/child, tanpa ubah DB/API)
- Kolom: Komponen | Tipe | Porsi | Harga jual | HPP satuan | Tanggal mulai | Berlaku s.d. | Aksi
- **Baris induk** (latar g-muted/50, shaded) = record master HPP per komponen: nama + kategori, HPP satuan
  (nilai + periode "berlaku <mulai> → <sampai>" inline), harga/unit utk ONGKIR+DEKORASI (kolom Harga jual),
  tombol Edit -> mode edit (input HPP + input harga/unit + tanggal mulai) -> PUT /api/hpp (periode baru).
  Nilai HPP ditulis SEKALI per komponen - tidak diulang per baris porsi.
- **Baris anak** = record harga jual per tipe+porsi: tipe, porsi, harga jual, tanggal mulai & berlaku s.d. miliknya,
  tombol Edit -> input + Simpan/Batal/Hapus -> POST /api/hpp/jual (kunci_lama). Kolom HPP = "—".
- Kolom tanggal sekarang milik baris harga jual saja (baris induk periode HPP ditulis inline di sel HPP).
- Satu Card "Harga Jual & HPP Komponen" (Card HPP Komponen + Card Grid dihapus); filter komponen/tipe, toggle
  riwayat, dan form Tambah dipertahankan. Komponen tanpa baris harga (DEKORASI/ONGKIR) tetap tampil agar HPP-nya
  bisa diedit (disembunyikan hanya saat filter tipe aktif).

### 42.2 Kode
- pp/(app)/resep/harga-jual/daftar-harga-jual.tsx: rewrite (BarisInduk + BarisAnak + FormTambah),
  state edit tunggal EditState = { jenis: 'hpp' | 'baris'; key } | null (satu mode aktif; remount via key
  saat masuk/keluar mode edit agar field ter-reset dari data terbaru).
- Tanpa perubahan backend, API, atau skema DB.
- Verifikasi: 	sc bersih, 
ext build sukses, lint bersih untuk folder terkait (15 Nov 2026).

### 42.3 Uji manual (user)
- [ ] Baris induk tampil shaded, HPP + periode tampil, baris anak tampil di bawahnya.
- [ ] Edit baris induk (HPP + tanggal mulai) -> periode baru, nilai lama jadi riwayat.
- [ ] Edit baris anak (tipe/porsi/harga/tanggal) -> baris ter-update; ubah porsi ke nilai bentrok -> pesan error.
- [ ] DEKORASI/ONGKIR: bisa set HPP + harga/unit; filter tipe menyembunyikan komponen tanpa baris harga.

### 42.4 Perbaikan tampilan edit (15 Nov 2026)
- Baris anak: mode edit tidak lagi panel colSpan — input Tipe/Porsi/Harga jual/Tanggal mulai/Berlaku s.d.
  diletakkan di sel masing-masing (in-cell), sejajar dengan header & baris baca; tombol di sel Aksi.
- Baris induk: panel edit dirapikan — grid 2/4 kolom, input lebar penuh (w-full, termasuk date),
  tombol rata baseline. Verifikasi tsc + build lulus.

## 43. Modal custom di form order (15 Nov 2026 - kode selesai, tinggal uji manual)
> Latar: order custom (§36/§37) butuh daftar komponen eksplisit + porsi, tanpa mengubah komposisi paket di master.

### 43.1 Keputusan (user)
- Harga custom = rumus harga jual per komponen (`hitungHargaJualKomponen`): grid per (tipe, porsi) + fallback baris tipe sama terbaru; tidak wajib ada baris porsi persis.
- Komponen custom dipilih langsung dari master `hpp_components` (semua kategori), **tanpa selector grup**; harga dari master read-only.
- Custom tanpa komponen HEWAN → warning kuning, order tetap boleh lanjut.
- Qty komponen + porsi wajib **integer >= 1** (client + server); tanpa migrasi DB.
- `hpp_overrides` (editor qty inline lama) dipensiunkan dari form; API tetap menerima untuk kompatibilitas.
- Jalur non-custom (komposisi default, selector Rute B, `forceSum`) tidak berubah.

### 43.2 Semantik harga (satu rumus server+client)
- `lib/hpp-types.ts`: `hitungHargaJualKomponen` — HEWAN/MASAKAN = harga per unit komponen; NASI BOX = `round(harga_jual / row.porsi)` × qty porsi; ONGKIR/DEKORASI = harga/unit dari `hpp_components_price`. Contoh terkunci: box rate 16.500 × porsi 50 = **825.000**.
- Custom: `paketMaster.harga = Sigma harga_satuan x qty per paket` (tanpa `forceSum`); total = itu × qty paket + add-on + inventory - diskon.

### 43.3 Kode
- `lib/orders/types.ts`: `KomponenCustomIn`, `RincianIn.komponen_custom/porsi_custom`.
- `lib/orders/resolve.ts`: validasi daftar custom (trim id, integer, tolak duplikat), `modeCustom` menggantikan `komposisiDb`, semua komponen custom wajib punya harga jual aktif, warning tanpa HEWAN, `harga_paket` NULL tidak menolak order custom.
- API `POST /api/closing` + `PATCH /api/orders/[id]`: parse `komponen_custom` + `porsi_custom`; warning server diteruskan ke response.
- `order-form.tsx`: state `komponenCustom` + `porsiCustom`; total & label ringkasan ikut custom; guard submit; loader mengirim `listHppKomponen`, `listHargaJualGrid`, `listHppPrice`.
- `order-sections.tsx`: kartu "Komposisi custom" + dialog (pilih komponen per kategori, qty integer, porsi, total live, blokir simpan bila harga belum diset); selector grup & daftar HPP inline disembunyikan saat custom; Nasi Box otomatis qty = porsi (ikut berubah bila porsi diubah dan qty belum diedit).
- Wrapper closing/ubah: kirim `komponen_custom` + `porsi_custom`; `hpp_overrides` tidak dikirim lagi.
- Prefill ubah order: snapshot dibaca `hpp_components_id,qty,harga_satuan`; order dianggap custom bila ada komponen tambahan, qty menyimpang dari komposisi, atau Sigma harga komponen != harga baris PAKET; selain itu swap grup tetap dipulihkan sebagai `pilihan_komponen`. Porsi custom tidak disimpan di order (qty box di snapshot sudah cukup; total tetap sama saat re-edit).
- `lib/hpp-types.check.ts`: self-check assert (`node lib/hpp-types.check.ts`) untuk rate box, harga hewan, dan kasus tipe kosong.

### 43.4 Verifikasi (15 Nov 2026)
- `tsc --noEmit` bersih; eslint file terkait bersih; `next build` sukses; self-check helper lulus. Lint repo masih 3 error pre-existing (notifikasi-provider/forbidden/use-mobile).

### 43.5 Uji manual (user)
- [ ] Closing INI AJA A: Custom -> hewan + masak + box (porsi 40, box qty 40) -> total = Sigma, sama dengan harga paket standar.
- [ ] Custom porsi 50 pada paket NGE-MIX (harga paket NULL) -> box 16.500 × 50 = 825.000, order tersimpan tanpa error harga paket.
- [ ] Custom tanpa HEWAN -> warning kuning tampil, order tetap bisa disimpan.
- [ ] Qty/porsi pecahan ditolak; komponen tanpa harga jual memblokir simpan.
- [ ] Ubah order custom -> daftar komponen + qty terisi, simpan tanpa perubahan tidak mengubah total.
- [ ] Ubah order standar (termasuk swap Betina/Jantan) -> tetap non-custom, total tidak berubah.

### 43.6 Prefill komposisi pada modal custom (18 Nov 2026)
> Latar: buka custom pada varian selalu mulai kosong; user harus memasukkan ulang komponen yang sudah ada di master.

- `order-sections.tsx`: prop baru `hppSemua?: HppPaket[]`; `bukaCustom` prefill draft dari komposisi `paket_hpp_komponen` varian yang dibuka
  (`hppSemua.find(h => h.id_paket === id)`) + porsi varian. Buka ulang custom varian yang sama tetap memakai `custom.lines` (edit in-place).
  Varian tanpa komposisi (keluarga gap) tetap draft kosong. Harga jual per baris tetap dari master via `custom.hitung` (read-only).
- Hint perbandingan di modal: bila `draftTotal != harga paket standar` varian asal, tampil "Harga paket standar X — custom Anda Y"
  (tidak memblokir; mencegah order custom gap-family tanpa sadar berubah harga).
- `order-form.tsx`: pass `hppSemua={hpp}`.
- Redesign modal (18 Nov 2026): judul gabungan "Modal custom A · B · C" diganti header terstruktur — eyebrow "Custom paket",
  judul nama paket, chip atribut varian (Tipe/anak/jenis). Label+select bertumpuk dihapus; pengganti = baris "+ Tambah komponen…"
  bertitik putus di bawah daftar komponen (berubah jadi "Semua komponen sudah dipakai." bila habis). Qty pakai stepper −/+,
  harga satuan sebagai caption, total baris per komponen, hapus pakai ikon. Blok total bergaya struk (garis putus-putus):
  "Harga paket standar" + "Total custom" + tag selisih ("X lebih tinggi/rendah dari harga paket standar").
  Caption "Nasi box mengikuti jumlah porsi." hanya tampil bila draft berisi NASIBOX.
- Tanpa perubahan DB/API; prefill hanya state draft sampai tombol "Pakai custom".
- Verifikasi: `tsc --noEmit` + `next build` + eslint 2 file terkait bersih (18 Nov 2026).
- [ ] Uji manual: pilih varian -> Custom -> baris + qty + porsi + harga terisi; ubah porsi NASI BOX ikut; tambah/hapus; simpan.
- [ ] Uji varian gap (mis. SATE & GULE B) -> hint selisih harga tampil.

## 44. Perbaikan data komposisi keluarga gap (Nov 2026)
> Latar: §38.4 — user mengisi komposisi NEWBORN/PRASMANAN/SATE & GULE via UI /resep dengan komponen tipe
>        yang salah (tipe B/D diisi komponen A) + 1 baris box liar di KHITAN D. §38.2 dulu sengaja tidak
>        seed keluarga gap; user memutuskan perbaiki datanya (tanpa ubah kode).

### 44.1 Keputusan (user, 12 Nov 2026)
- Box SATE & GULE = **Nasi Box Ngemix Telur** (bukti: gap 770rb cocok persis dengan §38.2).
- **SATE & GULE D** (anomali harga §38.2) biarkan kosong.
- **NEWBORN D & PRASMANAN D** biarkan dulu — user cek tabel harga (kandidat ×1: gap 90rb / 2,65jt, bertabrakan dgn jumlah_hewan=2).
- **KHITAN D**: hapus baris salah, **CERIA B/D** biarkan kosong (tidak ada kombinasi yang pas).
- Vektor: SQL patch (user jalankan); resep `paket_items` diisi user via UI /resep.

### 44.2 Patch `migrasi_perbaikan_komposisi_gap.sql`
| Paket | Komposisi akhir | Σ jual | Gap (diserap HEWAN) |
|---|---|---|---|
| SATE & GULE B | Betina B x1 + Masak B x1 + Ngemix Telur x60 | 2.880.000 | 770.000 |
| NEWBORN B | Betina B x1 + Masak B x1 + Ini Aja x60 | 2.670.000 | 430.000 |
| PRASMANAN C | Betina C x1 + Masak C x1 (tanpa box) | 2.290.000 | 3.830.000 |
| SYUKURAN A (kosong -> isi) | Betina A x1 + Masak A x1 + Ini Aja x40 | 2.090.000 | 1.300.000 |
| KHITAN D | (dikosongkan) | 0 | = harga penuh |

- Fail-hard: pre-state (jumlah baris + isi persis probe 12 Nov 2026), nama komponen aktif, dan gap wajib = nilai di atas.
- Run: Supabase SQL Editor; run kedua gagal dengan pesan jelas (bukan patch idempoten).

### 44.3 Verifikasi (pending user)
- [x] Patch dijalankan & terverifikasi read-only (12 Nov 2026): 5 target persis; gap 770rb/430rb/3,83jt/1,3jt; KHITAN D 0 baris.
- [ ] Form order varian B/C -> breakdown komponen tipe benar; SYUKURAN A (jenis null) munculkan selector hewan.
- [ ] Order non-custom uji -> total = harga paket, alokasi per komponen (gap -> HEWAN).
- [ ] Isi resep via /resep: SATE & GULE B/D, PRASMANAN C/D, CERIA B/D, SYUKURAN A.
- [ ] Tindak lanjut: angka NEWBORN D & PRASMANAN D dari tabel harga user.

## 45. Resep paket nama-saja (basis item) (Nov 2026)
> Latar: user ingin mengisi resep di /resep cukup nama barang tanpa qty; qty mengikuti pesanan. Contoh: box/alat makan/kertas nasi keluar = porsi; sertifikat/map = jumlah anak.

### 45.1 Aturan qty keluar (order)
- `PORSI` = porsi efektif × qty pesanan (porsi custom bila mode custom) — box, alat makan, kertas nasi.
- `ANAK` = jumlah anak pada `closing` (tabel `anak`) — sertifikat, map.
- `PAKET` = qty pesanan.
- Basis disimpan per item di master `inventory.basis` (enum `PORSI|ANAK|PAKET`, default `PORSI`). Bumbu olahan (`olahan_item`) ikut porsi efektif × qty pesanan.

### 45.2 DB & kode
- Migrasi `migrasi_resep_basis.sql`: `inventory.basis` + check + seed dari kategori (Tools Marketing/Boneka RA→ANAK, Box/Perlengkapan Makan/Packaging→PORSI, lainnya→PAKET), `paket_items.qty` dihapus, fungsi legacy `susun_rincian_order(uuid,jsonb)` dihapus (dead).
- `lib/resep.ts`: resep = (id_paket, sku); `ResepRow` + `basis`; `updateResepQty` dibuang. `lib/orders/resolve.ts`: hitung bom dari basis + anak (count `anak` by `closing_id`) + porsi efektif. `lib/orders/types.ts` tambah `RincianIn.closing_id`; `update.ts` meneruskan.
- API `/api/resep` POST tanpa qty (PATCH dihapus); `/api/resep/paket` resep tanpa qty.
- UI resep: form tambah/edit/tambah-paket tanpa kolom qty, tampil label basis ("Per porsi/Per anak/Per paket").
- Inventory: `ubahBarangLokasi` + API cabang/pusat menerima `basis`; `form-edit-stok.tsx` + page loader cabang/pusat menampilkan/mengirim basis.

### 45.3 Verifikasi & pending
- [x] `tsc --noEmit` bersih; `next build` sukses (Nov 2026).
- [ ] Jalankan `migrasi_resep_basis.sql` di Supabase SQL Editor (ubah skema `inventory` + `paket_items`).
- [ ] Cek basis item per-anak (sertifikat, map, boneka) di form edit inventory → ubah ke ANAK bila belum benar.
- [ ] Uji manual: tambah resep nama-saja; order 40 porsi → box/alat makan/kertas nasi keluar 40; sertifikat/map = jumlah anak.
- [ ] Isi resep paket kosong (§44.3 tindak lanjut) via /resep (sekarang tanpa qty).


## 46. Fix `resem` + resep satu kali per keluarga (16 Nov 2026 - kode selesai, tinggal uji manual)
> Latar: form order error `resem` (typo) dan isi resep per-varian harus diulang 10x per keluarga (mis. RIBET 9 varian kosong).

### 46.1 Bug
- `app/(app)/closing/_components/order-sections.tsx:533` � `(resem ?? [])` -> `(resep ?? [])` (variabel tak ada; fallback resep se-keluarga untuk tampilan "Barang keluar" kini jalan lagi).

### 46.2 Resep keluarga (keputusan user: timpa semua varian, hanya varian aktif)
- `lib/resep.ts`: `setResepKeluarga(admin, { ids, skus })` � validasi paket PAKET + aktif, SKU ada di `inventory`, dedupe; delete `paket_items` id terpilih + insert cross-product. Order lama aman (`order_items` snapshot).
- `app/api/resep/route.ts` POST: body `{ ids, skus }` -> `setResepKeluarga`; body lama `{ id_paket, sku }` tetap.
- `app/(app)/resep/_components/cari-bahan.tsx` (BARU): pencarian SKU + autocomplete diekstrak dari `form-resep.tsx` (dipakai ulang form per-varian & dialog keluarga).
- `app/(app)/resep/daftar-resep.tsx`: tombol **Resep** di header grup -> dialog daftar bahan (pre-fill union semua varian aktif, tambah/hapus baris, "Terapkan ke N varian"); tombol nonaktif bila tak ada varian aktif. Link **Edit resep** per-varian tetap.
- `app/api/inventory/search/route.ts`: respons `+basis` (dipakai label "Keluar per" di dialog).
- NGE-MIX: box fisik satu SKU `GDG-008 BOX NASI NGE-MIX`; pilihan Ayam/Telur hanya komponen harga -> resep keluarga cukup GDG-008 sekali (tidak ada dobel potong).
- Verifikasi: `tsc --noEmit` bersih, `next build` sukses, eslint file terkait bersih (1 warning pre-existing `order-sections.tsx:267`).

### 46.3 Uji manual (user)
- [ ] Keluarga RIBET: tombol Resep -> daftar ter-prefill dari varian yang sudah ada -> Terapkan -> 10 varian aktif terisi.
- [ ] NEWBORN B (3 bahan) vs D (5 bahan) -> pre-fill union 5 baris, bisa dihapus sebelum simpan.
- [ ] Varian nonaktif tidak berubah; "Edit resep" per-varian tetap jalan.
- [ ] Order: pilih varian yang resepnya kosong -> tampil fallback resep se-keluarga; guard "Paket belum punya resep" tetap benar untuk keluarga yang benar-benar kosong.

## 47. Tampilan custom ikut porsi + HPP custom, redesain status bayar pesanan (16 Nov 2026 - selesai)
### 47.1 Order custom (closing/ubah)
- `order-sections.tsx`: label porsi kartu custom & judul dialog pakai `labelDasar` (tanpa porsi paket default) saat `custom.aktif`; porsi custom tampil di barisnya sendiri.
- `order-sections.tsx`: "Barang keluar" kini `ANAK -> x jml anak`, `PAKET -> x qty`, `PORSI -> porsiEfektif x qty`; `porsiEfektif = custom.aktif ? custom.porsi : paket.porsi` (sama dengan `lib/orders/resolve.ts:259`). Field `BomRow.perPaket` dihapus (tipe + 2 loader).
- `order-sections.tsx` + `order-form.tsx`: blok "Komposisi HPP custom" tampil saat custom - per komponen `nama x qty . jual Rp . HPP Rp` (HPP via `pilihHargaHpp`), total HPP vs harga jual custom, warning merah bila HPP > jual, amber bila HPP belum diset.

### 47.2 Daftar Pesanan - status bayar dibedakan
- `app/(app)/orders/daftar-orders.tsx`: badge bayar untuk semua status (LUNAS hijau solid + ikon centang, ON_PROGRESS amber "Belum lunas", BELUM_BAYAR outline pink), strip kiri kartu berwarna per status bayar, kolom Total menampilkan "Terbayar Rp X" (lunas) atau "Sisa Rp X" (belum), dan Ringkasan biaya menambah baris Terbayar/Sisa bayar.
- Verifikasi: `tsc --noEmit` bersih, eslint bersih, `next build` sukses.

## 48. Sentralisasi warna brand/status (16 Nov 2026 - selesai)
- Sumber tunggal di `app/globals.css`: `:root` menambah `--brand #c2185b`, `--brand-hover #a3144c`, `--maroon #4a0f30`, `--maroon-hover #5c1440`, `--emas #e8b10c`, `--emas-hover #f5c234`, `--hijau #34eb3d`; dipetakan di `@theme inline` sebagai `--color-*` (dua lapis: utilitas Tailwind + `var(--brand)` untuk SVG/inline style).
- Migrasi mekanis 28 file: `[#hex]` -> kelas token (`bg-brand`, `text-maroon`, `ring-emas`, `hover:bg-emas-hover`, `bg-hijau/15`, dst). SVG/inline: `laporan-branch.tsx` + `login/page.tsx` pakai `var(--brand)`/`var(--emas)`.
- Bug laten ikut diperbaiki: opacity bracket `/[0.035]`, `/[0.07]`, `/[0.04]`, `/[0.03]` dan desimal `/1.5` tidak pernah ter-generate Tailwind v4 -> jadi `/4`, `/7`, `/4`, `/3`, `/2`.
- Sisa heks sekali-pakai (bukan palet inti, dibiarkan): `#050505`, `#9ca3af`, `#e5e7eb`, `#133fed`, `#9a6b00`, `#e8d40c`, `#8a6700`, `#a67c00`, `#f5d67b`, `#fff8fb`, `#f7f1e6`.
- Verifikasi: grep 7 warna target = 0, `tsc` bersih, eslint 0 error (2 warning pre-existing), `next build` sukses, CSS hasil build memuat semua utilitas token.

## 49. Porsi varian terpilih ikut porsi custom (16 Nov 2026 - selesai)
- `order-sections.tsx`: `VariantCard` menerima `porsiCustom`; saat kartu varian itu yang terpilih dan custom aktif, label menampilkan `custom.porsi` (bukan porsi default paket). Ketiga call-site (grid biasa, kolom poros, sisa) meneruskan nilai.
- Pindah varian tetap mereset custom (`handlePaketChange`), jadi override tidak bocor ke varian lain.
- Verifikasi: `tsc` bersih, eslint 0 error (1 warning pre-existing), `next build` sukses.

## 50. Surat Detail Order (preview + unduh PDF) (16 Nov 2026 - selesai)
- Referensi: `Contoh Surat Detail Order.pdf` (kop, info transaksi 2 kolom, Data Anak, Detail Produk, tanggal penyembelihan/kirim/jam, total + Tracking).
- `app/(app)/orders/_components/surat-order.tsx` (BARU): overlay modal `fixed inset-0 z-50` (backdrop click / tombol X = tutup) berisi susunan surat; Detail Produk hanya baris `kategori === 'PAKET'` (nama paket × qty, total baris, kolom Jenis Olahan di kanan dari `order_olahan`); tombol "Unduh PDF" = `window.print()`. (Awalnya pakai `<dialog>` + `showModal()` tapi preview tidak muncul; diganti overlay biasa.)
- `app/(app)/orders/page.tsx`: select orders `+waktu_penyembelihan`; select closing `+jenis_customer,id_sumber_informasi,sic_mappings(sumber_informasi)`; query batch `anak` per closing_id + `auth.admin.listUsers` untuk nama closer -> prop `namaCloser`/`anak`.
- `app/(app)/orders/daftar-orders.tsx`: tombol **Surat** (icon Download) di aksi kartu -> buka modal; tipe `OrderClosing` + `OrderRow` diperluas.
- `app/globals.css`: blok `@media print` - sembunyikan halaman, tampilkan hanya lembar `[data-surat]` (toolbar `.no-print` disembunyikan), `@page A4 12mm`.
- Verifikasi: `tsc` bersih, eslint bersih, `next build` sukses; select join diverifikasi via query supabase (error null, `sic_mappings` bentuk objek).

## 51. PO Hewan + riwayat PO (16 Nov 2026 - selesai kode, migrasi menunggu dijalankan)
- Referensi mockup: No. PO = YYMMDD(tgl eksekusi)+id_pesanan (mis. 2611136884), vendor/rekening diisi manual di modal, harga = HPP hewan (`order_line_components.hpp_satuan`), Keterangan = `nama_anak bin nama_ayah | Disaksikan`, footer kota + tgl eksekusi.
- `migrasi_po_hewan.sql` (BARU): tabel `po_hewan` (1 PO per order, `id_pesanan` unique, `items jsonb` snapshot, status PAID/UNPAID, tgl_eksekusi, kota) + kolom `pengeluaran_operasional_cabang.id_po` + unique index `id_po`; RLS aktif (akses lewat service role); self-check kolom. **Belum dijalankan di Supabase.**
- `lib/po-hewan.ts` (BARU): pratinjau (order + komponen HEWAN + anak + lokasi), simpan (upsert per `id_pesanan`, no_po tidak berubah saat simpan ulang), ubah status (PAID upsert pengeluaran COA `Pembelian Hewan` amount = total PO; UNPAID hapus baris pengeluaran), daftar riwayat (CSO difilter `orders.id_lokasi`).
- `app/api/orders/[id]/po-hewan/route.ts` (BARU): GET/POST/PATCH, role cso+branch_manager, CSO dibatasi lokasi order.
- `app/(app)/orders/_components/po-hewan.tsx` (BARU): sheet `[data-po-hewan]`, vendor/rekening editable hanya saat dibuat dari kartu order; Cetak/PDF `window.print()`; tombol Cetak nonaktif sebelum tersimpan.
- `app/(app)/orders/po-hewan/page.tsx` + `daftar-po.tsx` (BARU): tabel riwayat + Cetak + Tandai/Batal lunas.
- `daftar-orders.tsx` + `orders/page.tsx`: prop `canPo` (cso/bm), tombol **PO Hewan** (fetch GET saat diklik, tanpa efek), modal. `access.ts`/`app-sidebar.tsx`: menu PO Hewan (cso, bm). `globals.css`: print selector `[data-po-hewan]` digabung dengan `[data-surat]`.
- Verifikasi: `tsc --noEmit` bersih, `next build` sukses (route `/orders/po-hewan` + `/api/orders/[id]/po-hewan`), eslint file terkait bersih (error pre-existing di notifikasi-provider/forbidden/use-mobile tidak tersentuh).
- Uji manual setelah migrasi: (1) order dengan paket berkomponen HEWAN -> PO Hewan -> vendor+rekening -> Simpan -> no_po/isi benar, Cetak. (2) Tandai lunas -> cek baris `pengeluaran_operasional_cabang` (COA Pembelian Hewan, amount = total PO) + status PAID; Batal lunas -> baris hilang. (3) Riwayat CSO hanya lokasinya, BM semua. (4) Simpan ulang tidak mengganti no_po.

## 52. Closing: ringkasan kas (terbayar vs piutang) (16 Nov 2026 - selesai)
- `app/(app)/closing/daftar-closing.tsx`: 5 kartu statistik + kartu Ekor/Omset dihapus (counts tetap di chip header + tab), diganti satu kartu ringkas "Buku kas" bergaya kartu awal (eyebrow + angka, tanpa grid kartu statistik/bar): **Terbayar** (hijau), **Sisa piutang** (maroon), **Ekor terjual** (maroon, tetap tampil), caption `n dari m order lunas` (atau "Semua order lunas").
- Agregat dari `tagihan` yang sudah ada (`tagihanBatch`): nilai/terbayar/piutang/ekor/lunas per order aktif; order BATAL dikecualikan. `closingTotal` (kolom Nilai tabel) ikut exclude BATAL agar konsisten. Tabel, tab, cari, urutkan, expand tidak berubah.
- Verifikasi: `tsc` bersih, eslint file bersih, `next build` sukses.

## 53. Inventory: tab "Perlu Restock" + barang masuk multi-baris (16 Nov 2026 - selesai)
- Tab baru **Perlu Restock** di `app/(app)/inventory/pusat/daftar-stock.tsx`: gabungan semua lokasi (`v_stock` .not min_stock is null) yang `stock <= min_stock`, kolom Lokasi/Nama/Stok/Min/Kurang/Status (Habis vs Menipis). Cari nama/SKU/lokasi. Data disiapkan `app/(app)/inventory/pusat/page.tsx` (query `v_stock` semua lokasi + `lokasi.nama`, PUSAT -> "Gudang Pusat").
- `app/(app)/inventory/_components/form-masuk.tsx` (BARU): modal satu faktur banyak baris (nama via datalist master, qty, harga beli, exp opsional, tambah/hapus baris), validasi semua baris dulu (nama wajib, qty bulat >=1, harga wajib >=0, nama tidak dobel), footer total unit + nilai. Satu-satunya pintu stok masuk: tombol **+ Barang Masuk** di header Stock Pusat; tombol "+ Tambah Data" + `form-stok.tsx` dihapus karena redundan (kalkulator kemasan & min. stok saat input hilang; min. stok diatur lewat Edit per barang, barang baru default satuan Pcs; kolom Satuan per baris ditambahkan, terisi otomatis dari master saat nama cocok).
- `app/api/inventory/pusat/route.ts` POST menerima `{ items: [...] }` (maks 100) -> loop `catatMasuk` per baris, balikan `{ sukses, gagal }`; body tunggal lama tetap. Partial success: baris sukses tetap tersimpan, modal ditutup, sisa error tampil di banner halaman (tidak bisa submit ulang baris yang sudah masuk).
- Verifikasi: `tsc` bersih, eslint file terkait bersih, `next build` sukses.
- Uji manual: (1) tab Perlu Restock menampilkan baris yang sama dengan filter Menipis/Habis di Stock (PUSAT) + baris cabang; lokasi tampil nama. (2) Barang Masuk 2-3 baris termasuk 1 nama baru -> semua muncul di Stock + total benar; HPP lama berubah sesuai rata-rata. (3) Baris dobel/harga kosong ditolak sebelum kirim; 1 baris gagal dari server -> baris lain masuk + banner peringatan.

## 54. Sinkronisasi dokumen AGENTS.md + PRD.md (16 Nov 2026 - selesai)
> Koreksi dokumentasi saja; tanpa perubahan kode/DB. Sumber fakta: kode aktual (`lib/orders/persist.ts`, `lib/orders/resolve.ts`, `lib/hpp.ts`, `migrasi_v2_2_fungsi.sql`) + catatan progress §3/§33/§34/§37/§38/§39/§45.

- AGENTS.md:
  - §1: daftar role aktual ditambah `branch_operation` (selaras `lib/auth/access.ts`).
  - §4.2: komposisi paket = `paket_hpp_komponen` (HEWAN+MASAKAN, NASI BOX utk box); DEKORASI/ONGKIR bukan komposisi; gap family fallback proporsional; `paket_items` nama-saja + `inventory.basis`.
  - §4.3: harga jual komponen di `harga_jual_komponen` + `hpp_components_price.harga_jual`; rumus custom/non-custom (`hitungHargaJualKomponen`).
  - §4.6: `keluar_barang_cabang` NONAKTIF; stok order dipotong trigger `trg_order_items_stok` / dikembalikan `trg_orders_batal_stok`.
  - §5.2: klaim "no-overlap constraint" dikoreksi — `harga_jual_komponen` hanya UNIQUE + selector `berlaku_mulai` terbaru; `ubahHargaJual` edit in-place disengaja; constraint `hpp_components_price` wajib diverifikasi.
  - §5.3: `paket.hpp` sudah tidak ada di schema.
  - §5.4/§5.5: tambah `paket_hpp_komponen` + `harga_jual_komponen`; hapus istilah usang `hpp_only`; `harga_satuan` = harga jual per komponen.
  - §6: kolom `kategori` belum terkonfirmasi live (jangan diasumsikan); mapping COA aktual by `nama_coa` (termasuk "Pendapatan Ongkos Kirim Reguler", "Pendapatan Masak", "Pendapatan Lain-lain" bisa null).
  - §14.8: preserve histori diarahkan ke transaksi + periode HPP, dengan pengecualian edit in-place grid (§5.2).
- PRD.md: "Nespay" -> NICEPAY (termasuk validasi webhook = `merchantToken`, bukan signature); FR-06 ditandai belum; FR-08 -> laporan `/branch_operation`; FR-ADD -> sudah diimplementasikan (detail terbuka); pengajuan restock tidak lagi out of scope.
- Verifikasi: hanya 3 file dokumen yang diubah (AGENTS.md, PRD.md, progress.md); tidak ada kode/DB yang berubah sehingga build/test kode tidak dijalankan.

## 55. Ongkir berbasis jarak (16 Nov 2026 - selesai)
> Aturan bisnis baru: pengiriman ≤ 20 km gratis; > 20 km dikenai tarif master ONGKIR cabang, satu baris per pengiriman. Kolom `orders.jarak_kirim` (numeric, nullable) ditambahkan manual di Supabase; tanpa file migrasi.

- `lib/hpp-types.ts`: `BATAS_ONGKIR_KM = 20` + `jarakKenaOngkir(jarak)` (null/non-finite/≤20 → false); re-export via `lib/hpp.ts`; assertion batas di `lib/hpp-types.check.ts` (null/20 gratis, 20.5 kena).
- `lib/orders/resolve.ts`: validasi `jarak_kirim ≥ 0`; bila > 20 km & komposisi belum punya ONGKIR → ambil master `hpp_components` kategori `ONGKIR` aktif + harga `hpp_components_price` cabang; `ongkirLine` (qty 1, `harga_satuan` = `pilihHargaJualUnit`, `hpp_satuan` = `pilihHargaHpp`) masuk `harga_final`. Harga kosong / master tidak ada → warning, order tetap jalan.
- `lib/orders/persist.ts`: `ongkirLine` ditulis sebagai baris `order_lines` (`jenis_baris=ADDON_NON_INVENTORY`, `kategori='Ongkos Kirim'`) + `order_line_components` (`kategori_komponen=ONGKIR`, COA `Pendapatan Ongkos Kirim Reguler`) agar muncul di `v_branch_operasi_detail` tanpa join baru.
- `create.ts`/`update.ts`: simpan `orders.jarak_kirim`. API `POST /api/closing` + `PATCH /api/orders/[id]`: `''`/null → null, selain itu `Number(...)` (validasi di resolve → 400).
- UI: input **Jarak antar (km)** di `BayarSection` (gratis ≤ 20 km, catatan ongkir otomatis / warning tarif belum diset); `OrderSummary` menampilkan baris `Ongkir (x km)`; total form ikut menambah ongkir. Prefill `jarak_kirim` di halaman ubah.
- Verifikasi: `node lib/hpp-types.check.ts`, `tsc --noEmit`, `next build`; uji manual: 15 km (tanpa ongkir), 25 km (ongkir muncul), ubah 25→10 (ongkir hilang), custom sudah pilih ONGKIR + jarak 25 (tidak dobel), tarif kosong (warning, order tersimpan).

## 56. Realtime pengajuan: policy RLS + banner (16 Nov 2026 - selesai)
> Melengkapi §24/§25. Temuan: `migrasi_pengajuan_restock.sql:26` hanya `enable row level security` tanpa satu pun `create policy`, sehingga `postgres_changes` tidak pernah terkirim ke browser client dan badge sidebar hanya ter-update saat fetch awal/pindah halaman.

- Verifikasi live (read-only): `GET /rest/v1/pengajuan` dengan anon key -> `200 []` (grant default masih ada, RLS memfilter semua baris); pembanding `lokasi` -> `401` (grant anon dicabut).
- DB: `migrasi_pengajuan_rls_realtime.sql` (baru, dijalankan manual via SQL Editor): policy `pengajuan_select_inventory` (`for select to authenticated using (auth.jwt() -> 'app_metadata' ->> 'role') = 'inventory'`) + `revoke select ... from anon`. Rollback didokumentasikan di file.
- UI `daftar-pengajuan.tsx` (mode pusat): banner amber "N pengajuan menunggu keputusan" dari `useNotifikasi()` + tombol Tutup; muncul lagi hanya bila jumlah naik (baseline `bannerDismissed`). Tanpa lib toast baru.
- `page.tsx`: judul branch error/no-lokasi kondisional role (cso -> History Pengajuan, inventory -> Pengajuan Restock).
- Verifikasi kode: `tsc --noEmit`, eslint file terkait, `next build`.
- Uji manual (perlu 2 sesi): CSO buat pengajuan -> badge sidebar inventory naik tanpa navigasi + banner muncul; setuju/tolak -> badge turun.

## 57. Inventory: menu "Stock Cabang" terpisah (16 Nov 2026 - selesai kode)

- Masalah: menu `/inventory/pusat` bernama "Stock Pusat" tapi berisi tab Stok/Cabang/Perlu Restock/Riwayat (cabang + lintas lokasi), menyesatkan nama.
- Baru: route `/inventory/cabang-stock` ("Stock Cabang") role inventory; tabel stok semua cabang non-PUSAT + pencarian + filter per lokasi + pill status. `ROUTE_ACCESS`/`ROUTE_LABELS` sudah ditambah manual oleh user; sidebar (icon Boxes, grup Operasional) + page.
- `daftar-stock.tsx`: tab `cabang` dan `perlu restock` dihapus → tersisa Stok + Riwayat. Prop `lokasiNama`, `initialRestock`, `initialCabang` dicabut; `lowRows`/`daftarLokasi`/`cabangRows` query di `pusat/page.tsx` dicabut (3 query terhemat). Banner `nPeringatan` tetap dari tab Stok PUSAT.
- Catatan: data low-stock cabang kini hanya terlihat lewat pill/banner di Stock Cabang? Tidak — Stock Cabang menampilkan pill status saja (tanpa daftar "kurang"). Keputusan user: pusat cukup melihat stok cabang, tidak perlu kontrol jumlah item cabang.
- Verifikasi: `tsc --noEmit`, eslint file terkait, `next build` (route `/inventory/cabang-stock` terdaftar).
- Uji manual: menu baru tampil hanya untuk inventory; "Stock Pusat" tanpa tab Cabang/Restock; filter lokasi & search jalan.

## 58. Dashboard role inventory (16 Nov 2026 - selesai kode)
> Tujuan: gudang memantau stok langsung dari halaman awal. Cakupan kartu = PUSAT saja; tanpa perubahan DB/API.

- Route baru `/inventory/dashboard` (role `inventory`), jadi `HOME_BY_ROLE.inventory`; menu "Dashboard" (ikon LayoutDashboard) di grup Operasional.
- `app/(app)/inventory/dashboard/page.tsx`: 3 query paralel via admin client — `v_stock` PUSAT, `pengajuan` (≠DIBATALKAN, 100 terbaru), `mutasi_stock` PUSAT (10 terbaru) + nama lokasi/barang.
- `daftar-dashboard.tsx`: 3 kartu (Total Items / Low Stock / Out of Stock) memakai `statusStock()`; klik kartu → `/inventory/pusat`. Tabel kecil pengajuan cabang dengan search (barang/SKU/cabang/batch) — klik baris → `/inventory/history?batch=<batch_id>`. Panel "Mutasi Terbaru" (MASUK/KELUAR).
- `history/page.tsx` menerima `searchParams.batch` → prop `initialBatch`; `daftar-pengajuan.tsx` memfilter batch + filter default `semua` saat batch aktif + chip "Tampilkan semua" (`router.replace`).
- Verifikasi: `tsc --noEmit` bersih · eslint 0 error (1 warning pre-existing `stokPusat`) · `next build` sukses.
- Uji manual: login inventory → land di Dashboard; angka kartu cocok tab Stok PUSAT; search + klik baris pengajuan → batch terbuka; chip bisa ditutup; role lain tidak punya menu/akses.
- Kolom **Tujuan** di panel Mutasi Terbaru: query `mutasi_stock` + `id_lokasi_tujuan,tujuan:id_lokasi_tujuan(nama)`; badge nama cabang hanya untuk baris `KELUAR` yang punya tujuan (pola sama Stock Pusat), selain itu "—". `tsc`/eslint/`next build` bersih (16 Nov 2026).

## 59. branch_manager = aktor cabang sendiri (16 Nov 2026 - selesai kode)
> Keputusan user: BM scoped ke `id_lokasi` akunnya, setara CSO untuk stok cabang + pengajuan. Setujui/Kirim/Tolak pengajuan tetap monopoli `inventory`. Mengubah keputusan §22 (dulu batal/terima hanya CSO).

- `app/api/pengajuan/route.ts`: `GET` filter lokasi untuk `cso` **dan** `branch_manager` (400 bila tanpa `id_lokasi`); `POST` & `DELETE` role `['cso','branch_manager']` (scope lokasi sudah dijaga `buatPengajuan`/`batalPengajuan`).
- `app/api/pengajuan/[batchId]/route.ts`: aksi `terima` hanya `['cso','branch_manager']` + wajib `idLokasi`; `setuju/kirim/tolak` tetap `inventory`.
- `app/api/inventory/cabang/route.ts`: `GET/POST/PATCH/DELETE` role `['cso','branch_manager']` (semua operasi memakai `auth.idLokasi`).
- `app/(app)/inventory/history/page.tsx`: filter query BM per lokasi; `namaLokasi` BM dari tabel `lokasi`; judul error-state "History Pengajuan" untuk aktor cabang.
- Prasyarat data: akun BM wajib punya `id_lokasi` di `app_metadata`; tanpa itu → "Akun belum punya lokasi".
- Verifikasi: `tsc --noEmit` bersih · eslint file terkait bersih · `next build` sukses (16 Nov 2026).
- Uji manual: BM buat/batalkan/terima pengajuan cabangnya; BM tidak melihat pengajuan cabang lain; BM edit/barang masuk/hapus stok-0 cabangnya; BM setuju/kirim/tolak → 403; CSO & inventory tidak berubah.

## 60. Fix notifikasi pengajuan inventory (16 Nov 2026 - selesai kode)
> Laporan: pengajuan baru dari cabang tidak memunculkan badge/banner di sesi inventory. Data terverifikasi ada (`pengajuan`: 3 baris DIAJUKAN batch `BDG-RAYA-20261116-B52466A`, 16 Nov 2026 03:37 UTC) via admin client.

- Akar masalah 1 (kode, dev): `isMountedRef` hanya di-`false` di cleanup; React StrictMode (default dev) menjalankan effect → cleanup → effect, sehingga ref tetap `false` dan semua `fetchCount()` (realtime/navigasi) jadi no-op. Fix: set `true` di body effect mount.
- Akar masalah 2 (DB): tabel `pengajuan` dibuat via SQL sehingga tidak otomatis masuk publication `supabase_realtime` → `postgres_changes` tidak pernah terkirim. `migrasi_pengajuan_rls_realtime.sql`: tambah DO block idempotent `alter publication supabase_realtime add table public.pengajuan` + rollback `drop table`.
- Fix 3 (jaring pengaman kode): fallback polling 60 detik selama tab terlihat + refetch saat `visibilitychange`. Realtime tetap jalur cepat.
- Konsolidasi: hitung batch DIAJUKAN kini satu helper `lib/inventory/pengajuan-badge.ts` (`hitungBatchDiajukan`) dipakai `layout.tsx` + provider — sebelumnya duplikat. Efek sync prop diganti pola render-adjust (`prevInitial`), menghapus error eslint `set-state-in-effect` yang lama; `baselineRef` mati dihapus.
- Verifikasi: `node lib/inventory/pengajuan-badge.check.ts` ok; `tsc --noEmit` bersih; eslint 3 file bersih; `next build` sukses.
- Sisa tindakan user: jalankan ulang `migrasi_pengajuan_rls_realtime.sql` di SQL Editor Supabase (idempotent) agar realtime aktif; lalu uji 2 sesi (CSO/BM ajukan → badge inventory naik ≤ 60 dtk tanpa refresh, setujui → badge turun).

## 61. Tolak pengajuan: 1 form batch, 1 klik (16 Nov 2026 - selesai kode)
> Masalah: menolak satu batch mengharuskan buka form per item (klik "Tolak" → isi alasan → "Kirim penolakan" per SKU). Keputusan user: satu form level batch berisi textarea per item, satu tombol kirim; tombol "Tolak" per item dihapus.

- DB/API: `PATCH /api/pengajuan/[batchId]` menerima `{ aksi:'tolak', items:[{sku,alasan}] }` → `tolakSemuaPengajuan` (`lib/inventory/pengajuan.ts`): validasi alasan wajib/≤500 per item, pastikan semua SKU ada & masih `DIAJUKAN` (404/400; race aman), lalu update per SKU `DITOLAK` + `alasan_tolak` + `ditolak_oleh` + `ditolak_at`. Path per-SKU lama (`body.sku` + `tolakPengajuan`) tetap ada tapi tak dipakai UI.
- UI `daftar-pengajuan.tsx` (mode pusat): tombol **"Tolak Semua (n)"** di header batch → satu panel dengan textarea berlabel nama barang untuk tiap item `DIAJUKAN`; "Kirim penolakan" sekali klik (disabled sampai semua terisi) → satu request; Escape/Batal menutup. Tombol "Tolak" per item dihapus; "Setujui" per item tetap. State per-item (tolakKey/alasanTolak) diganti `tolakBatch` + `alasanMap`.
- Perbaikan kecil: banner "Menampilkan batch ..." dulu ter-render di dalam setiap baris item (duplikat); dipindah ke header batch sekali.
- Verifikasi: `tsc --noEmit` bersih; eslint bersih (1 warning pre-existing `stokPusat`); `next build` sukses.
- Uji manual: inventory buka Pengajuan Restock → "Tolak Semua (3)" → isi 3 alasan → 1 klik → ketiga item jadi DITOLAK dengan alasan masing-masing, badge turun, tombol batch hilang.

## 62. Cabang bisa melihat barang master yang belum ada di lokasinya (16 Nov 2026 - selesai kode)
> Temuan: barang baru dari PUSAT hanya membuat baris `inventory` + stok PUSAT; halaman Inventory Cabang + `/api/inventory/search` hanya membaca `v_stock`/`stock_lokasi` lokasi cabang, dan keranjang pengajuan hanya bisa diisi dari daftar itu → barang baru tidak terlihat & tidak bisa diajukan. Tabel `inventory` tidak punya `created_at`, jadi "baru" = "belum pernah punya stok di cabang".

- `app/(app)/inventory/cabang/page.tsx`: query master diperluas (`sku,nama_barang,satuan,kategori,basis`); hitung `barangBaru` = master yang SKU-nya tidak ada di `v_stock` cabang, urut SKU desc (GDG terbaru dulu), maks 50.
- `daftar-inventory.tsx`: section collapsible "Barang dari Gudang Pusat — belum ada di cabang (n)"; tiap baris nama/SKU/satuan/kategori + tombol "+ Keranjang" yang mengisi state keranjang yang sudah ada (guard duplikat). Ikut tersaring kotak cari `q`. Pengajuan tetap lewat `POST /api/pengajuan` (buatPengajuan sudah validasi SKU master) — tanpa perubahan API/DB.
- Perilaku: barang dengan baris stok 0 di cabang tetap muncul di daftar utama (pill habis); section ini hanya untuk SKU yang sama sekali belum punya baris stok di cabang. Setelah pusat kirim & cabang terima, barang pindah otomatis ke daftar utama (section hilang setelah refresh).
- Verifikasi data live (read-only): master 32 SKU, cabang BDG-RAYA punya 15 baris stok → section akan menampilkan 17 SKU (mis. GDG-033 Boneka + Tas Boneka, GDG-032 Sertifikat Magenta).
- Verifikasi kode: `tsc --noEmit` bersih, eslint file terkait bersih, `next build` sukses.
- Uji manual: pusat daftarkan barang baru → cabang buka Inventory Cabang → muncul di section → "+ Keranjang" → Ajukan Restock → batch berisi barang baru.

## 63. Keputusan pengajuan per item, 1 tombol simpan (16 Nov 2026 - selesai kode)
> Mengganti §61: dulu semua item DIAJUKAN ditolak sekaligus (satu keputusan untuk semua). Sekarang tiap item punya keputusan sendiri (Setujui/Tolak) + alasan tolak per item, disimpan dengan satu tombol untuk seluruh batch.

- `lib/inventory/pengajuan.ts`: `tolakSemuaPengajuan` dihapus, diganti `putuskanPengajuanBatch({batchId, keputusan:[{sku,aksi,alasan?}], oleh})` — validasi per item (alasan wajib/≤500 bila tolak), cek semua SKU masih `DIAJUKAN` lebih dulu, lalu jalankan `setujuiPengajuan` (RPC, potong stok PUSAT + masuk cabang) atau `tolakPengajuan` per SKU. Catatan: item diproses berurutan tanpa transaksi lintas-item; bila item ke-N gagal (mis. stok pusat kurang), item sebelumnya sudah tersimpan — pesan error ditampilkan dan halaman di-refresh untuk sinkron.
- `app/api/pengajuan/[batchId]/route.ts`: aksi baru `putuskan` (`body.keputusan`); branch lama `aksi:'tolak'` + `items` dihapus; `setuju/kirim/tolak` per-SKU tetap ada.
- UI `daftar-pengajuan.tsx` (mode pusat): tombol **"Beri Keputusan (n)"** di header batch → form berisi baris per item: nama, qty, **stok pusat**, toggle **Setujui/Tolak**, textarea alasan muncul hanya bila Tolak; ringkasan "x disetujui · y ditolak · z belum dipilih"; satu tombol **"Simpan Keputusan"** (disabled sampai semua dipilih & semua alasan tolak terisi) + Batal/Escape. Tombol "Setujui" per item dan "Tolak Semua" dihapus dari daftar. Keputusan default kosong (disengaja: persetujuan memindahkan stok, tidak boleh terjadi tanpa pilihan eksplisit).
- Prop `stokPusat` kini dipakai (menghapus warning eslint lama `stokPusat unused`).
- Verifikasi: `tsc --noEmit` bersih, eslint file terkait bersih, `next build` sukses.
- Uji manual: batch 3 item → Beri Keputusan → setujui 1, tolak 2 (alasan beda) → Simpan → 1 item DISETUJUI (stok PUSAT pindah ke cabang), 2 DITOLAK dengan alasan masing-masing; tombol batch hilang.

## 64. Qty manual untuk barang baru + bedakan aksi hapus (16 Nov 2026 - selesai kode)
> Masalah: barang di section "belum ada di cabang" hanya bisa masuk keranjang dengan qty tetap 1 (tak bisa diketik); tombol hapus item dari keranjang (Hapus) tampil identik dengan hapus stok permanen (Hapus merah) sehingga rawan salah klik.

- `daftar-inventory.tsx` section barang baru: setelah "+ Keranjang", baris berubah jadi input **Qty** (manual, `inputMode="numeric"`, `ubahQtyKeranjang`) + tombol **Batal pilih** netral (ikon X) — bukan tombol biru "Di keranjang" lagi.
- Dialog **Keranjang Restock**: qty tiap item kini input editable (sebelumnya teks statis); tombol hapus item jadi ikon X netral (label "Batalkan pilihan ..."), bukan ikon Trash merah.
- Baris qty restock di daftar utama: tombol **Hapus** (merah) diganti **Batal pilih** netral + ikon X. Tombol hapus stok permanen tetap merah, kini dengan ikon Trash + label "Hapus" (aria-label "Hapus stok ..."), sehingga dua aksi tidak lagi mirip.
- Verifikasi: `tsc --noEmit` bersih, eslint bersih, `next build` sukses.
- Uji manual: tambah barang baru → ketik qty 250 → tetap 250 di keranjang; "Batal pilih" hanya membatalkan pilihan di keranjang, stok tidak berubah; "Hapus" merah tetap membuka dialog konfirmasi hapus stok.

## 65. Edit pesanan untuk Branch Manager (16 Nov 2026 - selesai kode)
> Masalah: tombol "Ubah pesanan" hanya dirender untuk SEO/CSO, sehingga BM tidak melihatnya meski API `PATCH /api/orders/[id]` sudah menerima `branch_manager`.

- `app/(app)/orders/page.tsx`: `editable` ditambah `role === 'branch_manager'` → tombol muncul di kartu order BM (non-BATAL).
- `app/api/orders/[id]/route.ts`: role list sudah menyertakan `branch_manager`; komentar disesuaikan. Guard status BATAL tetap. Scope lokasi BM tidak ditambah karena halaman `/orders` BM juga menampilkan semua order dan BM sudah punya akses status/PO/pembayaran di seluruh lokasi; edit rincian mengikuti akses yang sama.
- `app/(app)/orders/[id]/ubah/page.tsx` sudah menerima `branch_manager` sebelumnya; `updateOrderRincian` tidak berubah.
- Verifikasi: `tsc --noEmit` bersih, eslint file terkait bersih, `next build` sukses.
- Uji manual: login BM → kartu order non-BATAL tampil "Ubah pesanan" → halaman ubah terbuka → simpan perubahan → harga_final & jadwal ter-update; order BATAL tetap tidak bisa diubah.

## 66. Referensi NICEPAY unik per transaksi (17 Nov 2026 - selesai kode)
> Constraint live mengharuskan `payment_gateway_transactions.reference_no` unik. Karena satu order bisa mendapat beberapa VA (penggantian/cicilan), referensi NICEPAY kini unik per percobaan, bukan lagi `id_pesanan`.

- `lib/payments/pembayaran.ts`: membuat `reference_no` berbentuk `AQ-{id_pesanan}-{12 hex acak}` (maksimum 35 karakter untuk bigint), menyimpan transaksi `PENDING_REGISTRATION` sebelum registrasi, lalu mengubah status jadi `PENDING`, `FAILED`, `CANCELLED`, atau `PAID`; mengisi `id_bayar`, txid, nomor VA, dan payload response. Inquiry menggunakan reference yang tersimpan. Pembayaran sukses dari webhook maupun inquiry menyinkronkan transaksi gateway dan tautan pembayaran.
- Reversal Non-SNAP (`status='1'`): `catatReversalVa` membuat `pembayaran` jenis `REFUND`, status `PAID`, dengan `gateway_ref='reversal:<tXid>'` (idempoten), lalu menandai transaksi gateway `REVERSED`. `v_status_pembayaran_order` live mengurangi `REFUND` dari total bayar. Jika pembayaran asal tak ditemukan, transaksi gateway tetap ditandai `REVERSED`, notifikasi berstatus `FAILED` untuk rekonsiliasi manual, dan refund tidak ditebak.
- `app/api/webhook/nicepay/route.ts`: callback mencari transaksi gateway berdasarkan `reference_no`, fallback `txid`, lalu menggunakan `order_id` dari tabel. Referensi numerik lama tetap didukung. Callback juga dicatat ke `payment_gateway_notifications`, termasuk validasi `merchantToken` dan status pemrosesan.
- Database tidak diubah; memakai tabel/constraint yang sudah dibuat. Verifikasi: `tsc --noEmit`, ESLint file terkait bersih; callback diuji terisolasi dengan mock untuk deposit, reversal, token invalid, pembuatan REFUND, dan idempotensi duplikat. Tidak ada request ke NICEPAY atau penulisan ke Supabase. Uji integrasi live NICEPAY belum dilakukan.

## 67. Kode pos billing NICEPAY tetap tanpa input closing (17 Nov 2026 - selesai kode)
- `lib/payments/nicepay.ts`: request Direct API VA mengirim `billingPostCd: '12870'` secara hardcoded; kode pos tidak ditambahkan ke form closing maupun lookup alamat. Keputusan bisnis dari user.
- Untuk diagnosis error registrasi: `lib/payments/nicepay.ts` kini mencatat `resultCd`/`resultMsg` tanpa payload sensitif; `panel-bayar.tsx` menampilkan kode dari API. `payment_gateway_transactions.request_payload` juga menyimpan kode pos yang dikirim.
- Verifikasi: TypeScript dan ESLint file terkait bersih. Uji registrasi NICEPAY live belum dilakukan.

## 68. Cabang sebagai atribusi order + provinsi lokasi untuk NICEPAY (17 Nov 2026 - selesai kode)
> Latar: registrasi VA NICEPAY gagal `8001` (billingState wajib). Keputusan user: billingCity/billingState dari master `lokasi` (kecuali PUSAT); cabang terpilih sekaligus menjadi pemilik order/pendapatan, sedangkan atribusi personal closer tetap terpisah.

- DB: semula ditambah `lokasi.provinsi`, lalu **dihapus lagi** (keputusan 17 Nov: redundant dengan `closing.kota`/`wilayah`; `billingState` cukup nama cabang). Migrasi pembersihan: `migrasi_hapus_provinsi_lokasi.sql` (**belum dijalankan** di Supabase).
- `app/(app)/closing/tambah/page.tsx`: baca `?lokasi=`; SEO bebas pilih cabang (`jenis='CABANG'` aktif), CSO/BM terkunci `id_lokasi` akun. Semua master form (resep/stok, harga paket, HPP, grid harga jual, ongkir) dimuat untuk cabang efektif.
- `form-closing-baru.tsx`: input Kota → select **Cabang** (SEO; ganti = `router.push('?lokasi=…')` reload master). CSO/BM read-only. Body POST kirim `id_lokasi_cabang` (bukan `kota`); draft `kota` dihapus.
- `app/api/closing/route.ts` POST: validasi cabang (ada, CABANG, aktif → 400 `{field:'kota'}`); CSO/BM dengan cabang ≠ `auth.idLokasi` → 403. `closing.kota = lokasi.nama`, `closing.wilayah = id_lokasi_cabang`, `createOrderFromDetail(idLokasi = cabang)` → stok, harga paket/komponen, ongkir, dan pendapatan `/branch_operation` ikut cabang customer. Guard `auth.idLokasi` kini hanya untuk non-SEO.
- `lib/payments/pembayaran.ts` `dataBilling`: `city = closing.kota`, `state = lokasi.nama` (billingState non-kosong). `billingPostCd` tetap `'12870'` (§67). `request_payload` kini menyimpan payload registrasi lengkap (billing + goodsName) dan `response_payload` menyimpan respons mentah NICEPAY (untuk diagnosis).
- Tidak berubah: atribusi personal SEO (`orders.closer_id`; list `/orders` SEO tanpa filter lokasi), dan edit order (`update.ts` memakai `orders.id_lokasi`; halaman ubah sudah scoping ke cabang order).
- Verifikasi: `tsc --noEmit` bersih · eslint 4 file bersih · `next build` sukses (17 Nov 2026).
- Uji manual (setelah SQL): SEO buat closing BDG-RAYA → order `id_lokasi=BDG-RAYA`, stok BDG-RAYA terpotong, tampil di CSO BDG-RAYA + laporan BO cabang; CSO/BM paksa cabang lain → 403; selector CSO/BM terkunci.
- Risiko: cabang baru selain BDG-RAYA wajib isi `harga_paket`, `harga_jual_komponen`, dan stok sebelum dipakai (fail-closed: order ditolak "Harga paket belum diatur"). Status VA NICEPAY dibahas di §69.

## 69. Diagnosis NICEPAY 8001: bukan bug aplikasi (17 Nov 2026)
> Gejala: `POST /api/orders/{id}/va` → `resultCd=8001 "Order registration error."`. VA belum pernah berhasil sekali pun (0 baris `payment_gateway_transactions` dengan `txid`).

Yang diuji langsung ke sandbox (script `scripts/uji-nicepay.mjs` + probe inline, semua read-only terhadap app):
- Payload app apa adanya, payload sample resmi dokumentasi, dan payload tanpa `&` → **8001 semua**.
- `merchantToken` sengaja salah, payload nyaris kosong, `dbProcessUrl` sample docs, tanpa `dbProcessUrl`, `amt` string vs number, `payMethod` 01/02, `iMid` palsu, domain lama (`dev.nicepay.co.id`) vs baru (`dev-services...`), UA browser, via `curl` → **8001 semua**.
- Kredensial: `.env` memakai `iMid=IONPAYTEST` + merchantKey sandbox resmi 88 karakter (cocok dengan docs). Formula token cocok docs. Jam mesin vs header `Date` server: selisih 0 menit.
- Kontraindikasi penyebab data: field kosong punya kode sendiri (9015–9023), token salah 9010, MID tidak terdaftar 9011 — tidak satu pun muncul.

Kesimpulan: registrasi ditolak **sebelum** validasi MID/token/data → problem level akun/whitelist NICEPAY, bukan kode RAMS.
- Tindakan user: cek `merchantKey`/`iMid` merchant sendiri di dashboard.nicepay.co.id (Profile → Merchant Data → Other), atau minta aktivasi/whitelist IP untuk IONPAYTEST ke it@nicepay.co.id.
- `scripts/uji-nicepay.mjs` dipertahankan sebagai alat diagnosa (bisect payload/endpoint).

## 71. Finance: input pengeluaran operasional manual + Laba Rugi per COA (17 Nov 2026 - selesai kode)
> Gap ditemukan: `pengeluaran_operasional_cabang` hanya terisi otomatis dari PO Hewan (upsert by id_po), sehingga sewa/gaji/listrik/transport tidak tercatat → Laba Bersih semua laporan meleset ke atas.

- Akses: `lib/auth/access.ts` menambah `/keuangan/pengeluaran` untuk role finance; sidebar grup baru "Keuangan" (Wallet).
- `app/(app)/keuangan/pengeluaran/page.tsx` (server): fetch pengeluaran, lokasi, coa.
- `app/(app)/keuangan/pengeluaran/pengeluaran-client.tsx` (client): form (tanggal, cabang, COA, nominal, keterangan) + daftar dengan filter cabang, total; baris PO Hewan diberi badge "PO Hewan" dan tidak bisa dihapus (hanya via halaman PO).
- `app/api/pengeluaran/route.ts`: POST (validasi cabang/COA/nominal/tanggal) + DELETE (tolak jika `id_po` terisi).
- `lib/laporan.ts`: `ExpenseRow` diperluas dengan `coa_id`; tipe `CoaOpt`.
- `app/(app)/branch_operation/page.tsx`: fetch `coa` + pengeluaran kini `select id_lokasi,coa_id,tanggal_pengeluaran,amount`; oper prop `coa`.
- `app/(app)/branch_operation/laporan-branch.tsx`: tab baru **Laba Rugi (COA)** — pendapatan & HPP per nama_coa dari `v_branch_operasi_detail`, pengeluaran per coa_id (dimap ke nama_coa), laba kotor & laba bersih per akun + total.
- Tidak ada migrasi DB. Tidak ada dependensi baru.
- Verifikasi: `tsc --noEmit` bersih · eslint 6 file bersih · `next build` sukses (17 Nov 2026).
- Uji manual tersisa: input pengeluaran manual → cek muncul di daftar + Laba Bersih laporan menurun; hapus baris manual OK; hapus baris PO ditolak.

## 70. Branch Operation: tab Per Cabang, Kinerja Closer, Paket Terlaris (17 Nov 2026 - selesai kode)
> Keputusan user: menu baru disajikan sebagai tab di `/branch_operation` (bukan route baru). Cakupan: Per Cabang + Kinerja Closer, ditambah Paket Terlaris.

- `lib/laporan.ts`: tipe `PaketRow` (satu baris per pembelian paket).
- `app/(app)/branch_operation/page.tsx`: fetch tambahan `order_lines` (`jenis_baris='PAKET'`) + perluas `orders` (`tanggal_transaksi`,`id_lokasi`); menyusun `paketRows` (order BATAL dikecualikan) lalu dioper sebagai prop.
- `app/(app)/branch_operation/laporan-branch.tsx`: tab pill (Ringkasan / Per Cabang / Paket Terlaris) memakai pola `role=tablist` dari `daftar-closing.tsx`; filter periode + Cabang berlaku untuk semua tab.
  - Per Cabang: agregasi per `id_lokasi` via `hitungTotal` (akrual/HPP/laba kotor/piutang) + pengeluaran per cabang → laba bersih; kolom **vs Lalu** (% akrual vs periode sepanjang sama sebelumnya), bar proporsional pada Akrual & Laba Bersih, baris Total.
  - Paket Terlaris: agregasi `paketRows` per `nama_item` → jumlah dibeli, qty, pendapatan (`qty × harga_satuan`), kontribusi % + bar proporsional. Nama paket diambil dari `order_lines.nama_item` karena `v_branch_operasi_detail` pecah per komponen.
- Tab Kinerja Closer dibatalkan atas permintaan user (dianggap sama dengan Ringkasan); atribusi `closer_id` + nama/jabatan tetap dipakai kolom Closer di CSV detail.
- Tidak ada migrasi DB dan dependensi baru. Tab Ringkasan tidak berubah.
- Verifikasi: `tsc --noEmit` bersih · eslint 3 file bersih · `next build` sukses (17 Nov 2026).
- Uji manual tersisa: cek Σ laba kotor semua cabang = kartu Laba Kotor Ringkasan; cek Σ piutang per cabang = kartu Realisasi (piutang); cek kolom vs Lalu muncul saat rentang tanggal diisi dan tersembunyi ('—') saat kosong; cek angka Paket Terlaris vs order nyata.

## 72. Rename `hpp_components` → `komponen` + customer order hanya di `closing` (18 Nov 2026 - selesai kode, migrasi BELUM dijalankan)
> Keputusan user: (1) rename tabel saja, kolom FK tetap `hpp_components_id`; (2) hapus 4 kolom customer duplikat di `orders`; (3) `orders.perusahaan` dipertahankan; (4) `pengajuan.nama_barang` TIDAK dihapus.

- Migrasi baru `migrasi_rename_komponen.sql`: `ALTER TABLE hpp_components RENAME TO komponen`; `DROP COLUMN komponen.harga_jual` (kolom mati, tak dibaca query mana pun); drop `orders.nama_customer/no_hp/customer_email/alamat`; recreate `v_branch_operasi_detail` memakai `cl.nama_customer, cl.no_hp` (nama kolom view tidak berubah, `security_invoker` dipertahankan). Pre-flight & rollback tertulis di file.
- Rename kode: `lib/hpp.ts` (7 situs), `lib/orders/resolve.ts` (3 situs) → `.from('komponen')`. Nama kolom `hpp_components_id` tidak berubah.
- Write path: `lib/orders/create.ts` berhenti menulis 4 kolom customer; `lib/orders/types.ts` `OrderDetailIn` & `app/api/closing/route.ts` arg dihapus (customer tetap ditulis ke `closing`).
- Read path customer kini dari embed `closing(...)`: `lib/closing.ts` (`customer_email` dibuang), `daftar-closing.tsx`, `orders/page.tsx`, `daftar-orders.tsx`, `surat-order.tsx`, `orders/[id]/ubah/page.tsx`, `lib/po-hewan.ts` (`closing(nama_customer)` + helper `namaClosing`), `lib/payments/pembayaran.ts` (fallback mati ke order dihapus, select order dipangkas).
- `AGENTS.md` diperbarui: nama tabel `komponen`, catatan drop `harga_jual`, aturan customer hanya di `closing`.
- Verifikasi: `tsc --noEmit` bersih · eslint file tersentuh bersih · `next build` sukses · grep `from('hpp_components')` = 0, `customer_email` (kolom order) = 0.
- Uji manual tersisa (butuh DB): jalankan migrasi di window deploy yang sama → buat closing/order baru, buka daftar order, surat order, ubah order, PO hewan, laporan branch detail, dan buat VA (data billing harus terisi).

## 73. Fix HPP add-on inventory: snapshot dari `hpp_average`, bukan harga jual (18 Nov 2026 - selesai kode)
> Gejala: order "Maliq & D'essentials" (id_pesanan 7) add-on BOX NASI SULTANA 200 × 2.000 → pendapatan 400.000, HPP 400.000, laba kotor 0.

- Akar masalah: `lib/orders/resolve.ts` menulis `hpp = harga jual` yang diinput CSO untuk baris `ADDON_INVENTORY`, jadi laba add-on selalu 0. Paket (snapshot komponen dari `hpp_components_price`) dan BOM paket (`hpp_average`) sudah benar.
- Fix: `stock_lokasi` dibaca dengan `hpp_average`; lookup stok diangkat keluar blok `checkStock`; snapshot add-on: `hpp: Number(st?.hpp_average) || 0`. Harga jual tetap input manual. Path create & edit ikut karena sama-sama lewat `resolveRincian`.
- Data master terpisah: `stock_lokasi.hpp_average` masih 0 di semua SKU/lokasi (diisi via Edit Stok atau RPC `barang_masuk`). Sampai diisi, laba add-on overstate (HPP 0).
- Dampak order lama tidak dihitung ulang (histori konsisten); order 7 bisa diperbaiki dengan buka `/orders/7/ubah` lalu simpan setelah hpp_average diisi.
- Verifikasi: `tsc --noEmit` bersih · eslint bersih · `next build` sukses (18 Nov 2026).

## 74. Preview HPP paket ikut pilihan gender/box (18 Nov 2026 - selesai kode)
> Gejala: pilih "Jantan" di form closing, blok "Komposisi HPP" tetap menampilkan "Hewan Betina C" + HPP Betina. Server sebenarnya sudah menukar komponen sebelum fetch harga (`resolve.ts:86-114`), jadi hanya preview yang menyesatkan.

- `app/(app)/closing/_components/order-form.tsx`: memo baru `hppRowsAktif` memakai `terapkanPilihan` (helper yang sama dengan server) + `pilihHargaHpp` untuk komponen terpilih; prop `hpp` ke `PaketSection` kini `hppRowsAktif`.
- `handlePaketChange` sudah mereset `pilihan`, jadi tidak ada grup basi antar-paket.
- Verifikasi: `tsc --noEmit` bersih · eslint bersih · `next build` sukses (18 Nov 2026).

## 75. Kolom Harga Jual & HPP di laporan BO + rincian order (18 Nov 2026 - selesai kode)
> Tujuan: finance/BO bisa melihat harga jual dan HPP per baris lalu menghitung ulang. Surat order tetap tanpa HPP (internal).

- `app/(app)/branch_operation/laporan-branch.tsx`: tabel detail menambah kolom **Harga Jual** (`harga_produk`) dan **HPP Satuan** (`total_hpp / qty` agar add-on inventory tidak tampil 0); kolom lama **HPP** menjadi **Total HPP**. Header CSV diselaraskan (`Harga Jual`, `HPP Satuan`, `Total HPP`).
- `app/(app)/orders/page.tsx`: select `order_lines` menambah `order_line_components(qty,hpp_satuan)`; `order_items` menambah `id_baris,hpp_snapshot`; HPP per baris dihitung seperti view (komponen + inventory untuk `ADDON_INVENTORY`) lalu ditempel sebagai `hpp_total`/`hpp_satuan`.
- `app/(app)/orders/daftar-orders.tsx`: rincian menambah kolom **HPP Satuan** dan **Total HPP**. `surat-order.tsx` tidak diubah.
- Tanpa migrasi DB. Verifikasi: `tsc --noEmit` bersih - eslint 3 file bersih - `next build` sukses - query select baru diuji ke order 11 (PAKET INI AJA: HPP total 1.300.000, HPP satuan 1.300.000).

## 76. Logo di pojok kiri atas surat order (18 Nov 2026 - selesai kode)

- `app/(app)/orders/_components/surat-order.tsx`: `next/image` menampilkan `/logo.png` di tengah atas, alamat di bawahnya; judul teks "Rumah Aqiqah" dihapus. Container dilebarkan (`min(1000px,96vw)`), padding dalam dikurangi (`px-4 sm:px-6`, `print:px-0`) agar space kiri/kanan maksimal. Ikut tercetak karena berada di dalam `[data-surat]`.
- Verifikasi: `tsc --noEmit` bersih - eslint bersih - `next build` sukses.

## 77. Pengeluaran operasional bisa diakses CSO (18 Nov 2026 - selesai kode)
> Masalah: halaman `/keuangan/pengeluaran` sebelumnya only finance; CSO perlu mencatat pengeluaran cabangnya sendiri. Selain itu `page.tsx` sempat rusak (ternary tanpa kondisi) sehingga build gagal.

- `lib/auth/access.ts` sudah menyertakan `/keuangan/pengeluaran` untuk role `cso` (tidak diubah).
- `app/(app)/keuangan/pengeluaran/page.tsx`: perbaiki ternary `lokasiEfektif` (finance bebas pilih cabang; CSO terkunci ke `idLokasi`); rows & daftar cabang difilter ke cabang CSO; pass `lockedLokasi` ke client.
- `pengeluaran-client.tsx`: terima `lockedLokasi`; default & disable select cabang saat terkunci.
- `app/api/pengeluaran/route.ts`: POST menolak CSO posting ke cabang lain (403); DELETE membuka role `cso` tapi hanya hapus baris milik cabangnya (manual, bukan PO Hewan).
- Verifikasi: `tsc` bersih · eslint bersih · `next build` sukses (18 Nov 2026).

## 78. Grafik Arus Kas di laporan branch operation (19 Nov 2026 - selesai kode)
> Masalah: grafik "Tren Pendapatan" memakai angka akrual (`tanggal_transaksi` + `nominal_total`), bukan pergerakan kas. Diganti grafik arus kas harian.

- `lib/laporan.ts`: `PembayaranKasRow`, `ArusKasHari`, dan `hitungArusKasHarian` (kas masuk = `pembayaran` `jenis_transaksi='PAYMENT'` status `PAID`/`PAID&PAYMENT`; refund/pending/invalid diabaikan; kas keluar = `pengeluaran_operasional_cabang`, termasuk PO Hewan; filter cabang lewat `orders.id_lokasi`).
- `app/(app)/branch_operation/page.tsx`: fetch `pembayaran` (`order_id,paid_at,created_at,total_bayar,jenis_transaksi,status_payment`) dan map `lokasiOrder` dari query `orders` yang sudah ada.
- `laporan-branch.tsx`: khusus role `finance` tampil `GrafikArusKas` (bar masuk/keluar + garis bersih, sumbu negatif, judul "Arus Kas" + legend); role lain tetap `GrafikPendapatan` + kartu "Insight Operasional". Prop `role` diteruskan dari `page.tsx` (`requireRole` mengembalikan `role`).
- `lib/laporan.check.ts`: assert refund terabaikan, filter cabang, `created_at` fallback, dan bersih negatif.
- Verifikasi: `node lib/laporan.check.ts` ok · `tsc` bersih · eslint sama seperti baseline (2 error/2 warning lama) · `next build` sukses (19 Nov 2026).

## 79. Chart arus kas responsif + kartu tagihan pelanggan finance (19 Nov 2026 - selesai kode)
- `GrafikArusKas`: viewBox 1200×240 tanpa `max-w` (mengisi kartu), lebar bar dibatasi 30px, langkah sumbu dari nilai bulat + label satu desimal (menghapus label Y ganda). `GrafikPendapatan` ikut dilebarkan (900×220). Bar satu per hari: kas masuk ke atas, kas keluar ke bawah dari garis nol (pergerakan naik/turun di tanggal sama), plus garis bersih. Titik pada garis bersih + hover per hari menampilkan garis bantu, titik masuk/keluar, dan tooltip gelap (tanggal, kas masuk, keluar, bersih).
- `lib/laporan.ts`: `hitungTagihanBelumDibayar(rows, statusMap, hariIni)` → order belum lunas (non-BATAL, dedup per `id_pesanan`, `sisa_bayar > 0`) dan subset jatuh tempo memakai proksi `tanggal_kirim` (`waktu_kirim`) < hari ini WIB.
- `laporan-branch.tsx`: kartu "Tagihan Pelanggan" khusus finance (nominal + jumlah order untuk Belum dibayar dan Jatuh tempo proksi tanggal kirim).
- `lib/laporan.check.ts`: assert BATAL diabaikan, dedup, dan batas jatuh tempo.
- Catatan: `tanggal_kirim` adalah deadline pengiriman, bukan tempo pembayaran; belum ada kolom jatuh tempo/tagihan sungguhan.
- Verifikasi: `node lib/laporan.check.ts` ok · `tsc` bersih · eslint baseline · `next build` sukses (19 Nov 2026).

## 80. Filter periode chart: harian/bulanan/kuartal/tahunan (19 Nov 2026 - selesai kode)
- `lib/laporan.ts`: `Periode`, `ArusKasBucket`, `daftarBucket(periode, akhir)` (harian 30, bulanan 12, kuartal 8, tahunan 5 bucket), `kunciPeriode`, `labelBucket`; `hitungArusKasHarian` diganti `hitungArusKas` (agregasi per bucket, filter cabang tetap).
- `laporan-branch.tsx`: state `grafikHari` diganti `periode` (default `bulan`), dropdown "Harian/Bulanan/Kuartal/Tahunan" di chart arus kas dan tren pendapatan; `dataGrafik` ikut diagregasi per bucket; label sumbu & tooltip memakai label periode.
- `lib/laporan.check.ts`: assert bucket harian/bulanan/kuartal/tahunan + filter cabang + bersih negatif.
- Verifikasi: `node lib/laporan.check.ts` ok · `tsc` bersih · eslint baseline · `next build` sukses (19 Nov 2026).

## 81. PO Hewan: filter cabang CSO dihapus (19 Nov 2026 - selesai kode)
- `lib/po-hewan.ts` `listPo` tidak lagi menerima `idLokasi`; `app/(app)/orders/po-hewan/page.tsx` menampilkan semua PO untuk CSO maupun BM.
- `app/api/orders/[id]/po-hewan/route.ts`: `cekAkses` tidak lagi menolak CSO yang order-nya beda lokasi (403 lokasi dihapus); validasi order tetap ada.
- Verifikasi: `tsc` bersih · eslint baseline · `next build` sukses.

## 82. Pengeluaran operasional: batas cabang CSO dihapus (19 Nov 2026 - selesai kode)
- `app/(app)/keuangan/pengeluaran/page.tsx`: CSO melihat semua baris & semua cabang; `lockedLokasi`/debug `console.info`/`searchParams` mati dihapus.
- `pengeluaran-client.tsx`: prop `lockedLokasi` dihapus, select cabang di form tidak lagi terkunci untuk CSO.
- `app/api/pengeluaran/route.ts`: CSO boleh POST/DELETE lintas cabang (403 lokasi dihapus); guard `id_po` (baris PO hanya lewat halaman PO) tetap.
- Verifikasi: `tsc` bersih · eslint 3 problems (2 error lama, 1 warning lama; warning `lokasiEfektif` hilang) · `next build` sukses.

## 83. Form pengeluaran CSO dikunci ke cabangnya (19 Nov 2026 - selesai kode)
- `page.tsx` mengirim `role` + `lokasiSesi` (dari claims) ke client.
- `pengeluaran-client.tsx`: untuk `cso`, select cabang form dikunci ke `id_lokasi` akun (fallback `BDG-RAYA`), dropdown "Filter cabang" dan kolom "Aksi" (hapus) disembunyikan. Role lain tidak berubah.
- Verifikasi: `tsc` bersih · eslint 3 problems (baseline) · `next build` sukses.

## 84. Menu PO Masak untuk CSO & Branch Manager (19 Nov 2026 - selesai kode, migrasi menunggu)
- `migrasi_po_masak.sql` (BARU): tabel `po_masak` dengan `id bigint generated always as identity` (sesuai keputusan user), `id_pesanan bigint UNIQUE FK orders`, `no_po UNIQUE` berprefix `M`, vendor/rekening, status `UNPAID|PAID`, `paid_at`, `tgl_eksekusi`, `kota`, `items jsonb`, `created_by`, `created_at`, indeks status, RLS. Kolom baru `pengeluaran_operasional_cabang.id_po_masak bigint FK po_masak(id)` + unique index; `id_po` (hewan, uuid) tidak diubah. Rollback di footer SQL. Belum dieksekusi ke DB.
- `lib/po.ts` (BARU, menggantikan `lib/po-hewan.ts`): logika PO hewan & masak bersama, diparameterisasi `JenisPo` lewat `KONFIG_PO` di `lib/po-konfigurasi.ts` (BARU): tabel, kategori, COA (`Pembelian Hewan` / `Biaya Masak`), kolom expense (`id_po` / `id_po_masak`), prefix no_po. Sumber baris tetap `order_line_components` (`hpp_satuan` untuk kedua jenis, sesuai keputusan user), filter `normKategori`. `PoRow.id` bertipe `string | number` (bigint masak, uuid hewan).
- API: `app/api/orders/[id]/po-masak/route.ts` (BARU) GET/POST/PATCH untuk cso+branch_manager; route po-hewan tetap, keduanya memanggil `lib/po.ts`.
- UI: `app/(app)/orders/po-masak/page.tsx` + `daftar-po.tsx` (BARU); `po-hewan.tsx` → `po-dokumen.tsx` dengan prop `jenis` + selector cetak `[data-po-masak]`; `daftar-orders.tsx` tombol "PO Masak" di kartu order; `access.ts`/`app-sidebar.tsx` menu PO Masak; `globals.css` selector print.
- `pengeluaran`: baris PO Masak diberi badge "PO Masak" dari `id_po_masak` dan ikut dilarang dihapus lewat `/api/pengeluaran`.
- `lib/po.check.ts` (BARU): assert prefix no_po, total PO, dan pemetaan COA/kolom expense/kategori.
- Verifikasi: `node lib/po.check.ts` ok · `tsc` bersih · eslint baseline (3 problems lama) · `next build` sukses (30 halaman).
- Uji manual setelah migrasi: order bermasakan → PO Masak (vendor) → tandai lunas → cek `pengeluaran_operasional_cabang` (COA `Biaya Masak`, `id_po_masak`, amount = ∑ hpp_satuan × qty) → batal lunas → baris hilang.

## 85. Ongkir dekorasi terpisah (20 Nov 2026 - selesai kode)
- Kolom `orders.jarak_kirim` diganti `jarak_kirim_hewan` + kolom baru `jarak_kirim_dekorasi` (numeric nullable, dibuat manual di Supabase; tanpa file migrasi).
- Aturan: ongkir hewan tidak berubah (≤ 20 km gratis, > 20 km satu baris `Ongkir` qty 1). Ongkir dekorasi hanya bila order memuat komponen DEKORASI: ≤ 10 km gratis, > 10 km baris `Ongkir Dekorasi` qty = km kelebihan, `harga_satuan` = `hpp_components_price.harga_jual` cabang (BDG-RAYA 10.000/km), `hpp_satuan` dari master (saat ini 0).
- `lib/hpp-types.ts`: `BATAS_ONGKIR_DEKORASI_KM`, `kmKelebihanDekorasi`; assert di `lib/hpp-types.check.ts`.
- `lib/orders/resolve.ts`: dua jalur ongkir; komponen dicari per `nama_komponen` (kategori `ONGKIR` kini dipakai dua komponen); hasil `ongkirLines[]`; `harga_final` = ∑ qty × harga_satuan; warning bila master/harga tidak ada.
- `lib/orders/persist.ts`: tulis semua `ongkirLines` ke `order_lines` + `order_line_components` (COA `Pendapatan Ongkos Kirim Reguler`).
- `create.ts`/`update.ts` + API closing/orders: simpan/parse `jarak_kirim_hewan` & `jarak_kirim_dekorasi`.
- UI: input "Jarak antar hewan (km)" + "Jarak dekorasi (km)" (muncul hanya bila paket/custom punya DEKORASI) di `BayarSection`; ringkasan baris `Ongkir` + `Ongkir dekorasi`; total form menambah keduanya; prefill di halaman ubah.
- Verifikasi: `node lib/hpp-types.check.ts` ok · `tsc` bersih · eslint bersih (file tersentuh) · `next build` sukses (20 Nov 2026).
- Uji manual: order DEKORASI 10 km → tanpa baris; 12 km → `Ongkir Dekorasi` qty 2 × 10.000 = 20.000; 10,5 km → qty 0,5 = 5.000; order tanpa DEKORASI → kolom diabaikan; cabang tanpa tarif → warning tanpa baris.
