# Tampilan SOLTI untuk iPad

## Koreksi responsif lanjutan
Aturan empat kartu pada lebar1024–1366px dihapus. Tablet kini menampilkan dua kartu per baris dengan label14px; panel utama ditumpuk sampai1180px. Judul/tombol/filter mengikuti ruang layar. Audit45 kombinasi halaman/lebar kini memeriksa susunan dan ukuran teks, bukan hanya overflow. Bukti terbaru: `artifacts/ipad-responsive-fix/VERIFICATION.txt`.

## Perubahan yang tersedia
- Menu samping ringkas dengan nama menu pada lebar 1024–1366 px; drawer pada layar lebih sempit dan Split View.
- Tombol utama minimal 44 px, input 16 px, formulir responsif, serta modal mengikuti ruang layar yang tersedia.
- Tabel bergeser di dalam area sendiri, dengan kolom pertama dan judul kolom tetap terlihat.
- Konfirmasi, alasan tindakan, dan validasi menggunakan komponen aplikasi berbahasa Indonesia, bukan dialog bawaan browser.
- Cari menu melalui tombol di header atau Cmd/Ctrl+K. Hanya menu sesuai izin akun yang ditampilkan.
- Notifikasi Sonner dapat ditutup; formulir memiliki pelindung submit ganda.

## Modul yang dipilih
Radix Dialog dan AlertDialog menangani modal, fokus, dan konfirmasi. Sonner menangani pemberitahuan. Lucide tetap dipakai untuk ikon. Tidak ada framework dashboard besar tambahan.

- https://www.radix-ui.com/primitives/docs/components/dialog
- https://www.radix-ui.com/primitives/docs/components/alert-dialog
- https://sonner.emilkowal.ski/toaster

## Cara memeriksa
Jalankan `npm run verify`, lalu `node scripts/ipad-ui-test.mjs`.
Uji iPad menggunakan Chromium dan WebKit dengan sentuhan dan delapan ukuran per mesin, termasuk portrait, landscape, Split View, dan layar ponsel.
Keyboard disimulasikan melalui viewport pendek; perilaku keyboard Safari pada perangkat fisik tetap perlu dicoba langsung.
Tidak ada migrasi atau pengisian ulang data bisnis pada pembaruan UI ini.

Demo lokal: http://localhost:5178/ — aplikasi utama: http://localhost:5173/.
Bukti pemeriksaan: `IPAD_UI_VERIFICATION.txt`. Rollback komponen diuji pada salinan terpisah; skrip tersebut tidak menonaktifkan seluruh pembaruan UI.

## Koreksi popup dan formulir modul
Lebar kontainer popup kini menentukan susunan formulir, bukan hanya viewport. Track tombol hapus bahan/aktivitas44px sesuai ukuran tombol; langkah editor pada popup sempit menjadi2kolom. Footer formulir menutup padding area gulir agar isi tidak bocor di bawah tombol. Audit baru meliputi64kombinasi langkah/popup/viewport, termasuk resep14bahan,biaya,POberisi,matriksrole, pengguna, kategori, satuan dan detail transaksi. Bukti: artifacts/popup-fix/VERIFICATION.txt. Tetap berupa pengujian browser, bukan perangkat iPad fisik.

## Landscape dan logo asli
Landscape sentuh1024–1440px memakai header60px, rail100px, panel dashboard2kolom dan kartu ringkasan2kolom dengan teks tetap terbaca. Tabel/modal mengikuti ruang tinggi layar. Rotasi portrait membuka drawer, termasuk mode demo. Desktop non-sentuh di atas1366px tetap memakai sidebar penuh. Logo asli referensi/logosolti.jpg disalin tanpa penyuntingan gambar ke frontend/public/brand/solti-logo.jpg dan dipakai di sidebar/login/favicon, bukan ikon gandum sebagai logo. Gambar sumber150x150ditampilkan54–64px. Bukti: artifacts/landscape-brand/VERIFICATION.txt; landscape14kombinasi, ditambah16ujiinteraksi. Chromium/WebKit adalah emulasi, bukan perangkat fisik.

## Verifikasi aplikasi utama5173
Aplikasi utama diuji langsung pada http://localhost:5173 sebagai Developer, bukan hanya demo. Halaman tanpa data diperbaiki: judul18px(16px sempit),deskripsi14px,jarak dan tombol lebih terbaca. Uji64kombinasi halaman/viewport pada WebKit+Chromium, termasuk popup bahan dan semua langkah editor resep pada820/1024px; seluruh perubahan formulir dibatalkan tanpa menyimpan. Tidak ada POST data usaha. Data utama tetap0bahan,0resep,0penjualan pada saat verifikasi. SourceCSS yang dilayani5173 dan5178 identik. Bukti: artifacts/primary-ui/VERIFICATION.txt. Jalankan node scripts/primary-ui-test.mjs modified dengan SOLTI_MAIN_PASSWORD melalui environment. Pengujian tetap emulasi, bukan perangkat fisik.

## Footer, ringkasan, dan panduan
Footer aplikasi berada di bawah pada halaman pendek dan tetap terlihat saat halaman panjang digulir. Area tombol18form popup dipisahkan melalui ModalForm agar isi formulir saja yang bergulir. Ringkasan menampilkan angka penting,stok perlu perhatian,pintasan kerja dan tautan panduan;panel promosi,checklist setup,statusDB,feed audit serta catatan pengembangan dihapus dari ringkasan. Panduan pengguna tersedia pada Pusat bantuan dan USER-GUIDE.md,ringkas dalam6langkah. Bukti terbaru: artifacts/footer-dashboard/VERIFICATION.txt.
