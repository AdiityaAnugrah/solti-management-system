# Standar penerimaan SOLTI sebelum rilis operasional penuh

Standar profesional dinilai dari integritas transaksi, kelengkapan alur yang disepakati, keterpahaman pengguna, pemulihan data dan bukti pengujian; bukan jumlah menu atau klaim bebas bug. Dokumen ini adalah gerbang rilis, bukan pernyataan bahwa seluruh gerbang sudah lulus.

## Penguatan yang sudah dikerjakan lokal

- Master kategori berbasis ID, kelompok bahan/produk terpisah, hierarki maksimal tiga tingkat, normalisasi nama dan keunikan per induk, urutan, versi optimistik, arsip beralasan dan audit.
- Form bahan/resep memilih katalog; filter induk mencakup subkategori pada bahan, resep serta laporan HPP/CSV halaman laporan.
- Kategori terpakai/induk beranak aktif tidak dinonaktifkan; penggantian nama tidak mengubah saldo/harga atau snapshot resep historis.
- Row lock pohon kategori mencegah siklus pada pemindahan bersamaan; pengarsipan membaca pemakaian terkini setelah menunggu lock.
- Penjualan memakai mutex scope dan row lock produk/lot dengan READ COMMITTED khusus posting/preview. Ini menghindari gap-lock lintas tanggal pada summary. Reader laporan tetap snapshot REPEATABLE READ.
- Konflik deadlock/timeout yang masih mungkin terjadi ditangani sebagai 409 setelah rollback penuh, bukan sukses palsu. Tidak ada retry otomatis global atas callback yang berpotensi memutasi state.
- Perintah `npm run verify` menjalankan TypeScript, tes dan build sebagai gerbang lokal. Browser kategori, satuan, operasional, penjualan, RBAC dan demo mempunyai pengujian terpisah.

## Gerbang wajib sebelum dinyatakan siap operasional penuh

| Gerbang | Status / bukti yang diperlukan |
|---|---|
| Fondasi/RBAC/master/HPP | Bukti lokal tersedia; lihat STATUS-IMPLEMENTASI.md dan laporan verifikasi per modul. Tetap diuji ulang setiap perubahan |
| Pengadaan keuangan lengkap | Invoice pemasok terpisah dari PO/penerimaan, alokasi pembayaran dan koreksi; model sekarang baru saldo penerimaan per PO |
| Pesanan pelanggan | Pelanggan, jadwal, uang muka/pelunasan, pengingat, produksi dan fulfillment satu kali; belum selesai |
| Retur/reversal | Retur parsial dan pembatalan penuh beralasan, batas kuantitas/refund, audit, dan pengembalian stok lot tersedia. Tidak ada integrasi pembayaran; refund harus dicairkan dan direkonsiliasi operator. |
| Bakery dan minuman | Output olahan gram/ml, subresep dan konsumsi made-to-order sesuai keputusan; produk jadi sekarang pcs |
| Persetujuan operasional | Waste/opname produk jadi memakai approval dua orang; pengaju tidak dapat menyetujui koreksinya sendiri. Uji prosedur koreksi historis tetap diperlukan. |
| Laporan lengkap | Periode/filter/rekonsiliasi, fee dan laba operasional, ekspor lintas seluruh halaman; laporan snapshot saat ini dibatasi 100 data |
| Waste/opname produk jadi | Tersedia melalui lot adjustments, persetujuan, jurnal mutasi, dan lot penyesuaian positif; verifikasi provenance/expiry lot positif harus diawasi. |
| Data awal | Penghitungan fisik, isi kemasan, satuan, harga, kategori, target dan biaya nyata dikonfirmasi pengguna; demo bukan data usaha |
| Backup/restore | Backup/reset terjadwal telah dikemas; pemasangan timer, baseline publik terpisah, backup off-site, izin VPS, dan latihan pemulihan nyata belum diverifikasi |
| Migrasi/rollback rilis | Rehearsal pada salinan DB, backup sebelum migrasi dan pemulihan versi; rollback fixture sumber bukan bukti restore database |
| VPS/OpenLiteSpeed | Konfigurasi domain/HTTPS, proxy API lokal, process manager/restart, environment produksi, user DB khusus dan pemisahan source/document root; belum dideploy |
| Pemantauan | Log tanpa secret, pemeriksaan kesehatan, alert, prosedur insiden dan penanggung jawab; perlu uji operasional |
| Beban/kestabilan | Uji volume dan konkurensi realistis di lingkungan setara VPS, bukan hanya fixture lokal; belum memenuhi gerbang beban produksi |
| UAT pengguna | Pemilik/staf menjalankan skenario kerja lengkap dan menyetujui hasil, tampilan desktop/HP serta panduan |

## Kriteria lulus per perubahan

1. Kebutuhan mempunyai perilaku dan batas yang tertulis.
2. Data historis, saldo/jurnal dan referensi tetap konsisten setelah migrasi.
3. Input invalid, API langsung tanpa izin, stale version, request ganda, stok kurang dan konkurensi diuji.
4. Seluruh tes wajib lulus; bug yang ditemukan mendapat regresi yang menguji penyebabnya.
5. Build, browser dan demo diperiksa; data fixture tidak ditanam ke usaha utama.
6. Bukti dan batas pekerjaan dicatat. Modul yang belum dikerjakan tetap dinyatakan belum selesai.

## Perintah pengujian lokal

```powershell
npm run verify
npm run test:categories-browser
node scripts/units-browser-test.mjs
node scripts/operations-browser-test.mjs
node scripts/sales-browser-test.mjs
node scripts/rbac-browser-test.mjs
node scripts/verify-reference-demo.mjs
```

Pengujian browser menggunakan database fixture tersendiri, kecuali verifikasi demo yang memeriksa keadaan contoh demo awal. Bukti tahap kategori/penguatan transaksi: CATEGORIES_VERIFICATION.txt.
