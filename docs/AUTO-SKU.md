# SKU otomatis

Cukup isi nama dan data barang/resep. **Kosongkan kolom SKU**; kode dibuat saat penyimpanan berhasil. Kolom tetap dapat diisi jika sudah memiliki kode sendiri.

| Jenis | Contoh |
|---|---|
| Produk/resep | PRD-SALT-BREAD-0001 |
| Bahan baku | BHN-TEPUNG-CAKRA-0001 |
| Kemasan | KMS-BOX-ROTI-0002 |
| Perlengkapan habis pakai | BHP-SARUNG-TANGAN-0003 |

Kode memakai jenis, nama yang dirapikan, dan nomor data dari database. Maksimal50karakter. Nomor dapat meloncat karena transaksi batal/gagal; bukan jumlah barang atau nomor urut tanpa celah. Jika kode hasil otomatis sudah dipakai oleh kode manual lama, server menambahkan akhiran seperti `-2`.

- SKU lama tidak diganti massal.
- Mengubah nama/kategori tidak otomatis mengganti SKU tersimpan. Mengosongkan SKU saat mengubah data tetap mempertahankan kode lama.
- Duplikat resep dimulai dengan SKU kosong sehingga mendapat kode baru saat disimpan.
- Preview HPP tidak membuat atau memesan nomor SKU.
- Permintaan ulang dengan kunci idempotensi yang sama mengembalikan ID/SKU yang sama.
- Kode sementara internal tidak terlihat di luar transaksi dan ikut hilang saat rollback.

Tidak ada migrasi database baru. Aplikasi utama dan demo menggunakan implementasi yang sama; data uji dibuat pada database sementara, bukan data usaha utama.
Bukti: `artifacts/auto-sku/VERIFICATION.txt`.
