# SOLTI MANAGEMENT SYSTEM — rancangan layar dan relasi data

Status: rancangan konseptual yang mendampingi SPESIFIKASI-SOLTI.md. Belum migrasi fisik/API.

Keputusan terbaru dan tambahan pesanan/pembayaran/rekap mengacu KEPUTUSAN-PENGGUNA.md.

## Prinsip layar

Satu layar menjawab satu tugas. Owner melihat ringkasan bisnis, staf produksi melihat
daftar batch dan komposisi; biaya sensitif mengikuti izin. Form dasar tidak menampilkan
seluruh detail biaya sekaligus. Istilah pengguna: Bahan, Resep, Belanja, Produksi, bukan
nama tabel database atau istilah akuntansi tanpa penjelasan.

## Ringkasan

```text
SOLTI MANAGEMENT SYSTEM       Cari bahan/resep           Akun
Ringkasan | Bahan & stok | Resep & harga | Belanja | Produksi | Penjualan | Laporan

Yang perlu dikerjakan
[Harga 4 bahan perlu ditinjau] [Stok 3 bahan kurang] [2 batch hari ini]

Produksi hari ini             Kondisi stok
Produk | Target | Status     Bahan | Tersedia | Kebutuhan | Aksi

Harga dan HPP                Aktivitas terakhir
Produk | HPP | Harga | Laba   Penerimaan / perubahan harga / produksi
```

Angka di atas hanya contoh wireframe, bukan data yang ditanam sebagai data bisnis.
Tanpa data: ajakan Tambah bahan/Buat resep, bukan dashboard angka nol seolah lengkap.

## Bahan & stok

```text
Bahan & stok                                [+ Tambah bahan] [Impor]
[Bahan] [Stok & lot] [Mutasi] [Opname] [Supplier] [Review harga]
Cari... | Kategori | Lokasi | Status stok | Review jatuh tempo
Nama | Isi kemasan | Harga beli | Biaya/g | Stok tersedia | Status | Aksi

Detail bahan
  Dasar: nama, jenis, kategori, lokasi, satuan dasar
  Kemasan: supplier, isi, satuan, harga, mulai berlaku
  Stok: on hand, reservasi, tersedia, lot, expired
  Rincian lanjutan: konversi, histori harga, review, dampak ke resep
```

Tambah bahan tidak langsung mengisi saldo stock. Saldo awal merupakan dokumen mutasi
yang bisa diaudit. Item olahan menampilkan sumber resep dan batas biaya historisnya.

## Resep & harga

```text
Resep & harga                              [+ Resep baru] [Template]
Cari... | Kategori | Status | HPP belum lengkap
Produk | Hasil batch | HPP/pcs | Harga/pcs | Margin aktual | Aksi

Editor resep
[Identitas] → [Bahan] → [Biaya tambahan] → [Harga & ringkasan]
Nama, SKU, kategori/subkategori, hasil & satuan, isi/order

Bahan/subresep          Qty      Unit      Biaya      Tahap
Pilih bahan...         3375      gram      ...        Adonan
[+ Tambah bahan]     [Lihat biaya dan asal harga]

Biaya tambahan (dapat dilipat)
Tenaga kerja | Kemasan/kirim | Operasional | Alokasi overhead | Waste

Ringkasan selalu terlihat di desktop; tombol ringkasan pada HP
HPP produksi | Biaya layanan | Harga sebelum pajak | Harga akhir | Laba
Mode markup/margin, persen, diskon, pajak, kanal, pembulatan
[Simpan draft] [Simulasikan] [Terbitkan versi]
```

Setiap input kuantitas mempunyai unit, setiap harga mempunyai basis per batch/pcs/order.
Peringatan HPP belum lengkap ditampilkan sebelum tombol terbitkan, bukan setelah harga dipakai.
Resep olahan boleh hasil gram/ml; hasil produk akhir pcs; pengguna tidak memaksa konversi.

## Belanja

```text
Belanja                                [+ Daftar belanja] [+ Pesanan]
[Kebutuhan] [Pesanan supplier] [Penerimaan]
Pilih periode/rencana produksi
Bahan | Dibutuhkan | Tersedia | Kekurangan | Saran kemasan | Estimasi
[Buat daftar] [Kelompokkan supplier] [Cetak]

Terima barang untuk PO...
Item | Dipesan | Sudah diterima | Datang sekarang | Harga | Lot | Expired
[Simpan draft] [Konfirmasi penerimaan]
```

Checklist sudah dibeli hanya menandai tugas. Penerimaan berisi qty aktual dan lotlah
yang menambah stok. Kekurangan selalu dihitung ulang ketika membuat pesanan baru.

## Produksi

```text
Produksi                               [+ Rencanakan produksi]
[Rencana] [Sedang dikerjakan] [Riwayat]
Tanggal | Produk | Target | Kesiapan bahan | Status | Aksi

Rencana: pilih resep versi published → target pcs/batch → kebutuhan agregat
Mulai: lihat lot, reservasi, kekurangan; konfirmasi material issue
Selesai: pemakaian aktual → hasil baik/rusak → biaya aktual → konfirmasi
```

Sebelum posting tampilkan stok yang berubah dan total hasil. Tombol diblok sementara
request berlangsung; idempotency backend tetap melindungi ketika koneksi putus/retry.

## Laporan dan penjualan

```text
Laporan          Periode: ...     Produk/lokasi: ...     [Ekspor] [Cetak]
[HPP & harga] [Pembelian] [Persediaan] [Produksi] [Penjualan & laba]
Data tabel + total + penjelasan basis angka

Penjualan sederhana: produk/lot, qty, harga, diskon, pajak, fee, catatan
[Simpan draft] [Posting penjualan]    [Retur tertaut transaksi asal]
```

## Peta relasi konseptual

```mermaid
erDiagram
  USERS }o--|| ROLES : assigned
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ AUDIT_EVENTS : performs
  ITEMS }o--|| CATEGORIES : classified
  ITEMS }o--|| UNITS : base_unit
  ITEMS ||--o{ ITEM_PACKAGES : packaged
  ITEM_PACKAGES ||--o{ PRICE_HISTORY : priced
  SUPPLIERS ||--o{ SUPPLIER_ITEMS : supplies
  ITEMS ||--o{ SUPPLIER_ITEMS : offered
  ITEMS ||--o{ ITEM_UNIT_CONVERSIONS : converts
  ITEMS ||--o{ REVIEW_EVENTS : reviewed
  RECIPES ||--o{ RECIPE_VERSIONS : versioned
  RECIPE_VERSIONS ||--o{ RECIPE_LINES : contains
  ITEMS ||--o{ RECIPE_LINES : used
  RECIPE_VERSIONS ||--o{ LABOUR_LINES : requires
  RECIPE_VERSIONS ||--o{ EXPENSE_LINES : costs
  RECIPE_VERSIONS ||--o{ COST_SNAPSHOTS : calculated
  COST_SOURCES ||--o{ COST_PERIODS : effective
  COST_SOURCES ||--o{ ALLOCATION_RULES : allocates
  SHOPPING_LISTS ||--o{ SHOPPING_LINES : contains
  ITEMS ||--o{ SHOPPING_LINES : needed
  SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
  PURCHASE_ORDERS ||--o{ PURCHASE_LINES : contains
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : fulfilled
  GOODS_RECEIPTS ||--o{ RECEIPT_LINES : contains
  RECEIPT_LINES ||--o{ STOCK_LOTS : creates
  ITEMS ||--o{ STOCK_LOTS : held
  LOCATIONS ||--o{ STOCK_LOTS : stores
  STOCK_LOTS ||--o{ INVENTORY_MOVEMENTS : moves
  STOCK_LOTS ||--o{ RESERVATIONS : reserved
  PRODUCTION_ORDERS ||--o{ RESERVATIONS : requires
  RECIPE_VERSIONS ||--o{ PRODUCTION_ORDERS : executed
  PRODUCTION_ORDERS ||--o{ MATERIAL_ISSUES : consumes
  PRODUCTION_ORDERS ||--o{ PRODUCTION_RESULTS : produces
  PRODUCTION_RESULTS ||--o{ STOCK_LOTS : creates_output
  SALES ||--o{ SALE_LINES : contains
  SALE_LINES ||--o{ SALE_LOT_ALLOCATIONS : consumes
  STOCK_LOTS ||--o{ SALE_LOT_ALLOCATIONS : assigned
  SALES ||--o{ SALES_RETURNS : returned
  STOCK_COUNTS ||--o{ STOCK_COUNT_LINES : counted
  IMPORT_JOBS ||--o{ IMPORT_ROWS : validates
```

Relasi di atas menyederhanakan beberapa detail: recipe_lines dapat menunjuk item
pembelian atau output recipe_version turunan, dengan constraint tepat satu mode sumber.
Output resep mempunyai item_id dan unit output. Sale line dapat memakai beberapa lot;
sale_lot_allocations menyimpan qty dan nilai biaya untuk retur parsial yang akurat.
Receipt line memetakan purchase_line_id, dan reversal menyimpan original movement ID.
Migrasi fisik harus menambahkan FK, indeks, constraint qty dan unique posting reference.
Jangan menganggap diagram ini pengganti seluruh tabel tambahan di spesifikasi utama.

## Paket pekerjaan sebelum implementasi domain

1. Jadikan field tiap form sebagai schema request/response tervalidasi.
2. Susun migrasi fisik dari model, termasuk junction tables dan precision numerik.
3. Buat fixtures sumber typed dan expected results desimal untuk kalkulator.
4. Siapkan pengujian izin, transaksi, duplikasi request dan concurrency.
5. Implementasi alur vertikal, bukan membangun semua layar dummy terlebih dahulu.
