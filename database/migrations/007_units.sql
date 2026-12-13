CREATE TABLE measurement_units (
 code VARCHAR(30) PRIMARY KEY, label VARCHAR(80) NOT NULL, symbol VARCHAR(20) NOT NULL,
 dimension ENUM('mass','volume','count','package','custom') NOT NULL,
 base_code VARCHAR(30) NOT NULL, factor DECIMAL(28,12) NOT NULL,
 system_unit BOOLEAN NOT NULL DEFAULT FALSE, active BOOLEAN NOT NULL DEFAULT TRUE,
 CHECK(factor>0), INDEX(base_code)
) ENGINE=InnoDB;
INSERT INTO measurement_units(code,label,symbol,dimension,base_code,factor,system_unit) VALUES
 ('gram','Gram','g','mass','gram',1,1),('kg','Kilogram','kg','mass','gram',1000,1),
 ('mg','Miligram','mg','mass','gram',0.001,1),('ons','Ons Indonesia (100 gram)','ons','mass','gram',100,1),
 ('kuintal','Kuintal','kuintal','mass','gram',100000,1),('ton','Ton metrik','ton','mass','gram',1000000,1),
 ('ml','Mililiter','ml','volume','ml',1,1),('liter','Liter','L','volume','ml',1000,1),
 ('cl','Sentiliter','cl','volume','ml',10,1),('dl','Desiliter','dl','volume','ml',100,1),
 ('m3','Meter kubik','m³','volume','ml',1000000,1),
 ('pcs','Pieces / buah','pcs','count','pcs',1,1),('each','Each / satu buah','each','count','pcs',1,1),
 ('buah','Buah','buah','count','pcs',1,1),('unit','Unit','unit','count','pcs',1,1),
 ('lusin','Lusin (12 pcs)','lusin','count','pcs',12,1),('gross','Gross (144 pcs)','gross','count','pcs',144,1),
 ('kodi','Kodi (20 pcs)','kodi','count','pcs',20,1),('pasang','Pasang (2 pcs)','pasang','count','pcs',2,1),
 ('pack','Pack','pack','package','pack',1,1),('bungkus','Bungkus','bungkus','package','bungkus',1,1),
 ('sachet','Sachet','sachet','package','sachet',1,1),('box','Box','box','package','box',1,1),
 ('dus','Dus','dus','package','dus',1,1),('karton','Karton','karton','package','karton',1,1),
 ('botol','Botol','botol','package','botol',1,1),('kaleng','Kaleng','kaleng','package','kaleng',1,1),
 ('karung','Karung','karung','package','karung',1,1),('sak','Sak','sak','package','sak',1,1),
 ('roll','Roll','roll','package','roll',1,1),('lembar','Lembar','lembar','package','lembar',1,1),
 ('cup','Cup','cup','package','cup',1,1),('tray','Tray','tray','package','tray',1,1),
 ('porsi','Porsi','porsi','custom','porsi',1,1),('shot','Shot','shot','custom','shot',1,1),
 ('batch','Batch','batch','custom','batch',1,1),('set','Set','set','custom','set',1,1);
ALTER TABLE measurement_units ADD CONSTRAINT measurement_unit_base FOREIGN KEY(base_code) REFERENCES measurement_units(code);
ALTER TABLE items MODIFY unit VARCHAR(30) NOT NULL;
ALTER TABLE items ADD CONSTRAINT item_measurement_unit FOREIGN KEY(unit) REFERENCES measurement_units(code);
ALTER TABLE purchase_lines MODIFY unit VARCHAR(30) NOT NULL;
