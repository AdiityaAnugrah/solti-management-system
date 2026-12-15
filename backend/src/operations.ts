import {convertMeasurement,type MeasurementUnit} from './domain/units.js';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import {z} from 'zod';
import {rows,execute,audit,type Connection,type Row} from './db.js';
import {requirePermission,fail} from './auth.js';
import {hasPermission} from './rbac.js';
import {keyed} from './routes.js';
import {decimal,positive,type RecipeDocument} from './domain/costing.js';
import {D,quantity,money6,cost12,weightedAverage,aggregateMaterials,allocateFEFO,businessDate} from './domain/inventory.js';
const parse=(v:any)=>typeof v==='string'?JSON.parse(v):v;
const id=(req:FastifyRequest)=>z.coerce.number().int().positive().parse((req.params as any).id);
const paged=z.object({page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),search:z.string().max(100).default('')});
const supplierSchema=z.object({name:z.string().trim().min(2).max(150),contact:z.string().max(100),phone:z.string().max(50),address:z.string().max(500),notes:z.string().max(1000),active:z.boolean().default(true)}).strict();
const purchaseSchema=z.object({supplier_id:z.number().int().positive(),due_date:z.iso.date().nullable(),notes:z.string().max(2000),lines:z.array(z.object({item_id:z.number().int().positive(),packages:positive,package_qty:positive,package_unit:z.string().max(30).optional(),package_cost:decimal}).strict()).min(1).max(100)}).strict().refine(d=>new Set(d.lines.map(l=>l.item_id)).size===d.lines.length,{message:'Gabungkan bahan yang sama menjadi satu baris.',path:['lines']});
const receiptSchema=z.object({reference:z.string().trim().min(3).max(80),notes:z.string().max(1000).default(''),update_prices:z.boolean().default(false),lines:z.array(z.object({line_id:z.number().int().positive(),packages:positive,lot_code:z.string().trim().min(1).max(80),expires_on:z.iso.date().nullable(),package_cost:decimal.optional()}).strict()).min(1).max(100)}).strict().refine(d=>new Set(d.lines.map(l=>l.line_id)).size===d.lines.length,{message:'Baris penerimaan tidak boleh duplikat.',path:['lines']});
const moneyAccess=(req:FastifyRequest)=>hasPermission(req.user,'items.price')||hasPermission(req.user,'purchases.pay')||hasPermission(req.user,'costing.read');
async function lockedItem(c:Connection,itemId:number){const [item]=await rows('SELECT * FROM items WHERE id=? FOR UPDATE',[itemId],c);if(!item||item.archived)fail(409,'Bahan tidak tersedia atau sudah diarsipkan.');return item;}
async function movement(c:Connection,itemId:number,lot:number,qty:string,kind:string,reference:string,cost:string){await execute('INSERT INTO stock_movements(item_id,lot_id,quantity,kind,reference,unit_cost) VALUES(?,?,?,?,?,?)',[itemId,lot,qty,kind,reference,cost],c);}
async function purchaseDetail(purchaseId:number,req:FastifyRequest,c?:Connection){
 const [p]=await rows('SELECT p.*,u.name created_by_name FROM purchase_orders p JOIN app_users u ON u.id=p.created_by WHERE p.id=?',[purchaseId],c);if(!p)fail(404,'Pesanan supplier tidak ditemukan.');
 const lines=await rows('SELECT l.*,i.expiry_tracking FROM purchase_lines l JOIN items i ON i.id=l.item_id WHERE l.purchase_id=? ORDER BY l.id',[purchaseId],c);
 for(const line of lines)line.remaining_packages=D(line.packages).minus(line.received_packages).toFixed(6);
 const receipts=await rows('SELECT r.id,r.reference,r.total,r.notes,r.created_at,u.name actor,x.reason reversal_reason,x.reversed_at,ru.name reversed_by_name FROM goods_receipts r JOIN app_users u ON u.id=r.created_by LEFT JOIN goods_receipt_reversals x ON x.receipt_id=r.id LEFT JOIN app_users ru ON ru.id=x.reversed_by WHERE r.purchase_id=? ORDER BY r.id DESC',[purchaseId],c);
 const payments=moneyAccess(req)?await rows('SELECT p.id,p.amount,p.reference,p.method,p.notes,p.created_at,u.name actor,r.reason reversal_reason,r.reversed_at,ru.name reversed_by_name FROM supplier_payments p JOIN app_users u ON u.id=p.created_by LEFT JOIN supplier_payment_reversals r ON r.payment_id=p.id LEFT JOIN app_users ru ON ru.id=r.reversed_by WHERE p.purchase_id=? ORDER BY p.id DESC',[purchaseId],c):[];
 if(!moneyAccess(req)){delete p.order_total;delete p.received_total;delete p.paid_total;for(const l of lines)delete l.package_cost;for(const r of receipts)delete r.total;}
 return {...p,lines,receipts,payments,...(moneyAccess(req)?{outstanding:D(p.received_total).minus(p.paid_total).toFixed(6),payment_status:D(p.received_total).eq(0)?'unbilled':D(p.paid_total).eq(0)?'unpaid':D(p.paid_total).eq(p.received_total)?'paid':'partial'}:{})};
}
async function productionDetail(productionId:number,req:FastifyRequest,c?:Connection){
 const [p]=await rows('SELECT p.*,u.name created_by_name,x.reason reversal_reason,x.reversed_at,ru.name reversed_by_name FROM production_orders p JOIN app_users u ON u.id=p.created_by LEFT JOIN production_reversals x ON x.production_id=p.id LEFT JOIN app_users ru ON ru.id=x.reversed_by WHERE p.id=?',[productionId],c);if(!p)fail(404,'Rencana produksi tidak ditemukan.');
 const doc=parse(p.document) as RecipeDocument,required=aggregateMaterials(doc.items,p.batches);const materialRecords=await rows('SELECT m.*,i.name,i.unit FROM production_materials m JOIN items i ON i.id=m.item_id WHERE production_id=? ORDER BY item_id',[productionId],c);
 const needs=[];for(const line of required){const [item]=await rows('SELECT id,name,unit,stock FROM items WHERE id=?',[line.item_id],c);const lots=await rows('SELECT id,quantity,blocked_qty,reserved_qty,expires_on FROM stock_lots WHERE item_id=? AND quantity>0',[line.item_id],c);const own=await rows('SELECT r.quantity,l.expires_on FROM production_reservations r JOIN stock_lots l ON l.id=r.lot_id WHERE r.production_id=? AND l.item_id=?',[productionId,line.item_id],c);const available=lots.filter(l=>!l.expires_on||l.expires_on>=businessDate()).reduce((s,l)=>s.plus(D(l.quantity).minus(l.blocked_qty).minus(l.reserved_qty)),D(0)).plus(own.filter(r=>!r.expires_on||r.expires_on>=businessDate()).reduce((sum,r)=>sum.plus(r.quantity),D(0)));needs.push({...line,name:item.name,unit:item.unit,available_qty:available.toFixed(6),sufficient:available.gte(line.quantity)});}
 const expectedGood=D(parse(p.calculation).good_yield||doc.yield_qty).times(p.batches).floor().toNumber();
 const financial=hasPermission(req.user,'costing.read');if(!financial){delete p.document;delete p.calculation;for(const field of ['material_cost','extra_cost','total_cost','unit_cost'])delete p[field];for(const m of materialRecords)delete m.total_cost;}
 else {p.document=doc;p.calculation=parse(p.calculation);}
 return {...p,expected_good_qty:expectedGood,needs,materials:materialRecords};
}
export async function registerOperations(app:FastifyInstance){
 app.get('/api/v1/suppliers',async req=>{requirePermission(req,'purchases.read');const q=paged.parse(req.query),[count]=await rows('SELECT COUNT(*) n FROM suppliers WHERE name LIKE ?',[`%${q.search}%`]);return {data:await rows(`SELECT * FROM suppliers WHERE name LIKE ? ORDER BY active DESC,name LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,[`%${q.search}%`]),total:Number(count.n)};});
 app.post('/api/v1/suppliers',async req=>{const u=requirePermission(req,'purchases.write'),d=supplierSchema.parse(req.body);return keyed(req,async c=>{const r=await execute('INSERT INTO suppliers(name,contact,phone,address,notes,active) VALUES(?,?,?,?,?,?)',[d.name,d.contact,d.phone,d.address,d.notes,d.active],c);await audit(c,u.id,'Supplier ditambahkan','supplier',r.insertId,d);return {id:r.insertId};});});
 app.put('/api/v1/suppliers/:id',async req=>{const u=requirePermission(req,'purchases.write'),d=supplierSchema.parse(req.body),supplierId=id(req);return keyed(req,async c=>{const [old]=await rows('SELECT id FROM suppliers WHERE id=? FOR UPDATE',[supplierId],c);if(!old)fail(404,'Supplier tidak ditemukan.');await execute('UPDATE suppliers SET name=?,contact=?,phone=?,address=?,notes=?,active=? WHERE id=?',[d.name,d.contact,d.phone,d.address,d.notes,d.active,supplierId],c);await audit(c,u.id,'Supplier diperbarui','supplier',supplierId,d);return {id:supplierId};});});
 app.get('/api/v1/purchases',async req=>{
  requirePermission(req,'purchases.read');const q=paged.parse(req.query);const match=[`%${q.search}%`],where='supplier_name LIKE ?';const [count]=await rows(`SELECT COUNT(*) n FROM purchase_orders WHERE ${where}`,match);
  const fields='id,supplier_name,status,due_date,version,created_at'+(moneyAccess(req)?',order_total,received_total,paid_total':'');
  const data=await rows(`SELECT ${fields} FROM purchase_orders WHERE ${where} ORDER BY id DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,match);return {data:data.map(p=>({...p,...(moneyAccess(req)?{outstanding:D(p.received_total).minus(p.paid_total).toFixed(6)}:{})})),total:Number(count.n)};
 });
 app.get('/api/v1/purchases/:id',async req=>{requirePermission(req,'purchases.read');return purchaseDetail(id(req),req);});
 app.post('/api/v1/purchases',async req=>{
  const u=requirePermission(req,'purchases.write'),d=purchaseSchema.parse(req.body);return keyed(req,async c=>{
   const [supplier]=await rows('SELECT * FROM suppliers WHERE id=? AND active=1 FOR UPDATE',[d.supplier_id],c);if(!supplier)fail(400,'Pilih supplier aktif.');
   const total=money6(d.lines.reduce((sum,l)=>sum.plus(D(l.packages).times(l.package_cost)),D(0)));
   const order=await execute('INSERT INTO purchase_orders(supplier_id,supplier_name,order_total,due_date,notes,created_by) VALUES(?,?,?,?,?,?)',[supplier.id,supplier.name,total,d.due_date,d.notes,u.id],c);
   for(const line of d.lines){const [item]=await rows('SELECT id,name,unit,archived FROM items WHERE id=?',[line.item_id],c);if(!item||item.archived)fail(400,'Ada bahan yang tidak aktif.');const units=await rows('SELECT * FROM measurement_units',[],c);line.package_qty=convertMeasurement(line.package_qty,line.package_unit||item.unit,item.unit,units as MeasurementUnit[]);quantity(D(line.packages).times(line.package_qty));cost12(D(line.package_cost).div(line.package_qty));await execute('INSERT INTO purchase_lines(purchase_id,item_id,item_name,unit,packages,package_qty,package_cost) VALUES(?,?,?,?,?,?,?)',[order.insertId,item.id,item.name,item.unit,line.packages,line.package_qty,line.package_cost],c);}
   await audit(c,u.id,'Pesanan supplier disimpan sebagai draf','purchase',order.insertId,{supplier:supplier.name,total});return {id:order.insertId};
  });
 });
 app.post('/api/v1/purchases/:id/order',async req=>{const u=requirePermission(req,'purchases.write'),purchaseId=id(req);return keyed(req,async c=>{const [p]=await rows('SELECT status FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!p)fail(404,'Pesanan tidak ditemukan.');if(p.status!=='draft')fail(409,'Hanya draf yang dapat dikonfirmasi.');await execute("UPDATE purchase_orders SET status='ordered',version=version+1 WHERE id=?",[purchaseId],c);await audit(c,u.id,'Pesanan supplier dikonfirmasi','purchase',purchaseId,{});return {id:purchaseId,status:'ordered'};});});
 app.post('/api/v1/purchases/:id/cancel',async req=>{const u=requirePermission(req,'purchases.write'),purchaseId=id(req),d=z.object({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);return keyed(req,async c=>{const [p]=await rows('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!p)fail(404,'Pesanan tidak ditemukan.');if(!['draft','ordered','partial'].includes(p.status))fail(409,'Pesanan ini sudah selesai atau ditutup.');const receipts=await rows('SELECT id FROM goods_receipts WHERE purchase_id=? FOR UPDATE',[purchaseId],c);const status=receipts.length?'closed':'cancelled';await execute('UPDATE purchase_orders SET status=?,cancel_reason=?,version=version+1 WHERE id=?',[status,d.reason,purchaseId],c);await audit(c,u.id,'Sisa pesanan supplier dibatalkan','purchase',purchaseId,d);return {id:purchaseId,status};});});
 app.post('/api/v1/purchases/:id/receipts',async req=>{
  const u=requirePermission(req,'purchases.receive'),purchaseId=id(req),d=receiptSchema.parse(req.body);
  if(d.update_prices&&!hasPermission(u,'items.write'))fail(403,'Memperbarui harga acuan memerlukan izin ubah bahan.');
  if(!moneyAccess(req)&&d.lines.some(l=>l.package_cost!==undefined))fail(403,'Akunmu tidak memiliki izin mengubah harga penerimaan.');
  return keyed(req,async c=>{
   const [p]=await rows('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!p)fail(404,'Pesanan tidak ditemukan.');if(!['ordered','partial'].includes(p.status))fail(409,'Penerimaan hanya untuk pesanan aktif yang belum ditutup.');
   const poLines=await rows('SELECT * FROM purchase_lines WHERE purchase_id=? ORDER BY item_id FOR UPDATE',[purchaseId],c);
   const receipt=await execute('INSERT INTO goods_receipts(purchase_id,reference,total,notes,created_by) VALUES(?,?,0,?,?)',[purchaseId,d.reference,d.notes,u.id],c);let total=D(0);
   const ordered=[...d.lines].sort((a,b)=>Number(poLines.find(l=>l.id===a.line_id)?.item_id||0)-Number(poLines.find(l=>l.id===b.line_id)?.item_id||0));
   for(const line of ordered){const original=poLines.find(l=>l.id===line.line_id);if(!original)fail(400,'Baris penerimaan tidak termasuk pesanan ini.');if(D(original.received_packages).plus(line.packages).gt(original.packages))fail(409,'Jumlah diterima melebihi sisa pesanan.');
    const item=await lockedItem(c,original.item_id);if(item.expiry_tracking&&!line.expires_on)fail(400,`Tanggal kedaluwarsa ${item.name} wajib diisi.`);if(line.expires_on&&line.expires_on<businessDate())fail(400,'Barang yang sudah kedaluwarsa tidak dapat diterima sebagai stok layak.');
    const price=line.package_cost??original.package_cost,base=quantity(D(line.packages).times(original.package_qty)),lineTotal=money6(D(line.packages).times(price)),newStock=quantity(D(item.stock).plus(base));
    const average=weightedAverage(item.stock,item.average_cost,base,lineTotal),cost=cost12(D(price).div(original.package_qty));
    const lot=await execute('INSERT INTO stock_lots(item_id,quantity,unit_cost,lot_code,expires_on) VALUES(?,?,?,?,?)',[item.id,base,cost,line.lot_code,line.expires_on],c);
    await execute('INSERT INTO goods_receipt_lines(receipt_id,purchase_line_id,lot_id,packages,base_qty,package_cost,line_total,stock_before,average_cost_before) VALUES(?,?,?,?,?,?,?,?,?)',[receipt.insertId,original.id,lot.insertId,line.packages,base,price,lineTotal,item.stock,item.average_cost],c);
    await execute('UPDATE purchase_lines SET received_packages=received_packages+? WHERE id=?',[line.packages,original.id],c);
    await execute('UPDATE items SET stock=?,average_cost=? WHERE id=?',[newStock,average,item.id],c);
    if(d.update_prices){await execute('UPDATE items SET package_qty=?,package_cost=?,reviewed_at=?,version=version+1 WHERE id=?',[original.package_qty,price,businessDate(),item.id],c);await execute('INSERT INTO item_prices(item_id,package_qty,package_cost) VALUES(?,?,?)',[item.id,original.package_qty,price],c);}
    await movement(c,item.id,lot.insertId,base,'receipt',`Penerimaan #${receipt.insertId} / PO-${purchaseId}`,cost);total=total.plus(lineTotal);
   }
   const [remaining]=await rows('SELECT COUNT(*) n FROM purchase_lines WHERE purchase_id=? AND received_packages<packages',[purchaseId],c);const status=remaining.n?'partial':'received';
   await execute('UPDATE goods_receipts SET total=? WHERE id=?',[money6(total),receipt.insertId],c);
   await execute('UPDATE purchase_orders SET status=?,received_total=received_total+?,version=version+1 WHERE id=?',[status,money6(total),purchaseId],c);
   await audit(c,u.id,'Barang supplier diterima','receipt',receipt.insertId,{purchase_id:purchaseId,reference:d.reference,lines:d.lines.map(l=>({line_id:l.line_id,packages:l.packages}))});return {id:receipt.insertId,purchase_id:purchaseId,status};
  });
 });
 app.post('/api/v1/purchases/:id/receipts/:receiptId/reverse',async req=>{
  const u=requirePermission(req,'purchases.reverse'),purchaseId=id(req),receiptId=z.coerce.number().int().positive().parse((req.params as any).receiptId),d=z.object({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
  return keyed(req,async c=>{
   const [purchase]=await rows('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!purchase)fail(404,'Pesanan supplier tidak ditemukan.');
   const [receipt]=await rows('SELECT * FROM goods_receipts WHERE id=? AND purchase_id=? FOR UPDATE',[receiptId,purchaseId],c);if(!receipt)fail(404,'Penerimaan tidak ditemukan pada pesanan ini.');
   const [reversed]=await rows('SELECT receipt_id FROM goods_receipt_reversals WHERE receipt_id=? FOR UPDATE',[receiptId],c);if(reversed)fail(409,'Penerimaan ini sudah dibatalkan.');
   if(D(purchase.paid_total).gt(D(purchase.received_total).minus(receipt.total)))fail(409,'Batalkan pembayaran supplier terkait terlebih dahulu agar tagihan tidak menjadi negatif.');
   const lines=await rows('SELECT gl.*,pl.item_id,pl.id purchase_line_id FROM goods_receipt_lines gl JOIN purchase_lines pl ON pl.id=gl.purchase_line_id WHERE gl.receipt_id=? ORDER BY pl.item_id,gl.lot_id FOR UPDATE',[receiptId],c);if(!lines.length)fail(409,'Penerimaan tidak memiliki rincian lot yang dapat dibatalkan.');
   for(const line of lines){
    const [item]=await rows('SELECT * FROM items WHERE id=? FOR UPDATE',[line.item_id],c);if(!item)fail(409,'Bahan sumber penerimaan tidak ditemukan.');
    const [lot]=await rows('SELECT * FROM stock_lots WHERE id=? FOR UPDATE',[line.lot_id],c);if(!lot||Number(lot.item_id)!==Number(item.id))fail(409,'Lot penerimaan tidak konsisten.');
    const movements=await rows('SELECT id,quantity,kind,reference,unit_cost FROM stock_movements WHERE lot_id=? ORDER BY id FOR UPDATE',[lot.id],c);
    if(movements.length!==1||movements[0].kind!=='receipt'||movements[0].reference!==`Penerimaan #${receiptId} / PO-${purchaseId}`||!D(movements[0].quantity).eq(line.base_qty))fail(409,'Lot sudah memiliki mutasi lanjutan; penerimaan tidak dapat dibatalkan langsung.');
    const later=await rows('SELECT id FROM stock_movements WHERE item_id=? AND id>? ORDER BY id LIMIT 1 FOR UPDATE',[item.id,movements[0].id],c);if(later.length)fail(409,'Bahan sudah memiliki mutasi setelah penerimaan ini; koreksi langsung ditolak.');
    if(!D(lot.quantity).eq(line.base_qty)||!D(lot.blocked_qty).eq(0)||!D(lot.reserved_qty).eq(0))fail(409,'Stok lot sudah berubah, dikarantina, atau direservasi. Selesaikan mutasi terkait terlebih dahulu.');
    const previousStock=line.stock_before===null?D(item.stock).minus(line.base_qty):D(line.stock_before),previousAverage=line.average_cost_before===null?(previousStock.eq(0)?D(0):D(D(item.stock).times(item.average_cost).minus(D(line.base_qty).times(movements[0].unit_cost)).div(previousStock))):D(line.average_cost_before);
    if(previousStock.lt(0)||!D(item.stock).eq(previousStock.plus(line.base_qty)))fail(409,'Saldo bahan tidak cocok dengan snapshot penerimaan; pembatalan ditolak.');
    await execute('UPDATE stock_lots SET quantity=0 WHERE id=?',[lot.id],c);
    await execute('UPDATE items SET stock=?,average_cost=? WHERE id=?',[quantity(previousStock),cost12(previousAverage),item.id],c);
    await movement(c,item.id,lot.id,quantity(D(line.base_qty).negated()),'receipt_reversal',`Pembatalan penerimaan #${receiptId}`,movements[0].unit_cost);
    const [purchaseLine]=await rows('SELECT received_packages FROM purchase_lines WHERE id=? FOR UPDATE',[line.purchase_line_id],c);if(D(purchaseLine.received_packages).lt(line.packages))fail(409,'Jumlah diterima pada pesanan tidak konsisten.');
    await execute('UPDATE purchase_lines SET received_packages=received_packages-? WHERE id=?',[line.packages,line.purchase_line_id],c);
   }
   await execute('INSERT INTO goods_receipt_reversals(receipt_id,reason,reversed_by) VALUES(?,?,?)',[receiptId,d.reason,u.id],c);
   const [active]=await rows('SELECT COUNT(*) n FROM goods_receipts r LEFT JOIN goods_receipt_reversals x ON x.receipt_id=r.id WHERE r.purchase_id=? AND x.receipt_id IS NULL',[purchaseId],c);
   const [remaining]=await rows('SELECT COUNT(*) n FROM purchase_lines WHERE purchase_id=? AND received_packages<packages',[purchaseId],c);
   const status=purchase.status==='closed'?'closed':remaining.n?(Number(active.n)>0?'partial':'ordered'):'received';
   await execute('UPDATE purchase_orders SET status=?,received_total=received_total-?,version=version+1 WHERE id=?',[status,receipt.total,purchaseId],c);
   await audit(c,u.id,'Penerimaan supplier dibatalkan','receipt',receiptId,{purchase_id:purchaseId,amount:receipt.total,reason:d.reason});
   return {id:receiptId,purchase_id:purchaseId,status:'reversed',purchase_status:status};
  });
 });
 app.post('/api/v1/purchases/:id/payments',async req=>{
  const u=requirePermission(req,'purchases.pay'),purchaseId=id(req),d=z.object({amount:positive,reference:z.string().trim().min(3).max(80),method:z.enum(['cash','transfer','other']),notes:z.string().max(1000).default('')}).strict().parse(req.body);
  return keyed(req,async c=>{const [p]=await rows('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!p)fail(404,'Tagihan tidak ditemukan.');if(D(d.amount).gt(D(p.received_total).minus(p.paid_total)))fail(409,'Pembayaran melebihi tagihan barang yang sudah diterima.');
   const r=await execute('INSERT INTO supplier_payments(purchase_id,amount,reference,method,notes,created_by) VALUES(?,?,?,?,?,?)',[purchaseId,d.amount,d.reference,d.method,d.notes,u.id],c);await execute('UPDATE purchase_orders SET paid_total=paid_total+?,version=version+1 WHERE id=?',[d.amount,purchaseId],c);await audit(c,u.id,'Pembayaran supplier dicatat','payment',r.insertId,{purchase_id:purchaseId,amount:d.amount,reference:d.reference});return {id:r.insertId};});
 });
  app.post('/api/v1/purchases/:id/payments/:paymentId/reverse',async req=>{
   const u=requirePermission(req,'purchases.reverse'),purchaseId=id(req),paymentId=z.coerce.number().int().positive().parse((req.params as any).paymentId),d=z.object({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
   return keyed(req,async c=>{
    const [purchase]=await rows('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[purchaseId],c);if(!purchase)fail(404,'Tagihan tidak ditemukan.');
    const [payment]=await rows('SELECT * FROM supplier_payments WHERE id=? AND purchase_id=? FOR UPDATE',[paymentId,purchaseId],c);if(!payment)fail(404,'Pembayaran supplier tidak ditemukan pada pesanan ini.');
    const [existing]=await rows('SELECT payment_id FROM supplier_payment_reversals WHERE payment_id=? FOR UPDATE',[paymentId],c);if(existing)fail(409,'Pembayaran ini sudah dibatalkan.');
    if(D(purchase.paid_total).lt(payment.amount))fail(409,'Saldo pembayaran tidak konsisten; pembatalan ditolak.');
    await execute('INSERT INTO supplier_payment_reversals(payment_id,reason,reversed_by) VALUES(?,?,?)',[paymentId,d.reason,u.id],c);
    await execute('UPDATE purchase_orders SET paid_total=paid_total-?,version=version+1 WHERE id=?',[payment.amount,purchaseId],c);
    await audit(c,u.id,'Pembayaran supplier dibatalkan','payment',paymentId,{purchase_id:purchaseId,amount:payment.amount,reference:payment.reference,reason:d.reason});
    return {id:paymentId,status:'reversed'};
   });
  });
 app.get('/api/v1/inventory/lots',async req=>{
  const u=requirePermission(req,'stock.read'),q=paged.parse(req.query),values=[`%${q.search}%`,`%${q.search}%`],where='l.quantity>0 AND (i.name LIKE ? OR l.lot_code LIKE ?)';
  const [n]=await rows(`SELECT COUNT(*) n FROM stock_lots l JOIN items i ON i.id=l.item_id WHERE ${where}`,values);
  const financial=hasPermission(u,'items.price')||hasPermission(u,'costing.read');
  const fields='l.id,l.item_id,l.lot_code,l.quantity,l.blocked_qty,l.reserved_qty,l.expires_on,l.created_at,i.name,i.unit,i.location'+(financial?',l.unit_cost,i.average_cost':'');
  const result=await rows(`SELECT ${fields} FROM stock_lots l JOIN items i ON i.id=l.item_id WHERE ${where} ORDER BY l.expires_on IS NULL,l.expires_on,l.id LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,values);
  return {data:result.map(l=>({...l,available_qty:l.expires_on&&l.expires_on<businessDate()?'0.000000':D(l.quantity).minus(l.blocked_qty).minus(l.reserved_qty).toFixed(6),expired:!!l.expires_on&&l.expires_on<businessDate()})),total:Number(n.n)};
 });
 app.get('/api/v1/inventory/adjustments',async req=>{requirePermission(req,'stock.read');const q=paged.parse(req.query),[count]=await rows('SELECT COUNT(*) n FROM stock_adjustments');const data=await rows(`SELECT a.id,a.item_id,a.lot_id,a.kind,a.status,a.book_qty,a.observed_qty,a.delta,a.reason,a.decision_reason,a.created_at,a.decided_at,i.name,i.unit,l.lot_code,u.name requested_by_name,d.name decided_by_name FROM stock_adjustments a JOIN items i ON i.id=a.item_id JOIN stock_lots l ON l.id=a.lot_id JOIN app_users u ON u.id=a.requested_by LEFT JOIN app_users d ON d.id=a.decided_by ORDER BY a.id DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`);return {data,total:Number(count.n),page:q.page,limit:q.limit};});
 app.post('/api/v1/inventory/adjustments',async req=>{
  const u=requirePermission(req,'stock.adjust'),d=z.object({lot_id:z.number().int().positive(),kind:z.enum(['waste','count']),quantity:decimal,reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
  return keyed(req,async c=>{const [lookup]=await rows('SELECT item_id FROM stock_lots WHERE id=?',[d.lot_id],c);if(!lookup)fail(404,'Lot tidak ditemukan.');await lockedItem(c,lookup.item_id);const [lot]=await rows('SELECT * FROM stock_lots WHERE id=? FOR UPDATE',[d.lot_id],c);
   if(d.kind==='count'&&(D(lot.blocked_qty).gt(0)||D(lot.reserved_qty).gt(0)))fail(409,'Lot sedang dikarantina atau direservasi. Selesaikan prosesnya sebelum opname.');
   const delta=d.kind==='waste'?D(d.quantity).negated():D(d.quantity).minus(lot.quantity);if(delta.eq(0))fail(400,'Tidak ada perubahan stok yang diajukan.');if(delta.lt(0)&&delta.abs().gt(D(lot.quantity).minus(lot.blocked_qty).minus(lot.reserved_qty)))fail(409,'Jumlah melebihi stok lot bebas karantina dan reservasi.');
   if(delta.lt(0))await execute('UPDATE stock_lots SET blocked_qty=blocked_qty+? WHERE id=?',[quantity(delta.abs()),lot.id],c);
   const r=await execute('INSERT INTO stock_adjustments(item_id,lot_id,kind,book_qty,observed_qty,delta,reason,requested_by) VALUES(?,?,?,?,?,?,?,?)',[lot.item_id,lot.id,d.kind,lot.quantity,d.kind==='count'?d.quantity:null,quantity(delta),d.reason,u.id],c);await audit(c,u.id,'Koreksi stok diajukan','stock_adjustment',r.insertId,{kind:d.kind,delta:quantity(delta),reason:d.reason});return {id:r.insertId,status:'pending'};
  });
 });
 app.post('/api/v1/inventory/adjustments/:id/decide',async req=>{
  const u=requirePermission(req,'stock.approve'),adjustmentId=id(req),d=z.object({decision:z.enum(['approve','reject']),reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
  return keyed(req,async c=>{const [request]=await rows('SELECT * FROM stock_adjustments WHERE id=? FOR UPDATE',[adjustmentId],c);if(!request)fail(404,'Pengajuan tidak ditemukan.');if(request.status!=='pending')fail(409,'Pengajuan ini sudah diputuskan.');
   const [item]=await rows('SELECT * FROM items WHERE id=? FOR UPDATE',[request.item_id],c);const [lot]=await rows('SELECT * FROM stock_lots WHERE id=? FOR UPDATE',[request.lot_id],c);const delta=D(request.delta),held=delta.lt(0)?delta.abs():D(0);
   if(d.decision==='approve'){
    if(item.archived)fail(409,'Bahan sudah diarsipkan. Tolak pengajuan ini.');if(request.kind==='count'&&(!D(lot.quantity).eq(request.book_qty)||D(lot.reserved_qty).gt(0)))fail(409,'Stok lot berubah sejak penghitungan. Tolak pengajuan dan hitung ulang.');
    const newStock=quantity(D(item.stock).plus(delta));const lotQty=quantity(D(lot.quantity).plus(delta));if(D(newStock).lt(0)||D(lotQty).lt(0))fail(409,'Persetujuan akan membuat stok negatif.');
    const cost=D(item.average_cost).gt(0)?item.average_cost:cost12(D(item.package_cost).div(item.package_qty));
    await execute('UPDATE items SET stock=?,average_cost=? WHERE id=?',[newStock,D(newStock).eq(0)?'0':cost,item.id],c);
    await execute('UPDATE stock_lots SET quantity=?,blocked_qty=blocked_qty-? WHERE id=?',[lotQty,quantity(held),lot.id],c);
    await movement(c,item.id,lot.id,quantity(delta),request.kind==='waste'?'waste':'count',`Persetujuan koreksi #${request.id}`,cost);
   }else if(held.gt(0))await execute('UPDATE stock_lots SET blocked_qty=blocked_qty-? WHERE id=?',[quantity(held),lot.id],c);
   const status=d.decision==='approve'?'approved':'rejected';await execute('UPDATE stock_adjustments SET status=?,decision_reason=?,decided_by=?,decided_at=UTC_TIMESTAMP() WHERE id=?',[status,d.reason,u.id,request.id],c);await audit(c,u.id,'Pengajuan stok diputuskan','stock_adjustment',request.id,{status,reason:d.reason});return {id:request.id,status};
  });
 });
 app.get('/api/v1/production',async req=>{
  const u=requirePermission(req,'production.read'),q=paged.parse(req.query),where='recipe_name LIKE ?',args=[`%${q.search}%`];const [n]=await rows('SELECT COUNT(*) n FROM production_orders WHERE '+where,args);
  const fields='id,recipe_id,recipe_name,batches,scheduled_on,expected_qty,status,good_qty,bad_qty,created_at'+(hasPermission(u,'costing.read')?',total_cost,unit_cost':'');return {data:await rows(`SELECT ${fields} FROM production_orders WHERE ${where} ORDER BY id DESC LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`,args),total:Number(n.n)};
 });
 app.get('/api/v1/production/:id',async req=>{requirePermission(req,'production.read');return productionDetail(id(req),req);});
 app.post('/api/v1/production',async req=>{
  const u=requirePermission(req,'production.write'),d=z.object({recipe_id:z.number().int().positive(),batches:positive.refine(s=>D(s).lte(1000000),'Maksimal 1.000.000 batch.'),scheduled_on:z.iso.date(),notes:z.string().max(2000)}).strict().parse(req.body);
  return keyed(req,async c=>{const [r]=await rows("SELECT r.id,r.name,v.id version_id,v.document,v.calculation FROM recipes r JOIN recipe_versions v ON v.recipe_id=r.id AND v.version=r.version WHERE r.id=? AND r.status='published' AND v.status='published'",[d.recipe_id],c);if(!r)fail(400,'Pilih resep aktif yang sudah diterbitkan.');const doc=parse(r.document) as RecipeDocument,calc=parse(r.calculation);if(!calc.complete)fail(400,'Resep belum mempunyai HPP lengkap.');
   const expected=D(doc.yield_qty).times(d.batches).floor();if(expected.lt(1)||expected.gt(10000000))fail(400,'Target produksi harus antara 1 dan 10.000.000 produk.');aggregateMaterials(doc.items,d.batches);
   const p=await execute('INSERT INTO production_orders(recipe_id,recipe_version_id,recipe_name,batches,scheduled_on,expected_qty,document,calculation,notes,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)',[r.id,r.version_id,r.name,d.batches,d.scheduled_on,expected.toNumber(),r.document,r.calculation,d.notes,u.id],c);await audit(c,u.id,'Produksi direncanakan','production',p.insertId,{recipe:r.name,batches:d.batches,scheduled_on:d.scheduled_on});return {id:p.insertId};
  });
 });
 app.post('/api/v1/production/:id/start',async req=>{
  const u=requirePermission(req,'production.write'),productionId=id(req);return keyed(req,async c=>{
   const [p]=await rows('SELECT * FROM production_orders WHERE id=? FOR UPDATE',[productionId],c);if(!p)fail(404,'Produksi tidak ditemukan.');if(p.status!=='planned')fail(409,'Hanya rencana yang belum dimulai dapat direservasi.');
   const needs=aggregateMaterials((parse(p.document) as RecipeDocument).items,p.batches);
   for(const need of needs){await lockedItem(c,need.item_id);const lots=await rows('SELECT id,quantity,blocked_qty,reserved_qty,expires_on FROM stock_lots WHERE item_id=? AND quantity>0 ORDER BY expires_on IS NULL,expires_on,id FOR UPDATE',[need.item_id],c);
    for(const a of allocateFEFO(lots as any,need.quantity)){await execute('UPDATE stock_lots SET reserved_qty=reserved_qty+? WHERE id=?',[a.quantity,a.lot_id],c);await execute('INSERT INTO production_reservations(production_id,lot_id,quantity) VALUES(?,?,?)',[productionId,a.lot_id,a.quantity],c);}
   }
   await execute("UPDATE production_orders SET status='in_progress' WHERE id=?",[productionId],c);await audit(c,u.id,'Produksi dimulai dan bahan direservasi','production',productionId,{});return {id:productionId,status:'in_progress'};
  });
 });
 app.post('/api/v1/production/:id/cancel',async req=>{const u=requirePermission(req,'production.write'),productionId=id(req),d=z.object({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);return keyed(req,async c=>{const [p]=await rows('SELECT * FROM production_orders WHERE id=? FOR UPDATE',[productionId],c);if(!p)fail(404,'Produksi tidak ditemukan.');if(!['planned','in_progress'].includes(p.status))fail(409,'Produksi yang selesai tidak dapat dibatalkan langsung.');
  for(const need of aggregateMaterials((parse(p.document) as RecipeDocument).items,p.batches))await lockedItem(c,need.item_id);
  const reserved=await rows('SELECT r.lot_id,r.quantity,l.item_id FROM production_reservations r JOIN stock_lots l ON l.id=r.lot_id WHERE r.production_id=? ORDER BY l.item_id,r.lot_id FOR UPDATE',[productionId],c);
  for(const r of reserved){await lockedItem(c,r.item_id);await execute('UPDATE stock_lots SET reserved_qty=reserved_qty-? WHERE id=?',[r.quantity,r.lot_id],c);}await execute('DELETE FROM production_reservations WHERE production_id=?',[productionId],c);
  await execute("UPDATE production_orders SET status='cancelled',yield_reason=? WHERE id=?",[d.reason,productionId],c);await audit(c,u.id,'Rencana produksi dibatalkan dan reservasi dilepas','production',productionId,d);return {id:productionId,status:'cancelled'};});});
 app.post('/api/v1/production/:id/complete',async req=>{
  const u=requirePermission(req,'production.write'),productionId=id(req),d=z.object({good_qty:z.number().int().min(0).max(10000000),bad_qty:z.number().int().min(0).max(10000000),yield_reason:z.string().max(1000).default(''),expires_on:z.iso.date().nullable(),extra_cost:decimal.optional(),materials:z.array(z.object({item_id:z.number().int().positive(),quantity:decimal,reason:z.string().max(1000).default('')}).strict()).min(1).max(200)}).strict().parse(req.body);
  if(d.good_qty+d.bad_qty===0)fail(400,'Catat setidaknya satu hasil baik atau rusak.');if(d.expires_on&&d.expires_on<businessDate())fail(400,'Hasil produksi tidak boleh langsung kedaluwarsa.');if(d.extra_cost!==undefined&&!hasPermission(u,'costing.read'))fail(403,'Mengubah biaya aktual memerlukan izin HPP.');
  return keyed(req,async c=>{
   const [p]=await rows('SELECT * FROM production_orders WHERE id=? FOR UPDATE',[productionId],c);if(!p)fail(404,'Produksi tidak ditemukan.');if(!['planned','in_progress'].includes(p.status))fail(409,'Produksi sudah selesai atau dibatalkan.');
   if(d.good_qty+d.bad_qty!==p.expected_qty&&d.yield_reason.trim().length<3)fail(400,'Perbedaan hasil dengan target memerlukan alasan.');
   const doc=parse(p.document) as RecipeDocument,calc=parse(p.calculation),needs=aggregateMaterials(doc.items,p.batches);
   if(new Set(d.materials.map(l=>l.item_id)).size!==d.materials.length||needs.length!==d.materials.length||needs.some(n=>!d.materials.some(m=>m.item_id===n.item_id)))fail(400,'Daftar pemakaian aktual harus cocok dengan seluruh bahan rencana, tanpa duplikat.');
   let materialCost=D(0);
   for(const need of needs){const actual=d.materials.find(m=>m.item_id===need.item_id)!;if(!D(actual.quantity).eq(need.quantity)&&actual.reason.trim().length<3)fail(400,'Perubahan pemakaian bahan memerlukan alasan.');
    const item=await lockedItem(c,need.item_id),lots=await rows('SELECT id,quantity,blocked_qty,reserved_qty,expires_on FROM stock_lots WHERE item_id=? AND quantity>0 ORDER BY expires_on IS NULL,expires_on,id FOR UPDATE',[item.id],c);
    const own=await rows('SELECT lot_id,quantity FROM production_reservations WHERE production_id=? FOR UPDATE',[productionId],c);
    for(const lot of lots){const reservation=own.find(r=>r.lot_id===lot.id);if(reservation){await execute('UPDATE stock_lots SET reserved_qty=reserved_qty-? WHERE id=?',[reservation.quantity,lot.id],c);lot.reserved_qty=D(lot.reserved_qty).minus(reservation.quantity).toFixed(6);await execute('DELETE FROM production_reservations WHERE production_id=? AND lot_id=?',[productionId,lot.id],c);}}
    const allocations=allocateFEFO(lots as any,actual.quantity),unitCost=item.average_cost,total=money6(D(actual.quantity).times(unitCost));
    for(const allocation of allocations){await execute('UPDATE stock_lots SET quantity=quantity-? WHERE id=?',[allocation.quantity,allocation.lot_id],c);await movement(c,item.id,allocation.lot_id,quantity(D(allocation.quantity).negated()),'production',`Produksi #${productionId}`,unitCost);}
    const newStock=quantity(D(item.stock).minus(actual.quantity));if(D(newStock).lt(0))fail(409,'Saldo stok tidak mencukupi.');await execute('UPDATE items SET stock=?,average_cost=? WHERE id=?',[newStock,D(newStock).eq(0)?'0':unitCost,item.id],c);
     await execute('INSERT INTO production_materials(production_id,item_id,planned_qty,actual_qty,reason,total_cost,unit_cost,stock_before) VALUES(?,?,?,?,?,?,?,?)',[productionId,item.id,need.quantity,actual.quantity,actual.reason,total,unitCost,item.stock],c);materialCost=materialCost.plus(total);
   }
   const extra=d.extra_cost??money6(D(calc.batch_cost).minus(calc.ingredients).times(p.batches)),total=money6(materialCost.plus(extra)),unitCost=d.good_qty?cost12(D(total).div(d.good_qty)):null;
   await execute("UPDATE production_orders SET status='completed',good_qty=?,bad_qty=?,yield_reason=?,material_cost=?,extra_cost=?,total_cost=?,unit_cost=?,completed_by=?,completed_at=UTC_TIMESTAMP() WHERE id=?",[d.good_qty,d.bad_qty,d.yield_reason,money6(materialCost),extra,total,unitCost,u.id,productionId],c);
   if(d.good_qty>0){const lot=await execute('INSERT INTO finished_lots(production_id,recipe_id,quantity,initial_qty,unit_cost,expires_on) VALUES(?,?,?,?,?,?)',[productionId,p.recipe_id,d.good_qty,d.good_qty,unitCost,d.expires_on],c);await execute("INSERT INTO finished_movements(lot_id,quantity,kind,reference) VALUES(?,?,'production',?)",[lot.insertId,d.good_qty,`Produksi #${productionId}`],c);}
   await audit(c,u.id,'Produksi diselesaikan','production',productionId,{good_qty:d.good_qty,bad_qty:d.bad_qty});return {id:productionId,status:'completed',good_qty:d.good_qty,bad_qty:d.bad_qty,...(hasPermission(u,'costing.read')?{total_cost:total,unit_cost:unitCost}:{})};
  });
 });
 app.post('/api/v1/production/:id/reverse',async req=>{
  const u=requirePermission(req,'production.reverse'),productionId=id(req),d=z.object({reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);
  return keyed(req,async c=>{
   const [production]=await rows('SELECT * FROM production_orders WHERE id=? FOR UPDATE',[productionId],c);if(!production)fail(404,'Produksi tidak ditemukan.');if(production.status!=='completed')fail(409,'Hanya hasil produksi selesai yang dapat dibatalkan.');
   const [existing]=await rows('SELECT production_id FROM production_reversals WHERE production_id=? FOR UPDATE',[productionId],c);if(existing)fail(409,'Hasil produksi ini sudah dibatalkan.');
   const materials=await rows('SELECT * FROM production_materials WHERE production_id=? ORDER BY item_id FOR UPDATE',[productionId],c);
   if(!materials.length)fail(409,'Rincian pemakaian bahan produksi tidak ditemukan.');
   const finished=await rows('SELECT * FROM finished_lots WHERE production_id=? FOR UPDATE',[productionId],c);
   if(Number(production.good_qty)>0&&finished.length!==1)fail(409,'Lot hasil produksi tidak ditemukan atau tidak unik.');if(Number(production.good_qty)===0&&finished.length)fail(409,'Hasil baik nol tetapi lot produk jadi ditemukan.');
   if(finished.length){
    const lot=finished[0];if(!D(lot.quantity).eq(lot.initial_qty))fail(409,'Stok produk jadi sudah berubah; batalkan penjualan/koreksi terkait terlebih dahulu.');
    const movements=await rows('SELECT id,quantity,kind,reference FROM finished_movements WHERE lot_id=? ORDER BY id FOR UPDATE',[lot.id],c);if(movements.length!==1||movements[0].kind!=='production'||Number(movements[0].quantity)!==Number(lot.initial_qty))fail(409,'Lot produk jadi memiliki mutasi lanjutan dan tidak dapat dibatalkan langsung.');
    const pending=await rows("SELECT id FROM finished_stock_adjustments WHERE lot_id=? AND status='pending' FOR UPDATE",[lot.id],c);if(pending.length)fail(409,'Selesaikan atau tolak pengajuan koreksi produk jadi terlebih dahulu.');
    await execute('UPDATE finished_lots SET quantity=0 WHERE id=?',[lot.id],c);
    await execute("INSERT INTO finished_movements(lot_id,quantity,kind,reference) VALUES(?,?,'production_reversal',?)",[lot.id,-Number(lot.initial_qty),`Pembatalan produksi #${productionId}`],c);
   }
   for(const material of materials){
    const used=D(material.actual_qty);if(used.eq(0))continue;
    const [item]=await rows('SELECT * FROM items WHERE id=? FOR UPDATE',[material.item_id],c);if(!item)fail(409,'Bahan produksi tidak ditemukan.');
    const reference=`Produksi #${productionId}`,movements=await rows("SELECT id,lot_id,quantity,unit_cost FROM stock_movements WHERE item_id=? AND kind='production' AND reference=? ORDER BY id FOR UPDATE",[item.id,reference],c);
    const moved=movements.reduce((sum,m)=>sum.plus(D(m.quantity).abs()),D(0));if(!moved.eq(used)||movements.some(m=>!D(m.quantity).lt(0)))fail(409,'Mutasi bahan tidak cocok dengan pemakaian aktual; pembatalan ditolak.');
    const lastId=Math.max(...movements.map(m=>Number(m.id))),later=await rows('SELECT id FROM stock_movements WHERE item_id=? AND id>? ORDER BY id LIMIT 1 FOR UPDATE',[item.id,lastId],c);if(later.length)fail(409,'Bahan sudah dipakai atau dikoreksi setelah produksi ini; pembatalan langsung ditolak.');
    const cost=material.unit_cost===null?movements[0].unit_cost:material.unit_cost;if(movements.some(m=>!D(m.unit_cost).eq(cost)))fail(409,'Snapshot biaya pemakaian bahan tidak konsisten.');
    const before=material.stock_before===null?D(item.stock).plus(used):D(material.stock_before);if(!D(item.stock).eq(before.minus(used))||before.lt(used))fail(409,'Saldo bahan tidak cocok dengan snapshot produksi.');
    for(const movementRow of movements){
     const [lot]=await rows('SELECT * FROM stock_lots WHERE id=? FOR UPDATE',[movementRow.lot_id],c);if(!lot||Number(lot.item_id)!==Number(item.id))fail(409,'Lot bahan pada mutasi produksi tidak konsisten.');
     const pending=await rows("SELECT id FROM stock_adjustments WHERE lot_id=? AND status='pending' FOR UPDATE",[lot.id],c);if(pending.length)fail(409,'Selesaikan atau tolak pengajuan koreksi bahan terlebih dahulu.');
     const restore=D(movementRow.quantity).abs();await execute('UPDATE stock_lots SET quantity=quantity+? WHERE id=?',[quantity(restore),lot.id],c);
     await movement(c,item.id,lot.id,quantity(restore),'production_reversal',`Pembatalan produksi #${productionId}`,cost);
    }
    await execute('UPDATE items SET stock=?,average_cost=? WHERE id=?',[quantity(before),cost12(cost),item.id],c);
   }
   await execute("UPDATE production_orders SET status='reversed' WHERE id=?",[productionId],c);
   await execute('INSERT INTO production_reversals(production_id,reason,reversed_by) VALUES(?,?,?)',[productionId,d.reason,u.id],c);
   await audit(c,u.id,'Hasil produksi dibatalkan','production',productionId,{reason:d.reason,materials:materials.map(m=>({item_id:m.item_id,quantity:m.actual_qty}))});
   return {id:productionId,status:'reversed'};
  });
 });
 app.get('/api/v1/finished-stock',async req=>{const u=requirePermission(req,'stock.read'),q=paged.parse(req.query),fields='l.id,l.production_id,l.adjustment_id,l.recipe_id,l.quantity,l.initial_qty,l.expires_on,l.created_at,r.name'+(hasPermission(u,'costing.read')?',l.unit_cost':''),[count]=await rows('SELECT COUNT(*) n FROM finished_lots WHERE quantity>0');const data=await rows(`SELECT ${fields} FROM finished_lots l JOIN recipes r ON r.id=l.recipe_id WHERE l.quantity>0 ORDER BY l.expires_on IS NULL,l.expires_on,l.id LIMIT ${q.limit} OFFSET ${(q.page-1)*q.limit}`);return {data,total:Number(count.n),page:q.page,limit:q.limit};});
}
