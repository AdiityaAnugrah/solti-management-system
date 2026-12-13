ALTER TABLE stock_lots ADD COLUMN reserved_qty DECIMAL(20,6) NOT NULL DEFAULT 0;
ALTER TABLE stock_lots ADD CONSTRAINT lot_reservation_bounds CHECK(reserved_qty>=0 AND blocked_qty+reserved_qty<=quantity);
ALTER TABLE production_orders MODIFY status ENUM('planned','in_progress','completed','cancelled') NOT NULL DEFAULT 'planned';
CREATE TABLE production_reservations (
 production_id INT NOT NULL, lot_id INT NOT NULL, quantity DECIMAL(20,6) NOT NULL,
 PRIMARY KEY(production_id,lot_id), FOREIGN KEY(production_id) REFERENCES production_orders(id),
 FOREIGN KEY(lot_id) REFERENCES stock_lots(id), CHECK(quantity>0)
) ENGINE=InnoDB;
