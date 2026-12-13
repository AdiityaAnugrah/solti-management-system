import type {FastifyInstance} from 'fastify';
import {z} from 'zod';
import {requireUser} from './auth.js';
import {hasPermission} from './rbac.js';
import {rows} from './db.js';
import {normalizeSearch,searchScore} from '../../shared/search.mjs';
export async function registerGlobalSearch(app:FastifyInstance){
 app.get('/api/v1/search',async req=>{
  const user=requireUser(req),{q,limit}=z.object({q:z.string().trim().min(2).max(80),limit:z.coerce.number().int().min(1).max(25).default(12)}).strict().parse(req.query),query=normalizeSearch(q),tokens=query.split(' ').filter(Boolean).slice(0,6);
  if(!tokens.length)return{query:q,results:[],suggested:false};
  const sources=[
   {type:'item',permission:'items.read',table:'items',title:'name',code:'sku',where:'archived=0',fields:'id,name title,sku code',page:'bahan',group:'Bahan',view:''},
   {type:'recipe',permission:'recipes.read',table:'recipes',title:'name',code:'sku',where:"status<>'archived'"+(!hasPermission(user,'recipes.write')?" AND status='published'":''),fields:'id,name title,sku code',page:'resep',group:'Produk / resep',view:''},
   {type:'supplier',permission:'purchases.read',table:'suppliers',title:'name',code:"CAST(id AS CHAR)",where:'active=1',fields:"id,name title,CAST(id AS CHAR) code",page:'belanja',group:'Supplier',view:'suppliers'},
   {type:'purchase',permission:'purchases.read',table:'purchase_orders',title:'supplier_name',code:"CONCAT('PO-',LPAD(id,GREATEST(5,CHAR_LENGTH(id)),'0'))",where:'1=1',fields:"id,supplier_name title,CONCAT('PO-',LPAD(id,GREATEST(5,CHAR_LENGTH(id)),'0')) code",page:'belanja',group:'Pesanan supplier',view:'orders'},
   {type:'production',permission:'production.read',table:'production_orders',title:'recipe_name',code:"CONCAT('PRD-',LPAD(id,GREATEST(5,CHAR_LENGTH(id)),'0'))",where:'1=1',fields:"id,recipe_name title,CONCAT('PRD-',LPAD(id,GREATEST(5,CHAR_LENGTH(id)),'0')) code",page:'produksi',group:'Produksi',view:''},
   {type:'sale',permission:'sales.read',table:'sales',title:'reference',code:'reference',where:'1=1',fields:'id,reference title,reference code',page:'penjualan',group:'Penjualan',view:''}
  ];
  const results=[];
  for(const source of sources){if(!hasPermission(user,source.permission))continue;const expression=`CONCAT_WS(' ',CONVERT(${source.title} USING utf8mb4) COLLATE utf8mb4_unicode_ci,CONVERT(${source.code} USING utf8mb4) COLLATE utf8mb4_unicode_ci)`,exact=tokens.map(()=>`${expression} LIKE ?`).join(' AND '),values=tokens.map(t=>'%'+t+'%');
   const exactRows=await rows(`SELECT ${source.fields} FROM ${source.table} WHERE (${source.where}) AND (${exact}) ORDER BY id DESC LIMIT 25`,values);
   // Bounded typo candidates; exact results are always queried independently first.
   const fuzzyRows=query.length>=3?await rows(`SELECT ${source.fields} FROM ${source.table} WHERE (${source.where}) AND (${tokens.map(()=>`${expression} LIKE ?`).join(' OR ')}) ORDER BY id DESC LIMIT 40`,tokens.map(t=>'%'+[...t][0]+'%')):[];
   const unique=new Map([...exactRows,...fuzzyRows].map(r=>[r.id,r]));for(const r of unique.values()){const score=searchScore(query,{title:r.title,code:r.code});if(!score)continue;const document=['purchase','production','sale'].includes(source.type);results.push({key:source.type+':'+r.id,type:source.type,title:document?r.code+' · '+r.title:r.title,subtitle:source.group+(source.type==='supplier'?'':' · '+r.code),score,target:{page:source.page,...(document?{id:r.id}:{search:source.type==='supplier'?r.title:r.code}),...(source.view?{view:source.view}:{})}});}
  }
  results.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'id'));return{query:q,results:results.slice(0,limit),suggested:results.some(r=>r.score<260)};
 });
}
