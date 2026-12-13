CREATE TABLE sales_scopes (
 id INT AUTO_INCREMENT PRIMARY KEY, business_date DATE NOT NULL, channel VARCHAR(30) NOT NULL DEFAULT 'store',
 revision INT NOT NULL DEFAULT 0, closed BOOLEAN NOT NULL DEFAULT FALSE,
 UNIQUE(business_date,channel)
) ENGINE=InnoDB;
CREATE TABLE sales (
 id INT AUTO_INCREMENT PRIMARY KEY, scope_id INT NOT NULL, reference VARCHAR(80) NOT NULL UNIQUE,
 mode ENUM('transaction','additional','total') NOT NULL, source VARCHAR(100) NOT NULL,
 payment_method ENUM('cash','transfer','other') NOT NULL, notes VARCHAR(1000) NOT NULL DEFAULT '',
 net_total DECIMAL(20,6) NOT NULL, cogs DECIMAL(20,6) NOT NULL, created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(scope_id) REFERENCES sales_scopes(id), FOREIGN KEY(created_by) REFERENCES app_users(id),
 CHECK(net_total>=0 AND cogs>=0), INDEX(scope_id)
) ENGINE=InnoDB;
CREATE TABLE sale_lines (
 id INT AUTO_INCREMENT PRIMARY KEY, sale_id INT NOT NULL, recipe_id INT NOT NULL,
 product_name VARCHAR(150) NOT NULL, quantity INT NOT NULL, net_total DECIMAL(20,6) NOT NULL,
 cogs DECIMAL(20,6) NOT NULL,
 FOREIGN KEY(sale_id) REFERENCES sales(id), FOREIGN KEY(recipe_id) REFERENCES recipes(id),
 UNIQUE(sale_id,recipe_id), CHECK(quantity>0 AND net_total>=0 AND cogs>=0)
) ENGINE=InnoDB;
CREATE TABLE sale_allocations (
 sale_line_id INT NOT NULL, lot_id INT NOT NULL, quantity INT NOT NULL, unit_cost DECIMAL(28,12) NOT NULL,
 PRIMARY KEY(sale_line_id,lot_id), FOREIGN KEY(sale_line_id) REFERENCES sale_lines(id),
 FOREIGN KEY(lot_id) REFERENCES finished_lots(id), CHECK(quantity>0)
) ENGINE=InnoDB;
UPDATE app_permissions SET implemented=1 WHERE code IN ('sales.read','sales.write');
UPDATE app_permissions SET label='Buka ulang scope penjualan dengan alasan',implemented=1 WHERE code='sales.reverse';
