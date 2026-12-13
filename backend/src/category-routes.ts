import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {rows,execute,audit,type Connection} from './db.js';
import {requirePermission,fail} from './auth.js';
import {hasPermission} from './rbac.js';
import {keyed} from './routes.js';
import {normalizeCategoryName,categoryNameKey,categoryPath,categoryDescendants,validateCategoryTree,type CategoryNode,type CategoryKind} from './domain/categories.js';
const kindSchema=z.enum(['item','product']);
const body=z.object({kind:kindSchema,name:z.string().transform(normalizeCategoryName).pipe(z.string().min(1).max(80)),parent_id:z.number().int().positive().nullable(),sort_order:z.number().int().min(0).max(9999).default(0)}).strict();
export async function lockCategoryTree(c:Connection,kind:CategoryKind){await rows('SELECT kind FROM category_tree_locks WHERE kind=? FOR UPDATE',[kind],c);}
async function usage(id:number,kind:CategoryKind,c:Connection){const used=await rows(`SELECT id FROM ${kind==='item'?'items':'recipes'} WHERE category_id=? FOR UPDATE`,[id],c);return used.length;}
export async function resolveCategory(c:Connection,kind:CategoryKind,id:number|undefined,name:string,actor:{id:number;permissions:string[]}){
 await lockCategoryTree(c,kind);const nodes=await rows('SELECT * FROM categories WHERE kind=? FOR UPDATE',[kind],c);
 let selected=id?nodes.find(n=>n.id===id):undefined;
 if(id&&!selected)fail(400,'Kategori tidak ditemukan atau kelompoknya berbeda.');
 if(!id){const matches=nodes.filter(n=>categoryNameKey(n.name)===categoryNameKey(name));if(matches.length>1)fail(400,'Nama kategori muncul di beberapa induk. Pilih kategori melalui ID.');selected=matches[0];
  if(!selected){if(!hasPermission(actor,'settings.write'))fail(400,'Pilih kategori terdaftar; kategori baru dikelola melalui Pengaturan.');const normalized=normalizeCategoryName(name),r=await execute('INSERT INTO categories(kind,name,name_key) VALUES(?,?,?)',[kind,normalized,categoryNameKey(normalized)],c);await audit(c,actor.id,'Kategori kompatibilitas dibuat','category',r.insertId,{kind,name:normalized});return {id:r.insertId,name:normalized};}
 }
 if(!selected||!categoryPath(selected.id,nodes as CategoryNode[]).selectable)fail(400,'Kategori atau induknya sudah nonaktif.');return {id:selected.id,name:selected.name as string};
}
export async function categoryFilter(id:number,kind:CategoryKind){const nodes=await rows('SELECT * FROM categories WHERE kind=?',[kind]);if(!nodes.some(n=>n.id===id))fail(400,'Kategori filter tidak ditemukan.');return categoryDescendants(id,nodes as CategoryNode[]);}
async function list(kind?:CategoryKind){
 const nodes=await rows('SELECT * FROM categories'+(kind?' WHERE kind=?':''),kind?[kind]:[]),counts=new Map<number,number>();
 for(const k of (kind?[kind]:['item','product']))for(const r of await rows('SELECT category_id,COUNT(*) n FROM '+(k==='item'?'items':'recipes')+' GROUP BY category_id'))counts.set(r.category_id,Number(r.n));
 const result=(nodes as CategoryNode[]).map(n=>({...n,...categoryPath(n.id,nodes as CategoryNode[]),usage_count:counts.get(n.id)||0,children_count:nodes.filter(x=>x.parent_id===n.id).length}));
 const ordered:typeof result=[];function walk(parent:number|null){for(const n of result.filter(x=>x.parent_id===parent).sort((a,b)=>a.kind.localeCompare(b.kind)||a.sort_order-b.sort_order||a.name.localeCompare(b.name,'id')||a.id-b.id)){ordered.push(n);walk(n.id);}}walk(null);return ordered;
}
export async function registerCategoryRoutes(app:FastifyInstance){
 app.get('/api/v1/categories',async req=>{requirePermission(req,'settings.read');return list();});
 app.get('/api/v1/item-categories',async req=>{requirePermission(req,'items.read');return list('item');});
 app.get('/api/v1/product-categories',async req=>{requirePermission(req,'recipes.read');return list('product');});
 app.post('/api/v1/categories',async req=>{const u=requirePermission(req,'settings.write'),d=body.parse(req.body);return keyed(req,async c=>{
  await lockCategoryTree(c,d.kind);const nodes=await rows('SELECT * FROM categories WHERE kind=? FOR UPDATE',[d.kind],c);if(d.parent_id!==null){const parent=nodes.find(n=>n.id===d.parent_id);if(!parent||!categoryPath(parent.id,nodes as CategoryNode[]).selectable)fail(400,'Pilih induk aktif dalam kelompok yang sama.');}
  validateCategoryTree([...nodes,{...d,id:-1,active:true,version:1}] as CategoryNode[]);
  const r=await execute('INSERT INTO categories(kind,name,name_key,parent_id,sort_order) VALUES(?,?,?,?,?)',[d.kind,d.name,categoryNameKey(d.name),d.parent_id,d.sort_order],c);await audit(c,u.id,'Kategori dibuat','category',r.insertId,d);return {id:r.insertId,version:1};
 });});
 app.put('/api/v1/categories/:id',async req=>{const u=requirePermission(req,'settings.write'),id=z.coerce.number().int().positive().parse((req.params as any).id),d=body.extend({version:z.number().int().positive()}).parse(req.body);return keyed(req,async c=>{
  await lockCategoryTree(c,d.kind);const nodes=await rows('SELECT * FROM categories WHERE kind=? FOR UPDATE',[d.kind],c),old=nodes.find(n=>n.id===id);if(!old)fail(404,'Kategori tidak ditemukan atau kelompoknya berbeda.');if(old.version!==d.version)fail(409,'Kategori berubah. Muat ulang sebelum menyimpan.');if(!old.active)fail(409,'Kategori nonaktif tidak diedit.');
  if(d.parent_id!==null){const parent=nodes.find(n=>n.id===d.parent_id);if(!parent||!categoryPath(parent.id,nodes as CategoryNode[]).selectable)fail(400,'Pilih induk aktif dalam kelompok yang sama.');}
  validateCategoryTree(nodes.map(n=>n.id===id?{...n,...d}:n) as CategoryNode[]);
  await execute('UPDATE categories SET name=?,name_key=?,parent_id=?,sort_order=?,version=version+1 WHERE id=?',[d.name,categoryNameKey(d.name),d.parent_id,d.sort_order,id],c);
  if(d.kind==='item')await execute('UPDATE items SET category=?,version=version+1 WHERE category_id=?',[d.name,id],c);
  else await execute('UPDATE recipes SET category=? WHERE category_id=?',[d.name,id],c);
  // Immutable recipe_versions retain the original category label; current recipes retain snapshot version.
  await audit(c,u.id,'Kategori diperbarui','category',id,{before:old,after:d});return {id,version:d.version+1};
 });});
 app.post('/api/v1/categories/:id/archive',async req=>{const u=requirePermission(req,'settings.write'),id=z.coerce.number().int().positive().parse((req.params as any).id),d=z.object({kind:kindSchema,version:z.number().int().positive(),reason:z.string().trim().min(3).max(1000)}).strict().parse(req.body);return keyed(req,async c=>{
  await lockCategoryTree(c,d.kind);const nodes=await rows('SELECT * FROM categories WHERE kind=? FOR UPDATE',[d.kind],c),old=nodes.find(n=>n.id===id);if(!old)fail(404,'Kategori tidak ditemukan.');if(old.version!==d.version)fail(409,'Kategori berubah. Muat ulang sebelum menonaktifkan.');if(!old.active)fail(409,'Kategori sudah nonaktif.');
  if(nodes.some(n=>n.parent_id===id&&n.active)||await usage(id,d.kind,c)>0)fail(409,'Kategori masih dipakai barang/resep atau memiliki subkategori aktif. Pindahkan pemakaian terlebih dahulu.');
  await execute('UPDATE categories SET active=0,version=version+1 WHERE id=?',[id],c);await audit(c,u.id,'Kategori dinonaktifkan','category',id,d);return {id,active:false,version:d.version+1};
 });});
}
