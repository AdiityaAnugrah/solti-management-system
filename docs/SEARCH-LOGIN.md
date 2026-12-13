# Pencarian dan halaman masuk

## Panduan singkat
- Tekan **Cari** atau **Ctrl/⌘ + K**. Ketik nama, SKU, nomor dokumen atau nama menu.
- Contoh: `hpp` membuka Resep & harga, `gram` membuka Satuan & konversi, `prodksi` tetap menemukan Produksi.
- Hasil data mencakup bahan, resep, supplier, pesanan belanja, produksi, dan penjualan. Pilih hasil untuk membuka filter atau rincian yang sesuai.
- Gunakan panah atas/bawah dan Enter; tekan Esc untuk menutup. Hasil mengikuti izin akun, bukan seluruh data usaha.
- Pencarian nama mendukung urutan kata berbeda, awalan dan satu salah ketik per kata. Hasil dibatasi; coba SKU atau nama yang lebih tepat bila data belum muncul. Koreksi angka tidak ditebak.

## Halaman masuk
Halaman publik menampilkan identitas SOLTI dan tombol Masuk tanpa menampilkan angka usaha. Formulir menyediakan tampil/sembunyikan kata sandi, pemberitahuan Caps Lock, dan opsi mengingat username saja. Kata sandi tidak disimpan oleh opsi ini.

Lupa kata sandi menampilkan petunjuk menghubungi pengelola untuk reset melalui Pengaturan → Tim & akses; layanan tautan pemulihan email belum dikonfigurasi. Instalasi baru memerlukan konfirmasi kata sandi dan menyediakan kolom token instalasi bila server mensyaratkannya. Tujuan halaman dipertahankan setelah masuk.

## Teknis
GET /api/v1/search memerlukan sesi; setiap sumber memeriksa permission tersendiri. Respons tidak menyertakan nominal, kontak, akun atau rahasia. Resep draft dibatasi untuk penulis dan data arsip tidak ditampilkan. Query debounce 250 ms, request lama dibatalkan, kata kunci maksimum 80 karakter/6 token, maksimal 25 hasil API (default 12). Kandidat SQL dibatasi sehingga pencarian typo bukan pemindaian tanpa batas.

Tidak ada dependensi atau migrasi baru. **Saat deployment, sertakan folder root `shared/` bersama `backend/` dan `frontend/`**; modul relevansi dipakai keduanya. Jalankan npm run verify dari root dan restart backend hasil build. Data utama dan demo tidak diisi ulang.

Bukti pengujian: artifacts/search-login/VERIFICATION.txt. Pemeriksaan tablet menggunakan emulasi sentuh Chromium dan WebKit, bukan perangkat iPad fisik.
