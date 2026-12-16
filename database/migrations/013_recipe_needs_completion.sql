ALTER TABLE recipes
 MODIFY status ENUM('draft','needs_completion','published','archived') NOT NULL DEFAULT 'draft';

ALTER TABLE recipe_versions
 MODIFY status ENUM('draft','needs_completion','published') NOT NULL;

INSERT INTO categories(kind,name,name_key,sort_order)
 SELECT 'product','Perlu diklasifikasikan','perlu diklasifikasikan',9999
 WHERE NOT EXISTS(SELECT 1 FROM categories WHERE kind='product' AND parent_id IS NULL AND name_key='perlu diklasifikasikan');
