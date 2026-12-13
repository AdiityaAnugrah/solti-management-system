import {randomUUID} from 'node:crypto';
import {execute,type Connection} from './db.js';
import {formatSku,type SkuKind} from './domain/sku.js';
export const temporarySku=()=> '~AUTO~'+randomUUID();
// Only called on a new, uncommitted row. Its auto-increment ID is allocated by MySQL.
// The UNIQUE sku index arbitrates manual and concurrent collisions atomically.
export async function assignAutomaticSku(c:Connection,entity:'item'|'recipe',kind:SkuKind,name:string,id:number){
 const table=entity==='item'?'items':'recipes';
 for(let attempt=0;attempt<100;attempt++){
  const sku=formatSku(kind,name,id,attempt);
  try{await execute(`UPDATE ${table} SET sku=? WHERE id=?`,[sku,id],c);return sku;}
  catch(error){if((error as {code?:string}).code!=='ER_DUP_ENTRY')throw error;}
 }
 throw Object.assign(new Error('Kode otomatis berbenturan dengan kode lama. Coba nama yang lebih spesifik atau gunakan SKU manual.'),{statusCode:409});
}
