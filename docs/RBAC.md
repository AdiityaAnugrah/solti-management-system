# SOLTI MANAGEMENT SYSTEM — RBAC dan hierarki

Status: diimplementasikan pada versi lokal. Dokumen ini menggantikan pembagian empat
role statis pada rancangan awal. Kebutuhan modul operasional lain tetap mengikuti roadmap.

## Akun Developer awal

Username **aditya**, nama Aditya, role **dev / Developer**, tingkat **100**.
Kata sandi dibuat sesuai nilai yang diberikan pengguna, disimpan sebagai hash scrypt
bersalt. Nilai plaintext tidak dimasukkan ke source, migrasi SQL, dokumentasi atau seed.
Provisioning menggunakan CLI stdin satu kali; tidak ada endpoint HTTP bootstrap Dev.
Mengulang provisioning tidak menimpa akun atau kata sandi yang berbeda.

Login lokal: http://127.0.0.1:5173/ → Masuk → username atau email.
Pengelolaan: **Pengaturan → Tim & akses → Akun pengguna / Role & matriks izin**.

## Role bawaan

| Kode | Nama | Tingkat | Arah akses bawaan |
|---|---|---:|---|
| dev | Developer | 100 | Seluruh izin, pengelolaan teknis/akun/role |
| owner | Pemilik | 90 | Kendali bisnis, HPP, tim dan role di bawahnya |
| admin | Admin | 80 | Operasional, HPP dan akun bawahan; tanpa mengubah role |
| manager | Manajer | 70 | Koordinasi stok/resep/produksi; tanpa HPP secara bawaan |
| finance | Keuangan | 60 | Tagihan/pembayaran/penjualan; tanpa HPP secara bawaan |
| production | Staf produksi | 40 | Komposisi, stok, produksi; tanpa harga/HPP |
| purchasing | Staf pembelian | 40 | Harga beli bahan dan pengadaan; tanpa HPP produk |
| warehouse | Staf gudang | 40 | Stok, penerimaan dan pengajuan koreksi |
| cashier | Kasir | 40 | Penjualan dan pesanan/pembayaran pelanggan |
| viewer | Pengamat | 10 | Ringkasan dan stok baca saja |

Katalog berisi **34 permission**. Izin modul yang belum diimplementasikan diberi
penanda Tahap berikutnya; pemberian izin tersebut tidak mengaktifkan transaksi palsu.

## Rank berbeda dari permission

- Rank menentukan batas pengelolaan akun dan role; bukan pewarisan seluruh izin.
- Non-Developer hanya boleh mengelola target dengan rank lebih rendah secara ketat.
- Non-Developer tidak boleh memberikan role/izin yang melampaui izin dirinya, meski
  rank role tujuan rendah. Pemeriksaan berlaku saat membuat dan mengubah akun/role.
- Developer dapat membuat role khusus rank 1–99 dan mengatur izin role bawaan di bawahnya.
- Role dev bersifat sistem, rank 100 dan seluruh aksesnya dilindungi dari perubahan.
- Role bawaan mempertahankan kode/rank. Nama dan izinnya dapat dikelola oleh tingkat
  yang berwenang. Role khusus dapat diarsipkan jika tidak digunakan akun aktif.
- Pengguna tidak mengubah role/status akun sendiri melalui pengelolaan tim.
- Setidaknya satu Developer aktif dipertahankan. Akun setingkat/atasan dilindungi
  dari pengelola non-Developer; sesama staf rank 40 tidak saling mengelola.

Contoh: role custom rank 99 dengan hanya dashboard.read tetap mendapat 403 pada
API pengguna, role, HPP, bahan, dan audit. Angka besar bukan hak akses otomatis.

## Matriks izin

Tabel app_roles, app_permissions dan app_role_permissions menjadi sumber izin.
Role khusus memiliki kode unik, nama, rank, deskripsi, daftar izin dan versi edit.
Frontend memperoleh dependency izin dari backend: memilih izin otomatis menambahkan
prasyarat; melepas prasyarat melepas izin dependen. Server memvalidasi lagi semuanya.

Contoh: recipes.publish membutuhkan recipes.write; recipes.write membutuhkan
recipes.read dan costing.read. costing.read membutuhkan akses komposisi dan harga bahan.
items.write membutuhkan items.read, items.price dan stock.read karena form mencakup stok awal.

## Enforcement

- Semua route bisnis terdaftar dalam peta izin; endpoint baru yang tidak terdaftar
  ditolak secara default. Guard dijalankan sebelum handler, bukan hanya menyembunyikan menu.
- Respons komposisi tanpa costing.read tidak memuat perhitungan atau harga.
- Harga bahan hanya dikirim jika items.price; saldo tidak dikirim tanpa stock.read.
- Audit hanya dikirim dengan audit.read. Form/tombol/menu mengikuti permission yang sama.
- Izin dan rank dimuat ulang dari database pada setiap permintaan bersesi.
- Perubahan role, status atau password akun mencabut sesi target. Perubahan izin role
  mencabut sesi seluruh akun pemakai role. Login baru membaca matriks terbaru.
- Login username/email didukung. Username baru unik dan dinormalisasi huruf kecil;
  email opsional. Akun lama tetap dapat memakai email dan mendapat username legacy_N.
- Kata sandi, hash dan token tidak dikirim pada daftar akun atau audit.
- Perubahan tata kelola memakai transaksi, pemeriksaan ulang izin actor, idempotency,
  optimistic version untuk role dan jejak audit. Foreign key menjamin role akun sah.

## Pengujian

- Tes domain RBAC: rank, izin eksplisit, wildcard, subset grant, dependency tanpa siklus,
  dan kelengkapan kebijakan route.
- Integrasi DB fixture: bootstrap/login, 10 role, role khusus, pemberian role, larangan
  eskalasi, perlindungan dev/self, revokasi sesi, nonaktif/reset password, arsip dan audit.
- Browser fixture: login username Developer, membuat Pemilik, membuat role khusus
  tingkat 35 dan menugaskannya, menyembunyikan menu/tombol, API langsung tetap 403.
- DB tes terpisah dibersihkan; DB usaha hanya menerima akun Developer yang diminta.

MFA, reset password mandiri via email, dan sinkronisasi direktori eksternal belum termasuk
implementasi ini. Belanja, produksi dan penjualan siap stok kini aktif; lihat OPERATIONS.md dan SALES.md. Izin sales.reverse saat ini untuk pembukaan ulang scope beralasan, bukan reversal dokumen posted.
