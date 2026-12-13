# Sidebar dan menu SOLTI

Kartu promosi **Bakery & kafe / Satu ruang, semua terhubung** dihapus dari sidebar. Identitas SOLTI dan logo asli tetap tampil tanpa kartu tambahan.

Menu dibagi menjadi dua kelompok:
- **Operasional:** Ringkasan, Bahan & stok, Resep & harga, Belanja, Produksi, Penjualan.
- **Pengelolaan:** Laporan, Pengaturan, Pusat bantuan.

Daftar tetap disaring memakai izin yang sama. Kelompok kosong tidak ditampilkan; tidak ada endpoint atau izin baru. Semua tautan, termasuk Pengaturan dan Pusat bantuan, memiliki penanda halaman aktif yang konsisten. Profil akun dipisahkan di bagian bawah.

Desktop memakai sidebar penuh, iPad lanskap memakai rail ringkas dengan label tetap terlihat, dan layar lebih sempit memakai drawer. Pada viewport pendek, daftar menu bergulir tanpa menutupi logo atau profil. Target sentuh minimal44px; warna memakai token terang/gelap yang sudah tersedia.

Saat drawer dibuka, fokus berpindah ke menu halaman aktif setelah elemen bisa menerima fokus. Escape menutup drawer dan mengembalikan fokus ke tombol navigasi; frame fokus tertunda dibatalkan ketika drawer ditutup. Navigasi ke halaman lain otomatis menutup drawer.

Tidak ada perubahan data, API, RBAC, atau dependensi. Bukti pengujian dan rollback salinan: artifacts/sidebar-refresh/VERIFICATION.txt. Pengujian iPad berupa emulasi sentuh Chromium/WebKit, bukan perangkat fisik.
