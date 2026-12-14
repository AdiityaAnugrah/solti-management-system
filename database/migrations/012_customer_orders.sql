CREATE TABLE customers (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(150) NOT NULL,
 phone VARCHAR(50) NOT NULL,
 email VARCHAR(190) NULL,
 address VARCHAR(500) NOT NULL DEFAULT '',
 notes VARCHAR(1000) NOT NULL DEFAULT '',
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(created_by) REFERENCES app_users(id),
 INDEX(name), INDEX(phone), INDEX(active)
) ENGINE=InnoDB;

CREATE TABLE customer_orders (
 id INT AUTO_INCREMENT PRIMARY KEY,
 reference VARCHAR(40) NOT NULL UNIQUE,
 customer_id INT NOT NULL,
 fulfillment_type ENUM('pickup','delivery') NOT NULL,
 scheduled_date DATE NOT NULL,
 scheduled_time TIME NULL,
 delivery_address VARCHAR(500) NOT NULL DEFAULT '',
 status ENUM('confirmed','scheduled','in_production','ready','fulfilled','cancelled') NOT NULL DEFAULT 'confirmed',
 total_amount DECIMAL(20,6) NOT NULL,
 notes VARCHAR(2000) NOT NULL DEFAULT '',
 version INT NOT NULL DEFAULT 1,
 created_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(customer_id) REFERENCES customers(id),
 FOREIGN KEY(created_by) REFERENCES app_users(id),
 CHECK(total_amount>=0), INDEX(status,scheduled_date,scheduled_time), INDEX(customer_id,created_at)
) ENGINE=InnoDB;

CREATE TABLE customer_order_lines (
 id INT AUTO_INCREMENT PRIMARY KEY,
 order_id INT NOT NULL,
 recipe_id INT NOT NULL,
 recipe_version INT NOT NULL,
 product_sku VARCHAR(50) NOT NULL,
 product_name VARCHAR(150) NOT NULL,
 quantity INT NOT NULL,
 unit_price DECIMAL(20,6) NOT NULL,
 line_total DECIMAL(20,6) NOT NULL,
 notes VARCHAR(500) NOT NULL DEFAULT '',
 FOREIGN KEY(order_id) REFERENCES customer_orders(id),
 FOREIGN KEY(recipe_id) REFERENCES recipes(id),
 UNIQUE(order_id,recipe_id), CHECK(quantity>0 AND unit_price>=0 AND line_total>=0)
) ENGINE=InnoDB;

CREATE TABLE order_payments (
 id INT AUTO_INCREMENT PRIMARY KEY,
 order_id INT NOT NULL,
 kind ENUM('payment','refund') NOT NULL,
 amount DECIMAL(20,6) NOT NULL,
 method ENUM('cash','transfer','other') NOT NULL,
 reference VARCHAR(100) NOT NULL DEFAULT '',
 notes VARCHAR(500) NOT NULL DEFAULT '',
 recorded_by INT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES customer_orders(id),
 FOREIGN KEY(recorded_by) REFERENCES app_users(id),
 CHECK(amount>0), INDEX(order_id,created_at)
) ENGINE=InnoDB;

CREATE TABLE order_fulfillments (
 order_id INT PRIMARY KEY,
 sale_id INT NOT NULL UNIQUE,
 fulfilled_by INT NOT NULL,
 fulfilled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES customer_orders(id),
 FOREIGN KEY(sale_id) REFERENCES sales(id),
 FOREIGN KEY(fulfilled_by) REFERENCES app_users(id)
) ENGINE=InnoDB;

UPDATE app_permissions SET label='Lihat pesanan dan pelanggan',implemented=1 WHERE code='orders.read';
UPDATE app_permissions SET label='Buat pesanan dan ubah alur pemenuhan',implemented=1 WHERE code='orders.write';
UPDATE app_permissions SET label='Catat pembayaran dan refund pesanan',implemented=1 WHERE code='orders.pay';
