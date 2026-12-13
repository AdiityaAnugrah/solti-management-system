# SOLTI MANAGEMENT SYSTEM

Aplikasi manajemen bakery dan kafe, Bahasa Indonesia, Rupiah (IDR), WIB.

## Demo berisi data referensi

**http://127.0.0.1:5178/** — database DEMO terpisah. Akun `owner_demo` / `DemoSolti123!`
(akun contoh hanya untuk demo lokal). Panduan: docs/REFERENCE_DEMO.md.
159 master barang, resep Salt Bread178, pembelian, produksi dan penjualan contoh.

## Pantau versi lokal

**http://127.0.0.1:5173/**

Backend: http://127.0.0.1:4311/api/v1/health

Frontend dan backend berjalan sebagai proses terpisah. Port 4311 dipakai lokal karena
3001 sudah digunakan layanan lain. Tidak ada layanan lain yang dihentikan.

### Pertama kali

1. Buka alamat frontend, lalu pilih **Masuk**.
2. Gunakan username **aditya**, role **Developer tingkat 100**, dengan kata sandi
   yang sudah kamu tentukan. Buka **Pengaturan → Tim & akses** untuk membuat akun lainnya.
3. Tambahkan bahan, harga/isi kemasan, dan stok awal berdasarkan penghitungan fisik.
4. Buat resep, isi komposisi, biaya, dan hitung HPP. Simpan draf atau terbitkan jika lengkap.
5. Biaya tetap dan target produksi tersedia di **Pengaturan**; akun/role dikelola sesuai
   permission dan tingkat. Developer dapat membuat Pemilik, Admin dan role khusus.

Data bahan/resep operasional tetap kosong. Satu akun Developer dibuat atas permintaan
pengguna; kata sandinya disimpan sebagai hash, bukan di source/migrasi. Tidak ada data
spreadsheet yang diimpor sebagai data usaha. Tes memakai database sementara terpisah.
Pada instalasi baru tanpa akun, setup Pemilik tetap tersedia; bootstrap Developer hanya melalui CLI.

## Menjalankan kembali

Prasyarat: Node.js yang memenuhi engines package.json, npm, MySQL/MariaDB aktif.

```powershell
cd C:\xampp\htdocs\solti
npm ci
# Opsional: salin backend/.env.example ke backend/.env lalu sesuaikan akses database.
npm run db:migrate
npm run dev
```

Terminal server dibiarkan berjalan. Menutupnya menghentikan layanan; untuk penggunaan
lokal berikutnya jalankan kembali `npm run dev`. Jika port terpakai, jangan menghentikan
proses lain tanpa identifikasi. Konfigurasi frontend proxy harus sesuai backend.

Database aktif: **solti_management** pada 127.0.0.1:3306. Dapat diperiksa dengan phpMyAdmin
lokal. Akun root tanpa password hanya default lingkungan XAMPP lokal, bukan konfigurasi
VPS. Gunakan .env, user database khusus, origin HTTPS dan SETUP_TOKEN pada produksi.
Migrasi SQL aktif: database/migrations/001–009; jalankan melalui migrator.
database/schema.sql dan file PHP adalah scaffold lama, tidak digunakan aplikasi Node ini.

## Status versi 0.1 — fondasi yang sudah terhubung

- Akun pemilik, login/logout, cookie HttpOnly, CSRF, rate limiting.
- RBAC dengan 10 role bawaan, 34 permission, role khusus dan hierarki. HPP default untuk
  Developer/Pemilik/Admin; produksi mendapat komposisi saja. Lihat docs/RBAC.md.
- Pengelolaan username, role, status, reset password dan pencabutan sesi sesuai tingkat.
- Master bahan, harga dan isi kemasan, satuan gram/ml/pcs, pencarian, pagination, arsip.
- Stok awal fisik, lot awal, kedaluwarsa opsional per barang, mutasi awal dan histori harga.
- Resep berversi, duplikasi, draf/aktif, baris bahan/tahap, labour jam/menit, expense batch/produk/order.
- HPP desimal, waste rencana, markup/margin, diskon, overhead, harga toko dan pembulatan.
- Pajak/layanan belum aktif; kebijakan awal tetap sesuai keputusan pengguna.
- Biaya tetap bulanan/tahunan, target bulanan, laporan snapshot HPP, audit, ekspor CSV/cetak.
- Tampilan responsif dan alur formulir sudah diuji di browser.

- Supplier, PO, penerimaan parsial, tagihan dan pembayaran pemasok.
- Lot/FEFO, moving average, reservasi bahan, waste/opname melalui persetujuan.
- Produksi aktual, HPP aktual dan stok produk jadi. Lihat docs/OPERATIONS.md.

## Status sistem dan gerbang rilis

Penjualan siap stok telah mendukung transaksi/rekap, penutupan scope, pembukaan ulang berizin, retur parsial, pembatalan penuh, jurnal mutasi stok dan audit. Panduan: docs/SALES.md. Produk jadi mendukung pengajuan waste/opname dan approval terpisah. Fitur koreksi ini memerlukan migrasi 009.

Roadmap berikutnya: pesanan pelanggan/deposit, produk dibuat saat dipesan, subresep, transfer lokasi, impor XLSX, reminder, dan laporan periode yang lebih luas. Alur retur mencatat refund dan stok; pencairan refund aktual tetap harus dilakukan dan dibuktikan melalui metode pembayaran yang dipilih.

Sistem belum go-live: validasi VPS, DNS/TLS/OpenLiteSpeed, firewall, backup/restore dan reset demo terjadwal aktual, uji beban, serta UAT masih menunggu. Lihat docs/PRE-PRODUCTION-AUDIT.md dan docs/PROFESSIONAL-RELEASE-GATE.md.

Model tagihan saat ini berbasis penerimaan per PO, belum invoice terpisah/uang muka pemasok.

## Pemeriksaan

GitHub Actions CI tersedia di `.github/workflows/ci.yml`: setiap push/pull request ke `main` menjalankan `npm ci`, `npm run verify`, membangun paket rilis terpisah untuk utama/demo, lalu memeriksa rujukan bundle dan ikon. Preflight menolak `index.html` source/dev (misalnya rujukan `/src/main.tsx`) agar tidak bisa dipasang sebagai halaman produksi. Workflow ini **belum melakukan deploy otomatis**; lihat `docs/DEPLOYMENT-PIPELINE.md` sebelum mengaktifkan deploy otomatis.

Jangan menyalin `frontend/index.html` ke document root. Deploy harus mengambil `index.html` beserta aset pasangan hanya dari hasil `build:release` yang lulus `release-preflight`.

```powershell
npm run check
npm test
npm run build
# Setelah browser terpasang dan server lokal berjalan:
npm run test:browser
npm run test:rbac-browser
node scripts/operations-browser-test.mjs
node scripts/sales-browser-test.mjs
```

Browser terpadu sempat gagal tersambung; pengujian visual dijalankan menggunakan
Playwright/Chromium lokal. Browser test memakai DB solti_test_e2e_* dan membersihkan
fixture miliknya; tidak menyimpan data di database operasional.

Hasil penjualan terbaru: docs/SALES_VERIFICATION.txt; operasional: docs/OPERATIONS_VERIFICATION.txt. Fondasi: docs/VERIFICATION.txt. Perencanaan dan seluruh keputusan bisnis tetap
ada pada docs/SPESIFIKASI-SOLTI.md dan docs/KEPUTUSAN-PENGGUNA.md.

## Satuan & konversi

37 satuan bawaan dan satuan khusus tersedia di Bahan & stok → Satuan & konversi. Resep dan PO menerima input satuan sekelompok lalu menyimpan jumlah dalam satuan bahan. Panduan: docs/UNITS.md; bukti: docs/UNITS_VERIFICATION.txt. Hasil produk jadi tetap pcs; densitas gram/ml dan profil kemasan per barang belum otomatis.

## Master kategori dan gerbang profesional

Kategori bahan/produk berbasis ID, hierarki tiga tingkat, duplikat, arsip beralasan dan audit tersedia di Pengaturan → Master kategori. Filter bahan/resep/laporan HPP mencakup keturunan kategori. Panduan: docs/CATEGORIES.md. Verifikasi terpadu: `npm run verify`. Bukti: docs/CATEGORIES_VERIFICATION.txt.

Syarat sebelum operasional penuh tercatat di docs/PROFESSIONAL-RELEASE-GATE.md; belum merupakan pernyataan seluruh roadmap atau VPS siap produksi.
