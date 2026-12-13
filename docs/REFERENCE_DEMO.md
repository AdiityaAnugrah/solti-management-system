# Panduan melihat demo referensi SOLTI

**Buka http://127.0.0.1:5178/**. Banner cokelat bertuliskan DEMO REFERENSI membedakan demo dari aplikasi utama pada port 5173.

## Akun

- `aditya`: kata sandi yang sudah ditentukan sebelumnya, hak Developer. Hash akun disalin ke database demo, bukan kata sandi plaintext.
- `owner_demo`: `DemoSolti123!` — melihat keseluruhan alur dan biaya.
- `kasir_demo`, `produksi_demo`, `gudang_demo`, `pembelian_demo`: kata sandi demo yang sama, untuk membandingkan akses tiap tugas. HPP tidak terlihat pada role staf tersebut.

Akun bersufiks `_demo` hanya ada di database demo ini. Perubahan saat mencoba demo tersimpan di database demo.

## Urutan melihat

1. **Ringkasan**: 159 master barang = 157 baris ingredient referensi + 2 bulk items. Stok selain bahan resep belum diberi saldo simulasi, sehingga peringatan stok minimum bukan kesalahan impor.
2. **Resep & harga → Salt bread · Solti OG 178 → Rincian**: 14 baris sumber dipertahankan, termasuk Baker mix butter dua kali. Biaya bahan Rp406.169,34; HPP Rp2.281,85/pcs; harga jual Rp6.321. Buka rincian biaya bahan untuk membandingkan.
3. **Belanja → Buka pesanan**: contoh memesan dua karung Tepung cakra, baru satu diterima. Tagihan penerimaan Rp250.000, dibayar Rp125.000, sisa Rp125.000. Ini transaksi simulasi, bukan transaksi dari spreadsheet.
4. **Produksi**: satu batch selesai 178 pcs, satu batch Berjalan dengan bahan direservasi, dan satu rencana belum dimulai. **Stok produk jadi** menunjukkan sisa 173 pcs.
5. **Penjualan**: struk 2 pcs/Rp12.642 + rekap total 5 pcs/Rp31.605. Rekap hanya menambah 3 pcs/Rp18.963. Hari sudah ditutup; akun berizin dapat membukanya ulang dengan alasan.
6. **Bahan & stok → Lot & persetujuan**: contoh waste tepung 100 gram sudah disetujui; pengajuan susu bubuk 5 gram masih menunggu keputusan.
7. **Pengaturan → Biaya tetap**: Rent Rp57.600.000/tahun + Salaries Rp60.000.000/tahun = Rp9.800.000/bulan. Target produksi belum diisi; overhead resep sengaja disabled agar perbandingan sesuai referensi, bukan angka asumsi.
8. **Pengaturan → Tim & akses**, lalu coba akun staf: periksa perbedaan menu, aksi dan data biaya.

## Asal data dan penyesuaian

- Snapshot lokal `reference-snapshot.json` dan `reference-calculation.json`, dibaca 12 Desember 2026; bukan klaim sinkronisasi langsung terbaru Google Sheets.
- Nama, ukuran dan harga kemasan mengikuti sumber. Semua 157 baris ingredient terimpor; 14 satuan each/unit/pack dinormalisasi menjadi pcs dengan catatan, bukan konversi berat/volume.
- Sumber Garam 8 gram/Rp3.870 tetap dipertahankan, walaupun perlu konfirmasi untuk pemakaian nyata.
- Status stok emoji tidak diubah menjadi stok fisik. Saldo awal bahan resep disimulasikan cukup untuk tiga batch. Pembelian, pembayaran, produksi, waste dan penjualan seluruhnya skenario contoh berlabel DEMO.
- Angka 177% dipakai sebagai markup, bukan margin. Error pajak sumber tidak disalin menjadi perhitungan pajak; pajak dan layanan tetap belum aktif.
- Biaya tambahan resep nol mengikuti contoh sumber. Kecocokan hitungan ini tidak berarti seluruh biaya usaha nyata sudah tercakup.
- Template Copy of recipe kosong dan tab kosong tidak dijadikan resep aktif palsu. Rincian pemetaan: REFERENCE_DEMO_MANIFEST.json.

## Status produk

Demo membuktikan alur yang sudah diimplementasikan, bukan status sempurna seluruh sistem. Pesanan pelanggan/uang muka/pemenuhan, produk made-to-order, retur/reversal posted, invoice pemasok terpisah, backup dan deployment VPS masih tahap berikutnya. Lihat STATUS-IMPLEMENTASI.md.

## Menyalakan kembali

```powershell
cd C:\xampp\htdocs\solti
npm run build
node scripts/seed-reference-demo.mjs
node scripts/reference-demo.mjs
```

Seeder yang dijalankan ulang mempertahankan database demo yang sudah selesai, bukan menggandakan atau menghapus data. Skrip server hanya membuka database demo yang sudah memiliki marker seed selesai. Aplikasi utama tetap `solti_management`; demo memakai `solti_demo_reference_v1`, API 4316, frontend 5178.

Pengujian demo: `node scripts/verify-reference-demo.mjs`. Pengujian ini mengharapkan kondisi contoh awal di atas; setelah mencoba mengubah transaksi, hasil mungkin berbeda. Bukti hasil awal: REFERENCE_DEMO_VERIFICATION.txt.
