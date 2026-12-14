import type {FastifyInstance,FastifyRequest} from 'fastify';
import {z} from 'zod';
import {rows,execute,transaction,audit,type Connection} from './db.js';
import {requirePermission,fail,sha} from './auth.js';
import {hasPermission} from './rbac.js';
import {keyed} from './routes.js';
import {D,money6,businessDate,allocateFEFO} from './domain/inventory.js';
import {decimal} from './domain/costing.js';

const parse=(s:any)=>typeof s==='string'?JSON.parse(s):s;
const scopeQuery=z.object({business_date:z.iso.date(),channel:z.literal('store').default('store')}).strict();
const lineSchema=z.object({recipe_id:z.number().int().positive(),quantity:z.number().int().min(0).max(10000000),net_total:decimal}).strict();
const saleSchema=scopeQuery.extend({
 order_id:z.number().int().positive().optional(),
 reference:z.string().trim().min(3).max(80),mode:z.enum(['transaction','additional','total']),
 source:z.string().trim().min(2).max(100),payment_method:z.enum(['cash','transfer','other']),
 notes:z.string().max(1000).default(''),lines:z.array(lineSchema).min(1).max(100),
 preview_token:z.string().length(64).optional()
}).strict().refine(d=>new Set(d.lines.map(l=>l.recipe_id)).size===d.lines.length,{message:'Gabungkan produk yang sama menjadi satu baris.',path:['lines']});
type Input=z.infer<typeof saleSchema>;
const finance=(req:FastifyRequest)=>hasPermission(req.user,'costing.read');
function validDate(date:string){if(date>businessDate())fail(400,'Tanggal penjualan tidak boleh melewati hari ini (WIB).');}
async function lockScope(c:Connection,date:string){
 validDate(date);
 await execute("INSERT INTO sales_scopes(business_date,channel) VALUES(?,'store') ON DUPLICATE KEY UPDATE id=id",[date],c);
 const [scope]=await rows("SELECT * FROM sales_scopes WHERE business_date=? AND channel='store' FOR UPDATE",[date],c);
 return scope;
}
async function summary(scopeId:number,c?:Connection){
 // Posting uses READ COMMITTED under the scope mutex; report readers use a consistent snapshot.
 const result=await rows(`SELECT l.recipe_id,l.product_name,
  CAST(l.quantity-COALESCE((SELECT SUM(rl.quantity) FROM sale_return_lines rl JOIN sale_returns rr ON rr.id=rl.return_id WHERE rl.sale_line_id=l.id),0) AS SIGNED) quantity,
  l.net_total-COALESCE((SELECT SUM(rl.refund_total) FROM sale_return_lines rl JOIN sale_returns rr ON rr.id=rl.return_id WHERE rl.sale_line_id=l.id),0) net_total
  FROM sale_lines l JOIN sales s ON s.id=l.sale_id WHERE s.scope_id=? AND s.status='posted' ORDER BY l.recipe_id,l.id`,[scopeId],c);
 const grouped=new Map<number,{recipe_id:number;product_name:string;quantity:number;net_total:string}>();
 for(const line of result){const old=grouped.get(line.recipe_id)||{recipe_id:line.recipe_id,product_name:line.product_name,quantity:0,net_total:'0'};old.quantity+=line.quantity;old.net_total=money6(D(old.net_total).plus(line.net_total));grouped.set(line.recipe_id,old);}
 return [...grouped.values()];
}
async function prepare(c:Connection,d:Input){
 const scope=await lockScope(c,d.business_date);if(scope.closed)fail(409,'Hari/kanal ini sudah ditutup oleh rekap. Minta pembukaan ulang beralasan sebelum menambah transaksi.');
 let orderSnapshot:unknown=null;
 if(d.order_id){
  if(d.mode!=='transaction')fail(400,'Pemenuhan pesanan khusus harus berupa satu transaksi penjualan.');
  const [order]=await rows('SELECT id,status,total_amount,version FROM customer_orders WHERE id=? FOR UPDATE',[d.order_id],c);
  if(!order)fail(404,'Pesanan khusus tidak ditemukan.');
  if(order.status!=='ready')fail(409,'Pesanan harus berstatus Siap sebelum diserahkan.');
  const [link]=await rows('SELECT sale_id FROM order_fulfillments WHERE order_id=? FOR UPDATE',[d.order_id],c);if(link)fail(409,'Pesanan ini sudah diserahkan dan dicatat sebagai penjualan.');
  const ordered=await rows('SELECT recipe_id,quantity,line_total FROM customer_order_lines WHERE order_id=? ORDER BY recipe_id',[d.order_id],c);
  if(ordered.length!==d.lines.length||ordered.some(line=>{const supplied=d.lines.find(x=>x.recipe_id===line.recipe_id);return !supplied||supplied.quantity!==line.quantity||!D(supplied.net_total).eq(line.line_total);}))fail(409,'Baris penjualan harus sama persis dengan rincian pesanan yang disepakati.');
  if(!d.lines.reduce((sum,line)=>sum.plus(line.net_total),D(0)).eq(order.total_amount))fail(409,'Nilai penjualan harus sama dengan total pesanan.');
  orderSnapshot={id:order.id,version:order.version,status:order.status,total_amount:order.total_amount};
 }
 // Scope mutex serializes this day's writes. READ COMMITTED avoids cross-scope next-key gaps.
 const existing=await summary(scope.id,c);
 if(d.mode==='total'&&existing.some(l=>!d.lines.some(x=>x.recipe_id===l.recipe_id)))fail(409,'Total hari harus mencakup seluruh produk yang sudah tercatat dalam scope ini.');
 const deltas=[];
 for(const line of [...d.lines].sort((a,b)=>a.recipe_id-b.recipe_id)){
  const old=existing.find(x=>x.recipe_id===line.recipe_id),qty=line.quantity-(d.mode==='total'?(old?.quantity||0):0),value=D(line.net_total).minus(d.mode==='total'?(old?.net_total||0):0);
  money6(line.net_total);
  if(qty<0||value.lt(0))fail(409,'Total hari lebih kecil dari transaksi tercatat. Rekonsiliasi diperlukan; penjualan negatif tidak dibuat otomatis.');
  if(qty===0&&!value.eq(0))fail(409,'Selisih nilai tanpa selisih jumlah memerlukan koreksi tertaut, bukan penjualan tambahan.');
  if(qty>0)deltas.push({recipe_id:line.recipe_id,quantity:qty,net_total:money6(value)});
 }
 if(d.mode==='transaction'&&deltas.length!==d.lines.length)fail(400,'Jumlah transaksi harus lebih besar dari nol.');
 const token=sha(JSON.stringify({scope:scope.id,revision:scope.revision,mode:d.mode,lines:d.lines,existing,order:orderSnapshot}));
 return {scope,existing,deltas,token};
}
async function detail(saleId:number,req:FastifyRequest){
 const [s]=await rows('SELECT s.*,sc.business_date,sc.channel,u.name actor FROM sales s JOIN sales_scopes sc ON sc.id=s.scope_id JOIN app_users u ON u.id=s.created_by WHERE s.id=?',[saleId]);if(!s)fail(404,'Penjualan tidak ditemukan.');
 const lines=await rows('SELECT * FROM sale_lines WHERE sale_id=? ORDER BY id',[saleId]);
 const returns=await rows('SELECT r.*,u.name actor FROM sale_returns r JOIN app_users u ON u.id=r.created_by WHERE r.sale_id=? ORDER BY r.id DESC',[saleId]);
 for(const r of returns)r.lines=await rows('SELECT rl.*,sl.product_name FROM sale_return_lines rl JOIN sale_lines sl ON sl.id=rl.sale_line_id WHERE rl.return_id=? ORDER BY rl.id',[r.id]);
 if(finance(req))s.gross_profit=money6(D(s.net_total).minus(s.cogs));else{delete s.cogs;for(const line of lines)delete line.cogs;for(const r of returns)for(const line of r.lines)delete line.cogs;}
 return {...s,lines,returns};
}
export async function registerSales(app:FastifyInstance){
 app.get('/api/v1/sales/products',async req=>{
  requirePermission(req,'sales.read');const q=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().positive().default(1),business_date:z.iso.date().default(businessDate())}).parse(req.query);validDate(q.business_date);
  const [n]=await rows("SELECT COUNT(*) n FROM recipes WHERE status='published' AND production_mode='stock' AND name LIKE ?",['%'+q.search+'%']);
  const products=await rows(`SELECT r.id,r.name,r.sku,v.document,v.calculation,(SELECT COALESCE(SUM(l.quantity),0) FROM finished_lots l WHERE l.recipe_id=r.id AND (l.expires_on IS NULL OR l.expires_on>=?) AND l.created_at<TIMESTAMP(DATE_ADD(?,INTERVAL 1 DAY))-INTERVAL 7 HOUR) available_qty FROM recipes r JOIN recipe_versions v ON v.recipe_id=r.id AND v.version=r.version WHERE r.status='published' AND r.production_mode='stock' AND r.name LIKE ? ORDER BY r.name,r.id LIMIT 25 OFFSET ${(q.page-1)*25}`,[q.business_date,q.business_date,'%'+q.search+'%']);
  return {data:products.map(p=>({id:p.id,name:p.name,sku:p.sku,available_qty:p.available_qty,selling_price:parse(p.calculation).selling_price,order_qty:parse(p.document).order_qty})),total:Number(n.n)};
 });
 app.get('/api/v1/sales/scope',async req=>{
  requirePermission(req,'sales.read');const d=scopeQuery.parse(req.query);validDate(d.business_date);
  // A single snapshot ensures header revision/closed and totals refer to the same database state.
  return transaction(async c=>{const [scope]=await rows("SELECT * FROM sales_scopes WHERE business_date=? AND channel='store'",[d.business_date],c);const lines=scope?await summary(scope.id,c):[];
   return {business_date:d.business_date,channel:'store',revision:scope?.revision||0,closed:!!scope?.closed,lines,net_total:money6(lines.reduce((n,l)=>n.plus(l.net_total),D(0))),quantity:lines.reduce((n,l)=>n+l.quantity,0)};});
 });
 app.get('/api/v1/sales',async req=>{
  requirePermission(req,'sales.read');const q=z.object({business_date:z.iso.date(),page:z.coerce.number().int().positive().default(1)}).parse(req.query);
  const [n]=await rows('SELECT COUNT(*) n FROM sales s JOIN sales_scopes sc ON sc.id=s.scope_id WHERE sc.business_date=?',[q.business_date]);
  const data=await rows(`SELECT s.id,s.reference,s.mode,s.source,s.payment_method,s.net_total,s.status,s.void_reason,s.created_at,u.name actor${finance(req)?',s.cogs':''} FROM sales s JOIN sales_scopes sc ON sc.id=s.scope_id JOIN app_users u ON u.id=s.created_by WHERE sc.business_date=? ORDER BY s.id DESC LIMIT 25 OFFSET ${(q.page-1)*25}`,[q.business_date]);
  return {data,total:Number(n.n)};
 });
 app.get('/api/v1/sales/:id',async req=>{requirePermission(req,'sales.read');return detail(z.coerce.number().int().positive().parse((req.params as any).id),req);});
 app.post('/api/v1/sales/preview',async req=>{
  requirePermission(req,'sales.write');const d=saleSchema.parse(req.body);if(d.order_id)requirePermission(req,'orders.write');return transaction(async c=>{const p=await prepare(c,d);return {preview_token:p.token,revision:p.scope.revision,existing:p.existing,lines:p.deltas,quantity:p.deltas.reduce((s,l)=>s+l.quantity,0),net_total:money6(p.deltas.reduce((s,l)=>s.plus(l.net_total),D(0))),closes_scope:d.mode!=='transaction'};},'READ COMMITTED');
 });
 app.post('/api/v1/sales',async req=>{
  const u=requirePermission(req,'sales.write'),d=saleSchema.parse(req.body);if(d.order_id)requirePermission(req,'orders.write');
  return keyed(req,async c=>{
   const p=await prepare(c,d);
   if(d.mode!=='transaction'&&d.preview_token!==p.token)fail(409,'Preview rekap belum ada atau sudah berubah. Periksa preview terbaru sebelum posting.');
   if(d.mode==='transaction'&&!p.deltas.length)fail(400,'Transaksi tidak boleh kosong.');
   const total=money6(p.deltas.reduce((s,l)=>s.plus(l.net_total),D(0)));
   const sale=await execute('INSERT INTO sales(scope_id,reference,mode,source,payment_method,notes,net_total,cogs,created_by) VALUES(?,?,?,?,?,?,?,0,?)',[p.scope.id,d.reference,d.mode,d.source,d.payment_method,d.notes,total,u.id],c);let cogs=D(0);
   for(const line of p.deltas){
    // Product lock serializes stock consumption across business dates and channels, not just this scope.
    const [product]=await rows('SELECT id,name,status,production_mode FROM recipes WHERE id=? FOR UPDATE',[line.recipe_id],c);
    if(!product||product.status!=='published'||product.production_mode!=='stock')fail(409,'Pilih produk siap stok yang aktif. Produk dibuat saat dipesan belum tersedia pada tahap penjualan ini.');
    const lots=await rows('SELECT id,quantity,unit_cost,expires_on FROM finished_lots WHERE recipe_id=? AND quantity>0 AND created_at<TIMESTAMP(DATE_ADD(?,INTERVAL 1 DAY))-INTERVAL 7 HOUR ORDER BY expires_on IS NULL,expires_on,id FOR UPDATE',[product.id,d.business_date],c);
    const allocations=allocateFEFO(lots.map(l=>({...l,blocked_qty:'0'})) as any,String(line.quantity),d.business_date);let cost=D(0);
    for(const a of allocations){const lot=lots.find(l=>l.id===a.lot_id)!;cost=cost.plus(D(a.quantity).times(lot.unit_cost));}
    const lc=money6(cost),created=await execute('INSERT INTO sale_lines(sale_id,recipe_id,product_name,quantity,net_total,cogs) VALUES(?,?,?,?,?,?)',[sale.insertId,product.id,product.name,line.quantity,line.net_total,lc],c);cogs=cogs.plus(lc);
    for(const a of allocations){const lot=lots.find(l=>l.id===a.lot_id)!;await execute('UPDATE finished_lots SET quantity=quantity-? WHERE id=?',[a.quantity,lot.id],c);await execute('INSERT INTO sale_allocations(sale_line_id,lot_id,quantity,unit_cost) VALUES(?,?,?,?)',[created.insertId,lot.id,a.quantity,lot.unit_cost],c);await execute("INSERT INTO finished_movements(lot_id,quantity,kind,reference) VALUES(?,?,'sale',?)",[lot.id,-Number(a.quantity),'Penjualan #'+sale.insertId],c);}
   }
   const cost=money6(cogs);await execute('UPDATE sales SET cogs=? WHERE id=?',[cost,sale.insertId],c);
   if(d.order_id){await execute('INSERT INTO order_fulfillments(order_id,sale_id,fulfilled_by) VALUES(?,?,?)',[d.order_id,sale.insertId,u.id],c);await execute("UPDATE customer_orders SET status='fulfilled',version=version+1 WHERE id=? AND status='ready'",[d.order_id],c);await audit(c,u.id,'Pesanan khusus diserahkan melalui penjualan','customer_order',d.order_id,{sale_id:sale.insertId,reference:d.reference,total});}
   await execute('UPDATE sales_scopes SET revision=revision+1,closed=? WHERE id=?',[d.mode!=='transaction',p.scope.id],c);
   await audit(c,u.id,'Penjualan diposting','sale',sale.insertId,{mode:d.mode,date:d.business_date,net_total:total,quantity:p.deltas.reduce((n,l)=>n+l.quantity,0)});
   return {id:sale.insertId,net_total:total,closed:d.mode!=='transaction'};
  },'READ COMMITTED');
 });
 app.post('/api/v1/sales/reopen',async req=>{
  const u=requirePermission(req,'sales.reverse'),d=scopeQuery.extend({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
  return keyed(req,async c=>{const scope=await lockScope(c,d.business_date);if(!scope.closed)fail(409,'Scope penjualan ini masih terbuka.');await execute('UPDATE sales_scopes SET closed=0,revision=revision+1 WHERE id=?',[scope.id],c);await audit(c,u.id,'Scope penjualan dibuka ulang','sales_scope',scope.id,{reason:d.reason,date:d.business_date});return {closed:false};});
 });
}
