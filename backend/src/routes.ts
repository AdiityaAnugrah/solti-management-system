import {resolveCategory,categoryFilter} from './category-routes.js';
import {convertMeasurement,type MeasurementUnit} from './domain/units.js';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { Decimal } from 'decimal.js';
import { z } from 'zod';
import { rows,execute,transaction,audit,type Connection,type IsolationLevel } from './db.js';
import { requireUser,requirePermission,privileged,fail,passwordHash,passwordMatches,createSession,issueSession,setSessionCookie,sha,loadUser } from './auth.js';
import { hasPermission } from './rbac.js';
import { config } from './config.js';
import { recipeSchema,productionMaterialsImportSchema,productionRecipeImportSchema,calculateCost,decimal,positive,skuInput,type RecipeDocument,type CostItem } from './domain/costing.js';
import {temporarySku,assignAutomaticSku} from './sku.js';
import {registerDashboardCharts} from './dashboard-charts.js';
import {registerGlobalSearch} from './global-search.js';
import {businessDate,cost12} from './domain/inventory.js';
const setup=z.object({email:z.email().max(190).transform(s=>s.toLowerCase()),password:z.string().min(10).max(128),name:z.string().trim().min(2).max(100),token:z.string().optional()}).strict();
const loginSchema=z.object({email:z.email().max(190).optional(),username:z.string().trim().min(1).max(190).optional(),password:z.string().min(1).max(128)}).strict().refine(d=>!!d.email!==!!d.username,{message:'Masukkan username atau email.',path:['username']});
const itemSchema=z.object({
 name:z.string().trim().min(2).max(150),sku:skuInput,category:z.string().trim().min(1).max(80),category_id:z.number().int().positive().optional(),
 kind:z.enum(['raw','packaging','consumable']),unit:z.string().regex(/^[a-z][a-z0-9_]{0,29}$/),package_qty:positive,package_cost:decimal,
 min_stock:decimal,location:z.string().trim().min(1).max(80),supplier:z.string().max(150),
 expiry_tracking:z.boolean(),review_days:z.number().int().min(1).max(366),notes:z.string().max(4000),
 opening_stock:decimal.optional(),expires_on:z.iso.date().nullable().optional(),version:z.number().int().positive().optional()
}).strict();
const id=(req:FastifyRequest)=>z.coerce.number().int().positive().parse((req.params as {id:string}).id);
const parseJson=(s:unknown)=>typeof s==='string'?JSON.parse(s):s;
async function normalizeRecipeUnits(doc:RecipeDocument,c?:Connection):Promise<RecipeDocument>{
 const items=await rows('SELECT id,unit FROM items',[],c),units=await rows('SELECT * FROM measurement_units',[],c);
 return {...doc,items:doc.items.map(line=>{const item=items.find(i=>i.id===line.item_id);if(!item)fail(400,'Bahan resep tidak ditemukan.');const value=convertMeasurement(line.quantity,line.unit||item.unit,item.unit,units as MeasurementUnit[]);if(!decimal.safeParse(value).success)fail(400,'Jumlah hasil konversi melampaui batas resep.');return {...line,quantity:value,unit:item.unit};})};
}
async function cost(doc:RecipeDocument,c?:Connection){
 doc=await normalizeRecipeUnits(doc,c);
 const items=await rows('SELECT id,name,unit,package_qty,package_cost,archived FROM items',[],c);
 const [s]=await rows('SELECT * FROM app_settings WHERE id=1',[],c);
 const costs=await rows('SELECT amount,period FROM fixed_costs WHERE active=1',[],c);
 const monthly=costs.reduce((sum,x)=>sum.plus(new Decimal(x.amount).div(x.period==='yearly'?12:1)),new Decimal(0));
 return calculateCost(doc,items as CostItem[],monthly.toString(),s.monthly_target,!!s.tax_enabled);
}
export async function keyed<T>(req:FastifyRequest,work:(c:Connection)=>Promise<T>,isolation:IsolationLevel='REPEATABLE READ'):Promise<T>{
 const user=requireUser(req), key=z.string().min(8).max(80).parse(req.headers['idempotency-key']);
 const hash=sha(req.method+req.url+JSON.stringify(req.body));
 return transaction(async c=>{
  await rows('SELECT id FROM app_users WHERE id=? FOR UPDATE',[user.id],c);
  const [old]=await rows('SELECT * FROM request_keys WHERE user_id=? AND request_key=?',[user.id,key],c);
  if(old){if(old.payload_hash!==hash)fail(409,'Kode permintaan sudah dipakai untuk data berbeda.');return parseJson(old.response);}
  const value=await work(c);await execute('INSERT INTO request_keys(user_id,request_key,payload_hash,response) VALUES(?,?,?,?)',[user.id,key,hash,JSON.stringify(value)],c);return value;
 },isolation);
}
export async function registerRoutes(app:FastifyInstance){
 await registerDashboardCharts(app);
 await registerGlobalSearch(app);
 app.get('/api/v1/health',async()=>{await rows('SELECT 1');return {status:'ok',application:'SOLTI MANAGEMENT SYSTEM',phase:'foundation'};});
 app.get('/api/v1/session',async req=>{const [r]=await rows('SELECT COUNT(*) count FROM app_users');return {user:req.user,csrf:req.csrf,setup_required:r.count===0,public_demo:config.publicDemo};});
 app.post('/api/v1/auth/setup',{config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async(req,reply)=>{
  const data=setup.parse(req.body);
  if(config.production && (!config.setupToken || data.token!==config.setupToken))fail(403,'Token instalasi tidak sesuai.');
  if(!config.production && !['127.0.0.1','::1'].includes(req.ip))fail(403,'Setup awal hanya tersedia melalui jalur instalasi yang ditentukan.');
  const hash=await passwordHash(data.password);
  const user=await transaction(async c=>{
   await rows('SELECT id FROM app_settings WHERE id=1 FOR UPDATE',[],c);
   const [existing]=await rows('SELECT COUNT(*) count FROM app_users',[],c);if(existing.count)fail(409,'Akun pemilik sudah dibuat. Silakan masuk.');
   const r=await execute("INSERT INTO app_users(name,username,email,password_hash,role) VALUES(?,'owner',?,?,'owner')",[data.name,data.email,hash],c);
   await audit(c,r.insertId,'Akun pemilik dibuat','user',r.insertId,{name:data.name,email:data.email});return (await loadUser(r.insertId,c))!;
  });
  return {user,csrf:await createSession(reply,user.id),public_demo:config.publicDemo};
 });
 app.post('/api/v1/auth/login',{config:{rateLimit:{max:8,timeWindow:'1 minute'}}},async(req,reply)=>{
  const data=loginSchema.parse(req.body),identifier=(data.username||data.email||'').toLowerCase();
  const result=await transaction(async c=>{const [u]=await rows('SELECT * FROM app_users WHERE (username=? OR email=?) AND active=1 FOR UPDATE',[identifier,identifier],c);const match=await passwordMatches(data.password,u?.password_hash||'00000000000000000000000000000000:'+'00'.repeat(64));const user=u?await loadUser(u.id,c):null;if(!u||!match||!user)fail(401,'Username, email, atau kata sandi tidak cocok.');return{user,session:await issueSession(user.id,c)};});
  setSessionCookie(reply,result.session.token);return{user:result.user,csrf:result.session.csrf,public_demo:config.publicDemo};
 });
 app.post('/api/v1/auth/logout',async(req,reply)=>{requireUser(req);await execute('DELETE FROM app_sessions WHERE token_hash=?',[sha(req.cookies[config.sessionCookieName]||'')]);reply.clearCookie(config.sessionCookieName,{path:'/',httpOnly:true,secure:config.production,sameSite:'strict'});return {ok:true};});
 app.post('/api/v1/auth/password',{config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async(req,reply)=>{const user=requireUser(req),d=z.object({current_password:z.string().min(1).max(128),new_password:z.string().min(12).max(128)}).strict().parse(req.body);if(d.current_password===d.new_password)fail(400,'Kata sandi baru harus berbeda.');const hash=await passwordHash(d.new_password);await transaction(async c=>{const [fresh]=await rows('SELECT password_hash,active FROM app_users WHERE id=? FOR UPDATE',[user.id],c);if(!fresh?.active||!await passwordMatches(d.current_password,fresh.password_hash))fail(400,'Kata sandi saat ini tidak cocok.');await execute('UPDATE app_users SET password_hash=? WHERE id=?',[hash,user.id],c);await execute('DELETE FROM app_sessions WHERE user_id=?',[user.id],c);await audit(c,user.id,'Kata sandi sendiri diperbarui','user',user.id,{sessions_revoked:true});});reply.clearCookie(config.sessionCookieName,{path:'/',httpOnly:true,secure:config.production,sameSite:'strict'});return{ok:true,relogin:true};});
 app.get('/api/v1/settings',async req=>{requireUser(req);const [s]=await rows('SELECT * FROM app_settings WHERE id=1');return s;});
 app.put('/api/v1/settings',async req=>{
  const user=requirePermission(req,'settings.write'), data=z.object({business_name:z.string().trim().min(2).max(120),monthly_target:z.number().int().min(0).max(10000000)}).strict().parse(req.body);
  return keyed(req,async c=>{await execute('UPDATE app_settings SET business_name=?,monthly_target=? WHERE id=1',[data.business_name,data.monthly_target],c);await audit(c,user.id,'Pengaturan diperbarui','settings',1,data);return {ok:true};});
 });
 app.get('/api/v1/dashboard',async req=>{
  const user=requireUser(req),[count]=await rows('SELECT COUNT(*) items, SUM(stock<=min_stock) low_stock FROM items WHERE archived=0'),[r]=await rows("SELECT COUNT(*) recipes,SUM(status='published') published FROM recipes WHERE status<>'archived'");
  const [s]=await rows('SELECT * FROM app_settings WHERE id=1');
  const low=await rows('SELECT id,name,stock,min_stock,unit FROM items WHERE archived=0 AND stock<=min_stock ORDER BY name LIMIT 5');
  const [review]=await rows('SELECT COUNT(*) count FROM items WHERE archived=0 AND (reviewed_at IS NULL OR DATE_ADD(reviewed_at,INTERVAL review_days DAY)<=?)',[businessDate()]);
  const [lots]=await rows('SELECT COUNT(*) count FROM stock_lots WHERE quantity>0 AND expires_on<=DATE_ADD(?,INTERVAL 7 DAY)',[businessDate()]);
  const activity=hasPermission(user,'audit.read')?await rows('SELECT a.id,a.action,a.entity_type,a.created_at,u.name actor FROM audit_events a LEFT JOIN app_users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 6'):[];
  return {items:Number(count.items),recipes:Number(r.recipes),published:Number(r.published||0),low_stock:Number(count.low_stock||0),reviews:Number(review.count),expiring:Number(lots.count),low:hasPermission(user,'stock.read')?low:[],activity,settings:s};
 });
 app.get('/api/v1/items',async req=>{
  const user=requireUser(req),q=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),category:z.string().max(80).default(''),category_id:z.coerce.number().int().positive().optional()}).parse(req.query);
  let where='archived=0 AND (name LIKE ? OR sku LIKE ?) AND (?=\'\' OR category=?)', vals=[`%${q.search}%`,`%${q.search}%`,q.category,q.category];
  if(q.category_id){const ids=await categoryFilter(q.category_id,'item');where+=' AND category_id IN ('+ids.map(()=>'?').join(',')+')';vals.push(...ids.map(String));}
  const [n]=await rows(`SELECT COUNT(*) count FROM items WHERE ${where}`,vals);
  const fields='id,sku,name,category,category_id,kind,unit,location,expiry_tracking,reviewed_at,review_days,version,notes'+(hasPermission(user,'items.price')?',package_qty,package_cost,supplier':'')+(hasPermission(user,'stock.read')?',stock,min_stock':'');
  const data=await rows(`SELECT ${fields} FROM items WHERE ${where} ORDER BY name LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,vals);
  return {data,total:Number(n.count),page:q.page,limit:q.limit};
 });
 app.get('/api/v1/items/:id/history',async req=>{const user=requirePermission(req,'items.price'),q=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),itemId=id(req),[pricesCount]=await rows('SELECT COUNT(*) n FROM item_prices WHERE item_id=?',[itemId]);const prices=await rows(`SELECT * FROM item_prices WHERE item_id=? ORDER BY id DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,[itemId]);if(!hasPermission(user,'stock.read'))return {prices,price_total:Number(pricesCount.n),movements:[],movement_total:0,page:q.page,limit:q.limit};const [movementCount]=await rows('SELECT COUNT(*) n FROM stock_movements WHERE item_id=?',[itemId]);const movements=await rows(`SELECT m.*,l.lot_code,l.expires_on FROM stock_movements m JOIN stock_lots l ON l.id=m.lot_id WHERE m.item_id=? ORDER BY m.id DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,[itemId]);return {prices,price_total:Number(pricesCount.n),movements,movement_total:Number(movementCount.n),page:q.page,limit:q.limit};});
 app.post('/api/v1/items',async req=>{
  const user=requirePermission(req,'items.write'),d=itemSchema.parse(req.body);
  cost12(new Decimal(d.package_cost).div(d.package_qty));
  if(new Decimal(d.opening_stock||'0').gt(0)&&d.expiry_tracking&&!d.expires_on)fail(400,'Tanggal kedaluwarsa wajib untuk stok awal barang ini.');
  if(d.expires_on&&d.expires_on<new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}))fail(400,'Stok awal kedaluwarsa tidak dapat menjadi stok layak pakai.');
  return keyed(req,async c=>{
   const category=await resolveCategory(c,'item',d.category_id,d.category,user);d.category=category.name;d.category_id=category.id;
   const [measurement]=await rows('SELECT code FROM measurement_units WHERE code=? AND active=1 FOR UPDATE',[d.unit],c);if(!measurement)fail(400,'Pilih satuan aktif dari katalog.');
   const stock=d.opening_stock||'0',automatic=!d.sku;if(automatic)d.sku=temporarySku();
   const r=await execute('INSERT INTO items(sku,name,category,category_id,kind,unit,package_qty,package_cost,stock,min_stock,location,supplier,expiry_tracking,review_days,reviewed_at,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[d.sku,d.name,d.category,d.category_id,d.kind,d.unit,d.package_qty,d.package_cost,stock,d.min_stock,d.location,d.supplier,d.expiry_tracking,d.review_days,businessDate(),d.notes],c);
   if(automatic)d.sku=await assignAutomaticSku(c,'item',d.kind,d.name,r.insertId);
   await execute('INSERT INTO item_prices(item_id,package_qty,package_cost) VALUES(?,?,?)',[r.insertId,d.package_qty,d.package_cost],c);
   if(new Decimal(stock).gt(0)){
    const lot=await execute('INSERT INTO stock_lots(item_id,quantity,unit_cost,lot_code,expires_on) VALUES(?,?,?,?,?)',[r.insertId,stock,new Decimal(d.package_cost).div(d.package_qty).toFixed(12),`AWAL-${r.insertId}`,d.expires_on||null],c);
    const unitCost=new Decimal(d.package_cost).div(d.package_qty).toFixed(12);
    await execute('UPDATE items SET average_cost=? WHERE id=?',[unitCost,r.insertId],c);
    await execute("INSERT INTO stock_movements(item_id,lot_id,quantity,kind,reference,unit_cost) VALUES(?,?,?,'opening',?,?)",[r.insertId,lot.insertId,stock,'Hasil penghitungan stok awal',unitCost],c);
   }
   await audit(c,user.id,'Bahan ditambahkan','item',r.insertId,d);return {id:r.insertId,sku:d.sku};
  });
 });
 app.post('/api/v1/items/import-production-source',async req=>{
  const user=requirePermission(req,'items.write'),data=productionMaterialsImportSchema.parse(req.body);
  return keyed(req,async c=>{
   const category=await resolveCategory(c,'item',undefined,'Perlu ditinjau',user),created=[] as {id:number;sku:string;source_row:number}[],matched=[] as {id:number;sku:string;source_row:number}[];
   for(const source of data.materials){
    const marker=`[SOLTI-CATALOG-V4-MATERIAL:${source.source_row}]`;
    const [tagged]=await rows('SELECT id,sku FROM items WHERE notes LIKE ? AND archived=0 FOR UPDATE',[`%${marker}%`],c);
    if(tagged){matched.push({id:tagged.id,sku:tagged.sku,source_row:source.source_row});continue;}
    const [same]=await rows('SELECT id,sku,notes FROM items WHERE name=? AND unit=? AND package_qty=? AND package_cost=? AND archived=0 FOR UPDATE',[source.name,source.unit,source.package_qty,source.package_cost],c);
    if(same){
     if(same.notes&&String(same.notes).includes('[SOLTI-CATALOG-V4-MATERIAL:'))fail(409,`Bahan sumber ${source.name} cocok dengan lebih dari satu baris master; tinjau duplikat sebelum impor.`);
     const notes=[String(same.notes||'').trim(),marker,`Sumber katalog produksi v4 baris ${source.source_row}; stok awal tidak diimpor.`].filter(Boolean).join('\n');
     await execute('UPDATE items SET notes=? WHERE id=?',[notes,same.id],c);await audit(c,user.id,'Bahan master cocok dengan katalog sumber','item',same.id,{source_row:source.source_row,stock_imported:false});
     matched.push({id:same.id,sku:same.sku,source_row:source.source_row});continue;
    }
    const [unit]=await rows('SELECT code FROM measurement_units WHERE code=? AND active=1 FOR UPDATE',[source.unit],c);if(!unit)fail(400,`Satuan ${source.unit} untuk ${source.name} tidak aktif di katalog SOLTI.`);
    cost12(new Decimal(source.package_cost).div(source.package_qty));
    const notes=[marker,`Sumber katalog produksi v4 baris ${source.source_row}; kategori sumber: ${source.source_category||'kosong'}. Isi dan harga kemasan adalah referensi sumber untuk ditinjau. Stok awal sengaja 0; masukkan saldo hanya setelah hitung fisik.` ,source.notes].filter(Boolean).join('\n').slice(0,4000);
    const result=await execute('INSERT INTO items(sku,name,category,category_id,kind,unit,package_qty,package_cost,stock,min_stock,location,supplier,expiry_tracking,review_days,reviewed_at,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[temporarySku(),source.name,category.name,category.id,source.kind,source.unit,source.package_qty,source.package_cost,'0','0',source.location,'',false,30,businessDate(),notes],c);
    const sku=await assignAutomaticSku(c,'item',source.kind,source.name,result.insertId);
    await execute('INSERT INTO item_prices(item_id,package_qty,package_cost) VALUES(?,?,?)',[result.insertId,source.package_qty,source.package_cost],c);
    await audit(c,user.id,'Bahan master dari katalog produksi diimpor; stok awal nol','item',result.insertId,{source_row:source.source_row,source_category:source.source_category,package_qty:source.package_qty,package_cost:source.package_cost,opening_stock:'0'});
    created.push({id:result.insertId,sku,source_row:source.source_row});
   }
   return {created_count:created.length,matched_count:matched.length,total:data.materials.length,opening_stock:'0',status:'needs_review'};
  });
 });
 app.put('/api/v1/items/:id',async req=>{
  const user=requirePermission(req,'items.write'),d=itemSchema.parse(req.body),itemId=id(req);if(!d.version)fail(400,'Versi data diperlukan.');
  cost12(new Decimal(d.package_cost).div(d.package_qty));
  return keyed(req,async c=>{
   const category=await resolveCategory(c,'item',d.category_id,d.category,user);d.category=category.name;d.category_id=category.id;
   const [old]=await rows('SELECT * FROM items WHERE id=? AND archived=0 FOR UPDATE',[itemId],c);if(!old)fail(404,'Bahan tidak ditemukan.');
   if(old.version!==d.version)fail(409,'Data berubah di sesi lain. Muat ulang sebelum menyimpan.');
   if(!d.sku)d.sku=old.sku;
   if(old.unit!==d.unit)fail(400,'Satuan dasar tidak dapat diganti; buat barang baru untuk menjaga histori.');
   if(d.expiry_tracking&&!old.expiry_tracking){const [bad]=await rows('SELECT COUNT(*) count FROM stock_lots WHERE item_id=? AND quantity>0 AND expires_on IS NULL',[itemId],c);if(bad.count)fail(400,'Lot stok lama belum mempunyai tanggal kedaluwarsa.');}
   await execute('UPDATE items SET sku=?,name=?,category=?,category_id=?,kind=?,package_qty=?,package_cost=?,min_stock=?,location=?,supplier=?,expiry_tracking=?,review_days=?,notes=?,reviewed_at=?,version=version+1 WHERE id=?',[d.sku,d.name,d.category,d.category_id,d.kind,d.package_qty,d.package_cost,d.min_stock,d.location,d.supplier,d.expiry_tracking,d.review_days,d.notes,businessDate(),itemId],c);
   if(old.package_cost!==d.package_cost||old.package_qty!==d.package_qty)await execute('INSERT INTO item_prices(item_id,package_qty,package_cost) VALUES(?,?,?)',[itemId,d.package_qty,d.package_cost],c);
   await audit(c,user.id,'Bahan diperbarui','item',itemId,{before:old,after:d});return {id:itemId};
  });
 });
 app.post('/api/v1/items/:id/archive',async req=>{
  const user=requirePermission(req,'items.archive'),itemId=id(req);return keyed(req,async c=>{
   const [item]=await rows('SELECT * FROM items WHERE id=? FOR UPDATE',[itemId],c);if(!item)fail(404,'Bahan tidak ditemukan.');if(new Decimal(item.stock).gt(0))fail(409,'Bahan masih mempunyai stok. Selesaikan stok sebelum mengarsipkan.');
   const [used]=await rows("SELECT COUNT(*) count FROM recipe_lines l JOIN recipe_versions v ON v.id=l.recipe_version_id JOIN recipes r ON r.id=v.recipe_id AND r.version=v.version WHERE l.item_id=? AND r.status<>'archived'",[itemId],c);if(used.count)fail(409,'Bahan masih digunakan oleh resep aktif atau draf.');
   await execute('UPDATE items SET archived=1,version=version+1 WHERE id=?',[itemId],c);await audit(c,user.id,'Bahan diarsipkan','item',itemId,{});return {ok:true};
  });
 });
 app.post('/api/v1/costing/preview',async req=>{requirePermission(req,'costing.read');return cost(recipeSchema.parse(req.body));});
 app.get('/api/v1/recipes',async req=>{
  const user=requirePermission(req,'recipes.read');
  const q=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),category_id:z.coerce.number().int().positive().optional()}).parse(req.query);
  let filter="r.status<>'archived' AND (r.name LIKE ? OR r.sku LIKE ?)"+(!hasPermission(user,'recipes.write')?" AND r.status='published'":'');
  const vals:(string|number)[]=[`%${q.search}%`,`%${q.search}%`];if(q.category_id){const ids=await categoryFilter(q.category_id,'product');filter+=' AND r.category_id IN ('+ids.map(()=>'?').join(',')+')';vals.push(...ids);}
  const [n]=await rows(`SELECT COUNT(*) count FROM recipes r WHERE ${filter}`,vals);
  const data=await rows(`SELECT r.*,v.document,v.calculation FROM recipes r JOIN recipe_versions v ON v.recipe_id=r.id AND v.version=r.version WHERE ${filter} ORDER BY r.updated_at DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,vals);
  return {data:data.map(r=>({id:r.id,name:r.name,sku:r.sku,category:r.category,category_id:r.category_id,production_mode:r.production_mode,status:r.status,version:r.version,updated_at:r.updated_at,...(privileged(user)?{document:parseJson(r.document),calculation:parseJson(r.calculation)}:{yield_qty:parseJson(r.document).yield_qty,notes:parseJson(r.document).notes,items:parseJson(r.calculation).lines.map((l:any)=>({name:l.name,quantity:l.quantity,unit:l.unit,stage:l.stage}))})})),total:Number(n.count),page:q.page};
 });
 async function saveRecipe(req:FastifyRequest,recipeId?:number){
  const user=requirePermission(req,'recipes.write');let d=recipeSchema.parse(req.body);if(d.status==='published')requirePermission(req,'recipes.publish');return keyed(req,async c=>{
   const category=await resolveCategory(c,'product',d.category_id,d.category,user);d.category=category.name;d.category_id=category.id;
   let version=1;
   if(recipeId){const [old]=await rows('SELECT * FROM recipes WHERE id=? FOR UPDATE',[recipeId],c);if(!old)fail(404,'Resep tidak ditemukan.');if(d.version!==old.version)fail(409,'Resep berubah. Muat ulang sebelum menyimpan.');version=old.version+1;if(!d.sku)d.sku=old.sku;}
   // Lock referenced item rows so a concurrent archive cannot race publication.
   for(const itemId of [...new Set(d.items.map(i=>i.item_id))].sort((a,b)=>a-b))await rows('SELECT id FROM items WHERE id=? FOR UPDATE',[itemId],c);
   d=await normalizeRecipeUnits(d,c);const calculation=await cost(d,c);if(d.status==='published'&&!calculation.complete)fail(400,'Selesaikan peringatan biaya sebelum menerbitkan resep.');
   if(!recipeId){const automatic=!d.sku;const r=await execute('INSERT INTO recipes(sku,name,category,category_id,production_mode,status) VALUES(?,?,?,?,?,?)',[d.sku||temporarySku(),d.name,d.category,d.category_id,d.production_mode,d.status],c);recipeId=r.insertId;if(automatic)d.sku=await assignAutomaticSku(c,'recipe','product',d.name,r.insertId);}
   else await execute('UPDATE recipes SET sku=?,name=?,category=?,category_id=?,production_mode=?,status=?,version=? WHERE id=?',[d.sku,d.name,d.category,d.category_id,d.production_mode,d.status,version,recipeId],c);
   const v=await execute('INSERT INTO recipe_versions(recipe_id,version,document,calculation,status,created_by) VALUES(?,?,?,?,?,?)',[recipeId,version,JSON.stringify({...d,version}),JSON.stringify(calculation),d.status,user.id],c);
   for(const line of d.items)await execute('INSERT INTO recipe_lines(recipe_version_id,item_id,quantity,stage) VALUES(?,?,?,?)',[v.insertId,line.item_id,line.quantity,line.stage],c);
   await audit(c,user.id,d.status==='published'?'Versi resep diterbitkan':'Draf resep disimpan','recipe',recipeId,{version,name:d.name,sku:d.sku});return {id:recipeId,sku:d.sku,version,calculation};
  });
 }
 app.post('/api/v1/recipes',async req=>saveRecipe(req));
 app.post('/api/v1/recipes/import-needs-completion',async req=>{
  const user=requirePermission(req,'recipes.write'),data=productionRecipeImportSchema.parse(req.body);
  return keyed(req,async c=>{
   const linked=[] as {id:number;sku:string;version:number;source_tab:string;linked_ingredients:number;unmatched_ingredients:number}[],alreadyLinked:string[]=[];
   const materials=await rows('SELECT id,notes FROM items WHERE notes LIKE ? AND archived=0 FOR UPDATE',['%[SOLTI-CATALOG-V4-MATERIAL:%'],c),itemBySourceRow=new Map<number,number>();
   for(const material of materials){const match=String(material.notes||'').match(/\[SOLTI-CATALOG-V4-MATERIAL:(\d+)\]/);if(match)itemBySourceRow.set(Number(match[1]),material.id);}
   if(!itemBySourceRow.size)fail(409,'Impor katalog bahan dahulu sebelum menghubungkan komposisi resep.');
   const existing=await rows("SELECT r.id,r.name,r.sku,r.category,r.category_id,r.production_mode,r.status,r.version,v.document FROM recipes r JOIN recipe_versions v ON v.recipe_id=r.id AND v.version=r.version WHERE r.status='needs_completion' FOR UPDATE",[],c);
   const category=await resolveCategory(c,'product',undefined,'Perlu diklasifikasikan',user);
   for(const source of data.recipes){
    const prior=existing.find(r=>{const d=parseJson(r.document) as RecipeDocument;return d.notes?.includes(`Sumber: ${source.source_tab}.`);});
    if(prior&&(parseJson(prior.document) as RecipeDocument).notes?.includes('[SOLTI-CATALOG-V4-LINKED]')){alreadyLinked.push(source.source_tab);continue;}
    const items=source.ingredients.flatMap(line=>{const itemId=line.master_row===null?undefined:itemBySourceRow.get(line.master_row);return itemId?[{item_id:itemId,quantity:line.quantity,unit:line.unit,stage:line.stage}]:[];});
    const unmatched=source.ingredients.filter(line=>line.master_row===null||!itemBySourceRow.has(line.master_row)).map(line=>line.source_name);
    let doc:RecipeDocument;
    if(prior){
     const old=parseJson(prior.document) as RecipeDocument;
     const notes=`${old.notes||''}\n\n[SOLTI-CATALOG-V4-LINKED] Komposisi sumber ditautkan otomatis ke master bahan yang cocok. Baris yang belum cocok: ${unmatched.length?unmatched.join(', '):'tidak ada'}.`;
     doc={...old,name:source.name,items,notes,status:'needs_completion'};
    }else{
     const note=`Status: perlu dilengkapi. Sumber: ${source.source_tab}. Angka awal hasil/order/produksi adalah placeholder 1 / stock; verifikasi sebelum digunakan. Kategori, bahan yang belum cocok, HPP, mode produksi, pajak, langkah/SOP dan biaya perlu ditinjau.\n\n${source.notes}\n\n[SOLTI-CATALOG-V4-LINKED] Komposisi sumber ditautkan otomatis. Baris yang belum cocok: ${unmatched.length?unmatched.join(', '):'tidak ada'}.`;
     doc={name:source.name,sku:'',category:category.name,category_id:category.id,production_mode:'stock',yield_qty:'1',order_qty:'1',waste_pct:'0',pricing_mode:'markup',profit_pct:'0',discount_pct:'0',tax_pct:'0',rounding:'1',overhead_enabled:false,costs_confirmed:false,notes:note.slice(0,4000),status:'needs_completion',items,labour:[],expenses:[]};
    }
    const normalized=await normalizeRecipeUnits(doc,c);doc=normalized;
    const calculation=await cost(doc,c);
    let recipeId:number,versionNumber:number,sku:string;
    if(prior){recipeId=Number(prior.id);versionNumber=Number(prior.version)+1;sku=prior.sku;await execute('UPDATE recipes SET version=? WHERE id=?',[versionNumber,recipeId],c);}
    else{const result=await execute('INSERT INTO recipes(sku,name,category,category_id,production_mode,status) VALUES(?,?,?,?,?,?)',[temporarySku(),doc.name,category.name,category.id,doc.production_mode,'needs_completion'],c);recipeId=Number(result.insertId);sku=await assignAutomaticSku(c,'recipe','product',doc.name,recipeId);versionNumber=1;}
    const version=await execute('INSERT INTO recipe_versions(recipe_id,version,document,calculation,status,created_by) VALUES(?,?,?,?,?,?)',[recipeId,versionNumber,JSON.stringify({...doc,sku,version:versionNumber}),JSON.stringify(calculation),'needs_completion',user.id],c);
    for(const line of doc.items)await execute('INSERT INTO recipe_lines(recipe_version_id,item_id,quantity,stage) VALUES(?,?,?,?)',[version.insertId,line.item_id,line.quantity,line.stage],c);
    linked.push({id:recipeId,sku,version:versionNumber,source_tab:source.source_tab,linked_ingredients:doc.items.length,unmatched_ingredients:unmatched.length});
    await audit(c,user.id,'Komposisi katalog produksi ditautkan — perlu dilengkapi','recipe',recipeId,{source_tab:source.source_tab,version:versionNumber,linked_ingredients:doc.items.length,unmatched_ingredients:unmatched.length,status:'needs_completion',recipe_version_id:version.insertId});
   }
   return {linked,linked_count:linked.length,linked_ingredient_count:linked.reduce((n,r)=>n+r.linked_ingredients,0),unmatched_ingredient_count:linked.reduce((n,r)=>n+r.unmatched_ingredients,0),already_linked:alreadyLinked.length,already_linked_tabs:alreadyLinked,status:'needs_completion'};
  });
 });
 app.put('/api/v1/recipes/:id',async req=>saveRecipe(req,id(req)));
 app.get('/api/v1/recipes/:id/history',async req=>{requirePermission(req,'costing.read');const q=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),recipeId=id(req),[count]=await rows('SELECT COUNT(*) n FROM recipe_versions WHERE recipe_id=?',[recipeId]);return {data:await rows(`SELECT id,version,status,document,calculation,created_at FROM recipe_versions WHERE recipe_id=? ORDER BY version DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,[recipeId]),total:Number(count.n),page:q.page,limit:q.limit};});
 app.get('/api/v1/costs',async req=>{requirePermission(req,'costs.read');return rows('SELECT * FROM fixed_costs WHERE active=1 ORDER BY id');});
 app.post('/api/v1/costs',async req=>{
  const user=requirePermission(req,'costs.write'),d=z.object({name:z.string().trim().min(2).max(150),amount:positive,period:z.enum(['monthly','yearly'])}).strict().parse(req.body);
  return keyed(req,async c=>{const r=await execute('INSERT INTO fixed_costs(name,amount,period) VALUES(?,?,?)',[d.name,d.amount,d.period],c);await audit(c,user.id,'Biaya tetap ditambahkan','cost',r.insertId,d);return {id:r.insertId};});
 });
 app.post('/api/v1/costs/:id/archive',async req=>{const user=requirePermission(req,'costs.write'),costId=id(req);return keyed(req,async c=>{await execute('UPDATE fixed_costs SET active=0 WHERE id=?',[costId],c);await audit(c,user.id,'Biaya tetap dinonaktifkan','cost',costId,{});return {ok:true};});});
 app.get('/api/v1/audit',async req=>{requirePermission(req,'audit.read');const q=z.object({after:z.coerce.number().int().positive().optional(),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),where=q.after?'WHERE a.id < ?':'',values=q.after?[q.after]:[];const rowsWithNext=await rows(`SELECT a.id,a.action,a.entity_type,a.entity_id,a.created_at,u.name actor FROM audit_events a LEFT JOIN app_users u ON u.id=a.user_id ${where} ORDER BY a.id DESC LIMIT ${q.limit+1}`,values);const hasMore=rowsWithNext.length>q.limit,data=rowsWithNext.slice(0,q.limit);return {data,hasMore,nextCursor:hasMore?data[data.length-1].id:null,limit:q.limit};});
 app.get('/api/v1/stock',async req=>{requirePermission(req,'stock.read');const q=z.object({after:z.coerce.number().int().positive().optional(),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),where=q.after?'WHERE m.id < ?':'',values=q.after?[q.after]:[];const rowsWithNext=await rows(`SELECT m.id,m.quantity,m.kind,m.reference,m.created_at,i.name,i.unit,l.lot_code,l.expires_on FROM stock_movements m JOIN items i ON i.id=m.item_id JOIN stock_lots l ON l.id=m.lot_id ${where} ORDER BY m.id DESC LIMIT ${q.limit+1}`,values);const hasMore=rowsWithNext.length>q.limit,data=rowsWithNext.slice(0,q.limit);return {data,hasMore,nextCursor:hasMore?data[data.length-1].id:null,limit:q.limit};});
}
