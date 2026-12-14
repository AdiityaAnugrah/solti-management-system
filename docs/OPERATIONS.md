# Pengadaan, stok dan produksi

## Alur penggunaan

1. **Belanja → Supplier**: daftarkan pemasok. Bahan tetap dibuat melalui Bahan & stok.
2. **Pesanan & tagihan**: buat draf PO, periksa ukuran kemasan dan harga, konfirmasi.
3. **Terima barang**: catat referensi, jumlah kemasan yang benar-benar diterima, kode lot dan kedaluwarsa bila dipantau. Pengiriman sebagian didukung. Harga acuan bahan hanya berubah jika dipilih secara eksplisit oleh akun berizin.
4. **Catat pembayaran**: pembayaran sebagian/lunas mengurangi tagihan penerimaan, bukan stok. Pembayaran melebihi tagihan ditolak. Jika pembayaran salah dicatat, Developer/Pemilik/Admin dapat membatalkannya dengan alasan; catatan asli tetap tersimpan dan saldo tagihan dihitung ulang.
5. **Produksi**: pilih resep terbit, batch dan tanggal. Rencana mengunci versi resep. Tekan **Mulai & reservasi bahan** untuk menahan stok layak pakai; saldo buku belum berkurang.
6. **Catat hasil produksi**: masukkan hasil baik/rusak dan pemakaian nyata. Perbedaan bahan/target memerlukan alasan. Hasil baik menjadi stok produk jadi; biaya aktual dibagi hasil baik. Seluruh hasil rusak tercatat tanpa pembagian nol.
7. **Bahan & stok → Lot & persetujuan**: ajukan waste atau jumlah fisik opname per lot. Pengurangan yang menunggu keputusan dikarantina. Akun berizin menyetujui/menolak beserta alasan. Opname usang harus ditolak dan dihitung ulang.
8. **Produksi → Stok produk jadi → Ajukan koreksi**: pengajuan waste atau hitung fisik memerlukan persetujuan role berizin yang berbeda dari pengaju. Pengurangan/penambahan tercatat pada jurnal. Selisih hitung positif dibuat lot koreksi dengan HPP/expiry dari lot acuan, jadi cek batch dan expiry dengan teliti.

## Aturan integritas

- FEFO: kedaluwarsa terdekat terlebih dahulu; tanpa tanggal terakhir. Kedaluwarsa, karantina dan reservasi produksi lain tidak tersedia.
- Reservasi sendiri dilepas saat posting hasil aktual; sisa yang tidak dipakai kembali tersedia. Kegagalan transaksi mengembalikan semua perubahan, termasuk reservasi.
- Pembatalan produksi hanya sebelum pemakaian fisik: reservasi dilepas tanpa jurnal pemakaian. Hasil produksi selesai tidak dibatalkan langsung.
- Valuasi bahan menggunakan rata-rata bergerak; perpindahan lot memakai FEFO. Harga kemasan acuan bukan pengganti nilai persediaan.
- Posting memakai transaksi DB, row lock dan idempotency key. Referensi penerimaan/pembayaran unik per PO. Retry key sama mengembalikan hasil sebelumnya; dokumen selesai tidak diposting ulang dengan key baru.
- Akses mengikuti izin, bukan hanya peringkat. Warehouse tidak menerima nilai tagihan/harga; production tidak menerima HPP. Pemilik izin persetujuan stok dapat memutuskan pengajuan, termasuk miliknya sendiri; pemisahan pembuat/pemeriksa wajib belum diterapkan.

## Batas tahap ini

- Satu saldo tagihan berbasis barang diterima per PO, bukan modul invoice pemasok terpisah. Uang muka pemasok, alokasi ongkir dan retur/reversal belum tersedia.
- Posting penerimaan, pembayaran, dan hasil produksi tidak diedit/dihapus. Developer/Pemilik/Admin dapat melakukan reversal beralasan, yang mempertahankan dokumen serta menulis mutasi kompensasi. Reversal penerimaan ditolak bila lot sudah berubah, dikarantina/direservasi, ada mutasi bahan setelahnya, atau pembayaran membuat tagihan negatif. Reversal produksi ditolak bila produk jadi sudah bergerak atau bahan dipakai/dikoreksi setelahnya. Koreksi yang ditolak perlu diselesaikan melalui prosedur stok/keuangan, bukan edit ledger.
- Reversal pembayaran hanya mengoreksi catatan dan saldo tagihan SOLTI; transfer/refund uang nyata tetap dilakukan di kanal pembayaran. Pembatalan penerimaan memulihkan stok/HPP dari snapshot penerimaan, tetapi tidak menghapus histori harga acuan pemasok. Pembatalan hasil produksi mengembalikan pemakaian ke lot sumber serta menutup lot hasil yang masih utuh.
- Hasil produksi saat ini pcs; subresep/olahan gram/ml menyusul. Penjualan produk siap stok kini mengurangi produk jadi; retur dan pembatalan memulihkan/menurunkan stok sesuai kondisi; lihat SALES.md.
- Daftar lot bahan dan PO memiliki pagination; daftar pengajuan dan lot produk jadi dibatasi 100 terbaru/bersaldo sesuai keterangan UI.
- Pengujian dilakukan lokal pada database sementara; deployment VPS, backup/restore produksi dan beban multi-server belum diuji.

## Pemeriksaan

```powershell
npm run check
npm test
npm run build
node scripts/operations-browser-test.mjs
node scripts/browser-test.mjs
node scripts/rbac-browser-test.mjs
```

Migrasi 004 dan 005 dijalankan melalui `npm run db:migrate`. Bukti hasil: OPERATIONS_VERIFICATION.txt.
