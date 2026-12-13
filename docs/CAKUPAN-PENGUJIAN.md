# Matriks cakupan kebutuhan Solti

Status: rancangan acceptance coverage, bukan bukti test aplikasi telah dijalankan.
K01–K04 pada KEPUTUSAN-PENGGUNA.md menambahkan acceptance untuk dua mode penjualan,
pesanan khusus/pembayaran, tagihan supplier, expiry per barang dan approval stok.
T01–T40 didefinisikan dalam SPESIFIKASI-SOLTI.md. Uji manual berikut menjadi checklist
E2E tambahan, dengan bukti screenshot/hasil API saat implementasi tersedia.

| Kebutuhan | Skenario utama | Pemeriksaan antarmuka/alur tambahan |
|---|---|---|
| R01 | T10 | CRUD/arsip biaya dan kategori kustom |
| R02 | T04,T10,T28 | Basis target pcs/bulan dan eligible overhead |
| R03 | T02,T13 | Bulk item lengkap dan qty per penggunaan |
| R04 | T02,T03,T13,T31 | CRUD, search, arsip, FK saat dipakai |
| R05 | T24 | Tambah kategori/lokasi dan filter |
| R06 | T02,T13 | kg/g, liter/ml, each/pcs, pack mapping |
| R07 | T14 | Lima frekuensi review, tandai selesai, reminder |
| R08 | T21,T39 | Status asal teks vs status stok numerik |
| R09 | T18,T19 | Periode, checkbox, supplier grouping |
| R10 | T02,T18 | Total estimasi qty kemasan, bukan gram |
| R11 | T18,T19 | Checklist tidak menambah stok; receipt tertaut |
| R12 | T17,T32 | Nama/SKU/kategori/subkategori/notes/timestamp |
| R13 | T01,T04,T11 | Ganti isi order dan rekonsiliasi batch/pcs/order |
| R14 | T01,T15,T16 | Lebih dari 25 baris, autocomplete item |
| R15 | T09 | Banyak aktivitas, jam dan menit |
| R16 | T06,T27 | Basis kemasan/kirim batch/pcs/order |
| R17 | T10,T11,T28 | Direct/overhead tidak ganda |
| R18 | T01,T09,T38 | Semua komponen dapat ditelusuri |
| R19 | T05,T08 | Label markup vs margin |
| R20 | T06,T27 | Diskon persen/nominal, urutan line/order |
| R21 | T07,T08 | Pajak inklusif/eksklusif dan catatan |
| R22 | T01,T06,T27 | Batch/pcs/order, sebelum/sesudah pajak |
| R23 | T01,T35 | Diagram sama dengan tabel, keyboard/readable labels |
| R24 | T17,T32 | Duplikat versi tanpa menyalin stok/SKU lama |
| R25 | T16,T17 | Tahap dan catatan terpisah dari angka tarif |
| R26 | T35 | Panduan Indonesia tersedia dari tiap form |
| R27 | T13,T31 | Pilihan sumber lengkap + custom master |
| R28 | T01,T31,T39 | Rekonsiliasi 8 tab dan laporan per baris |
| A01 | T29,T30 | Endpoint-permission matrix dijalankan per role |
| A02 | T04,T39 | Setup owner sekali pakai dan indikator belum lengkap |
| A03 | T17,T19,T38 | Histori/supplier dan dampak perubahan harga |
| A04 | T13,T16,T23 | Gram/ml output subresep, cycle/depth check |
| A05 | T17,T32,T38 | Published immutable, histori snapshot |
| A06 | T20,T22,T24,T34 | Rekonsiliasi saldo dan jurnal |
| A07 | T21,T24 | FEFO, lot, quarantine, transfer lokasi |
| A08 | T18,T19,T34 | Cancel sisa dan retur supplier |
| A09 | T11,T12,T20,T23,T25 | Skala batch dan pemakaian aktual |
| A10 | T12,T25,T26 | Lot produk jadi dan waste finished goods |
| A11 | T06,T07,T26,T27 | Retur parsial mengacu snapshot asal |
| A12 | T05,T06,T08,T27,T28 | Fee basis, manual price, rounding |
| A13 | T01,T17,T22,T28,T38 | Filter, definisi laba, overhead variance |
| A14 | T31,T33,T35 | CSV/XLSX preview; print PDF; ekspor sesuai izin |
| A15 | T24,T29,T34 | Actor/before/after/alasan, reversal tertaut |
| A16 | T19,T20,T25,T32,T34 | Idempotency same key/different payload 409 |
| A17 | T37 | Backup offsite, restore drill, compatible deploy rollback |
| A18 | T29,T30,T33,T35,T36,T39,T40 | Empty/error/draft, pagination, perf budget |

Definisi selesai per kebutuhan: implementasi tercatat → unit/integration test bila relevan
→ acceptance UI/API → bukti hasil nyata → dokumentasi. Checker verify-plan.mjs hanya
memeriksa kelengkapan dokumen dan golden arithmetic sumber, bukan menggantikan tahap ini.
