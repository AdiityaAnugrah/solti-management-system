ALTER TABLE sales
 ADD COLUMN status ENUM('posted','voided') NOT NULL DEFAULT 'posted',
 ADD COLUMN void_reason VARCHAR(1000) NULL,
 ADD COLUMN voided_by INT NULL,
 ADD COLUMN voided_at DATETIME NULL,
 ADD CONSTRAINT fk_sales_voided_by FOREIGN KEY(voided_by) REFERENCES app_users(id);
CREATE TABLE sale_returns (
 id INT AUTO_INCREMENT PRIMARY KEY, sale_id INT NOT NULL, reference VARCHAR(80) NOT NULL UNIQUE,
 reason VARCHAR(1000) NOT NULL, refund_method ENUM('cash','transfer','other') NOT NULL,
 refund_total DECIMAL(20,6) NOT NULL, created_by INT NOT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(sale_id) REFERENCES sales(id), FOREIGN KEY(created_by) REFERENCES app_users(id), CHECK(refund_total>=0), INDEX(sale_id)
) ENGINE=InnoDB;
CREATE TABLE sale_return_lines (
 id INT AUTO_INCREMENT PRIMARY KEY, return_id INT NOT NULL, sale_line_id INT NOT NULL,
 quantity INT NOT NULL, refund_total DECIMAL(20,6) NOT NULL, cogs DECIMAL(20,6) NOT NULL,
 disposition ENUM('restock','discard') NOT NULL,
 FOREIGN KEY(return_id) REFERENCES sale_returns(id), FOREIGN KEY(sale_line_id) REFERENCES sale_lines(id),
 CHECK(quantity>0 AND refund_total>=0 AND cogs>=0), INDEX(sale_line_id)
) ENGINE=InnoDB;
CREATE TABLE sale_return_allocations (
 return_line_id INT NOT NULL, lot_id INT NOT NULL, quantity INT NOT NULL, unit_cost DECIMAL(28,12) NOT NULL,
 PRIMARY KEY(return_line_id,lot_id), FOREIGN KEY(return_line_id) REFERENCES sale_return_lines(id),
 FOREIGN KEY(lot_id) REFERENCES finished_lots(id), CHECK(quantity>0)
) ENGINE=InnoDB;
CREATE TABLE finished_stock_adjustments (
 id INT AUTO_INCREMENT PRIMARY KEY, lot_id INT NOT NULL, kind ENUM('waste','count') NOT NULL,
 status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending', book_qty INT NOT NULL,
 requested_qty INT NOT NULL, delta INT NOT NULL, reason VARCHAR(1000) NOT NULL,
 decision_reason VARCHAR(1000) NOT NULL DEFAULT '', requested_by INT NOT NULL, decided_by INT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at DATETIME NULL,
 FOREIGN KEY(lot_id) REFERENCES finished_lots(id), FOREIGN KEY(requested_by) REFERENCES app_users(id),
 FOREIGN KEY(decided_by) REFERENCES app_users(id), CHECK(book_qty>=0 AND requested_qty>=0 AND delta<>0), INDEX(status)
) ENGINE=InnoDB;
ALTER TABLE finished_lots MODIFY production_id INT NULL;
ALTER TABLE finished_lots ADD COLUMN adjustment_id INT NULL UNIQUE,
 ADD CONSTRAINT fk_finished_lot_adjustment FOREIGN KEY(adjustment_id) REFERENCES finished_stock_adjustments(id);
UPDATE app_permissions SET implemented=1 WHERE code IN ('sales.reverse','stock.adjust','stock.approve');
UPDATE app_permissions SET label='Retur atau batalkan penjualan dengan alasan',implemented=1 WHERE code='sales.reverse';
INSERT IGNORE INTO app_role_permissions(role_code,permission_code) VALUES
 ('manager','sales.reverse'),('manager','stock.adjust'),('manager','stock.approve');
