# SOLTI — kenyamanan kerja iPad

## Arah desain

Identitas SOLTI dipertahankan, bukan diganti menjadi template baru. Tabel, formulir dan pekerjaan harian menjadi prioritas; ornamen tidak ditambah tanpa fungsi.

- Palet: hijau SOLTI #214e47, teks #243735, sekunder #66766f, latar #f5f7f8, permukaan #ffffff, aksen bakery #b78c47.
- Tipografi: font sistem Apple/system-ui di iPad tanpa unduhan font. Input16px, sasaran sentuh44px, jarak antartombol dan kontras teks diperjelas.
- Landscape1024–1366: rail100px berisi ikon DAN nama menu, bukan sidebar220px yang mengambil area kerja.
- Portrait hingga1023: drawer280px, tombol menu jelas, fokus keyboard terkendali dan konten belakang inert saat drawer terbuka.
- Form: dua kolom bila cukup lebar, satu kolom pada ponsel; modal dengan scroll internal, header/actions mudah dicapai dan viewport visual menyesuaikan ruang yang tersedia.
- Tabel: scroll horizontal dalam kontainer, petunjuk geser, kolom pertama dipertahankan, judul kolom sticky dan keyboard focus untuk area overflow.
- Dialog: Radix Dialog/AlertDialog menggantikan dialog native dan confirm/prompt sistem. Dialog alasan memiliki validasi Indonesia; batal tidak memposting perubahan.
- Notifikasi: Sonner menggantikan toast ad-hoc, tanpa menambah framework dashboard besar.
- Navigasi cepat: cari menu berizin melalui tombol atau Cmd/Ctrl+K; pintasan tidak membuka di atas formulir aktif.

## Pemeriksaan

Portrait/landscape, pergantian orientasi, navigasi sentuh, keyboard/focus, konfirmasi di atas formulir, alasan, batal, submit ganda dan cetak diuji. WebKit/Chromium dengan viewport/touch adalah emulasi, bukan klaim pengujian perangkat iPad fisik.

Hitungan dan data bisnis tidak diubah oleh pembaruan tampilan ini. Bukti: IPAD_UI_VERIFICATION.txt.
