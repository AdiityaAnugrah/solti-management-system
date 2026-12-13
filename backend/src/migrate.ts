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
 for (const name of (await readdir(dir)).filter(n=>n.endsWith('.sql')).sort()) {
  const sql=await readFile(dir+name,'utf8'), hash=createHash('sha256').update(sql).digest('hex');
  const [old] = await c.execute<mysql.RowDataPacket[]>('SELECT checksum FROM schema_migrations WHERE name=?',[name]);
  if(old.length) { if(old[0].checksum!==hash) throw new Error(`Checksum migrasi berubah: ${name}`); console.log(`SKIP ${name}`); continue; }
  await c.query(sql); await c.execute('INSERT INTO schema_migrations(name,checksum) VALUES(?,?)',[name,hash]); console.log(`APPLIED ${name}`);
 }
 console.log(`READY ${config.db.database}; tidak ada data usaha contoh yang dimasukkan.`);
} finally { if(locked)await c.execute('SELECT RELEASE_LOCK(?)',[lockName]);await c.end(); }
