import mysql from 'mysql2/promise';
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
if (!/^[a-zA-Z0-9_]+$/.test(config.db.database)) throw new Error('Nama database tidak valid.');
if(config.production&&process.env.MIGRATION_ACK_BACKUP!=='yes')throw new Error('Konfirmasi backup dan rehearsal melalui MIGRATION_ACK_BACKUP=yes sebelum migrasi produksi.');
const migrationUser=process.env.MIGRATION_DB_USER||config.db.user,migrationPassword=process.env.MIGRATION_DB_PASSWORD||config.db.password;
const c = await mysql.createConnection({ ...config.db,user:migrationUser,password:migrationPassword,database: undefined, multipleStatements: true });
const lockName='solti:migrate:'+createHash('sha256').update(config.db.database).digest('hex').slice(0,40);let locked=false;
try {
 const [lock]=await c.execute<mysql.RowDataPacket[]>('SELECT GET_LOCK(?,10) acquired',[lockName]);if(Number(lock[0].acquired)!==1)throw Error('Migrator lain masih memegang lock database.');locked=true;
 await c.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
 await c.query(`USE \`${config.db.database}\``);
 await c.query('CREATE TABLE IF NOT EXISTS schema_migrations(name VARCHAR(190) PRIMARY KEY, checksum CHAR(64) NOT NULL, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
 const dir = fileURLToPath(new URL('../../database/migrations/', import.meta.url));
async function reconcilePreexistingCustomerOrders(sql:string,hash:string){
 const name='012_customer_orders.sql';
 const tables={
  customers:['id','name','phone','email','address','notes','active','created_by','created_at','updated_at'],
  customer_orders:['id','reference','customer_id','fulfillment_type','scheduled_date','scheduled_time','delivery_address','status','total_amount','notes','version','created_by','created_at','updated_at'],
  customer_order_lines:['id','order_id','recipe_id','recipe_version','product_sku','product_name','quantity','unit_price','line_total','notes'],
  order_payments:['id','order_id','kind','amount','method','reference','notes','recorded_by','created_at'],
  order_fulfillments:['order_id','sale_id','fulfilled_by','fulfilled_at']
 };
 const [existing]=await c.execute<mysql.RowDataPacket[]>("SELECT table_name FROM information_schema.tables WHERE table_schema=? AND table_type='BASE TABLE' AND table_name IN (?,?,?,?,?)",[config.db.database,...Object.keys(tables)]);
 if(!existing.length)return false;
 if(existing.length!==Object.keys(tables).length)throw new Error('Migrasi 012 memiliki tabel parsial tanpa catatan checksum; hentikan untuk audit manual.');
 const [columns]=await c.execute<mysql.RowDataPacket[]>('SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=? AND table_name IN (?,?,?,?,?)',[config.db.database,...Object.keys(tables)]);
 for(const [table,required] of Object.entries(tables)){
  const found=new Set(columns.filter(row=>row.table_name===table).map(row=>String(row.column_name)));
  if(required.some(column=>!found.has(column)))throw new Error(`Migrasi 012 belum lengkap: kolom wajib ${table} tidak seluruhnya tersedia.`);
 }
 const expectedForeignKeys=[
  ['customers','created_by','app_users','id'],['customer_orders','customer_id','customers','id'],['customer_orders','created_by','app_users','id'],
  ['customer_order_lines','order_id','customer_orders','id'],['customer_order_lines','recipe_id','recipes','id'],
  ['order_payments','order_id','customer_orders','id'],['order_payments','recorded_by','app_users','id'],
  ['order_fulfillments','order_id','customer_orders','id'],['order_fulfillments','sale_id','sales','id'],['order_fulfillments','fulfilled_by','app_users','id']
 ];
 const [foreignKeys]=await c.execute<mysql.RowDataPacket[]>('SELECT table_name,column_name,referenced_table_name,referenced_column_name FROM information_schema.key_column_usage WHERE table_schema=? AND table_name IN (?,?,?,?,?) AND referenced_table_name IS NOT NULL',[config.db.database,...Object.keys(tables)]);
 for(const [table,column,refTable,refColumn] of expectedForeignKeys)if(!foreignKeys.some(row=>row.table_name===table&&row.column_name===column&&row.referenced_table_name===refTable&&row.referenced_column_name===refColumn))throw new Error(`Migrasi 012 belum lengkap: foreign key ${table}.${column} tidak ditemukan.`);
 const [uniqueIndexes]=await c.execute<mysql.RowDataPacket[]>('SELECT table_name,index_name,GROUP_CONCAT(column_name ORDER BY seq_in_index) columns FROM information_schema.statistics WHERE table_schema=? AND table_name IN (?,?,?,?,?) AND non_unique=0 GROUP BY table_name,index_name',[config.db.database,...Object.keys(tables)]);
 const hasUnique=(table:string,columns:string)=>uniqueIndexes.some(row=>row.table_name===table&&row.columns===columns);
 for(const [table,columns] of [['customer_orders','reference'],['customer_order_lines','order_id,recipe_id'],['order_fulfillments','order_id'],['order_fulfillments','sale_id']])if(!hasUnique(table,columns))throw new Error(`Migrasi 012 belum lengkap: unique key ${table}(${columns}) tidak ditemukan.`);
 const [checks]=await c.execute<mysql.RowDataPacket[]>('SELECT table_name FROM information_schema.table_constraints WHERE constraint_schema=? AND constraint_type=\'CHECK\' AND table_name IN (?,?,?,?,?)',[config.db.database,...Object.keys(tables)]);
 for(const table of ['customer_orders','customer_order_lines','order_payments'])if(!checks.some(row=>row.table_name===table))throw new Error(`Migrasi 012 belum lengkap: constraint CHECK pada ${table} tidak ditemukan.`);
 const [permissions]=await c.execute<mysql.RowDataPacket[]>('SELECT code FROM app_permissions WHERE code IN (\'orders.read\',\'orders.write\',\'orders.pay\')');
 if(permissions.length!==3)throw new Error('Migrasi 012 belum lengkap: izin pesanan belum terdaftar.');
 const updates=sql.match(/UPDATE\s+app_permissions\b[^;]*;/gi)||[];
 if(updates.length!==3)throw new Error('Migrasi 012 tidak berisi tiga pembaruan izin yang diharapkan.');
 for(const statement of updates)await c.query(statement);
 await c.execute('INSERT INTO schema_migrations(name,checksum) VALUES(?,?)',[name,hash]);
 console.log('RECONCILED 012_customer_orders.sql; schema lengkap diverifikasi, label/izin diperbarui, checksum dicatat.');
 return true;
}
 for (const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort()) {
  const sql=await readFile(dir+name,'utf8'), hash=createHash('sha256').update(sql).digest('hex');
  const [old] = await c.execute<mysql.RowDataPacket[]>('SELECT checksum FROM schema_migrations WHERE name=?',[name]);
  if(old.length) { if(old[0].checksum!==hash) throw new Error(`Checksum migrasi berubah: ${name}`); console.log(`SKIP ${name}`); continue; }
 if(name==='012_customer_orders.sql'&&await reconcilePreexistingCustomerOrders(sql,hash))continue;
  await c.query(sql); await c.execute('INSERT INTO schema_migrations(name,checksum) VALUES(?,?)',[name,hash]); console.log(`APPLIED ${name}`);
 }
 console.log(`READY ${config.db.database}; tidak ada data usaha contoh yang dimasukkan.`);
} finally { if(locked)await c.execute('SELECT RELEASE_LOCK(?)',[lockName]);await c.end(); }
