# Status implementasi SOLTI MANAGEMENT SYSTEM

Versi 0.1 — fondasi dan pengadaan/produksi lokal berjalan. Perencanaan lengkap tetap berlaku; daftar berikut
membedakan fungsi nyata dari kebutuhan yang masih akan dibangun.

## Sudah tersedia dan diuji

Frontend React/TypeScript/Vite, backend Node/Fastify/TypeScript, MariaDB lokal,
migrasi bernomor/checksum, pemisahan folder dan development proxy.

- Setup owner satu kali, login/logout, sesi tersimpan server, cookie HttpOnly, CSRF,
  validasi Indonesia, rate limit, cache API no-store.
- RBAC: Developer 100, Pemilik 90, Admin 80, Manajer 70, Keuangan 60, staf 40,
  Pengamat 10; 10 role bawaan, 34 permission, role khusus dan guard hierarki di API/UI.
- Login username/email, pengelolaan akun/role, nonaktif/reset password, pencabutan sesi.
- Respons produksi tanpa harga/HPP/profit; izin stok/harga dipisah pada respons API.
- Master bahan/kemasan/perlengkapan, harga kemasan, unit dasar, lokasi/supplier teks,
  minimum stock, expiry opt-in, pencarian/pagination, edit versi dan arsip terkontrol.
- Dokumen saldo awal fisik, lot awal, jurnal awal, histori harga.
- Resep draf/aktif berversi, salin resep, komposisi/tahap, qty, hasil dan isi/order,
  labour jam/menit, biaya batch/produk/order, konfirmasi kelengkapan, snapshot versi.
- Kalkulasi desimal, waste rencana, markup/margin, diskon, overhead/target bulanan,
  harga toko, pembulatan, diagram/tabel biaya. Pajak tetap disabled untuk usaha.
- Biaya tetap, profil bisnis, target, akun tim, laporan snapshot HPP/audit, CSV/cetak.
- Empty/error/loading/success states, form bertahap, navigasi responsif 360px.

- Supplier, PO draf/konfirmasi, penerimaan sebagian dengan lot/expiry, harga aktual opsional.
- Tagihan berdasarkan penerimaan, pembayaran sebagian/lunas, pembatasan saldo, redaksi nilai.
- Moving average, FEFO, karantina waste, opname lot dengan persetujuan dan deteksi hitung usang.
- Produksi snapshot resep, mulai/reservasi bahan, pembatalan sebelum pemakaian, hasil aktual,
  alasan selisih, HPP aktual dan stok produk jadi. Semua transaksi posting atomik/idempotent.
- Lazy loading halaman operasional; chunk awal JS gzip 81,94 kB.

## Belum diaktifkan

- Transfer antar lokasi, retur/reversal dokumen yang sudah diposting.
- Subresep, output olahan gram/ml, resep bakers percentage/densitas khusus.
- Pesanan khusus/pelanggan, uang muka/pelunasan, reminder dan fulfillment.
- Retur/reversal penjualan, minuman dibuat saat dipesan dan rekonsiliasi koreksi nilai tanpa qty.
- Impor CSV/XLSX, ekspor lengkap lintas halaman, review berbasis kalender dan reminder.
- Fee kanal, harga khusus, pajak inklusif, BEP dan laporan laba operasional.
- Reset password mandiri via email, draft autosave, backup otomatis dan deployment VPS.

Penjualan siap stok sudah aktif: transaksi, rekap tambahan/total hari, preview selisih, penutupan/reopen scope, FEFO, snapshot COGS dan laba kotor berizin. Produk made-to-order belum aktif. Keempat tambahan K01–K04 tetap wajib untuk rilis operasional penuh.

## Verifikasi saat penyerahan fondasi

- TypeScript backend/frontend: lulus.
- Build produksi backend/frontend: lulus.
- Perluasan RBAC menambahkan tes kebijakan/hierarki, 18 pemeriksaan integrasi RBAC,
  serta browser pengelolaan akun/role. Hasil akhir dicatat di RBAC_VERIFICATION.txt.
- Browser: dashboard aktif, HP 360px tanpa page overflow, setup, bahan/stok awal,
  resep/HPP/publish, rincian, laporan, audit; 0 page errors.
- Fixtures tes tidak ditanam ke solti_management. Akun Developer aditya adalah akun
  bootstrap yang diminta pengguna; bahan dan resep tidak diisi data contoh.
- Uji rollback fixture mempertahankan aplikasi aktif. Tidak ada klaim rollback
  database produksi atau deployment VPS telah diuji.

Perintah dan bukti operasional terbaru: SALES_VERIFICATION.txt; operasional: OPERATIONS_VERIFICATION.txt; fondasi: VERIFICATION.txt.

## Batas model pengadaan saat ini

Satu saldo tagihan berbasis penerimaan per PO; belum ada invoice pemasok terpisah, uang muka pemasok, atau alokasi ongkir. Reversal beralasan tersedia untuk pembayaran, penerimaan lot yang belum berubah, dan hasil produksi yang belum memiliki mutasi lanjutan. Koreksi historis yang sudah berdampak ke transaksi berikutnya ditolak untuk menjaga ledger; gunakan proses koreksi stok/keuangan yang sesuai. Detail: OPERATIONS.md.

## Satuan & konversi

37 satuan bawaan dan satuan khusus tersedia di Bahan & stok → Satuan & konversi. Resep dan PO menerima input satuan sekelompok lalu menyimpan jumlah dalam satuan bahan. Panduan: UNITS.md; bukti: UNITS_VERIFICATION.txt. Hasil produk jadi tetap pcs; densitas gram/ml dan profil kemasan per barang belum otomatis.

## Master kategori dan gerbang profesional

Kategori bahan/produk berbasis ID, hierarki tiga tingkat, duplikat, arsip beralasan dan audit tersedia di Pengaturan → Master kategori. Filter bahan/resep/laporan HPP mencakup keturunan kategori. Panduan: CATEGORIES.md. Verifikasi terpadu: `npm run verify`. Bukti: CATEGORIES_VERIFICATION.txt.

Syarat sebelum operasional penuh tercatat di PROFESSIONAL-RELEASE-GATE.md; belum merupakan pernyataan seluruh roadmap atau VPS siap produksi.

## Tampilan iPad — 12 Desember 2026

UI portrait/landscape dan Split View diperbarui: drawer/rail, target sentuh44px, input16px, tabel scroll internal, modal Radix, konfirmasi/alasan non-native, notifikasi Sonner dan pencarian menu sesuai izin. Pelindung submit ganda ditambahkan.

`npm run verify` lulus: 58 test,0 gagal, production build berhasil. Pengujian Chromium + WebKit lulus16 kombinasi viewport; regresi browser fondasi, satuan, pembelian/produksi, penjualan/cetak, RBAC, kategori dan demo lulus. Ini emulasi sentuh, bukan pengujian iPad fisik.

Aplikasi utama5173 dan demo5178 aktif (HTTP200). Data utama dan contoh tetap terpisah. Panduan: IPAD-UI.md. Bukti: IPAD_UI_VERIFICATION.txt. Rollback komponen diuji pada salinan terpisah, sumber aktif tetap diperbarui.

## Footer dan ringkasan sederhana
Footer halaman/popup diperbaiki;18form memakai ModalForm dengan footer terpisah dari area gulir. Dashboard fokus pada angka penting,stok dan pintasan kerja. Pusat bantuan dibuat singkat serta sesuai izin akun. Verifikasi:62unit test,48page/footer+16popupchecks di utama/demo dan2mesin,64popup checks,16iPad checks,regresi transaksi/cetak/RBAC/kategori/satuan dan demo lulus. Tidak ada perubahan data usaha utama. Bukti: artifacts/footer-dashboard/VERIFICATION.txt. Pengujian masih emulasi browser, bukan iPad fisik.

## SKU otomatis
Bahan dan resep menerima SKU kosong/omitted;server membentuk jenis+nama+IDdatabase di transaksi yang sama. UNIQUEindex dan suffix retry menangani benturan kode manual lama. Kode tersimpan dipertahankan saat rename;duplikat menerima kode baru. Tidak ada migrasi atau pengisian data usaha. 69unit test,9SKU integration checks,Chromium/WebKit alur blankSKU serta regresi transaksi/HPP/satuan/kategori dan demo lulus. Utama5173 dan demo5178 memakai backend baru;referensi lama tetap utuh. Panduan:AUTO-SKU.md;Bukti:artifacts/auto-sku/VERIFICATION.txt.

## Diagram dan istilah netral
Diagram batang produksi baik/penjualan dan lingkaran hasil baik/rusak tersedia di Ringkasan,dengan periode7/30hariWIB serta tabelangka. API hanya mengembalikan seri sesuai izin,memakai produksi selesai dan delta penjualan terposting sehingga rekap tidak dihitung ganda. Tampilan utama menghapus penanda lingkungan dan copy database/server yang ambigu;typografi diringkas tanpa mengubah angka/SKU.77tes lulus,20viewport+32module copy checks di utama/demo padaChromium/WebKit,regresi RBAC/penjualan/cetak/iPad/demo lulus. Data utama tidak diisi contoh. Panduan:DIAGRAMS.md;bukti:artifacts/charts-copy/VERIFICATION.txt.

## Pencarian dan halaman masuk
Pencarian menu+6 sumber data memakai relevansi, alias, toleransi typo, navigasi keyboard dan tujuan filter/rincian dengan pemeriksaan izin per sumber. Halaman publik serta form masuk dilengkapi tanpa menyimpan password pada opsi ingat username. Tidak ada migrasi atau pengisian data utama. Deployment wajib menyertakan root shared/. Bukti pengujian: artifacts/search-login/VERIFICATION.txt; panduan: SEARCH-LOGIN.md.
