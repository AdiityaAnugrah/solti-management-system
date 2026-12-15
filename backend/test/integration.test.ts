import { test } from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

test('API + MariaDB terisolasi: setup, otorisasi, CSRF, bahan, versi resep, idempotency dan rollback transaksi',async t=>{
 const database='solti_test_'+Date.now()+'_'+randomBytes(3).toString('hex');
 assert.match(database,/^solti_test_\d+_[a-f0-9]{6}$/);
 const admin=await mysql.createConnection({host:'127.0.0.1',user:'root',password:'',multipleStatements:true});
 await admin.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4`);
 process.env.DB_NAME=database;
 const {createApp}=await import('../src/app.js'),{pool}=await import('../src/db.js');
 const app=await createApp();

 let cookie='',csrf='';
 const check=async(name:string,fn:()=>Promise<void>)=>{await fn();console.log('PASS API '+name);};
 const request=async(method:string,url:string,payload?:unknown,key=randomBytes(12).toString('hex'),withCsrf=true)=>{
  const res=await app.inject({method:method as any,url:'/api/v1'+url,payload:payload as any,headers:{...(cookie?{cookie}:{}),...(withCsrf&&csrf?{'x-csrf-token':csrf}:{}),'idempotency-key':key}});return {status:res.statusCode,body:res.json(),res};
 };
 try{
  await admin.query(`USE \`${database}\``);
  await admin.query(await readFile(new URL('../../database/migrations/001_foundation.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/002_rbac.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/003_rbac_integrity.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/004_operations.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/005_reservations.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/006_sales.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/007_units.sql',import.meta.url),'utf8'));
  await admin.query(await readFile(new URL('../../database/migrations/008_categories.sql',import.meta.url),'utf8'));

  await check('database dimulai tanpa data usaha dan tanpa akun',async()=>{const r=await request('GET','/session');assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.setup_required,true);assert.equal((await request('GET','/items')).status,401);});
  await check('setup pemilik sekali, cookie dan CSRF',async()=>{const r=await request('POST','/auth/setup',{name:'Pengguna Uji',email:'owner@example.test',password:'Pengujian!12345'});assert.equal(r.status,200,JSON.stringify(r.body));cookie=r.res.cookies.map(c=>`${c.name}=${c.value}`).join('; ');csrf=r.body.csrf;assert.ok(r.res.cookies[0].httpOnly);assert.equal((await request('POST','/auth/setup',{name:'Uji',email:'other@example.test',password:'Pengujian!12345'})).status,409);});
  const item={name:'Tepung uji',sku:'TEP-TEST',category:'Tepung',kind:'raw',unit:'gram',package_qty:'1000',package_cost:'10000',min_stock:'100',location:'Dapur',supplier:'Supplier uji',expiry_tracking:false,review_days:30,notes:'Fixture tes terisolasi',opening_stock:'2000',expires_on:null};
  let itemId=0,recipeId=0;
  await check('CSRF invalid ditolak sebelum menyimpan',async()=>assert.equal((await request('POST','/items',item,undefined,false)).status,403));
  await check('bahan dan stock awal atomic; retry tidak duplikasi',async()=>{const key='test-item-unique';const a=await request('POST','/items',item,key);assert.equal(a.status,200,JSON.stringify(a.body));itemId=a.body.id;const b=await request('POST','/items',item,key);assert.deepEqual(b.body,a.body);assert.equal((await request('GET','/items')).body.total,1);assert.equal((await request('GET','/stock')).body.data.length,1);assert.equal((await request('POST','/items',{...item,name:'Berbeda'},key)).status,409);});
  await check('tanggal kedaluwarsa wajib sesuai item; validation menolak typo',async()=>{assert.equal((await request('POST','/items',{...item,sku:'EXP',expiry_tracking:true})).status,400);assert.equal((await request('POST','/items',{...item,sku:'EXP',package_qty:'0'})).status,400);assert.equal((await request('POST','/items',{...item,sku:'EXP',unexpected:true})).status,400);});
  await check('kegagalan transaksi tidak menyisakan mutasi',async()=>{const a=await request('POST','/items',item);assert.equal(a.status,409);assert.equal((await request('GET','/stock')).body.data.length,1);});
  const doc={name:'Resep uji',sku:'RSP-TEST',category:'Bakery',production_mode:'stock',yield_qty:'10',order_qty:'1',waste_pct:'0',pricing_mode:'markup',profit_pct:'50',discount_pct:'0',tax_pct:'0',rounding:'1',overhead_enabled:false,costs_confirmed:true,notes:'',status:'published',items:[{item_id:0,quantity:'100',stage:''}],labour:[],expenses:[]};
  await check('publish resep + snapshot desimal',async()=>{doc.items[0].item_id=itemId;const r=await request('POST','/recipes',doc);assert.equal(r.status,200,JSON.stringify(r.body));recipeId=r.body.id;assert.equal(r.body.calculation.unit_cost,'100.000000000000');});
  await check('optimistic locking dan snapshot histori tidak berubah',async()=>{const updated={...item,version:1,package_cost:'20000'};assert.equal((await request('PUT',`/items/${itemId}`,updated)).status,200);assert.equal((await request('PUT',`/items/${itemId}`,updated)).status,409);const old=(await request('GET',`/recipes/${recipeId}/history`)).body.data;assert.equal(JSON.parse(old[0].calculation).unit_cost,'100.000000000000');const preview=await request('POST','/costing/preview',doc);assert.equal(preview.body.unit_cost,'200.000000000000');});
  await check('versi baru immutable; edit versi lama ditolak',async()=>{assert.equal((await request('PUT',`/recipes/${recipeId}`,{...doc,version:1})).status,200);assert.equal((await request('PUT',`/recipes/${recipeId}`,{...doc,version:1})).status,409);assert.equal((await request('GET',`/recipes/${recipeId}/history`)).body.data.length,2);});
  await check('stok dan bahan terpakai tidak dapat diarsipkan',async()=>assert.equal((await request('POST',`/items/${itemId}/archive`,{})).status,409));
  await check('produksi tidak melihat harga/HPP melalui API langsung',async()=>{
   const r=await request('POST','/users',{name:'Staf Produksi',email:'staff@example.test',password:'Pengujian!12345',role:'production'});assert.equal(r.status,200);
   const login=await request('POST','/auth/login',{email:'staff@example.test',password:'Pengujian!12345'});assert.equal(login.status,200);cookie=login.res.cookies.map(c=>`${c.name}=${c.value}`).join('; ');csrf=login.body.csrf;
   assert.equal((await request('GET','/costs')).status,403);assert.equal((await request('GET','/users')).status,403);assert.equal((await request('POST','/costing/preview',doc)).status,403);
   const recipes=(await request('GET','/recipes')).body.data;assert.equal(recipes.length,1);assert.equal('calculation' in recipes[0],false);assert.equal('unit_cost' in recipes[0].items[0],false);
   const items=(await request('GET','/items')).body.data;assert.equal('package_cost' in items[0],false);
  });
  await check('logout mencabut sesi dan API unknown tetap JSON',async()=>{assert.equal((await request('POST','/auth/logout',{})).status,200);assert.equal((await request('GET','/items')).status,401);assert.equal((await request('GET','/unknown')).status,404);});
 } finally{
  await app.close();await pool.end();
  if(/^solti_test_\d+_[a-f0-9]{6}$/.test(database))await admin.query(`DROP DATABASE \`${database}\``);
  await admin.end();
 }
});
