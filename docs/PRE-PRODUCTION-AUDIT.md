# SOLTI Management System — audit pra-produksi

Tanggal: 13 Desember 2026. Status: **belum siap dipublikasikan**. Paket lokal lolos pengujian yang dijalankan; validasi VPS dan beberapa alur bisnis menjadi gerbang rilis. Ini adalah hasil pemeriksaan source dan regression lokal, bukan sertifikasi keamanan menyeluruh.

## Target deployment
- Main `solti.my.id` → database terpisah `solti_management`.
- Demo interaktif publik `demo.solti.my.id` → schema demo independen dan reset dari baseline privat terjadwal.
- VPS Ubuntu, OpenLiteSpeed; backend loopback; proses OS dan akun MariaDB main/demo dipisahkan.
- Paket `release-builds/2026-12-13-final4` berisi root `main/public` dan `demo/public` terpisah, backend/migrasi privat, manifest SHA-256, dan header CSP per build.

## Hasil terverifikasi
- `npm run verify`: TypeScript lulus, **104/104 tes lulus termasuk 23 pemeriksaan sales koreksi**, build backend/frontend lulus. Vite memberi peringatan chunk utama sekitar 350 KB.
- `npm audit --omit=dev`: **0 kerentanan** dari 105 dependensi produksi.
- Preflight paket: `RELEASE_PREFLIGHT_OK` untuk hash manifest, pemisahan main/demo, root publik, inline CSP. Ini bukan validasi konfigurasi OLS aktual.
- Pengujian meliputi transaksi/FEFO/idempotensi, pembelian/produksi, RBAC, pencarian, kategori, satuan, ekspor, tema, konfigurasi, serta browser flow jual-retur; browser penjualan lulus tanpa page error.
- Ditambahkan hardening fail-closed untuk konfigurasi produksi, cookie/session, lock migrasi, rotasi kata sandi, isolasi demo dan kontrol perubahan admin demo. Tanggal bisnis ditangani sebagai kalender WIB; penjualan historis tak memakai lot yang belum diproduksi pada tanggal itu.

## Temuan yang harus ditutup sebelum live
1. **Penjualan sekarang mendukung pembatalan penuh dan retur parsial** beralasan, audit, pembatasan kuantitas/nilai, pembalikan lot untuk produk layak jual, serta pilihan barang tidak layak tanpa restock. Keputusan finansial refund tetap dilakukan operator melalui metode yang dicatat; modul belum terhubung ke payment gateway atau pencatatan kas/bank.
2. **Waste dan hitung fisik produk jadi kini tersedia** melalui approval berjenjang dan jurnal mutasi. Selisih hitung positif dibuat menjadi lot koreksi terpisah memakai HPP dan tanggal kedaluwarsa dari lot acuan; verifikasi asal barang dan tanggal harus dilakukan saat persetujuan.
3. Pesanan/deposit/pemenuhan pelanggan, subresep/produk antara, faktur/uang muka pemasok terpisah, dan laporan laba/periode lebih luas belum masuk implementasi.
4. Jangan terbitkan seed demo lama. Buat schema demo publik baru dari data fixture netral, nonaktifkan akun developer, cabut sesi, lalu latih restore/reset. Beri tahu pengunjung bahwa semua data demo bersama dan dapat direset.
5. Belum ada akses VPS: DNS, TLS/renewal, sintaks OLS, sanitasi proxy/client-IP, firewall, permission Ubuntu, service/timer systemd, kuota MariaDB, backup/restore aktual, load test, dan UAT lintas peran belum diverifikasi.
6. Migrasi DDL tidak transaksional untuk rollback. Latih backup, migrasi, dan restore pada clone. `MIGRATION_ACK_BACKUP=yes` hanya pengakuan operator, bukan bukti backup.
7. Browser smoke untuk release baru, timer reset, backup off-site, pemulihan main, dan validasi lengkap security-audit belum dijalankan.

## Runbook gerbang VPS
1. Verifikasi versi Ubuntu, Node LTS terpatch sesuai `engines`, MariaDB, OpenLiteSpeed dan lokasi binary.
2. Buat user layanan terpisah (`solti-main`, `solti-demo`), schema dan kredensial runtime terpisah; migrator/backup user berbeda dengan hak minimum. Jangan buka phpMyAdmin ke internet.
3. Rilis immutable di luar document root. Document root hanya `.../main/public` dan `.../demo/public`; backend, migrasi, env di lokasi privat. Jalankan preflight sebelum `npm ci --omit=dev` hanya di area privat.
4. Env privat, HTTPS origin tepat, backend bind `127.0.0.1`, cookie host-only, proxy harus menimpa header forwarding dari klien. Uji sintaks OLS, log, dan alamat IP client dari koneksi luar.
5. Latih backup main dan restore clone; buat baseline demo netral dan uji reset tanpa menyentuh main. Aktifkan timer setelah memeriksa permission/log dan mensimulasikan kegagalan.
6. UAT HTTPS, login/logout/rotasi password, CSRF, role, transaksi/rekap, ekspor, iPad, backup/restore, reset demo; minta persetujuan owner, kasir, produksi, gudang, pembelian sebelum DNS publik.

## Artefak
Bukti baseline/modifikasi/rollback: `docs/artifacts/pre-production/VERIFICATION.txt`; salinan file, diff dan skrip rollback ada di folder yang sama. Simulasi rollback PowerShell mengembalikan **salinan uji saja** ke hash baseline `4c93026665609f392d592b52c1674b1628135f4f41ffaa078d59516d18d6b9af`; source aktif tetap berubah. Eksekusi `ROLLBACK.sh` via bash belum dapat diuji lokal (WSL distro tidak tersedia); validasi saat di Ubuntu masih diperlukan.
