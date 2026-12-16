INSERT INTO categories(kind,name,name_key,sort_order)
 SELECT 'item','Perlu ditinjau','perlu ditinjau',9999
 WHERE NOT EXISTS(
  SELECT 1 FROM categories
  WHERE kind='item' AND parent_id IS NULL AND name_key='perlu ditinjau'
 );
