CREATE TABLE IF NOT EXISTS app_roles (
 code VARCHAR(40) PRIMARY KEY, label VARCHAR(100) NOT NULL, level INT NOT NULL,
 description VARCHAR(300) NOT NULL DEFAULT '', system_role BOOLEAN NOT NULL DEFAULT FALSE,
 active BOOLEAN NOT NULL DEFAULT TRUE, version INT NOT NULL DEFAULT 1
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS app_permissions (
 code VARCHAR(80) PRIMARY KEY, label VARCHAR(150) NOT NULL, module VARCHAR(80) NOT NULL,
 implemented BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS app_role_permissions (
 role_code VARCHAR(40) NOT NULL, permission_code VARCHAR(80) NOT NULL,
 PRIMARY KEY(role_code,permission_code),
 FOREIGN KEY(role_code) REFERENCES app_roles(code),
 FOREIGN KEY(permission_code) REFERENCES app_permissions(code)
) ENGINE=InnoDB;
INSERT IGNORE INTO app_roles(code,label,level,description,system_role) VALUES
 ('dev','Developer',100,'Administrasi teknis, seluruh izin dan pengelolaan struktur akses.',1),
 ('owner','Pemilik',90,'Kendali bisnis dan pengelolaan akun di bawah tingkat pemilik.',1),
 ('admin','Admin',80,'Administrasi operasional dan pengelolaan akun tingkat lebih rendah.',1),
 ('manager','Manajer',70,'Pemantauan dan koordinasi operasional tanpa HPP secara bawaan.',1),
 ('finance','Keuangan',60,'Tagihan dan pembayaran; HPP tetap dibatasi secara bawaan.',1),
 ('production','Staf produksi',40,'Komposisi resep dan pekerjaan produksi tanpa nilai biaya.',1),
 ('purchasing','Staf pembelian',40,'Bahan, harga pembelian dan pengadaan supplier.',1),
 ('warehouse','Staf gudang',40,'Persediaan dan pengajuan koreksi stok.',1),
 ('cashier','Kasir',40,'Penjualan dan pesanan pelanggan.',1),
 ('viewer','Pengamat',10,'Ringkasan dan informasi stok baca saja.',1);
INSERT IGNORE INTO app_permissions(code,label,module,implemented) VALUES
 ('dashboard.read','Lihat ringkasan','Ringkasan',1),
 ('settings.read','Lihat profil dan preferensi','Pengaturan',1),
 ('settings.write','Ubah profil dan target produksi','Pengaturan',1),
 ('items.read','Lihat daftar bahan','Bahan & stok',1),
 ('items.price','Lihat harga pembelian bahan','Bahan & stok',1),
 ('items.write','Tambah dan ubah master bahan','Bahan & stok',1),
 ('items.archive','Arsipkan bahan','Bahan & stok',1),
 ('stock.read','Lihat saldo dan mutasi stok','Bahan & stok',1),
 ('stock.adjust','Ajukan koreksi atau barang rusak','Bahan & stok',0),
 ('stock.approve','Setujui koreksi dan barang rusak','Bahan & stok',0),
 ('recipes.read','Lihat komposisi resep','Resep & harga',1),
 ('recipes.write','Buat dan ubah draf resep','Resep & harga',1),
 ('recipes.publish','Terbitkan versi resep','Resep & harga',1),
 ('costing.read','Lihat HPP, harga jual dan keuntungan','Resep & harga',1),
 ('costs.read','Lihat biaya tetap','Biaya tetap',1),
 ('costs.write','Kelola biaya tetap','Biaya tetap',1),
 ('audit.read','Lihat audit aktivitas','Laporan',1),
 ('users.read','Lihat akun tim','Tim & akses',1),
 ('users.write','Buat, ubah dan nonaktifkan akun bawahan','Tim & akses',1),
 ('users.reset','Atur ulang kata sandi akun bawahan','Tim & akses',1),
 ('roles.read','Lihat tingkatan role dan matriks izin','Tim & akses',1),
 ('roles.write','Buat dan ubah role bawahan','Tim & akses',1),
 ('purchases.read','Lihat pengadaan dan pesanan supplier','Belanja',0),
 ('purchases.write','Buat pesanan supplier','Belanja',0),
 ('purchases.receive','Konfirmasi penerimaan barang','Belanja',0),
 ('purchases.pay','Catat pembayaran supplier','Belanja',0),
 ('production.read','Lihat rencana produksi','Produksi',0),
 ('production.write','Jalankan dan catat hasil produksi','Produksi',0),
 ('orders.read','Lihat pesanan pelanggan','Pesanan',0),
 ('orders.write','Kelola pesanan pelanggan','Pesanan',0),
 ('orders.pay','Catat pembayaran pelanggan','Pesanan',0),
 ('sales.read','Lihat penjualan','Penjualan',0),
 ('sales.write','Catat transaksi dan rekap penjualan','Penjualan',0),
 ('sales.reverse','Setujui pembatalan transaksi','Penjualan',0);
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'dev',code FROM app_permissions;
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'owner',code FROM app_permissions;
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'admin',code FROM app_permissions WHERE code<>'roles.write';
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT r.code,p.code FROM app_roles r CROSS JOIN app_permissions p
 WHERE r.code NOT IN ('dev','owner','admin') AND p.code IN ('dashboard.read','settings.read');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'manager',code FROM app_permissions WHERE code IN
 ('items.read','stock.read','recipes.read','production.read','production.write','purchases.read','orders.read','sales.read');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'finance',code FROM app_permissions WHERE code IN
 ('purchases.read','purchases.pay','orders.read','orders.pay','sales.read');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'production',code FROM app_permissions WHERE code IN
 ('items.read','stock.read','recipes.read','production.read','production.write');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'purchasing',code FROM app_permissions WHERE code IN
 ('items.read','items.price','stock.read','purchases.read','purchases.write','purchases.receive');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'warehouse',code FROM app_permissions WHERE code IN
 ('items.read','stock.read','stock.adjust','purchases.read','purchases.receive');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'cashier',code FROM app_permissions WHERE code IN
 ('sales.read','sales.write','orders.read','orders.write','orders.pay');
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT 'viewer',code FROM app_permissions WHERE code IN ('items.read','stock.read');
ALTER TABLE app_users MODIFY email VARCHAR(190) NULL;
ALTER TABLE app_users MODIFY role VARCHAR(40) NOT NULL;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS username VARCHAR(40) NULL;
UPDATE app_users SET username=CONCAT('legacy_',id) WHERE username IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS app_users_username_unique ON app_users(username);
ALTER TABLE app_users MODIFY username VARCHAR(40) NOT NULL;
