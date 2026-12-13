# Warna dan tema SOLTI

## Mengganti tampilan
Tekan ikon **Tema tampilan** di header (tersedia sebelum dan setelah masuk), lalu pilih:
- **Sistem:** mengikuti tema perangkat dan otomatis berubah saat preferensi perangkat berubah.
- **Terang:** krem hangat dengan teks cokelat.
- **Gelap:** arang hangat dengan teks krem; latar tidak memakai hitam pekat dan teks tidak memakai putih murni.

Pilihan tersimpan di browser untuk alamat aplikasi tersebut, bukan pada akun/database. Tab lain dengan alamat yang sama ikut diperbarui. Jika penyimpanan browser diblokir, pilihan tetap bekerja selama halaman terbuka; setelah dibuka ulang sistem mengikuti perangkat. Tanggal, status koneksi, pencarian, dan konfirmasi keluar tetap tersedia.

## Fungsi warna
- **Hover:** sage lembut, berbeda dari warna pilihan aktif.
- **Aktif/terpilih:** emas pastry dengan penanda navigasi/garis tab; bukan hanya perubahan teks.
- **Fokus keyboard:** cincin emas/cokelat yang terpisah dari hover.
- **Status:** hijau untuk berhasil/terhubung, amber untuk perhatian, merah untuk masalah, biru lembut untuk informasi.
- **Tombol utama:** cokelat pada mode terang dan emas lembut pada mode gelap, dengan warna teks khusus agar terbaca.

Tema mencakup halaman masuk, header/sidebar/footer, tabel dan sel sticky, formulir/select, popup, pencarian, notifikasi, status, serta diagram. Logo asli dipertahankan tanpa membalik warna gambar. Tidak ada animasi perpindahan tema yang berkepanjangan.

## Cetak dan ekspor
Cetak/PDF tetap memakai latar putih dan warna terang meskipun tema layar gelap. Keluar dari pratinjau cetak tidak mengganti pilihan tema. Isi dan format CSV tidak dipengaruhi tema.

## Teknis dan pemeriksaan
`solti.theme` menyimpan light/dark/system saja. Bootstrap di head menentukan tema sebelum aplikasi dirender; perubahan sistem dan storage dipantau tanpa permintaan API baru. Root `shared/` tetap disertakan saat deployment. Tidak ada migrasi, dependensi baru, atau pengisian data usaha.

Pengujian meliputi rasio kontras palet teks minimal 4,5:1 dan fokus/batas input minimal 3:1, sampel teks antarmuka, hover vs aktif, persistensi, antar-tab, penyimpanan diblokir, dan tema sistem/override. Pengujian iPad memakai emulasi Chromium/WebKit, bukan perangkat fisik. Kenyamanan visual tetap bergantung pada kecerahan perangkat dan pencahayaan sekitar.

Bukti: artifacts/color-modes/VERIFICATION.txt. Screenshot ada pada direktori yang sama.
