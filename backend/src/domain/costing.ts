import { Decimal } from 'decimal.js';
import { z } from 'zod';
Decimal.set({ precision: 32, rounding: Decimal.ROUND_HALF_UP });
export const decimal = z.string().regex(/^\d{1,12}(\.\d{1,6})?$/, 'Gunakan angka positif dengan maksimal 6 desimal.');
export const positive = decimal.refine(s => new Decimal(s).gt(0), 'Nilai harus lebih dari nol.');
export const percent = decimal.refine(s => new Decimal(s).lte(100), 'Maksimal 100%.');
export const skuInput=z.string().trim().max(50).refine(s=>s===''||s.length>=2,'SKU minimal 2 karakter.').refine(s=>!s.toUpperCase().startsWith('~AUTO~'),'Awalan SKU ini dipakai oleh sistem.').default('');
export const recipeSchema = z.object({
 name: z.string().trim().min(2).max(150), sku: skuInput,
 category: z.string().trim().min(1).max(80), category_id:z.number().int().positive().optional(), production_mode: z.enum(['stock','to_order']),
 yield_qty: positive, order_qty: positive, waste_pct: percent.refine(s=>new Decimal(s).lt(100),'Estimasi gagal harus kurang dari 100%.'),
 pricing_mode: z.enum(['markup','margin']), profit_pct: decimal,
 discount_pct: percent, tax_pct: percent, rounding: z.enum(['1','100','500','1000']),
 overhead_enabled: z.boolean(), costs_confirmed: z.boolean(), notes: z.string().max(4000),
 items: z.array(z.object({ item_id:z.number().int().positive(), quantity:decimal, unit:z.string().regex(/^[a-z][a-z0-9_]{0,29}$/).optional(), stage:z.string().max(100) }).strict()).max(200),
 labour: z.array(z.object({ name:z.string().min(1).max(100), rate:decimal, hours:decimal, minutes:decimal.refine(s=>new Decimal(s).lt(60),'Menit harus kurang dari 60.') }).strict()).max(50),
 expenses: z.array(z.object({ name:z.string().min(1).max(100), quantity:decimal, unit_cost:decimal, basis:z.enum(['batch','unit','order']), group:z.enum(['packaging','operations']) }).strict()).max(100),
 status:z.enum(['draft','needs_completion','published']), version:z.number().int().nonnegative().optional()
}).strict().refine(r => r.pricing_mode !== 'margin' || new Decimal(r.profit_pct).lt(100), { message:'Margin harus kurang dari 100%.', path:['profit_pct'] })
 .refine(r => r.status==='needs_completion' || r.items.some(i=>new Decimal(i.quantity).gt(0)), {message:'Isi setidaknya satu bahan dengan jumlah lebih dari nol.',path:['items']});
export type RecipeDocument = z.infer<typeof recipeSchema>;
export const incompleteRecipeImportSchema=z.object({recipes:z.array(z.object({source_tab:z.string().trim().min(1).max(100),name:z.string().trim().min(2).max(150),notes:z.string().max(3500)}).strict()).min(1).max(100)}).strict().superRefine((data,ctx)=>{
 const tabs=new Set<string>();for(const [index,recipe] of data.recipes.entries()){const key=recipe.source_tab.normalize('NFKC').trim().toLocaleLowerCase('id');if(tabs.has(key))ctx.addIssue({code:'custom',path:['recipes',index,'source_tab'],message:'Nama tab sumber tidak boleh duplikat dalam satu impor.'});tabs.add(key);}
});
export const productionMaterialsImportSchema=z.object({materials:z.array(z.object({source_row:z.number().int().positive(),name:z.string().trim().min(2).max(150),kind:z.enum(['raw','packaging','consumable']),unit:z.string().regex(/^[a-z][a-z0-9_]{0,29}$/),package_qty:positive,package_cost:decimal,location:z.string().trim().min(1).max(80),source_category:z.string().max(80),notes:z.string().max(1000)}).strict()).min(1).max(250)}).strict().superRefine((data,ctx)=>{
 const rows=new Set<number>();for(const [index,item] of data.materials.entries()){if(rows.has(item.source_row))ctx.addIssue({code:'custom',path:['materials',index,'source_row'],message:'Baris sumber bahan tidak boleh duplikat.'});rows.add(item.source_row);}
});
export const productionRecipeImportSchema=z.object({recipes:z.array(z.object({source_tab:z.string().trim().min(1).max(100),name:z.string().trim().min(2).max(150),notes:z.string().max(3500),ingredients:z.array(z.object({source_name:z.string().trim().min(1).max(150),quantity:decimal,unit:z.string().regex(/^[a-z][a-z0-9_]{0,29}$/),master_row:z.number().int().positive().nullable(),stage:z.string().max(100)}).strict()).max(200)}).strict()).min(1).max(100)}).strict().superRefine((data,ctx)=>{
 const tabs=new Set<string>();for(const [index,recipe] of data.recipes.entries()){const key=recipe.source_tab.normalize('NFKC').trim().toLocaleLowerCase('id');if(tabs.has(key))ctx.addIssue({code:'custom',path:['recipes',index,'source_tab'],message:'Nama tab sumber tidak boleh duplikat dalam satu impor.'});tabs.add(key);}
});
export interface CostItem { id:number; name:string; unit:string; package_qty:string; package_cost:string; archived?:number; }
export function calculateCost(doc:RecipeDocument, items:CostItem[], monthlyFixed='0', monthlyTarget=0, taxEnabled=false) {
 const D=(s:Decimal.Value)=>new Decimal(s), warnings:string[]=[];
 const yieldQty=D(doc.yield_qty).times(D(1).minus(D(doc.waste_pct).div(100)));
 const lines=doc.items.map(line=>{
  const item=items.find(i=>i.id===line.item_id);
  if(!item || item.archived) throw new Error('Bahan resep tidak ditemukan atau sudah diarsipkan.');
  if(D(item.package_qty).lte(0)) throw new Error('Isi kemasan harus lebih dari nol.');
  if(D(item.package_cost).eq(0)) warnings.push(`Harga ${item.name} masih nol; periksa kembali.`);
  const unitCost=D(item.package_cost).div(item.package_qty), cost=unitCost.times(line.quantity);
  return {...line,name:item.name,unit:item.unit,unit_cost:unitCost.toFixed(12),total:cost.toFixed(12)};
 });
 const ingredientCost=lines.length?Decimal.sum(...lines.map(l=>l.total)):D(0);
 const labour=doc.labour.reduce((sum,l)=>sum.plus(D(l.rate).times(D(l.hours).plus(D(l.minutes).div(60)))),D(0));
 let packaging=D(0),operations=D(0),orderExtras=D(0);
 for(const e of doc.expenses){ const cost=D(e.quantity).times(e.unit_cost);
  if(e.basis==='order'){orderExtras=orderExtras.plus(cost);continue;}
  const batch=e.basis==='unit'?cost.times(yieldQty):cost;
  if(e.group==='packaging')packaging=packaging.plus(batch);else operations=operations.plus(batch);
 }
 if(!doc.costs_confirmed) warnings.push('Biaya tambahan belum dikonfirmasi. HPP masih berupa estimasi.');
 if(doc.status==='needs_completion') warnings.push('Data resep belum lengkap. Resep tersimpan di produksi, tetapi belum tersedia untuk penjualan atau produksi sampai dilengkapi dan diterbitkan.');
 let overhead=D(0);
 if(doc.overhead_enabled){
  if(monthlyTarget<=0) warnings.push('Isi target produksi bulanan untuk menghitung alokasi biaya tetap.');
  else overhead=D(monthlyFixed).div(monthlyTarget).times(yieldQty);
 }
 const batchCost=ingredientCost.plus(labour).plus(packaging).plus(operations).plus(overhead);
 const unitCost=batchCost.div(yieldQty), orderCost=unitCost.times(doc.order_qty).plus(orderExtras);
 const profit=D(doc.profit_pct).div(100);
 const list=doc.pricing_mode==='margin'?orderCost.div(D(1).minus(profit)):orderCost.times(D(1).plus(profit));
 const discounted=list.times(D(1).minus(D(doc.discount_pct).div(100)));
 const beforeTax=discounted.div(doc.rounding).ceil().times(doc.rounding);
 const tax=taxEnabled?beforeTax.times(D(doc.tax_pct).div(100)):D(0);
 const actualProfit=beforeTax.minus(orderCost);
 return {
  calculation_version:'1.0.0',price_basis:'harga_master_terbaru',complete:warnings.length===0,warnings,
  lines, ingredients:ingredientCost.toFixed(12),labour:labour.toFixed(12),packaging:packaging.toFixed(12),
  operations:operations.toFixed(12),overhead:overhead.toFixed(12),batch_cost:batchCost.toFixed(12),
  good_yield:yieldQty.toFixed(6),unit_cost:unitCost.toFixed(12),order_cost:orderCost.toFixed(12),
  list_price:list.toFixed(12),discount:list.minus(discounted).toFixed(12),before_tax:beforeTax.toFixed(6),
  tax:tax.toFixed(6),selling_price:beforeTax.plus(tax).toFixed(6),profit:actualProfit.toFixed(6),
  actual_margin:beforeTax.gt(0)?actualProfit.div(beforeTax).times(100).toFixed(4):null
 };
}
