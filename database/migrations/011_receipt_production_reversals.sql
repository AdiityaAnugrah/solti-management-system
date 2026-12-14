CREATE TABLE IF NOT EXISTS goods_receipt_reversals (
 receipt_id INT NOT NULL PRIMARY KEY,
 reason VARCHAR(1000) NOT NULL,
 reversed_by INT NOT NULL,
 reversed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(receipt_id) REFERENCES goods_receipts(id),
 FOREIGN KEY(reversed_by) REFERENCES app_users(id),
 INDEX(reversed_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS production_reversals (
 production_id INT NOT NULL PRIMARY KEY,
 reason VARCHAR(1000) NOT NULL,
 reversed_by INT NOT NULL,
 reversed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(production_id) REFERENCES production_orders(id),
 FOREIGN KEY(reversed_by) REFERENCES app_users(id),
 INDEX(reversed_at)
) ENGINE=InnoDB;

ALTER TABLE goods_receipt_lines
 ADD COLUMN IF NOT EXISTS stock_before DECIMAL(20,6) NULL,
 ADD COLUMN IF NOT EXISTS average_cost_before DECIMAL(28,12) NULL;
ALTER TABLE production_materials
 ADD COLUMN IF NOT EXISTS unit_cost DECIMAL(28,12) NULL,
 ADD COLUMN IF NOT EXISTS stock_before DECIMAL(20,6) NULL;
ALTER TABLE production_orders MODIFY status ENUM('planned','in_progress','completed','cancelled','reversed') NOT NULL DEFAULT 'planned';

INSERT IGNORE INTO app_permissions(code,label,module,implemented)
 VALUES('production.reverse','Batalkan hasil produksi dengan alasan','Produksi',1);
INSERT IGNORE INTO app_role_permissions(role_code,permission_code)
 SELECT code,'production.reverse' FROM app_roles WHERE code IN ('dev','owner','admin');
