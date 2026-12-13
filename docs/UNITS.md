# Satuan dan konversi SOLTI

## Cara menggunakan

**Bahan & stok → Satuan & konversi** menampilkan 37 satuan bawaan, pencarian, faktor, status, kalkulator dan penambahan satuan khusus sesuai izin `settings.write`.

Kelompok bawaan:
- Berat: gram, kg, mg, ons Indonesia 100 gram, kuintal, ton metrik.
- Volume: ml, liter, cl, dl, m3.
- Hitungan: pcs, each, buah, unit, lusin 12, gross 144, kodi 20, pasang 2.
- Kemasan: pack, bungkus, sachet, box, dus, karton, botol, kaleng, karung, sak, roll, lembar, cup, tray.
- Mandiri: porsi, shot, batch, set.

### Master barang

Pilih **Satuan dasar** saat membuat bahan. Isi per kemasan, stok minimum, saldo awal dan biaya per satuan mengikuti pilihan itu. Contoh: isi 25 dengan satuan kg, atau 25.000 dengan satuan gram. Pilihan dikunci setelah barang dibuat agar histori dan saldo tidak berubah makna.

Untuk bahan yang sering dipakai sedikit-sedikit, pilih satuan pencatatan kecil (gram/ml/pcs). Satuan kg juga tersedia, tetapi input yang menghasilkan lebih dari 6 desimal dalam kg ditolak, bukan dibulatkan. Kuantitas dan stok memakai 6 desimal.

### Resep

Pilih **Satuan bahan** di setiap baris. Pilihan hanya menampilkan kelompok yang kompatibel dengan bahan. Contoh: bahan dicatat dalam gram, input 0,1 kg → preview dan snapshot menyimpan 100 gram. HPP dihitung dari 100 gram dan produksi memakai snapshot itu, bukan mengurangi 0,1 gram atau 100.000 gram.

Saat mengubah bahan pada baris, jumlah direset ke nol dan satuan mengikuti bahan baru. Mengubah satuan input saja tidak otomatis mengganti angka yang sedang diisi: periksa kembali jumlah sebelum menyimpan. Setelah disimpan, editor menampilkan jumlah dalam satuan pencatatan bahan. Resep lama tidak ditulis ulang.

### Pembelian

Pilih **Satuan isi kemasan** pada draf PO. Contoh: 2 kemasan × isi 1 kg untuk bahan gram akan disimpan sebagai 2 × 1.000 gram. Harga tetap harga per kemasan, bukan dikalikan 1.000. Penerimaan, moving average dan pembaruan harga master memakai jumlah yang sudah dikonversi.

Mengubah satuan isi kemasan mengosongkan jumlah menjadi nol agar angka lama tidak dianggap jumlah baru. Isi ulang jumlah sebelum menyimpan. Rincian PO yang tersimpan menampilkan satuan pencatatan bahan.

## Satuan khusus

Contoh `box_isi_12`: pilih acuan pcs, faktor 12. Contoh `karung_25kg`: acuan kg, faktor 25; sistem menyimpan faktor 25.000 terhadap gram. Gunakan nama yang menyebut isi; satu dus untuk produk berbeda belum tentu sama.

Pilih acuan mandiri bila belum ada konversi yang diketahui. Satuan mandiri memakai faktor 1 dan kelompok sendiri. Faktor/kelompok/kode satuan tidak diedit setelah dibuat. Buat kode baru untuk isi yang berbeda. Satuan khusus hanya dapat dinonaktifkan bila belum dipakai barang atau satuan turunan aktif. Satuan bawaan dipertahankan.

## Batas yang disengaja

- Gram ↔ ml membutuhkan densitas bahan yang terukur; belum tersedia konversi densitas otomatis.
- Pack/dus/botol/cup/karung tanpa isi eksplisit tidak disamakan dengan pcs, gram atau ml.
- Shot dan sendok rumah tangga tidak dianggap memiliki volume baku otomatis. Buat satuan berlabel isi terukur bila diperlukan.
- Faktor satuan khusus berlaku untuk kode tersebut, bukan profil kemasan per barang. Gunakan kode berbeda bila isi berbeda.
- Input pemakaian aktual produksi dan koreksi stok tetap memakai satuan pencatatan bahan yang ditampilkan. Hasil produksi/penjualan produk jadi tetap pcs pada tahap ini; output olahan gram/ml belum diimplementasikan.
- Hasil konversi yang melebihi batas atau membutuhkan lebih dari 6 desimal ditolak; tidak ada pembulatan jumlah diam-diam.

## Database dan pengujian

Migrasi `007_units.sql` menambah katalog/FK dan memperpanjang kode satuan. Data barang, saldo dan harga lama tidak dikonversi atau ditulis ulang. Migrasi sudah dijalankan pada database utama dan demo.

API: GET `/units`, POST `/units`, POST `/units/convert`, POST `/units/:code/archive` (semuanya di bawah `/api/v1`). Baca/konversi memakai `items.read`; kelola memakai `settings.write` dan CSRF/idempotency untuk perubahan katalog.

Pemeriksaan: `npm run check`, `npm test`, `npm run build`, `node scripts/units-browser-test.mjs`, `node scripts/operations-browser-test.mjs`, `node scripts/verify-reference-demo.mjs`. Hasil: UNITS_VERIFICATION.txt.
