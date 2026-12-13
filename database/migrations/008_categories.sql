CREATE TABLE category_tree_locks (kind ENUM('item','product') PRIMARY KEY) ENGINE=InnoDB;
INSERT INTO category_tree_locks VALUES('item'),('product');
CREATE TABLE categories (
 id INT AUTO_INCREMENT PRIMARY KEY, kind ENUM('item','product') NOT NULL,
 name VARCHAR(80) NOT NULL, name_key VARCHAR(240) NOT NULL, parent_id INT NULL,
 parent_key INT GENERATED ALWAYS AS (COALESCE(parent_id,0)) STORED,
 sort_order INT NOT NULL DEFAULT 0, active BOOLEAN NOT NULL DEFAULT TRUE, version INT NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(kind,parent_key,name_key), UNIQUE(id,kind),
 FOREIGN KEY(parent_id,kind) REFERENCES categories(id,kind), CHECK(sort_order>=0)
) ENGINE=InnoDB;
INSERT INTO categories(kind,name,name_key,sort_order) VALUES
 ('item','Bahan baku','bahan baku',10),('item','Kemasan','kemasan',20),('item','Perlengkapan','perlengkapan',30),
 ('product','Bakery','bakery',10),('product','Minuman','minuman',20),('product','Pastry','pastry',30),('product','Dessert','dessert',40);
INSERT INTO categories(kind,name,name_key,parent_id,sort_order)
 SELECT 'item',x.name,LOWER(x.name),p.id,x.ord FROM (
 SELECT 'Tepung & bahan kue' name,10 ord UNION ALL SELECT 'Susu & olahan',20 UNION ALL
 SELECT 'Kopi & minuman',30 UNION ALL SELECT 'Sirup & perisa',40 UNION ALL SELECT 'Bumbu & pemanis',50
 ) x JOIN categories p ON p.kind='item' AND p.name_key='bahan baku' AND p.parent_id IS NULL;
INSERT INTO categories(kind,name,name_key,parent_id,sort_order)
 SELECT 'product',x.name,LOWER(x.name),p.id,x.ord FROM (
 SELECT 'Breads' name,'bakery' parent,10 ord UNION ALL SELECT 'Salt Bread','bakery',20 UNION ALL
 SELECT 'Kopi','minuman',10 UNION ALL SELECT 'Non-kopi','minuman',20
 ) x JOIN categories p ON p.kind='product' AND p.name_key=x.parent AND p.parent_id IS NULL;
INSERT INTO categories(kind,name,name_key,parent_id,sort_order)
 SELECT 'product',x.name,LOWER(x.name),p.id,x.ord FROM (
 SELECT 'Espresso' name,10 ord UNION ALL SELECT 'Kopi susu',20
 ) x JOIN categories p ON p.kind='product' AND p.name_key='kopi';
UPDATE items SET category='Tanpa kategori' WHERE TRIM(category)='';
UPDATE recipes SET category='Tanpa kategori' WHERE TRIM(category)='';
INSERT INTO categories(kind,name,name_key)
 SELECT 'item',MIN(TRIM(REGEXP_REPLACE(i.category,'[[:space:]]+',' '))),LOWER(TRIM(REGEXP_REPLACE(i.category,'[[:space:]]+',' ')))
 FROM items i WHERE NOT EXISTS(SELECT 1 FROM categories c WHERE c.kind='item' AND c.name_key=LOWER(TRIM(REGEXP_REPLACE(i.category,'[[:space:]]+',' '))))
 GROUP BY LOWER(TRIM(REGEXP_REPLACE(i.category,'[[:space:]]+',' ')));
INSERT INTO categories(kind,name,name_key)
 SELECT 'product',MIN(TRIM(REGEXP_REPLACE(r.category,'[[:space:]]+',' '))),LOWER(TRIM(REGEXP_REPLACE(r.category,'[[:space:]]+',' ')))
 FROM recipes r WHERE NOT EXISTS(SELECT 1 FROM categories c WHERE c.kind='product' AND c.name_key=LOWER(TRIM(REGEXP_REPLACE(r.category,'[[:space:]]+',' '))))
 GROUP BY LOWER(TRIM(REGEXP_REPLACE(r.category,'[[:space:]]+',' ')));
ALTER TABLE items ADD category_id INT NULL;
ALTER TABLE recipes ADD category_id INT NULL;
UPDATE items i SET category_id=(SELECT MIN(c.id) FROM categories c WHERE c.kind='item' AND c.name_key=LOWER(TRIM(REGEXP_REPLACE(i.category,'[[:space:]]+',' '))));
UPDATE recipes r SET category_id=(SELECT MIN(c.id) FROM categories c WHERE c.kind='product' AND c.name_key=LOWER(TRIM(REGEXP_REPLACE(r.category,'[[:space:]]+',' '))));
UPDATE items i JOIN categories c ON c.id=i.category_id SET i.category=c.name;
UPDATE recipes r JOIN categories c ON c.id=r.category_id SET r.category=c.name;
ALTER TABLE items MODIFY category_id INT NOT NULL, ADD FOREIGN KEY(category_id) REFERENCES categories(id), ADD INDEX(category_id);
ALTER TABLE recipes MODIFY category_id INT NOT NULL, ADD FOREIGN KEY(category_id) REFERENCES categories(id), ADD INDEX(category_id);
