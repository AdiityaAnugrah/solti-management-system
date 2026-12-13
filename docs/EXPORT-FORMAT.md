# Format ekspor SOLTI

## Keluaran yang tersedia
- **Bahan:** CSV halaman aktif, mengikuti pencarian dan kategori. Kolom stok/harga hanya muncul jika akun memiliki izinnya.
- **Mutasi stok:** CSV hingga 100 mutasi terbaru, dengan perubahan bertanda positif/negatif, satuan, lot, keterangan, dan waktu WIB.
- **Resep:** CSV halaman aktif dan filter kategori. Akun pembaca dapat mengekspor resep yang diizinkan tanpa kolom biaya; resep draf tetap mengikuti pembatasan server.
- **Laporan HPP:** CSV dan cetak hingga 100 data terbaru sesuai filter kategori. Harga memakai satuan per pcs/per order secara eksplisit.
- **Audit:** CSV dan cetak hingga 100 aktivitas terbaru, termasuk waktu lengkap, pengguna, aktivitas, jenis data, dan ID data; tidak menyertakan detail akun/rahasia.
- **Ringkasan penjualan:** cetak dokumen terpilih; angka mengikuti snapshot transaksi. HPP/laba hanya muncul untuk akun yang diizinkan.

## CSV
CSV memakai UTF-8 BOM, pemisah titik koma, baris CRLF, dan escape tanda kutip/baris baru. Kolom uang memakai judul **(Rp)** dengan angka tanpa simbol Rp atau pemisah ribuan; desimal memakai koma, misalnya `1234,123456`. Presisi string sumber dipertahankan, nol tetap nol, dan nilai yang tidak tersedia dibiarkan kosong. Teks yang menyerupai formula dinetralkan; angka negatif tetap angka.

Jika pengaturan Excel berbeda, gunakan **Data → Dari Teks/CSV**, pilih UTF-8, pemisah `;`, dan lokal Indonesia. Atur kolom SKU sebagai teks untuk mempertahankan nol di awal; CSV bukan berkas bertipe sel seperti XLSX. Tidak ada format XLSX palsu atau perubahan ekstensi CSV.

Nama berkas berisi jenis data, halaman/kategori bila relevan, serta tanggal-jam WIB. Contoh: `solti-bahan-halaman-1-20261213-160000-wib.csv`. Ekspor halaman tidak berarti seluruh database. Tombol nonaktif saat data kosong, dimuat, atau gagal dimuat. Ekspor bahan tidak ditampilkan pada tab lot/satuan agar tidak mengunduh data yang berbeda dari tabnya.

## Cetak dan Simpan sebagai PDF
Pilih Cetak lalu **Simpan sebagai PDF** pada dialog browser. Dokumen mencantumkan logo, judul, cakupan/filter, nama pencetak, dan waktu WIB. Laporan memakai A4 lanskap; ringkasan penjualan memakai A4 potret. Header tabel diulang pada halaman lanjutan, navigasi/tombol/notifikasi disembunyikan, dan area gulir dibuka agar baris tidak terpotong. Nominal cetak ditampilkan dalam rupiah; CSV mempertahankan presisi sumber untuk pengolahan lanjutan.

## Deployment dan pemeriksaan
Tidak ada migrasi, dependensi baru, atau pengisian data utama/demo. Sertakan folder root `shared/` bersama frontend/backend. Formatter CSV dimuat saat diperlukan agar bundle awal tetap ringan. Bukti: artifacts/export-format/VERIFICATION.txt. Pengujian memakai Chromium/WebKit, termasuk PDF Chromium dan emulasi media cetak WebKit; bukan pengujian printer/iPad fisik atau Excel desktop.
