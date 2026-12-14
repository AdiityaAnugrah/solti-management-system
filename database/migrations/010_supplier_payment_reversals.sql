CREATE TABLE IF NOT EXISTS supplier_payment_reversals (
 id INT AUTO_INCREMENT PRIMARY KEY,
 payment_id INT NOT NULL UNIQUE,
 reason VARCHAR(1000) NOT NULL,
 reversed_by INT NOT NULL,
 reversed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(payment_id) REFERENCES supplier_payments(id),
 FOREIGN KEY(reversed_by) REFERENCES app_users(id),
 INDEX(reversed_at)
) ENGINE=InnoDB;

INSERT IGNORE INTO app_permissions(code,label,module,implemented)
 VALUES('purchases.reverse','Batalkan pembayaran supplier dengan alasan','Belanja',1);
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT code,'purchases.reverse' FROM app_roles WHERE code IN ('dev','owner','admin');
