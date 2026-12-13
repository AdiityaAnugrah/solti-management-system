# Master kategori SOLTI

## Kelola kategori

**Pengaturan → Master kategori** tersedia pada lokal utama dan demo. Pilih **Kategori bahan** atau **Kategori produk**. Akun dengan `settings.read` dapat melihat; `settings.write` diperlukan untuk menambah, mengubah atau menonaktifkan.

- Maksimal tiga tingkat: contoh **Minuman → Kopi → Espresso**.
- Nama unik di bawah induk/kelompok yang sama. Huruf besar/kecil, spasi berulang dan Unicode compatibility dinormalisasi; indeks DB juga mencegah benturan.
- Nama yang sama pada induk berbeda diperbolehkan. Pilihan form menampilkan jalur lengkap agar tidak ambigu.
- Urutan tampilan mengurutkan saudara; tampilan tetap mempertahankan hierarki.
- Siklus, induk berbeda kelompok, induk nonaktif dan pemindahan subtree yang melebihi tiga tingkat ditolak.
- Setiap perubahan memakai versi optimistik dan audit. Setelah pesan konflik, muat ulang kategori sebelum mengedit kembali.
- Kategori tanpa pemakaian/anak aktif dapat dinonaktifkan dengan alasan. Kategori yang sudah dipakai barang/resep, termasuk yang diarsipkan, tetap dipertahankan. Tidak ada hapus permanen atau pemindahan kelompok bahan ↔ produk.

## Menggunakan pada form dan laporan

Form **Bahan** dan **Resep** memilih ID kategori dari katalog, bukan mengetik kategori bebas. Kategori bahan dan produk tidak tercampur; jenis barang (raw/packaging/consumable) tetap konsep terpisah.

Filter pada **Bahan & stok**, **Resep & harga**, serta **Laporan → HPP & harga** mencakup seluruh anak/cucu kategori terpilih. CSV laporan mengikuti filter yang sedang dipilih, dengan batas 100 data sesuai keterangan layar; bukan ekspor seluruh histori tanpa batas. Audit aktivitas tidak difilter kategori produk.

Penggantian nama kategori memperbarui label master yang sedang dipakai. Versi barang dinaikkan agar editor lama tidak menimpa perubahan. Versi snapshot resep tidak dinaikkan atau ditulis ulang hanya karena kategori berganti nama; dokumen versi lama tetap berisi label kategori historis. Editor resep mengambil kategori master terbaru untuk versi berikutnya.

## Migrasi dan kompatibilitas

Migrasi `008_categories.sql` menambahkan katalog, lock per kelompok, keunikan nama/induk, foreign key dan ID kategori pada barang/resep. Kategori teks lama dipetakan ke katalog; label kanonik dapat menghapus spasi berlebih. Stok, harga, jurnal, komposisi dan snapshot resep historis tidak dikonversi.

Template kategori bawaan bukan data transaksi contoh. Demo tetap memakai data referensi dan skenario yang sudah ada. Kelola penataan kategori sumber melalui master jika ingin mengubah organisasi tanpa mengubah harga atau stoknya.

API baru memakai `category_id` beserta field `category` yang kompatibel dengan kontrak dokumen lama; ID menentukan kategori kanonik dan label yang dikirim klien tidak dipercaya. Pemanggil lama tanpa ID masih dapat memilih nama yang sudah terdaftar bila tidak ambigu. Pembuatan kategori otomatis untuk kompatibilitas hanya bagi pemegang `settings.write`, diaudit, dan berada dalam transaksi yang sama; UI baru tidak memakai input bebas ini.

## API

- GET `/api/v1/categories`: katalog gabungan, `settings.read`.
- GET `/api/v1/item-categories`: katalog bahan, `items.read`.
- GET `/api/v1/product-categories`: katalog produk, `recipes.read`.
- POST `/api/v1/categories`: kind, name, parent_id (null untuk akar), sort_order; `settings.write`.
- PUT `/api/v1/categories/:id`: field yang sama + version.
- POST `/api/v1/categories/:id/archive`: kind, version, reason.
- GET items/recipes menerima `category_id` untuk filter beserta keturunannya.

Semua mutasi membutuhkan CSRF dan idempotency sesuai mekanisme aplikasi. Lock pohon per kelompok menjamin pemeriksaan hierarki dan pemakaian bersamaan. Pemakaian untuk arsip dibaca dengan locking current read, bukan snapshot sebelum menunggu.

## Verifikasi

```powershell
npm run verify
npm run test:categories-browser
node scripts/verify-reference-demo.mjs
```

Bukti: CATEGORIES_VERIFICATION.txt. Gerbang operasional penuh: PROFESSIONAL-RELEASE-GATE.md. Tahap ini tidak menyatakan pesanan pelanggan, retur/reversal, backup/restore dan VPS sudah selesai.
