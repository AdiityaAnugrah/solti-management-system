import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {Decimal} from 'decimal.js';
import {rows,execute,audit} from './db.js';
import {requirePermission,fail} from './auth.js';
import {keyed} from './routes.js';
import {positive,decimal} from './domain/costing.js';
import {convertMeasurement,type MeasurementUnit} from './domain/units.js';
const code=z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{0,29}$/);
export async function registerUnitRoutes(app:FastifyInstance){
 app.get('/api/v1/units',async req=>{requirePermission(req,'items.read');return rows('SELECT * FROM measurement_units ORDER BY dimension,base_code,factor,code');});
 app.post('/api/v1/units/convert',async req=>{requirePermission(req,'items.read');const d=z.object({quantity:decimal,from:code,to:code}).strict().parse(req.body);const units=await rows('SELECT * FROM measurement_units');return {quantity:convertMeasurement(d.quantity,d.from,d.to,units as MeasurementUnit[]),unit:d.to};});
 app.post('/api/v1/units',async req=>{
  const u=requirePermission(req,'settings.write'),d=z.object({code,label:z.string().trim().min(2).max(80),symbol:z.string().trim().min(1).max(20),base_code:code.nullable(),factor:positive}).strict().parse(req.body);
  return keyed(req,async c=>{let base=d.code,dimension='custom',factor='1';
   if(d.base_code){const [b]=await rows('SELECT * FROM measurement_units WHERE code=? AND active=1 FOR UPDATE',[d.base_code],c);if(!b)fail(400,'Pilih satuan acuan aktif.');base=b.base_code;dimension=b.dimension;const units=await rows('SELECT * FROM measurement_units',[],c);
    // Factor is relative to the selected unit; persist an immutable factor to the canonical root.
    factor=convertMeasurement(d.factor,b.code,base,units as MeasurementUnit[]);if(Number(factor)<=0)fail(400,'Faktor konversi harus lebih besar dari nol.');
   }else if(!new Decimal(d.factor).eq(1))fail(400,'Satuan mandiri harus memakai faktor 1.');
   await execute('INSERT INTO measurement_units(code,label,symbol,dimension,base_code,factor) VALUES(?,?,?,?,?,?)',[d.code,d.label,d.symbol,dimension,base,factor],c);await audit(c,u.id,'Satuan khusus dibuat','unit',null,{...d,base_code:base,factor});return {code:d.code,base_code:base,factor};
  });
 });
 app.post('/api/v1/units/:code/archive',async req=>{const u=requirePermission(req,'settings.write'),unitCode=code.parse((req.params as any).code);return keyed(req,async c=>{
  const [old]=await rows('SELECT * FROM measurement_units WHERE code=? FOR UPDATE',[unitCode],c);if(!old)fail(404,'Satuan tidak ditemukan.');if(old.system_unit)fail(409,'Satuan bawaan dipertahankan untuk kompatibilitas.');
  const used=await rows('SELECT id FROM items WHERE unit=? LIMIT 1 FOR UPDATE',[unitCode],c),children=await rows('SELECT code FROM measurement_units WHERE base_code=? AND code<>? AND active=1 FOR UPDATE',[unitCode,unitCode],c);
  if(used.length||children.length)fail(409,'Satuan masih dipakai barang atau satuan turunan.');await execute('UPDATE measurement_units SET active=0 WHERE code=?',[unitCode],c);await audit(c,u.id,'Satuan dinonaktifkan','unit',null,{code:unitCode});return {code:unitCode,active:false};
 });});
}
