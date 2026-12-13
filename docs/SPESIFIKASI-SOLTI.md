# SOLTI MANAGEMENT SYSTEM — spesifikasi sebelum implementasi

Tanggal audit: 12 Desember 2026. Status: rancangan untuk implementasi, bukan laporan fitur selesai.

Keputusan lanjutan pengguna tercatat di **KEPUTUSAN-PENGGUNA.md** dan mengesampingkan
asumsi/contoh awal. Termasuk startup data kosong, dua mode penjualan, pesanan khusus,
tagihan supplier, approval dan domain khusus. K01–K04 menjadi tambahan acceptance wajib.

## 1. Tujuan dan keputusan teknologi

SOLTI MANAGEMENT SYSTEM membantu menghitung biaya dan menentukan harga, kemudian menghubungkan belanja,
persediaan, produksi, dan penjualan sederhana tanpa mengubah aplikasi menjadi ERP besar.
Semua kebutuhan R01–R28 dan A01–A18 di bawah wajib tercakup sebelum rilis operasional.
Urutan pengerjaan boleh bertahap; tahap tidak menghapus kebutuhan.

- Frontend: React, TypeScript, Vite; CSS terstruktur, komponen ringan dan aksesibel.
- Backend: Node.js versi LTS yang masih didukung saat pemasangan, Fastify, TypeScript.
- Database: satu MySQL/MariaDB, InnoDB, utf8mb4; pilih versi server aktual sebelum migrasi.
- Akses database: mysql2 dengan prepared statements, connection pool terbatas, migrasi SQL bernomor.
- Angka bisnis: decimal.js di perhitungan backend; DECIMAL di database; nilai desimal dikirim sebagai string.
- Pengelolaan database: phpMyAdmin yang sudah tersedia, bukan mesin database tersendiri.
- Deployment: OpenLiteSpeed melayani frontend/dist; /api/ diproxy ke 127.0.0.1:3001.
- Backend mempertahankan prefix /api; uji proxy tidak menghilangkan atau menggandakan prefix.
- systemd menjalankan satu proses backend; database dan port backend tidak dibuka publik.
- Tanpa SSR, microservices, Redis, queue server, atau container sebagai prasyarat awal.
- Produksi tidak menjalankan Vite development/preview server.
- Satu bisnis, satu outlet operasional pada rilis awal; lokasi rak/fridge/freezer tetap didukung.
- Nama resmi aplikasi: **SOLTI MANAGEMENT SYSTEM**; dipakai pada login, navigasi utama,
  judul browser, laporan, dan hasil cetak.
- Bahasa default: **Bahasa Indonesia**, locale **id-ID**; menu, form, validasi, notifikasi,
  bantuan, laporan, dan cetakan menggunakan Bahasa Indonesia.
- Mata uang default: **Rupiah (IDR)**, simbol **Rp**; contoh **Rp250.000** dan
  **Rp2.281,85**. Pemisah ribuan titik dan desimal koma; input Indonesia dinormalisasi
  secara eksplisit, tidak memakai parseFloat langsung. Nilai API/database tetap desimal
  kanonis (contoh string `2281.85`), tanpa simbol Rp atau pemisah ribuan.
- Tanggal tampilan: **DD/MM/YYYY**; zona waktu bisnis default **Asia/Jakarta (WIB)**.
- Format tampilan tidak mengurangi presisi perhitungan, terutama biaya per gram/ml.

Struktur target:

```text
solti/
  backend/src/{modules,domain,db,plugins}/
  frontend/src/{features,components,lib,styles}/
  database/{migrations,seeds}/
  docs/
  tests/{unit,integration,e2e}/
  deploy/openlitespeed/
```

Scaffold PHP dan schema.sql yang sudah ada berasal dari percobaan awal sebelum keputusan
stack. Belum menjadi aplikasi operasional dan bukan schema final. Jangan menjalankannya
sebagai migrasi produksi. Penyesuaian/arsipnya dikerjakan setelah spesifikasi ini menjadi
acuan implementasi; audit ini tidak mengganti atau menghapus scaffold tersebut.

## 2. Bukti pemeriksaan referensi

Sumber: https://docs.google.com/spreadsheets/d/1rwG5Ie2OobnCJXhsPJ1uE0t1M4GMgdgcpHTzBslDfZ8/edit

Metadata dan semua rentang grid delapan tab dibaca kembali. Snapshot nilai ada di
reference-snapshot.json; formula, catatan, dan validasi rentang kunci di reference-formulas.json.
Nilai numerik efektif untuk audit kalkulasi tersimpan di reference-calculation.json.
Snapshot bukan sinkronisasi otomatis. Tutorial hanya diperiksa sebagai tautan dalam sel;
isi video belum ditinjau dan tidak dipakai sebagai bukti kelengkapan fitur.

| Tab | Hasil audit | Implikasi |
|---|---|---|
| TUTORIAL VIDEO | Tautan tutorial di C4 | Bantuan dan panduan kontekstual |
| FIXED & BULK VARIABLE COSTS | Sewa/gaji, pembagi 12, total Rp9.800.000; perlengkapan bulk | Periode biaya dan alokasi produk harus dipisah |
| INGREDIENT LIST | 157 baris bernama; satuan gram/ml/each/unit/pack | Barang bahan, kemasan, minuman, olahan; impor dengan validasi |
| Sheet29 | Tidak mengembalikan nilai sel | Tidak diasumsikan mempunyai fitur tersembunyi |
| Sheet30 | Tidak mengembalikan nilai sel | Tidak diasumsikan mempunyai fitur tersembunyi |
| HPP BAHAN BAKU SALTBREAD | Tidak mengembalikan nilai sel | Halaman HPP dirancang dari tab resep yang terisi |
| Solti OG recipe 178 | 14 baris komponen, hasil 178; biaya per resep/porsi/order | Acuan uji kalkulasi |
| Copy of Solti OG recipe 178 | Template tanpa baris komponen terisi | Duplikasi dan template, bukan produk duplikat aktif |

Jumlah 157 berarti baris bernama, bukan 157 SKU unik yang sudah dibersihkan.
Baris formula/checkbox kosong tidak menjadi barang baru.

### Masalah sumber yang harus ditangani, bukan disalin mentah

1. C13 bernama Desired Profit Margin, tetapi L11 = L9 × C13: ini markup.
2. L12 = SUM(L9:L11) menjumlahkan biaya + diskon + profit: diskon menaikkan harga.
3. C14 berisi teks catatan, bukan tarif angka; pajak dan harga akhir menjadi #VALUE!.
4. Tanggal review kosong menghasilkan tanggal 1900 dan hari tersisa negatif.
5. Catatan biaya tetap menyebut biaya bulanan/produk, tetapi nilai besar dibagi 12.
   Jangan menyimpulkan 12 adalah target produksi; periode dan target harus dikonfirmasi terpisah.
6. Air es terlihat Rp0/ml, tetapi Rp5.000 ÷ 19.000 ml tidak nol. Jangan menghitung dari tampilan bulat.
7. Garam 8 gram/Rp3.870 dan Butter mix 15.000 gram/Rp110.000 perlu konfirmasi,
   bukan dikoreksi otomatis. Kategori Birthday Cakes untuk salt bread juga perlu review.
8. Ada Mochi dan Mochi dengan spasi pada baris 45/106, berbeda isi/harga.
   Garam/Salt, single shot/Single short, dan nama hampir sama memerlukan pemetaan manual.
9. Baris bahan olahan/produk seperti milk base, syrup, saltbread dan isian dapat berupa
   pembelian atau hasil resep internal. Jenis barang wajib dinyatakan, tidak ditebak dari nama.
10. Baker mix butter muncul dua kali dalam resep (300 + 810 gram).
    Pertahankan tujuan tahap bila berbeda; kebutuhan stok harus mengagregasi 1.110 gram.
11. Harga nol pada Bread puding/Salt bread chips berarti perlu review, bukan otomatis gratis.
12. Kolom STOCK sumber berisi status teks, bukan kuantitas inventori aktual.
13. Baris extra 10% tidak memiliki dasar hitung yang jelas; simpan sebagai catatan perlu review,
    jangan menetapkan pajak, waste, atau overhead 10% secara otomatis.
14. Template menyisakan formula lookup yang mengunci I7 untuk beberapa baris bulk kosong.
    Backend memakai relasi ID dan rumus domain, bukan menyalin referensi sel tersebut.
15. Locale en_US dan zona Europe/London sumber tidak boleh menentukan parsing rupiah
    dan tanggal bisnis Indonesia secara diam-diam.

## 3. Matriks fitur referensi → kebutuhan wajib

ID ini menjadi acuan task, desain API, dan pengujian. Semuanya masih berstatus direncanakan.

| ID | Kebutuhan yang dipertahankan | Asal sumber | Kriteria penerimaan |
|---|---|---|---|
| R01 | Biaya tetap dengan kategori: sewa, gaji, asuransi, penyusutan, lisensi, perawatan, kategori kustom | Fixed B5:D16 + dropdown | Nilai, periode, mulai berlaku, normalisasi bulanan terlihat |
| R02 | Alokasi overhead berdasar target produk bulanan terpisah dari periode | Fixed F6 dan catatan B16 | Target nol ditolak; dasar alokasi dijelaskan |
| R03 | Perlengkapan bulk: piping bag, baking sheet, napkin, paper towel, gloves, packaging | Fixed H5:K12 | Harga kemasan/isi menghasilkan biaya per satuan |
| R04 | Master item: nama, lokasi, kategori, isi kemasan, satuan, harga, biaya satuan | Ingredients B10:H778 | CRUD + arsip; item terpakai tidak dihapus keras |
| R05 | Kategori dan lokasi yang dapat dikelola | Ingredients dropdown B/C | Bakery/freezer/fridge/shelf dan kategori kustom |
| R06 | Satuan beli/pakai dan konversi | Ingredients F + Recipe E/F | gram/kg, ml/liter, each/unit/pcs; pack perlu isi spesifik |
| R07 | Jadwal review mingguan, dua mingguan, bulanan, tiga bulanan, semesteran | Ingredients K2:N7 dan I | Tanggal terakhir/berikutnya/sisa hari; kosong tetap kosong |
| R08 | Status ketersediaan sumber dan status stok numerik baru | Ingredients J | Status asal dipertahankan sebagai catatan; tidak menciptakan kuantitas |
| R09 | Daftar belanja per minggu/periode dan jumlah kemasan | Ingredients K/L | Checklist kebutuhan, jumlah, filter kategori/lokasi |
| R10 | Perkiraan belanja per item dan total | Ingredients M | Harga × jumlah kemasan; bukan jumlah gram langsung |
| R11 | Penanda sudah didapat dan riwayat daftar belanja | Ingredients N | Checklist terpisah dari penerimaan stok; kaitkan ke dokumen penerimaan |
| R12 | Metadata resep: nama, SKU unik, kategori, subkategori, tanggal perubahan, catatan | Recipe B3:C16 | Cari, filter, duplikasi; SKU baru saat menggandakan |
| R13 | Hasil per batch dan isi produk per order | Recipe C10/C11 | Biaya batch, produk, dan order konsisten |
| R14 | Baris bahan dinamis dan lookup harga | Recipe B18:I43 | Pilih ID, lihat satuan/isi/harga/biaya, tambah baris tanpa batas 25 |
| R15 | Tenaga kerja per aktivitas/role, tarif per jam, jam dan menit | Recipe K18:O43 | Tarif × (jam + menit/60), rincian dan total |
| R16 | Pengemasan dan pengiriman per item/aktivitas | Recipe Q18:T43 | Qty × harga satuan; dasar per batch/produk/order eksplisit |
| R17 | Operasional per item: listrik, air, perlengkapan dan overhead | Recipe V18:Y43 | Qty × biaya, tanpa menghitung overhead dua kali |
| R18 | Rincian bahan, tenaga kerja, kemasan/kirim, operasional, total | Recipe K4:N9 | Total per batch/produk/order dapat ditelusuri |
| R19 | Target keuntungan | Recipe C13/L11 | Markup dan margin dipisah label serta rumus |
| R20 | Diskon | Recipe C12/L10 | Mengurangi harga jual; laba sesudah diskon terlihat |
| R21 | Tarif pajak dan harga sebelum/sesudah pajak | Recipe C14/L12:L14 | Angka terpisah dari catatan; default belum ditetapkan |
| R22 | Profit, harga resep, harga produk, harga order | Recipe F8:H13 | Nilai tampil dengan penjelasan basis dan pembulatan |
| R23 | Grafik gross cost dan total cost breakdown | Recipe O2/V2 | Diagram dan tabel aksesibel; data dari kalkulasi yang sama |
| R24 | Template dan duplikasi resep | Copy of recipe | Salin komposisi/setting, tidak menyalin stok/transaksi |
| R25 | Catatan, langkah resep dan referensi formula | Recipe C16/W2 | Catatan terpisah; catatan susu 2% dipertahankan |
| R26 | Bantuan penggunaan dan contoh pengisian | Tutorial | Panduan Indonesia + contoh, tidak bergantung pada video eksternal |
| R27 | Daftar pilihan awal dari validasi sumber | Semua dropdown | Supplier, kategori, role dan unit dapat ditambah terkontrol |
| R28 | Migrasi bahan, biaya, resep, daftar belanja, jadwal review | Semua tab terisi | Preview + laporan setiap baris; nilai bermasalah dikarantina |

Judul grafik di sumber tidak menyediakan implementasi interaksi; bentuk grafik baru mengikuti
kebutuhan pengguna, bukan janji meniru chart yang belum diperiksa sebagai objek chart.

## 4. Tambahan wajib agar sistem benar-benar membantu

| ID | Tambahan | Perilaku minimal yang harus ada |
|---|---|---|
| A01 | Akun dan hak akses | Owner, admin operasional, produksi, pembelian; pemeriksaan izin di API |
| A02 | Setup bisnis terpandu | Nama bisnis, satuan, target, periode, akun awal; belum diisi ditandai jelas |
| A03 | Supplier dan riwayat harga | Multi penawaran/kemasan per barang; tanggal efektif; dampak ke HPP |
| A04 | Resep turunan/semi-finished | Base, syrup, filling dipakai resep lain; cegah siklus dan konsumsi ganda |
| A05 | Versi resep dan snapshot biaya | Versi terkunci saat produksi; perubahan hari ini tidak mengubah histori |
| A06 | Stok dan jurnal mutasi | Saldo awal, penerimaan, pemakaian, waste, penyesuaian, stok opname |
| A07 | Lot, kedaluwarsa dan lokasi | FEFO, stok habis/menipis/kedaluwarsa; transfer lokasi tercatat |
| A08 | Pembelian dan penerimaan | Draft, pesan, terima sebagian/selesai, batal; harga aktual dan bukti opsional |
| A09 | Rencana dan hasil produksi | Skala batch/target pcs, cek kebutuhan, reservasi, pemakaian aktual, hasil baik/rusak |
| A10 | Persediaan produk jadi | Penerimaan hasil produksi, expired/rusak, konsumsi penjualan, jurnal sendiri |
| A11 | Penjualan sederhana dan retur | Qty, harga, diskon, pajak, biaya kanal, snapshot HPP; bukan integrasi POS |
| A12 | Simulasi harga dan titik impas | Markup/margin, harga manual, pembulatan, fee kanal; batas profit dan asumsi BEP |
| A13 | Dashboard dan laporan | HPP, harga, margin, perubahan biaya, pembelian, mutasi, produksi, laba kotor |
| A14 | Impor/ekspor | CSV/XLSX dengan preview, validasi, duplikat, laporan error; PDF lewat cetak browser |
| A15 | Audit dan koreksi | Siapa/kapan/sebelum/sesudah, alasan koreksi; reversal bukan hapus transaksi posted |
| A16 | Keandalan transaksi | Atomic commit, lock, idempotency, versi edit, cegah stok minus dan submit ganda |
| A17 | Backup dan pemulihan | Backup DB terjadwal, retensi, salinan luar VPS, uji restore dan rollback deploy |
| A18 | UX dan kualitas operasional | Mobile, aksesibilitas, pencarian/pagination, draft, pesan error jelas, pengujian |

Penambahan bukan berarti semua detail terlihat di layar pertama. Pengaturan lot dan
nilai biaya dibuka sesuai tugas/role; aturan integritas tetap berlaku di backend.

## 5. Alur penggunaan dan navigasi

Menu utama tujuh: Ringkasan, Bahan & stok, Resep & harga, Belanja,
Produksi, Penjualan, Laporan. Pesanan khusus menjadi bagian Produksi/Pesanan; Pengaturan
dan Bantuan di bagian terpisah. Owner dapat membuka seluruhnya; role lain hanya tugasnya.

1. Setup: buat owner, isi profil, pilih satuan, isi biaya/target atau tandai belum lengkap.
2. Bahan: masukkan harga dan isi kemasan; stok awal dicatat dengan tanggal dan lot.
3. Resep: nama + hasil + bahan cukup untuk menyimpan draft. Detail tenaga kerja,
   kemasan, overhead, waste, pricing dibuka bertahap. Status HPP belum lengkap harus terlihat.
4. HPP: ringkasan langsung menunjukkan bahan, biaya tambahan, HPP dan laba;
   tombol Lihat rincian membuka rumus dan asal harga.
5. Rencana: pilih produk, target pcs atau batch, tanggal; kebutuhan digabungkan lintas resep.
6. Belanja: dari kekurangan stok yang belum direservasi + safety stock, sarankan kemasan bulat.
   Barang datang sebagian juga dapat diterima; mencentang belanja tidak otomatis mengubah stok.
7. Produksi: konfirmasi mulai, reservasi lot tersedia; selesai mencatat pemakaian aktual,
   hasil baik/rusak, biaya aktual dan stok produk jadi.
8. Penjualan: catat sederhana atau impor; stok produk berkurang, laporan memakai HPP snapshot.
9. Review: peringatan harga lama, stok menipis, lot akan expired, margin di bawah target.

Wajib ada empty/loading/error/success state, label unit pada angka, tombol aksi jelas,
konfirmasi posting, cegah klik berulang, filter yang bertahan, draft tersimpan di server,
dan peringatan meninggalkan perubahan. Navigasi keyboard, focus dialog, label form,
kontras dan tabel pada HP diuji. Tidak mengandalkan warna saja untuk status.

## 6. Kontrak perhitungan

Backend menjadi sumber hasil resmi; frontend hanya preview. Setiap hasil mengembalikan
calculation_version, price_basis, recipe_version, timestamp, komponen dan warning.
Database menyimpan kuantitas minimal 6 desimal, total uang minimal 6 desimal, unit cost
minimal 12 desimal; rentang maksimum ditetapkan dalam validasi, bukan dibiarkan overflow.
decimal.js memakai presisi minimal 28 digit. Pengiriman JSON tidak mengubah desimal
menjadi Number. Pembulatan half-up di batas dokumen; jangan membulatkan tiap gram.
Tampilan IDR boleh 0 desimal, biaya per gram kecil ditampilkan sampai bermakna.

### 6.1 Satuan, barang dan harga

- Satuan dasar massa gram; volume ml; hitungan pcs atau pack terdefinisi.
- 1 kg = 1.000 gram; 1 liter = 1.000 ml; each/unit dinormalisasi ke pcs setelah preview.
- Gram ke ml tidak otomatis. Diperlukan densitas khusus barang dan tanggal efektif.
- Pack/jar/can/gallon/ounce/pound dari pilihan sumber butuh definisi varian/isi yang jelas;
  bila belum didefinisikan impor meminta pemetaan, bukan menebak ukuran.
- Harga per unit dasar = net acquisition cost kemasan / jumlah unit dasar kemasan.
- Net acquisition cost = harga beli − diskon pembelian + ongkir/biaya masuk yang dialokasikan.
  Pajak masukan yang dapat dipulihkan disimpan terpisah; tidak ditentukan otomatis.
- Simulasi HPP memakai harga acuan bertanggal yang dipilih, default harga beli terbaru disetujui.
- Valuasi persediaan memakai moving weighted average per item/lokasi pada barang layak pakai.
  Pengeluaran lot mengikuti FEFO; FEFO memilih lot fisik, bukan rumus penilaian harga.
- Penerimaan lot expired ditolak. Lot yang menjadi expired dikarantina; kuantitas dan
  nilai tercatat sebagai pemindahan ke stok karantina dengan average cost saat itu.
  Penghapusan barang karantina adalah waste write-off tersendiri, bukan pengurangan ganda.
- Retur/koreksi merujuk nilai transaksi asal dan memerlukan jurnal penyeimbang.

### 6.2 HPP rencana

```text
biaya_bahan = Σ(qty_dasar × unit_cost_acuan)
biaya_tenaga_kerja = Σ(tarif_per_jam × (jam + menit/60))
biaya_lain_batch = biaya_tenaga_kerja + operasi_langsung + perlengkapan_batch
hasil_layak_rencana = hasil_teoretis × (1 − estimasi_gagal/100)
overhead_per_produk = biaya_tetap_bulanan_eligible / target_produk_bulanan
HPP_produksi_per_produk = (biaya_bahan + biaya_lain_batch) / hasil_layak_rencana
                         + overhead_per_produk
biaya_layani_order = HPP_produksi_per_produk × isi_order
                    + kemasan_per_produk × isi_order + kemasan_per_order + kirim_per_order
```

Biaya tetap tahunan dibagi 12, bulanan tetap, biaya rentang periode dibagi jumlah bulan
yang didefinisikan; tanggal efektif dan basis periode disimpan. Target global memakai pcs
produk jadi per bulan; metode per jam hanya jika kelak ditambah secara eksplisit.
Jangan otomatis memasukkan gaji sama ke direct labour dan overhead: komponen mempunyai
cost_source_id, tipe direct/overhead, dan aturan pembagian agar jumlah alokasi tidak melebihi 100%.
Angsuran pokok pinjaman bukan otomatis beban HPP; biaya kas dan biaya costing dipisah.
Biaya nol membutuhkan penanda memang nol + alasan; kosong berarti belum diketahui.
Resep aktif dengan bahan hilang/biaya belum lengkap tidak boleh diberi status HPP lengkap.

Waste hasil mengurangi denominator, bukan sekaligus menaikkan semua bahan.
Susut khusus preparasi bahan boleh ada tetapi ditulis sebagai qty gross yang berbeda,
bukan menerapkan persentase gagal yang sama dua kali. Pada produksi aktual gunakan hasil
baik aktual sebagai denominator; estimasi gagal rencana tidak diterapkan ulang.
Semua hasil gagal (good_qty=0) dicatat sebagai kerugian produksi tanpa pembagian nol.

Subresep mempunyai hasil dan satuan output sendiri (gram/ml/pcs), bukan dipaksa pcs.
Saat costing, biayanya dapat ditelusuri rekursif sampai bahan pembelian. Saat produksi,
jika memakai stok subresep, yang dikurangi adalah stok subresep, bukan bahan hulunya lagi.
Mode produksi langsung dari bahan harus melalui batch subresep yang tertaut. Graf dependensi
tidak boleh bersiklus dan mempunyai batas kedalaman untuk menghindari kalkulasi tak terkendali.

### 6.3 Harga, markup, margin dan diskon

C adalah biaya melayani satu produk/order sesuai basis yang dipilih. m/d/t adalah proporsi.

```text
mode markup: harga_daftar_sebelum_pajak P = C × (1 + m)
mode margin: P = C / (1 − m), dengan 0 ≤ m < 1
harga_setelah_diskon D = P × (1 − d)
pajak_eksklusif = D × t
tagihan = D + pajak_eksklusif
laba_estimasi = D − C − biaya_kanal
margin_aktual = laba_estimasi / D, bila D > 0
```

Diskon diterapkan setelah harga daftar, sebelum pajak. Input diskon mendukung persen
atau nominal (satu jenis per level); jika ada diskon per baris dan order, urutan serta
alokasi per baris harus ditampilkan, tanpa diskon ganda tersembunyi.
Mode harga sudah termasuk pajak menghitung pendapatan bersih = harga bruto/(1+t),
dan pajak = bruto − bersih. Tarif adalah konfigurasi bisnis; spesifikasi ini tidak
menetapkan kewajiban atau tarif pajak. Default status belum dikonfigurasi, bukan angka tebakan.
Biaya kanal = persen × basis yang dinyatakan (net/bruto) + nominal per order.
Target profit default dihitung sebelum diskon/fee; UI menunjukkan target vs hasil aktual.
Simulasi mempertahankan target sesudah diskon/fee disediakan sebagai opsi terpisah,
dengan validasi denominator positif. Jangan memberi label target tercapai bila belum.
Harga manual dan pembulatan ke Rp100/Rp500/Rp1.000 didukung; tampilkan laba setelah pembulatan.
Refund/retur mengembalikan pajak dan fee hanya sesuai nilai aktual yang dicatat.

BEP = biaya tetap bulanan / (pendapatan bersih per produk − biaya variabel per produk).
Overhead tetap tidak dimasukkan lagi ke biaya variabel BEP. Kontribusi ≤ 0 berarti
tidak ada BEP terbatas; multi-produk memerlukan sales mix eksplisit, bukan menjumlahkan
BEP tiap resep. Ini estimasi dengan asumsi, bukan laba bersih akuntansi.

### 6.4 Snapshot dan pembandingan sumber

Resep Salt bread sumber, tanpa biaya tambahan, tanpa diskon/pajak:

- 14 baris termasuk satu qty nol dan dua baris Baker mix butter.
- Biaya bahan tidak dibulatkan: Rp406169.342105263157... .
- Biaya per pcs untuk 178 pcs: Rp2281.850236546422... .
- Markup 177%: harga batch Rp1125089.077631578947... .
- Harga per pcs: Rp6320.725155233589...; tampilan rupiah dibulatkan Rp6.321.
- Angka sumber yang tampil Rp406.169/Rp2.282/Rp1.125.089 cocok setelah pembulatan tampilan.

Uji kompatibilitas ini mengisolasi rumus bahan/markup. Tidak berarti harga dan satuan
sumber telah benar secara bisnis. Hasil pajak error dan perilaku diskon salah tidak direplikasi.
Perubahan harga master hanya mengubah estimasi baru, tidak histori produksi/penjualan.

## 7. Model data yang diperlukan sebelum API/UI dibuat

| Kelompok | Entitas minimum | Integritas utama |
|---|---|---|
| Akses | users, roles, permissions, sessions | Email unik, hash password, revoke sesi |
| Bisnis | business_settings, locations, categories, units, item_unit_conversions | Zone, currency, konversi bertipe |
| Barang | items, item_packages, suppliers, supplier_items, price_history | SKU unik; tipe raw/packaging/consumable/semi_finished/finished |
| Review | review_schedules, review_events, notifications | Jadwal kalender dan last-reviewed nullable |
| Biaya | cost_sources, cost_periods, allocation_rules, labour_rates | Periode efektif, cegah alokasi ganda |
| Resep | recipes, recipe_versions, recipe_lines, labour_lines, expense_lines, recipe_steps | Versi published immutable; FK item/subrecipe |
| Harga | pricing_profiles, channel_fees, cost_snapshots, price_simulations | Versi kalkulasi dan basis biaya tersimpan |
| Belanja | shopping_lists, shopping_lines, purchase_orders, purchase_lines | Status checklist ≠ status stok |
| Penerimaan | goods_receipts, receipt_lines, purchase_returns | Qty kumulatif ≤ pesanan + toleransi disetujui |
| Stok | stock_lots, inventory_balances, inventory_movements, reservations | Qty available = on_hand − reserved; expired tak tersedia |
| Koreksi | stock_counts, stock_count_lines, transfers, adjustments | Alasan, approval owner/admin, jurnal |
| Produksi | production_orders, material_issues, production_results, production_costs | Actual pemakaian/hasil, snapshot, biaya lot |
| Produk/penjualan | sales, sale_lines, sales_returns | Alokasi lot produk, nilai biaya asal |
| Operasional | audit_events, import_jobs, import_rows, idempotency_keys | Trace ID, unique request key, hasil impor |

Saldo adalah cache jurnal yang direkonsiliasi. Seluruh mutasi ditulis dalam transaksi
database yang sama dengan dokumen bisnis dan audit. FK, unique constraint, indeks tanggal,
item/lokasi/status/SKU, optimistic version dan pagination harus dirancang pada migrasi.
Simpan waktu transaksi UTC dan tampilkan menurut zona bisnis; tanggal review kalender
dan tanggal kedaluwarsa disimpan sebagai DATE agar tidak bergeser saat konversi zona.
Transaksi posted tidak dapat hard-delete; item/resep diarsipkan jika telah digunakan.

## 8. State machine dan aturan posting

| Dokumen | Status | Efek stok |
|---|---|---|
| Resep | draft → published → archived; edit menjadi versi draft baru | Tidak ada |
| Daftar belanja | draft → active → completed/archived | Tidak ada |
| Purchase order | draft → ordered → partially_received → received; cancel sisa | Hanya receipt posted menambah stok |
| Penerimaan | draft → posted; reversal tertaut | Qty/nilai masuk tepat satu kali |
| Produksi | draft → planned → in_progress → completed; cancelled sebelum issue | Planned dapat reservasi; issue mengurangi; completion menambah output |
| Produksi batal sesudah issue | cancel dengan dokumen pengembalian/waste | Tidak mengembalikan stok otomatis tanpa kondisi aktual |
| Penjualan | draft → posted → partially_returned/returned | Posted mengurangi produk; retur layak jual menambah lot yang sesuai |
| Opname/transfer/waste | draft → approved → posted → reversed bila perlu | Dua sisi transfer atomic; waste keluar; selisih opname terjurnal |

Semua POST posting membutuhkan idempotency key + hash payload; key sama/payload sama
mengembalikan hasil pertama, payload berbeda mendapat 409. Lock saldo/lot dalam urutan
konsisten; cek ulang stok dan status di transaksi, bukan hanya saat preview. Retry deadlock
dibatasi. Unique posting reference mencegah mutasi ganda. Overwrite versi lama mendapat 409.
Dokumen yang sudah dipakai downstream tidak dibatalkan sepihak; koreksi memakai reversal
dan referensi yang menjaga kuantitas/nilai. Pisahkan draft yang bisa diedit dan posting final.

## 9. Kontrak API dan hak akses

Prefix /api/v1; JSON; error {code,message,fieldErrors,requestId}; daftar memakai pagination
server-side (default 25, maksimum 100), search, filter, sort allowlist. Desimal berupa string.
Autentikasi session cookie HttpOnly; Secure pada HTTPS; SameSite dan proteksi CSRF untuk
mutasi. Tidak menaruh token login jangka panjang dalam localStorage.

Kelompok endpoint yang harus dirancang sebelum implementation:

- auth/setup, login, logout, me, sessions; users/roles hanya owner.
- settings, units/conversions, locations, categories, suppliers.
- items/packages/prices, reviews/complete; archive dan impact-preview.
- recipes/versions/publish/duplicate, costing/preview, pricing/simulate.
- shopping-lists/lines, purchases/order/cancel-remainder, receipts/post/reverse.
- inventory/balances/lots/movements, reservations, transfers, counts, waste.
- production/plan/start/issue/complete/cancel dan sales/post/returns.
- reports/costs/profit/inventory/production/purchases; imports/preview/commit dan exports.
- audit, health/live dan health/ready (tanpa credential/detail internal).

| Tugas | Owner | Admin operasional | Produksi | Pembelian |
|---|---|---|---|---|
| Akun, kebijakan, backup, izin | Kelola | Tidak | Tidak | Tidak |
| Resep/harga/biaya | Kelola | Kelola | Baca resep tugas; rincian biaya sesuai izin | Baca kebutuhan |
| Pembelian/penerimaan | Semua | Semua | Baca ketersediaan | Buat/pesan/terima sesuai izin |
| Produksi | Semua | Semua | Jalankan batch dan catat hasil | Baca kebutuhan |
| Koreksi stok/retur/approval | Setujui | Sesuai izin | Ajukan | Ajukan |
| Penjualan/laporan margin | Semua | Sesuai izin | Tidak | Pembelian saja |

Endpoint memeriksa izin tiap aksi dan properti respons. Menyembunyikan menu saja tidak cukup.
Owner pertama dibuat melalui setup satu kali dengan token instalasi, ditutup setelah berhasil.
Tidak ada password bawaan. Login diberi rate limit; sesi kedaluwarsa/rotasi dan logout
mencabut sesi server. Query parameterized; schema request/response strict; log meredaksi
password/token; upload dibatasi ukuran/jenis/row count dan disimpan di luar document root.
CSV mencegah formula injection. Tidak memperbolehkan server mengambil URL arbitrer dari impor.

## 10. Migrasi referensi dan kualitas data

1. Simpan salinan sumber dan fingerprint; tidak menulis ke spreadsheet asli.
2. Impor data typed, bukan mengandalkan string Rp/koma hasil tampilan.
3. Petakan 157 baris ke item, kemasan, bahan olahan/produk; pemilik memeriksa jenisnya.
4. Trim nama untuk pencarian duplikat tetapi jangan menggabungkan item otomatis.
5. Perlihatkan original → normalized, qty/unit/cost, konflik, dan sel asal untuk setiap baris.
6. Stok teks dimigrasikan menjadi catatan; saldo awal membutuhkan opname/angka yang nyata.
7. Harga nol/satuan meragukan/tarif pajak teks masuk daftar perlu konfirmasi.
8. Tanggal kosong tetap null; review mingguan +7 hari, dua mingguan +14 hari,
   bulanan/kuartal/semester memakai kalender (+1/+3/+6 bulan, clamp akhir bulan).
9. Rencana belanja sumber dipetakan sebagai kebutuhan belum diterima, bukan transaksi historis.
10. Resep salinan menjadi template; duplikat SKU tidak diterbitkan diam-diam.
11. Pajak/error formula tidak diimpor sebagai nilai sah. Nilai hitungan dihitung ulang backend.
12. Konfirmasi impor yang tervalidasi bersifat idempotent; laporan menyatakan imported,
    skipped, rejected dan unresolved. Batch gagal tidak menyisakan resep setengah terisi.
13. Uji rekonsiliasi nilai sumber vs hasil baru, dengan perbedaan rumus yang disengaja dijelaskan.

Go-live menggunakan data yang disetujui; data meragukan tetap draft dan tidak menjadi dasar
harga resmi. Aplikasi boleh dibangun sambil menunggu data bisnis, tetapi tidak menganggap
default contoh sebagai fakta bisnis.

## 11. Laporan, notifikasi dan operasi VPS

- Dashboard: status kelengkapan setup, stok kurang/expired, review jatuh tempo,
  batch rencana, HPP terbaru, produk margin rendah; data kosong bukan angka demo tersamar.
- Laporan HPP per komponen/versi dan perbandingan harga terbaru vs harga historis.
- Mutasi, saldo, reservasi, lot, valuasi dan rekonsiliasi stok; hasil/rusak produksi.
- Belanja estimasi vs aktual, supplier dan tren harga, item yang memengaruhi kenaikan HPP.
- Penjualan dan laba kotor menggunakan pendapatan bersih pajak dikurangi COGS snapshot,
  biaya kanal dan biaya pelayanan sesuai definisi; bukan klaim laba bersih akuntansi.
- Biaya overhead under/over absorption ditampilkan agar selisih target vs aktual terlihat.
- Filter periode, resep, kategori, lokasi; ekspor terfilter sesuai izin; print stylesheet.
- Notifikasi in-app dihitung berkala melalui systemd timer/job DB; email/WhatsApp bukan prasyarat.
- HTTPS, body size/timeouts, compression dan cache static assets ber-hash; API data privat
  dan auth tidak dicache oleh OpenLiteSpeed/LSCache. index.html dapat revalidate.
- SPA fallback hanya untuk route frontend, tidak menangkap /api/ atau file hilang.
- Source backend, .env, docs, dump DB dan upload tidak menjadi document root.
- DB user aplikasi bukan root; izin migrasi terpisah. TLS dan akses phpMyAdmin dibatasi.
- Backup harian terenkripsi, retensi awal 7 harian + 4 mingguan dan salinan luar VPS;
  sasaran awal RPO 24 jam/RTO 4 jam perlu uji, bukan janji sebelum restore drill.
- Rollback deploy: rilis frontend/backend versioned, health check, switch release;
  migrasi expand/contract kompatibel, backup sebelum perubahan schema. Down migration
  yang menghapus data tidak dipakai sebagai rollback otomatis.
- Structured logs, request ID, health check, log rotation, monitor disk/memori dan backup failures.
- Sasaran awal frontend JS entry gzip ≤ 200 KB; modul grafik/XLSX lazy-load terpisah.
  API daftar biasa p95 ≤ 500 ms pada 10 pengguna aktif dengan data uji 1.000 item,
  200 resep dan 10.000 mutasi; hasil diukur pada VPS sebenarnya sebelum dinyatakan lolos.
  Ekspor besar dipaginasi/stream; pool DB, timeout, limit dan pagination melindungi memori.

## 12. Skenario penerimaan wajib

| ID | Pengujian | Hasil yang diharapkan |
|---|---|---|
| T01 | Sumber 14 baris, 178 pcs, markup 177% | Mendekati nilai presisi bagian 6.4; tampilan Rp6.321 |
| T02 | Tepung 25 kg Rp250.000, pakai 3.375 g | Biaya Rp33.750 |
| T03 | Air Rp5.000/19.000 ml, pakai 3.750 ml | Rp986,842105...; bukan nol |
| T04 | Isi kemasan/hasil/target nol atau negatif | Field error, tidak Infinity/NaN |
| T05 | Biaya 100, markup 50% vs margin 50% | Harga 150 vs 200 |
| T06 | Biaya 100, markup 50%, diskon 10%, pajak eksklusif 10% | Net 135; pajak 13,5; total 148,5; laba 35 sebelum fee |
| T07 | Harga termasuk pajak 110, tarif 10% | Net 100; pajak 10 |
| T08 | Margin 100%/discount >100%/tarif teks | Ditolak sesuai field; margin negatif sesuai aturan tidak digunakan |
| T09 | Tarif Rp30.000/jam, 1 jam 30 menit | Tenaga kerja Rp45.000 |
| T10 | Tahunan 57.600.000 + 60.000.000 | Normalisasi Rp9.800.000/bulan; target produk terpisah |
| T11 | Output 100, gagal rencana 10%, biaya batch 90.000 | HPP tanpa overhead 1.000/produk; waste tidak dihitung dua kali |
| T12 | Actual output semuanya gagal | Waste loss penuh; tanpa pembagian nol; stok produk tidak bertambah |
| T13 | Gram ke ml tanpa densitas; pack tanpa isi | Minta pemetaan, tidak mengonversi otomatis |
| T14 | Review kosong/31 Januari +1 bulan | Null/tanggal akhir Februari sesuai tahun kalender |
| T15 | Dua baris item sama pada resep | Biaya tahap tetap; stok agregat sekali sesuai jumlah qty |
| T16 | A memakai B memakai A | Publish/preview ditolak dengan jalur siklus |
| T17 | Harga master naik setelah batch selesai | Estimasi baru berubah; histori batch/sales tetap |
| T18 | Menyimpan PO/checklist belanja | Saldo stok tetap sebelum receipt posted |
| T19 | Receipt parsial, lalu sisa, kirim request ulang | Saldo/valuation sesuai jumlah nyata; tidak double receipt |
| T20 | Dua batch memakai stok terakhir bersamaan | Hanya transaksi dengan stok cukup berhasil; saldo tidak negatif |
| T21 | FEFO dan reservasi + lot expired | Lot layak terdekat dipilih; expired/terreservasi tidak tersedia |
| T22 | Pembelian 100 g @10 dan 100 g @20 | Average 15/g sebelum issue; total nilai 3.000 |
| T23 | Subresep stok dipakai resep induk | Stok subresep berkurang; bahan hulunya tidak ikut keluar lagi |
| T24 | Transfer, opname dan reversal | Jurnal berimbang; approval dan alasan tercatat |
| T25 | Produksi selesai request ganda | Output dan biaya hanya terposting satu kali |
| T26 | Penjualan melebihi stok; retur rusak vs layak | Oversell ditolak; rusak tidak masuk stok layak jual |
| T27 | Fee, diskon dan pembulatan | Laba aktual berubah dan peringatan target tampil |
| T28 | Kontribusi BEP nol/negatif | Status BEP tidak tercapai, bukan Infinity |
| T29 | Role produksi memanggil endpoint harga/user secara langsung | Ditolak; data sensitif tidak bocor di respons |
| T30 | Login salah berulang, CSRF, logout | Rate limit; mutasi invalid ditolak; sesi lama dicabut |
| T31 | Impor 157 baris, Mochi ganda, harga nol, qty garam | Semua terhitung imported/skipped/rejected/unresolved; tidak hilang diam-diam |
| T32 | Edit resep lama bersamaan | Konflik versi 409, bukan overwrite diam-diam |
| T33 | Formula injection CSV dan input HTML | Ekspor aman; teks dirender bukan dieksekusi |
| T34 | Kegagalan di tengah posting | Tidak ada saldo/dokumen/audit parsial; retry aman |
| T35 | HP 360px dan keyboard | Form/tombol terbaca, tabel terkontrol, fokus dialog pulih |
| T36 | Reload URL frontend dan GET /api/v1/path-tidak-ada | Frontend terbuka; API tetap JSON 404, bukan index.html |
| T37 | Restore backup pada DB uji dan rollback release | Saldo/jurnal dan snapshot cocok; health check kembali sehat |
| T38 | Price basis berbeda dengan actual stock cost | Laporan memisahkan HPP rencana vs aktual dengan label jelas |
| T39 | Stok awal tak diketahui dan data sumber error | Status belum lengkap; bukan saldo/biaya nol sah |
| T40 | Cache OLS pada endpoint akun/laporan | Respons privat tidak dipakai silang akun dan tidak stale sesudah posting |

Tes domain uang memakai decimal assertions, bukan hanya screenshot. Tes integrasi berjalan
pada MySQL/MariaDB yang sesuai target; tes concurrency memakai koneksi terpisah; E2E
memeriksa alur setup → bahan → resep → belanja → produksi → penjualan → laporan.
Dokumen ini menetapkan tes; belum menyatakan aplikasi lulus tes tersebut.

## 13. Urutan implementasi dan pintu kelulusan

1. Fondasi: workspace frontend/backend, env example, migrasi, model data, auth/RBAC,
   kontrak API, transaksi, audit dan pipeline test.
2. Paritas referensi: master/satuan/harga, review/belanja, biaya, resep bertingkat,
   kalkulasi/pricing, template, diagram dan impor preview. Lulus T01–T17 dan pemeriksaan R01–R28.
3. Operasional: lot, purchase/receipt, reservasi, produksi, opname/waste/transfer,
   produk jadi, sales/retur dan snapshot. Lulus T18–T28, T34, T38–T39.
4. Kesiapan rilis: reports/export, UX lengkap, permission/security, performa,
   deployment OLS, backup/restore, data bersih dan E2E. Lulus seluruh T01–T40 dan A01–A18.

Tidak ada label selesai berdasarkan UI saja. Setiap ID harus punya implementation path,
test ID, hasil tes aktual dan catatan limitasi. Demo data harus diberi label dan terpisah
dari data bisnis. Deployment VPS memerlukan akses/deployment window tersendiri.

### Checklist sebelum coding fitur

- [x] Stack dan web server sesuai keputusan pengguna.
- [x] Seluruh tab referensi dipetakan dengan bukti snapshot.
- [x] Kebutuhan, tambahan, rumus, konflik sumber, model data dan state machine ditulis.
- [x] Peran, API, UX, migrasi dan skenario pengujian didefinisikan.
- [x] Wireframe konseptual menu dan editor resep disusun di ALUR-DAN-DATA.md.
- [ ] ERD fisik, precision/range/indeks dan migrasi SQL final disiapkan untuk stack Node.
- [ ] Schema request/response dan matriks endpoint-permission dijadikan kontrak executable.
- [ ] Runtime versions dipin, dependency lockfile dan database test disiapkan.
- [ ] Fixtures dan automated tests untuk rumus inti dibuat sebelum UI kalkulator.

### Data yang perlu dikonfirmasi sebelum operasional

- Dikonfirmasi: Contabo, Ubuntu, RAM 8 GB, akses SSH, OpenLiteSpeed, domain khusus.
  Masih perlu: nomor rilis OS, CPU/disk, versi database, nama domain, layanan lain, backup storage.
- Biaya/target produksi dan klasifikasi item milik usaha diisi dari awal; data sumber bukan data awal.
- Saldo awal/lokasi/lot/expired nyata dan penanggung jawab opname.
- Tarif/mode pajak, diskon, biaya kanal dan harga resmi; tidak menganggap contoh sebagai tarif usaha.
- Akun/nama personel diisi saat setup. Pemilik/admin boleh melihat HPP/keuntungan dan
  menyetujui koreksi; staf mengikuti izin tugas sebagaimana KEPUTUSAN-PENGGUNA.md.

Konfirmasi ini tidak perlu menghentikan persiapan struktur atau mockup. Go-live dan hasil
harga resmi tetap bergantung pada kelengkapan data. Integrasi marketplace, POS eksternal,
akuntansi buku besar/payroll, pembayaran online, multi-cabang, dan WhatsApp otomatis
bukan prasyarat rilis; fungsi inti tetap bisa berjalan tanpa layanan tersebut.
