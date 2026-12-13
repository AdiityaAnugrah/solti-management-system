# Header: tanggal, koneksi, dan keluar

Tanggal selalu memakai WIB, termasuk jika perangkat memakai zona waktu lain. Tanggal dan status koneksi tetap terlihat pada desktop, iPad, dan ponsel; pada layar sempit keduanya berada di baris kedua.

Status **Terhubung** berarti pemeriksaan server dan database berhasil. **Offline** berarti browser mendeteksi jaringan terputus. **Server terputus** berarti server/database belum merespons dengan sehat; ini tidak sama dengan indikator kekuatan sinyal Wi-Fi. Sistem memeriksa saat dibuka, saat kembali online, saat tab kembali aktif, dan setiap 30 detik selama tab terlihat. Batas tunggu pemeriksaan 5 detik. Ini bukan mode transaksi offline.

Tekan ikon **Keluar** → periksa pengingat menyimpan pekerjaan → pilih **Batal** atau **Ya, keluar**. Batal/Esc mempertahankan sesi. Konfirmasi mengakhiri sesi browser ini, bukan seluruh perangkat. Tombol terkunci selama proses. Jika permintaan keluar gagal, pengguna mendapat pesan dan dapat mencoba kembali; antarmuka tidak menganggap sesi berakhir sebelum server mengonfirmasi. Hasil permintaan sesi lama diabaikan setelah masuk/keluar agar tidak mengembalikan tampilan yang sudah kedaluwarsa.

Tidak ada perubahan database atau RBAC, dependensi baru, maupun pengisian data usaha. Bukti tes dan rollback salinan: artifacts/header-status/VERIFICATION.txt. Pengujian tablet memakai emulasi Chromium/WebKit, bukan iPad fisik.
