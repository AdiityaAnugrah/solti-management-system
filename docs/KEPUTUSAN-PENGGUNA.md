# SOLTI MANAGEMENT SYSTEM — keputusan pengguna

Dokumen ini mencatat jawaban pengguna pada sesi perencanaan. Jika bertentangan dengan
contoh/asumsi dokumen awal, keputusan eksplisit dalam dokumen ini menjadi acuan.
Status: keputusan dan kebutuhan implementasi, bukan fitur yang sudah berjalan.

Status implementasi K02 (15 Desember 2026): fondasi pesanan pelanggan sudah tersedia
di database dan antarmuka lokal, meliputi pelanggan, snapshot item/harga, jadwal,
ledger pembayaran/refund, status pemenuhan, audit, dan pengaitan penyerahan ke satu
penjualan. Daftar pengingat in-app untuk pesanan terlambat/hari ini/7 hari ke depan dan
cetak ringkasan pesanan juga tersedia. Integrasi batch produksi per pesanan masih menjadi
pekerjaan lanjutan; kebutuhan pada K02 tetap menjadi target, bukan klaim bahwa semua butir
telah selesai.

Pembaruan terbaru: pengguna meminta akun Developer awal dengan username aditya,
pengelolaan role/akun oleh Developer, RBAC berbasis permission dan hierarki tingkat.
Keputusan ini menggantikan batas empat role awal dan dijabarkan dalam RBAC.md.
Kata sandi tidak dicantumkan dalam dokumen keputusan.

## Identitas

Nama resmi SOLTI MANAGEMENT SYSTEM. Bahasa default Bahasa Indonesia (id-ID),
mata uang Rupiah (IDR/Rp), zona waktu default Asia/Jakarta. Rincian format mengikuti
IDENTITAS-DAN-LOKALISASI.md.

## Jawaban yang disetujui

| No. | Keputusan |
|---|---|
| 1 | Usaha bakery dan minuman/kafe |
| 2 | Satu lokasi: dapur produksi dan penjualan di tempat yang sama |
| 3 | Pengguna: pemilik, admin, staf produksi, staf pembelian |
| 4 | HPP, rincian biaya, keuntungan hanya untuk pemilik dan admin |
| 5 | Dua cara pencatatan penjualan: per transaksi dan rekap harian; tidak boleh ganda |
| 6 | Produksi untuk stok harian dan pesanan khusus |
| 7 | Spreadsheet hanya referensi struktur/perhitungan; data usaha diisi dari awal |
| 8 | Harga toko dahulu; struktur mendukung harga khusus di kemudian hari |
| 9 | Pajak dan biaya layanan disiapkan tetapi belum diaktifkan |
| 10 | Saldo awal berdasarkan penghitungan stok fisik |
| 11 | Pemantauan kedaluwarsa diaktifkan per barang |
| 12 | Pesanan khusus: pelanggan/kontak, produk, qty, jadwal ambil/kirim, catatan, uang muka/pelunasan, pengingat dan cetak ringkasan |
| 13 | Pemilik/admin menyetujui koreksi stok, barang rusak/terbuang dan pembatalan transaksi terkonfirmasi; staf mengajukan dengan alasan |
| 14 | Tagihan supplier: belum dibayar, sebagian, lunas, jatuh tempo dan riwayat pembayaran |
| 15 | Pemakaian bahan terisi dari resep; staf dapat mencatat aktual dengan alasan perubahan |
| 16 | VPS Contabo dikelola melalui SSH; penggunaan panel belum dikonfirmasi |
| 17 | Sistem operasi Ubuntu; nomor rilis belum dikonfirmasi |
| 18 | RAM VPS 8 GB |
| 19 | Domain khusus untuk aplikasi; nama domain belum diberikan |

Contabo adalah penyedia VPS, bukan bukti panel tertentu. Tidak menganggap SSH sebagai
bukti bahwa tidak ada panel. CPU, kapasitas disk, versi Ubuntu/database/OpenLiteSpeed,
layanan lain di VPS, backup storage dan domain akan diperiksa saat persiapan deployment.
RAM 8 GB bukan hasil pengukuran kapasitas aplikasi; performance test tetap diperlukan.

## Konsekuensi terhadap rancangan

### K01 — penjualan transaksi dan rekap tanpa pencatatan ganda

- Kedua mode tersedia, tetapi setiap pencatatan mempunyai business_date, kanal,
  scope rekap, sumber dan status. Cut-off hari memakai zona bisnis.
- Layar rekap memperlihatkan transaksi yang sudah diposting, penjualan tambahan
  yang belum tercatat, serta total hari tersebut. Input rekap default adalah tambahan
  yang belum tercatat, bukan menambahkan ulang total seluruh penjualan harian.
- Jika pengguna memasukkan total hari, sistem menghitung selisih terhadap transaksi
  yang sudah tercatat dalam scope yang sama, dengan preview qty dan nilai.
- Selisih negatif/konflik tidak dibuat menjadi penjualan negatif otomatis;
  pengguna perlu rekonsiliasi/koreksi tertaut dan persetujuan yang sesuai.
- Lock periode/scope saat posting rekap; transaksi terlambat setelah penutupan perlu
  pembukaan ulang terkontrol agar tidak menggandakan angka. Idempotency tetap wajib.
- Bakery siap jual memakai stok produk jadi. Minuman dibuat saat dipesan memakai
  issue resep dengan snapshot bahan/biaya. Jenis prepared-to-stock/made-to-order
  ditentukan per produk, bukan ditebak dari kategori.
- Uang muka pesanan dan pelunasan bukan penjualan baru yang menambah qty lagi.
- Penerimaan: satu penjualan langsung 2 pcs + tambahan rekap 3 pcs menghasilkan
  total 5 pcs. Input total hari 5 pcs setelah transaksi 2 pcs hanya menambah 3 pcs.
  Ulang request tidak mengubah total; late transaction pada periode tertutup ditolak
  sampai rekonsiliasi. Produk ready-stock tidak memotong bahan mentah kembali.

### K02 — pesanan khusus dan pembayaran pelanggan

- Tambahkan customers, customer_orders, customer_order_lines, order_payments,
  fulfillment_links dan order_reminders. Jangan menyimpan seluruhnya dalam notes penjualan.
- Pesanan mencatat nomor unik, nama/kontak, tanggal/jam ambil atau kirim, item,
  kuantitas, harga disepakati, catatan, pembayaran dan status pemenuhan.
- Status pekerjaan dan pembayaran dipisahkan. Pesanan: draf, dikonfirmasi,
  dijadwalkan, diproduksi, siap, diserahkan, dibatalkan. Pembayaran: belum dibayar,
  sebagian, lunas; diturunkan dari ledger pembayaran/refund.
- Pesanan terhubung ke rencana/batch produksi dan penyerahan/penjualan. Penyerahan
  hanya memposting produk keluar satu kali. Pencatatan uang muka/pelunasan tidak
  mengurangi stok atau menambah penjualan produk untuk kedua kalinya.
- Pengingat awal berupa in-app dan daftar jatuh tempo; WhatsApp/SMS otomatis tidak
  diasumsikan sudah diminta. Cetak ringkasan tersedia dari browser.
- Pembatalan sesudah produksi/pembayaran memerlukan alur persetujuan dan pencatatan
  refund/disposisi produk yang nyata; tidak mengembalikan stok secara membabi buta.
- Penerimaan: order Rp500.000, uang muka Rp200.000, pelunasan Rp300.000 → sisa nol,
  dua payment events, satu pemenuhan penjualan. Pengingat memakai jadwal order yang aktif.

### K03 — tagihan supplier dan pembayaran terpisah dari penerimaan

- Tambahkan supplier_bills, supplier_bill_lines, supplier_payments dan payment_allocations.
  Bill bisa mengacu PO/receipt; qty diterima dan nilai dibayar tidak disamakan.
- Tagihan mencatat nomor supplier, tanggal, total, jatuh tempo, status dan riwayat.
- Pembayaran menyimpan tanggal, nominal, metode/referensi, pencatat dan lampiran opsional.
- Status belum dibayar/sebagian/lunas dihitung dari total tagihan dikurangi pembayaran
  valid, kredit dan refund yang tertaut; nominal tidak diedit dengan toggle status manual.
- Penerimaan menambah stok sekali, pembayaran tidak mengubah stok. Overpayment,
  pembatalan dan perubahan tagihan yang telah dibayar memerlukan tindakan eksplisit.
- Staf pembelian hanya melihat nilai pembelian yang diperlukan untuk tugasnya;
  tidak memperoleh HPP produk, profit, atau seluruh cost breakdown.
- Penerimaan: tagihan Rp1.000.000 dibayar Rp400.000 → sisa Rp600.000, status sebagian.
  Dibayar Rp600.000 → lunas. Ulang request pembayaran tidak menghasilkan pembayaran ganda.

### K04 — aturan stok, persetujuan dan pemakaian aktual

- Setiap item memiliki expiry_tracking yang dipilih eksplisit. Barang aktif pemantauan
  wajib memiliki kedaluwarsa pada lot; barang lain tidak dipaksa mengisi tanggal palsu.
- Saldo awal adalah dokumen hasil opname fisik bertanggal, bukan impor status teks.
- Pembatalan posted, koreksi stok, dan waste memerlukan permintaan beralasan dan
  approval pemilik/admin. Pengajuan staf belum mengubah saldo posted.
- Barang tidak layak pakai dapat diblokir/karantina segera sambil menunggu persetujuan
  write-off, sehingga tidak dijual hanya karena proses approval belum selesai.
- Produksi memakai default rencana resep; perubahan aktual wajib alasan dan dicatat
  per baris. Server memeriksa stok lagi saat issue/post, bukan mempercayai preview.
- Penerimaan: staf mengajukan waste 5 pcs → saldo posted belum berkurang, 5 pcs dapat
  dikarantina; setelah approval saldo/value berubah tepat sekali dan audit tersimpan.
  Edit aktual tanpa alasan ditolak. Expiry hanya diwajibkan untuk item yang mengaktifkannya.

## Startup dan deployment

- Database operasional mulai kosong; tidak mengimpor 157 bahan, resep, harga atau saldo sumber.
- Fixtures sumber hanya untuk automated tests/demo terpisah yang diberi label jelas.
- Harga toko adalah default aktif; profil kanal lain tidak diaktifkan diam-diam.
- Pajak dan service charge default disabled dengan indikator belum dikonfigurasi;
  tidak mengklaim bisnis memiliki tarif pajak 0%.
- Domain khusus mengarah ke virtual host OpenLiteSpeed. Document root hanya frontend/dist;
  /api/ menuju backend lokal. Database, dokumen dan source berada di luar document root.
- Tidak ada koneksi/deployment VPS atau perubahan DNS yang dilakukan pada sesi keputusan ini.

## Urutan berikutnya

Mulai lokal: fondasi Node/React, migrasi fisik dan kontrak API sesuai keputusan, lalu
tes uang dan otorisasi sebelum fitur. Empat tambahan K01–K04 wajib masuk acceptance
coverage bersama R01–R28, A01–A18 dan T01–T40; belum dianggap terimplementasi.
