# Identitas dan lokalisasi aplikasi

Keputusan pengguna: nama resmi **SOLTI MANAGEMENT SYSTEM**.

| Pengaturan | Nilai |
|---|---|
| Nama aplikasi | SOLTI MANAGEMENT SYSTEM |
| Bahasa default | Bahasa Indonesia |
| Locale | id-ID |
| Mata uang | Rupiah |
| Kode mata uang | IDR |
| Simbol | Rp |
| Contoh uang bulat | Rp250.000 |
| Contoh uang desimal | Rp2.281,85 |
| Format tanggal tampilan | DD/MM/YYYY |
| Zona waktu default | Asia/Jakarta (WIB) |

Nama resmi tetap menggunakan ejaan yang ditetapkan pengguna. Label, petunjuk,
pesan kesalahan, notifikasi, laporan, dan hasil cetak menggunakan Bahasa Indonesia.
Istilah antarmuka seperti Draft/Owner/Stock pada wireframe diterjemahkan menjadi
Draf/Pemilik/Stok dalam implementasi. Identifier kode/API tidak perlu diterjemahkan.

Uang ditampilkan mengikuti locale Indonesia. Kuantitas dan biaya satuan kecil tetap
memiliki desimal yang memadai; pembulatan tampilan bukan pembulatan nilai bisnis.
Input memakai aturan lokal yang jelas dan parser desimal; Rp dan titik ribuan tidak
disimpan dalam kolom numerik. API menggunakan string desimal kanonis seperti `2281.85`.
Perbedaan separator input/impor harus terlihat dalam preview dan tidak boleh ditebak.

Ini merupakan keputusan spesifikasi; belum merupakan konfigurasi aplikasi berjalan.
