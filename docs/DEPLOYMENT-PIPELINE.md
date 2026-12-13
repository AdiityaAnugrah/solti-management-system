# Pipeline rilis SOLTI

## Aturan pencegah layar kosong

- `frontend/index.html` adalah templat source untuk Vite, bukan file yang dapat disajikan langsung di produksi.
- Rilis produksi memakai pasangan utuh `main/public` dan `demo/public` dari output `npm run build:release`.
- Jalankan `node scripts/release-preflight.mjs <folder-rilis>` sebelum transfer. Pemeriksaan menolak entrypoint source/dev, bundle JS/CSS yang hilang, ikon yang hilang, manifest/hash yang berubah, dan material privat di document root.
- File dalam satu `public` tidak boleh dicampur lintas rilis. Nama bundle di `index.html` harus cocok dengan file di folder `assets` pada folder yang sama.

## Jalur wajib sebelum deploy

1. Push ke `main` memicu CI. CI menjalankan tes aplikasi, membangun dua paket produksi, dan menjalankan release preflight. CI gagal berarti deploy tidak boleh berjalan.
2. Deploy mengambil output rilis yang sudah lulus preflight—bukan source tree dan bukan file `index.html` terpisah.
3. Siapkan rilis baru di direktori versi. Verifikasi seluruh hash/manifest; jangan menimpa rilis aktif sedikit demi sedikit.
4. Aktifkan rilis dengan pergantian symlink atomik. Simpan target symlink sebelumnya untuk rollback cepat.
5. Smoke-test domain utama dan demo: halaman memakai bundle `/assets/*.js` dan stylesheet `/assets/*.css`; semua aset dan `/api/v1/health` mengembalikan status yang diharapkan.
6. Jika pemeriksaan gagal, kembalikan symlink ke rilis sebelumnya, restart layanan yang terkait, lalu uji ulang kedua domain. Migrasi database memerlukan backup dan prosedur rollback tersendiri.

## Otomatisasi push-ke-deploy

Workflow saat ini memverifikasi dan membangun paket, tetapi belum mengubah VPS. Sebelum menambahkan job deploy, VPS perlu mempunyai helper root-owned yang hanya mengaktifkan paket terverifikasi, akun deploy dengan hak minimum, SSH key khusus deploy, host key SSH yang dipatok, backup/rollback, dan smoke test pascapromosi. Simpan key/host sebagai GitHub Actions secrets/environment; jangan pernah menaruhnya di source publik. Job deploy harus menunggu CI berhasil dan berhenti jika paket atau health check gagal.

Jangan memberi job GitHub hak shell root umum atau menjalankan command shell yang dirangkai dari input workflow. Batasi sudo hanya pada helper deploy tetap yang memvalidasi manifest dan target rilis.
