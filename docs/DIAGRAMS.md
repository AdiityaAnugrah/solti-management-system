# Diagram ringkasan

**Diagram operasional** di Ringkasan memuat:
- **Batang:** jumlah produksi baik dan penjualan per hari, dalam pcs.
- **Lingkaran:** perbandingan hasil produksi baik dan rusak.

Pilih **7 hari terakhir** atau **30 hari terakhir**. Periode mengikuti WIB. Buka **Lihat rincian angka** jika ingin membaca data dalam tabel.

Diagram memakai data nyata: hanya produksi selesai dan jumlah penjualan yang benar-benar diposting. Rekap harian menghitung selisihnya, bukan menambahkan total dua kali. Nilai ini bukan omzet atau laba.

Jika belum ada transaksi, sistem menampilkan keterangan tanpa menggambar data contoh. Akses mengikuti izin: kasir hanya melihat penjualan; tim produksi hanya melihat produksi. Akun tanpa kedua izin tidak mendapat diagram tersebut.

Tampilan utama menggunakan istilah netral, tanpa penanda lingkungan komputer/server. Label demo tetap dipertahankan agar data contoh mudah dibedakan. Ukuran, ketebalan, dan jarak huruf diringkas tanpa mengubah kode SKU atau angka transaksi.

Tidak ada pustaka diagram tambahan atau migrasi database. Grafik SVG memiliki label dan tabel data pendamping. Bukti pengujian: `artifacts/charts-copy/VERIFICATION.txt`.
