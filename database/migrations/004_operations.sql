ALTER TABLE items ADD COLUMN average_cost DECIMAL(28,12) NOT NULL DEFAULT 0;
UPDATE items i SET average_cost=COALESCE((SELECT SUM(l.quantity*l.unit_cost)/NULLIF(SUM(l.quantity),0) FROM stock_lots l WHERE l.item_id=i.id),0);
ALTER TABLE stock_lots ADD COLUMN blocked_qty DECIMAL(20,6) NOT NULL DEFAULT 0;
ALTER TABLE stock_lots ADD CONSTRAINT lot_quantity_nonnegative CHECK(quantity>=0 AND blocked_qty>=0 AND blocked_qty<=quantity);
ALTER TABLE stock_movements ADD COLUMN unit_cost DECIMAL(28,12) NOT NULL DEFAULT 0;
UPDATE stock_movements m JOIN stock_lots l ON l.id=m.lot_id SET m.unit_cost=l.unit_cost;
CREATE TABLE suppliers (
 id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(150) NOT NULL, contact VARCHAR(100) NOT NULL DEFAULT '',
 phone VARCHAR(50) NOT NULL DEFAULT '', address VARCHAR(500) NOT NULL DEFAULT '',
 notes VARCHAR(1000) NOT NULL DEFAULT '', active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX(name)
) ENGINE=InnoDB;
CREATE TABLE purchase_orders (
 id INT AUTO_INCREMENT PRIMARY KEY, supplier_id INT NOT NULL, supplier_name VARCHAR(150) NOT NULL,
 status ENUM('draft','ordered','partial','received','closed','cancelled') NOT NULL DEFAULT 'draft',
 order_total DECIMAL(20,6) NOT NULL, received_total DECIMAL(20,6) NOT NULL DEFAULT 0,
 paid_total DECIMAL(20,6) NOT NULL DEFAULT 0, due_date DATE NULL, notes VARCHAR(2000) NOT NULL DEFAULT '',
 cancel_reason VARCHAR(1000) NULL, version INT NOT NULL DEFAULT 1, created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(supplier_id) REFERENCES suppliers(id), FOREIGN KEY(created_by) REFERENCES app_users(id),
 CHECK(paid_total>=0 AND paid_total<=received_total), INDEX(status), INDEX(due_date)
) ENGINE=InnoDB;
CREATE TABLE purchase_lines (
 id INT AUTO_INCREMENT PRIMARY KEY, purchase_id INT NOT NULL, item_id INT NOT NULL,
 item_name VARCHAR(150) NOT NULL, unit VARCHAR(10) NOT NULL,
 packages DECIMAL(20,6) NOT NULL, received_packages DECIMAL(20,6) NOT NULL DEFAULT 0,
 package_qty DECIMAL(20,6) NOT NULL, package_cost DECIMAL(20,6) NOT NULL,
 FOREIGN KEY(purchase_id) REFERENCES purchase_orders(id), FOREIGN KEY(item_id) REFERENCES items(id),
 UNIQUE(purchase_id,item_id), CHECK(packages>0 AND package_qty>0 AND received_packages>=0 AND received_packages<=packages)
) ENGINE=InnoDB;
CREATE TABLE goods_receipts (
 id INT AUTO_INCREMENT PRIMARY KEY, purchase_id INT NOT NULL, reference VARCHAR(80) NOT NULL,
 total DECIMAL(20,6) NOT NULL, notes VARCHAR(1000) NOT NULL DEFAULT '', created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(purchase_id,reference), FOREIGN KEY(purchase_id) REFERENCES purchase_orders(id), FOREIGN KEY(created_by) REFERENCES app_users(id)
) ENGINE=InnoDB;
CREATE TABLE goods_receipt_lines (
 id INT AUTO_INCREMENT PRIMARY KEY, receipt_id INT NOT NULL, purchase_line_id INT NOT NULL, lot_id INT NOT NULL,
 packages DECIMAL(20,6) NOT NULL, base_qty DECIMAL(20,6) NOT NULL,
 package_cost DECIMAL(20,6) NOT NULL, line_total DECIMAL(20,6) NOT NULL,
 FOREIGN KEY(receipt_id) REFERENCES goods_receipts(id), FOREIGN KEY(purchase_line_id) REFERENCES purchase_lines(id), FOREIGN KEY(lot_id) REFERENCES stock_lots(id), UNIQUE(receipt_id,purchase_line_id)
) ENGINE=InnoDB;
CREATE TABLE supplier_payments (
 id INT AUTO_INCREMENT PRIMARY KEY, purchase_id INT NOT NULL, amount DECIMAL(20,6) NOT NULL,
 reference VARCHAR(80) NOT NULL, method ENUM('cash','transfer','other') NOT NULL,
 notes VARCHAR(1000) NOT NULL DEFAULT '', created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(purchase_id,reference), FOREIGN KEY(purchase_id) REFERENCES purchase_orders(id), FOREIGN KEY(created_by) REFERENCES app_users(id), CHECK(amount>0)
) ENGINE=InnoDB;
CREATE TABLE stock_adjustments (
 id INT AUTO_INCREMENT PRIMARY KEY, item_id INT NOT NULL, lot_id INT NOT NULL,
 kind ENUM('waste','count') NOT NULL, status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
 book_qty DECIMAL(20,6) NOT NULL, observed_qty DECIMAL(20,6) NULL, delta DECIMAL(20,6) NOT NULL,
 reason VARCHAR(1000) NOT NULL, decision_reason VARCHAR(1000) NOT NULL DEFAULT '',
 requested_by INT NOT NULL, decided_by INT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at DATETIME NULL,
 FOREIGN KEY(item_id) REFERENCES items(id), FOREIGN KEY(lot_id) REFERENCES stock_lots(id),
 FOREIGN KEY(requested_by) REFERENCES app_users(id), FOREIGN KEY(decided_by) REFERENCES app_users(id), INDEX(status)
) ENGINE=InnoDB;
CREATE TABLE production_orders (
 id INT AUTO_INCREMENT PRIMARY KEY, recipe_id INT NOT NULL, recipe_version_id INT NOT NULL,
 recipe_name VARCHAR(150) NOT NULL, batches DECIMAL(16,6) NOT NULL, scheduled_on DATE NOT NULL,
 expected_qty INT NOT NULL, status ENUM('planned','completed','cancelled') NOT NULL DEFAULT 'planned',
 document LONGTEXT NOT NULL, calculation LONGTEXT NOT NULL, notes VARCHAR(2000) NOT NULL DEFAULT '',
 good_qty INT NULL, bad_qty INT NULL, yield_reason VARCHAR(1000) NOT NULL DEFAULT '',
 material_cost DECIMAL(20,6) NULL, extra_cost DECIMAL(20,6) NULL, total_cost DECIMAL(20,6) NULL, unit_cost DECIMAL(28,12) NULL,
 created_by INT NOT NULL, completed_by INT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at DATETIME NULL,
 FOREIGN KEY(recipe_id) REFERENCES recipes(id), FOREIGN KEY(recipe_version_id) REFERENCES recipe_versions(id),
 FOREIGN KEY(created_by) REFERENCES app_users(id), FOREIGN KEY(completed_by) REFERENCES app_users(id), INDEX(status), INDEX(scheduled_on)
) ENGINE=InnoDB;
CREATE TABLE production_materials (
 id INT AUTO_INCREMENT PRIMARY KEY, production_id INT NOT NULL, item_id INT NOT NULL,
 planned_qty DECIMAL(20,6) NOT NULL, actual_qty DECIMAL(20,6) NOT NULL, reason VARCHAR(1000) NOT NULL DEFAULT '',
 total_cost DECIMAL(20,6) NOT NULL, FOREIGN KEY(production_id) REFERENCES production_orders(id), FOREIGN KEY(item_id) REFERENCES items(id), UNIQUE(production_id,item_id)
) ENGINE=InnoDB;
CREATE TABLE finished_lots (
 id INT AUTO_INCREMENT PRIMARY KEY, production_id INT NOT NULL UNIQUE, recipe_id INT NOT NULL,
 quantity INT NOT NULL, initial_qty INT NOT NULL, unit_cost DECIMAL(28,12) NOT NULL, expires_on DATE NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(production_id) REFERENCES production_orders(id), FOREIGN KEY(recipe_id) REFERENCES recipes(id), CHECK(quantity>=0 AND quantity<=initial_qty)
) ENGINE=InnoDB;
CREATE TABLE finished_movements (
 id INT AUTO_INCREMENT PRIMARY KEY, lot_id INT NOT NULL, quantity INT NOT NULL,
 kind VARCHAR(30) NOT NULL, reference VARCHAR(120) NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(lot_id) REFERENCES finished_lots(id)
) ENGINE=InnoDB;
UPDATE app_permissions SET implemented=1 WHERE code IN ('stock.adjust','stock.approve','purchases.read','purchases.write','purchases.receive','purchases.pay','production.read','production.write');
