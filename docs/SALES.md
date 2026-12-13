# Penjualan produk siap stok

## Mulai menggunakan

1. Terbitkan resep **Diproduksi untuk stok**, lalu selesaikan produksi agar produk jadi tersedia.
2. Buka **Penjualan**, pilih tanggal usaha (WIB). Kanal yang aktif saat ini hanya **Toko**.
3. Pilih **Catat penjualan**, isi referensi unik, sumber dan metode pembayaran.
4. Tambahkan produk, isi jumlah pcs dan **total nilai bersih baris setelah diskon**, bukan harga per pcs. Harga referensi mengikuti harga per isi order resep; mengubah jumlah tidak otomatis mengubah total yang diisi.
5. Periksa preview, lalu posting. Stok produk jadi berkurang berdasarkan FEFO; bahan mentah tidak dipotong ulang.

## Tiga cara pencatatan

- **Per transaksi**: hanya struk/transaksi baru. Scope hari tetap terbuka.
- **Rekap tambahan**: hanya jumlah dan nilai yang BELUM pernah dicatat. Posting menutup tanggal/kanal toko.
- **Rekap total seluruh hari**: isi total jumlah dan nilai seluruh produk pada hari itu. Sistem mengurangi transaksi yang sudah tercatat dan menampilkan selisih. Semua produk yang telah tercatat wajib disertakan.

Contoh: transaksi 2 pcs/Rp2.000, total sehari 5 pcs/Rp5.000. Rekap total hanya memposting 3 pcs/Rp3.000, bukan 5 pcs lagi. Alternatifnya, isi rekap tambahan 3 pcs/Rp3.000. Jangan memakai kedua alternatif untuk kejadian yang sama.

Total sama dengan catatan sebelumnya membuat dokumen penutupan bernilai nol tanpa mutasi produk. Total lebih kecil atau selisih nilai tanpa selisih jumlah ditolak: perlu koreksi tertaut, bukan penjualan negatif otomatis.

## Penutupan dan transaksi terlambat

Rekap menutup seluruh scope tanggal/kanal Toko. Transaksi berikutnya ditolak. Developer/Pemilik/Admin atau role khusus berizin `sales.reverse` dapat **Buka ulang hari** dengan alasan yang masuk audit. Pembukaan ulang tidak menghapus penjualan atau memulihkan stok. Rekap berikutnya memperhitungkan transaksi terbaru. Preview usang ditolak agar pengguna memeriksa selisih lagi.

## Retur dan pembatalan posted

- Buka dokumen penjualan, pilih **Catat retur** untuk satu produk pada tiap pengajuan; buat pengajuan terpisah untuk produk lain. Isi referensi unik, jumlah produk, refund yang benar-benar diberikan, metode, kondisi dan alasan.
- **Layak jual** mengembalikan pcs ke lot asal hanya bila lot belum kedaluwarsa pada hari pencatatan. **Rusak/tidak layak** tetap tercatat dan tidak menambah saldo jual.
- Jumlah retur kumulatif tidak boleh melebihi jumlah yang terjual; nilai refund tidak boleh melebihi sisa nilai net line. Rekap harian mengurangi kuantitas/nilai yang diretur; grafik volume mengurangi jumlah retur.
- **Batalkan penjualan** membalik semua alokasi lot dan mengecualikan dokumen dari rekap, tanpa menghapus bukti transaksi. Pembatalan penuh ditolak jika penjualan sudah memiliki retur; lanjutkan dengan retur terkait.
- `sales.reverse` memerlukan izin khusus. Semua aksi wajib beralasan dan masuk audit. Simpan struk/transfer refund sebagai bukti operasional.
- Sistem mencatat metode dan nilai refund tetapi belum mengirim pembayaran, mengubah saldo kas/bank, atau merekonsiliasi payment gateway. Operator melakukan pencairan dan rekonsiliasi terpisah.

## Biaya dan akses

- Snapshot COGS mengikuti kuantitas lot terjual × HPP lot produksi. Retur layak jual mencatat biaya barang yang masuk kembali; barang discard tetap menjadi biaya.
- Laba kotor di dokumen asli adalah snapshot saat penjualan; rekap mengurangi refund, tetapi laporan laba akuntansi/net profit dan payment reconciliation belum tersedia.
- Kasir dapat melihat harga jual dan penjualan, tetapi tidak HPP/laba. Permission `costing.read` diperlukan pada API biaya.
- `sales.reverse` mencakup pembukaan ulang scope dan koreksi dokumen. Pembukaan ulang tidak menghapus penjualan atau memulihkan stok.
- Referensi unik, idempotency key, transaksi DB dan row lock mencegah posting ulang/oversell pada kasus yang diuji. Lock produk berlaku lintas tanggal.
- Koneksi DB menyimpan waktu posting UTC; UI mengubah ke WIB sekali. Data waktu historis sebelum perbaikan tidak ditulis ulang.

## Belum tersedia

Pesanan pelanggan/deposit/pemenuhan, minuman made-to-order, kanal selain Toko, fee/pajak/service charge, piutang, uang diterima/kembalian, integrasi/refund payment gateway, ekspor seluruh laporan penjualan dan dashboard laba periode belum tersedia. Backdate memeriksa stok/expiry sesuai tanggal usaha, namun tidak merekonstruksi keseluruhan ledger historis.
## Verifikasi

`npm run check`, `npm test`, `npm run build`, `node scripts/sales-browser-test.mjs`.
Migrasi 006 dan 009 melalui `npm run db:migrate`; tidak mengisi data usaha contoh.
Bukti hasil: SALES_VERIFICATION.txt.
