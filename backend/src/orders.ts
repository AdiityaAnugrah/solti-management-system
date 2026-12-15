import type {FastifyInstance,FastifyRequest} from 'fastify';
import {randomBytes} from 'node:crypto';
import {Decimal} from 'decimal.js';
import {z} from 'zod';
import {rows,execute,transaction} from './db.js';
import {requirePermission,fail} from './auth.js';
import {keyed} from './routes.js';
import {decimal} from './domain/costing.js';
import {money6,businessDate} from './domain/inventory.js';

const id=(req:FastifyRequest)=>z.coerce.number().int().positive().parse((req.params as {id:string}).id);
const parse=(value:unknown)=>typeof value==='string'?JSON.parse(value):value;
const phone=z.string().trim().min(5).max(50);
const customerSchema=z.object({name:z.string().trim().min(2).max(150),phone,email:z.email().max(190).nullable().default(null),address:z.string().max(500).default(''),notes:z.string().max(1000).default('')}).strict();
const orderSchema=z.object({customer_id:z.number().int().positive(),fulfillment_type:z.enum(['pickup','delivery']),scheduled_date:z.iso.date(),scheduled_time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable(),delivery_address:z.string().trim().max(500).default(''),notes:z.string().max(2000).default(''),lines:z.array(z.object({recipe_id:z.number().int().positive(),quantity:z.number().int().min(1).max(100000),unit_price:decimal,notes:z.string().max(500).default('')}).strict()).min(1).max(100)}).strict().refine(d=>new Set(d.lines.map(line=>line.recipe_id)).size===d.lines.length,{message:'Gabungkan produk yang sama menjadi satu baris.',path:['lines']}).refine(d=>d.fulfillment_type!=='delivery'||!!d.delivery_address.trim(),{message:'Alamat pengiriman wajib diisi.',path:['delivery_address']});
const transition=z.object({status:z.enum(['scheduled','in_production','ready'])}).strict();
const paymentSchema=z.object({kind:z.enum(['payment','refund']),amount:decimal,method:z.enum(['cash','transfer','other']),reference:z.string().max(100).default(''),notes:z.string().max(500).default('')}).strict().refine(d=>new Decimal(d.amount).gt(0),{message:'Nominal harus lebih dari nol.',path:['amount']});
const cancelSchema=z.object({reason:z.string().trim().min(3).max(1000)}).strict();

async function detail(orderId:number,c?:any){
 const [order]=await rows(`SELECT o.*,c.name customer_name,c.phone customer_phone,c.email customer_email,c.address customer_address,u.name created_by_name,
  COALESCE((SELECT SUM(CASE WHEN p.kind='payment' THEN p.amount ELSE -p.amount END) FROM order_payments p WHERE p.order_id=o.id),0) paid_total,
  (SELECT f.sale_id FROM order_fulfillments f WHERE f.order_id=o.id) fulfillment_sale_id
  FROM customer_orders o JOIN customers c ON c.id=o.customer_id JOIN app_users u ON u.id=o.created_by WHERE o.id=?`,[orderId],c);
 if(!order)fail(404,'Pesanan pelanggan tidak ditemukan.');
 const lines=await rows('SELECT * FROM customer_order_lines WHERE order_id=? ORDER BY id',[orderId],c);
 const payments=await rows('SELECT p.id,p.kind,p.amount,p.method,p.reference,p.notes,p.created_at,u.name recorded_by FROM order_payments p JOIN app_users u ON u.id=p.recorded_by WHERE p.order_id=? ORDER BY p.id',[orderId],c);
 const paid=new Decimal(order.paid_total),total=new Decimal(order.total_amount);
 return {...order,lines,payments,paid_total:money6(paid),balance_due:money6(Decimal.max(total.minus(paid),0)),payment_status:paid.eq(0)?'unpaid':paid.gte(total)?'paid':'partial'};
}

export async function registerOrders(app:FastifyInstance){
 app.get('/api/v1/customers',async req=>{
  requirePermission(req,'orders.read');const q=z.object({search:z.string().max(100).default(''),include_inactive:z.coerce.boolean().default(false),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),values=[q.include_inactive?1:0,`%${q.search}%`,`%${q.search}%`],[count]=await rows('SELECT COUNT(*) n FROM customers WHERE (?=1 OR active=1) AND (name LIKE ? OR phone LIKE ?)',values);
  return {data:await rows(`SELECT id,name,phone,email,address,notes,active,created_at FROM customers WHERE (?=1 OR active=1) AND (name LIKE ? OR phone LIKE ?) ORDER BY name,id LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,values),total:Number(count.n),page:q.page,limit:q.limit};
 });
 app.post('/api/v1/customers',async req=>{
  const actor=requirePermission(req,'orders.write'),d=customerSchema.parse(req.body);
  return keyed(req,async c=>{const result=await execute('INSERT INTO customers(name,phone,email,address,notes,created_by) VALUES(?,?,?,?,?,?)',[d.name,d.phone,d.email,d.address,d.notes,actor.id],c);await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)',[actor.id,'Pelanggan ditambahkan','customer',result.insertId,JSON.stringify({name:d.name,phone:d.phone})],c);return {id:result.insertId};});
 });
 app.get('/api/v1/orders/products',async req=>{
  requirePermission(req,'orders.read');const q=z.object({search:z.string().max(100).default(''),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)}).parse(req.query),values=[`%${q.search}%`],[count]=await rows("SELECT COUNT(*) n FROM recipes WHERE status='published' AND production_mode='stock' AND name LIKE ?",values);
  const products=await rows(`SELECT r.id,r.sku,r.name,r.version,v.calculation FROM recipes r JOIN recipe_versions v ON v.recipe_id=r.id AND v.version=r.version WHERE r.status='published' AND r.production_mode='stock' AND r.name LIKE ? ORDER BY r.name,r.id LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,values);
  return {data:products.map(p=>{const calc=parse(p.calculation);return {id:p.id,sku:p.sku,name:p.name,version:p.version,unit_price:String(calc.selling_price||'0')};}),total:Number(count.n),page:q.page,limit:q.limit};
 });
 app.get('/api/v1/orders',async req=>{
  requirePermission(req,'orders.read');const q=z.object({search:z.string().max(100).default(''),status:z.enum(['confirmed','scheduled','in_production','ready','fulfilled','cancelled']).optional(),from:z.iso.date().optional(),to:z.iso.date().optional(),page:z.coerce.number().int().positive().default(1)}).parse(req.query);
  const where=['(o.reference LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)'],values:unknown[]=[`%${q.search}%`,`%${q.search}%`,`%${q.search}%`];
  if(q.status){where.push('o.status=?');values.push(q.status);}if(q.from){where.push('o.scheduled_date>=?');values.push(q.from);}if(q.to){where.push('o.scheduled_date<=?');values.push(q.to);}
  const clause=where.join(' AND '),[count]=await rows(`SELECT COUNT(*) count FROM customer_orders o JOIN customers c ON c.id=o.customer_id WHERE ${clause}`,values);
  const data=await rows(`SELECT o.id,o.reference,o.status,o.fulfillment_type,o.scheduled_date,o.scheduled_time,o.total_amount,c.name customer_name,c.phone customer_phone,
   COALESCE((SELECT SUM(CASE WHEN p.kind='payment' THEN p.amount ELSE -p.amount END) FROM order_payments p WHERE p.order_id=o.id),0) paid_total,
   (SELECT f.sale_id FROM order_fulfillments f WHERE f.order_id=o.id) fulfillment_sale_id
   FROM customer_orders o JOIN customers c ON c.id=o.customer_id WHERE ${clause} ORDER BY o.scheduled_date,o.scheduled_time,o.id LIMIT 25 OFFSET ${(q.page-1)*25}`,values);
  return {data,total:Number(count.count),page:q.page,limit:25};
 });
 app.get('/api/v1/orders/reminders',async req=>{
  requirePermission(req,'orders.read');const q=z.object({page:z.coerce.number().int().min(1).default(1)}).parse(req.query),today=businessDate(),until=new Date(today+'T00:00:00Z');until.setUTCDate(until.getUTCDate()+7);const end=until.toISOString().slice(0,10),[count]=await rows("SELECT COUNT(*) n FROM customer_orders WHERE status IN ('confirmed','scheduled','in_production','ready') AND scheduled_date<=?",[end]);
  const data=await rows(`SELECT o.id,o.reference,o.status,o.scheduled_date,o.scheduled_time,o.fulfillment_type,o.total_amount,
   COALESCE((SELECT SUM(CASE WHEN p.kind='payment' THEN p.amount ELSE -p.amount END) FROM order_payments p WHERE p.order_id=o.id),0) paid_total,
   GREATEST(o.total_amount-COALESCE((SELECT SUM(CASE WHEN p.kind='payment' THEN p.amount ELSE -p.amount END) FROM order_payments p WHERE p.order_id=o.id),0),0) balance_due,
   c.name customer_name,c.phone customer_phone
   FROM customer_orders o JOIN customers c ON c.id=o.customer_id
   WHERE o.status IN ('confirmed','scheduled','in_production','ready') AND o.scheduled_date<=?
   ORDER BY o.scheduled_date,o.scheduled_time,o.id LIMIT 25 OFFSET ${(q.page-1)*25}`,[end]);return {data:data.map(row=>({...row,overdue:String(row.scheduled_date).slice(0,10)<today})),total:Number(count.n),page:q.page,limit:25};
 });
 app.get('/api/v1/orders/:id',async req=>{requirePermission(req,'orders.read');return transaction(c=>detail(id(req),c));});
 app.post('/api/v1/orders',async req=>{
  const actor=requirePermission(req,'orders.write'),d=orderSchema.parse(req.body);if(d.scheduled_date<businessDate())fail(400,'Jadwal pesanan tidak boleh berada sebelum tanggal usaha hari ini.');
  return keyed(req,async c=>{
   const [customer]=await rows('SELECT id,active FROM customers WHERE id=? FOR UPDATE',[d.customer_id],c);if(!customer?.active)fail(400,'Pilih pelanggan aktif.');
   let total=new Decimal(0),snapshots=[];
   for(const line of [...d.lines].sort((a,b)=>a.recipe_id-b.recipe_id)){
    const [product]=await rows(`SELECT r.id,r.sku,r.name,r.version,r.status,r.production_mode FROM recipes r WHERE r.id=? FOR UPDATE`,[line.recipe_id],c);
    if(!product||product.status!=='published'||product.production_mode!=='stock')fail(400,'Pilih produk stok jadi yang sudah diterbitkan.');
    const lineTotal=money6(new Decimal(line.unit_price).times(line.quantity));total=total.plus(lineTotal);snapshots.push({...line,sku:product.sku,name:product.name,version:product.version,line_total:lineTotal});
   }
   total=new Decimal(money6(total));const reference=`SO-${businessDate().replaceAll('-','')}-${randomBytes(4).toString('hex').toUpperCase()}`;
   const result=await execute('INSERT INTO customer_orders(reference,customer_id,fulfillment_type,scheduled_date,scheduled_time,delivery_address,status,total_amount,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)',[reference,d.customer_id,d.fulfillment_type,d.scheduled_date,d.scheduled_time?d.scheduled_time+':00':null,d.delivery_address,d.scheduled_date===businessDate()?'confirmed':'scheduled',money6(total),d.notes,actor.id],c);
   for(const line of snapshots)await execute('INSERT INTO customer_order_lines(order_id,recipe_id,recipe_version,product_sku,product_name,quantity,unit_price,line_total,notes) VALUES(?,?,?,?,?,?,?,?,?)',[result.insertId,line.recipe_id,line.version,line.sku,line.name,line.quantity,line.unit_price,line.line_total,line.notes],c);
   await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)',[actor.id,'Pesanan pelanggan dibuat','customer_order',result.insertId,JSON.stringify({reference,customer_id:d.customer_id,total_amount:money6(total),scheduled_date:d.scheduled_date})],c);
   return {id:Number(result.insertId),reference};
  });
 });
 app.post('/api/v1/orders/:id/status',async req=>{
  const actor=requirePermission(req,'orders.write'),orderId=id(req),d=transition.parse(req.body);
  return keyed(req,async c=>{const [order]=await rows('SELECT * FROM customer_orders WHERE id=? FOR UPDATE',[orderId],c);if(!order)fail(404,'Pesanan tidak ditemukan.');const allowed:Record<string,string[]>={confirmed:['scheduled','in_production'],scheduled:['in_production'],in_production:['ready']};if(!allowed[order.status]?.includes(d.status))fail(409,'Perubahan status pesanan tidak sesuai urutan.');await execute('UPDATE customer_orders SET status=?,version=version+1 WHERE id=?',[d.status,orderId],c);await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)',[actor.id,'Status pesanan diperbarui','customer_order',orderId,JSON.stringify({from:order.status,to:d.status})],c);return {id:orderId,status:d.status};});
 });
 app.post('/api/v1/orders/:id/payments',async req=>{
  const actor=requirePermission(req,'orders.pay'),orderId=id(req),d=paymentSchema.parse(req.body);
  return keyed(req,async c=>{const [order]=await rows('SELECT * FROM customer_orders WHERE id=? FOR UPDATE',[orderId],c);if(!order)fail(404,'Pesanan tidak ditemukan.');if(['cancelled','fulfilled'].includes(order.status))fail(409,'Pesanan selesai atau dibatalkan; pembayaran tidak dapat diubah di sini.');const [sum]=await rows("SELECT COALESCE(SUM(CASE WHEN kind='payment' THEN amount ELSE -amount END),0) paid FROM order_payments WHERE order_id=?",[orderId],c);const paid=new Decimal(sum.paid),amount=new Decimal(d.amount),total=new Decimal(order.total_amount);if(d.kind==='payment'&&paid.plus(amount).gt(total))fail(409,'Pembayaran melebihi sisa tagihan pesanan.');if(d.kind==='refund'&&(paid.lte(0)||amount.gt(paid)))fail(409,'Refund melebihi pembayaran bersih yang sudah diterima.');const result=await execute('INSERT INTO order_payments(order_id,kind,amount,method,reference,notes,recorded_by) VALUES(?,?,?,?,?,?,?)',[orderId,d.kind,money6(amount),d.method,d.reference,d.notes,actor.id],c);await execute('UPDATE customer_orders SET version=version+1 WHERE id=?',[orderId],c);await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)',[actor.id,d.kind==='payment'?'Pembayaran pesanan dicatat':'Refund pesanan dicatat','customer_order',orderId,JSON.stringify({payment_id:result.insertId,kind:d.kind,amount:money6(amount),method:d.method})],c);return {id:result.insertId,...await detail(orderId,c)};});
 });
 app.post('/api/v1/orders/:id/cancel',async req=>{
  const actor=requirePermission(req,'orders.write'),orderId=id(req),d=cancelSchema.parse(req.body);
  return keyed(req,async c=>{const [order]=await rows('SELECT * FROM customer_orders WHERE id=? FOR UPDATE',[orderId],c);if(!order)fail(404,'Pesanan tidak ditemukan.');if(!['confirmed','scheduled'].includes(order.status))fail(409,'Pesanan yang sudah masuk produksi, siap, atau diserahkan harus diselesaikan melalui alur koreksi terkait.');const [sum]=await rows("SELECT COALESCE(SUM(CASE WHEN kind='payment' THEN amount ELSE -amount END),0) paid FROM order_payments WHERE order_id=?",[orderId],c);if(!new Decimal(sum.paid).isZero())fail(409,'Kembalikan pembayaran yang masih tersisa sebelum membatalkan pesanan.');await execute("UPDATE customer_orders SET status='cancelled',version=version+1 WHERE id=?",[orderId],c);await execute('INSERT INTO audit_events(user_id,action,entity_type,entity_id,detail) VALUES(?,?,?,?,?)',[actor.id,'Pesanan pelanggan dibatalkan','customer_order',orderId,JSON.stringify({reason:d.reason})],c);return {id:orderId,status:'cancelled'};});
 });
}
