export type CategoryKind='item'|'product';
export interface CategoryNode {id:number;kind:CategoryKind;name:string;parent_id:number|null;active:number|boolean;sort_order:number;version:number}
export function normalizeCategoryName(name:string){return name.normalize('NFKC').trim().replace(/\s+/gu,' ');}
export const categoryNameKey=(name:string)=>normalizeCategoryName(name).toLocaleLowerCase('id-ID');
const invalid=(message:string)=>Object.assign(new Error(message),{statusCode:400});
export function categoryPath(id:number,nodes:CategoryNode[]){
 const chain:CategoryNode[]=[],seen=new Set<number>();let current:number|null=id;
 while(current!==null){if(seen.has(current))throw invalid('Hierarki kategori membentuk siklus.');seen.add(current);const n=nodes.find(c=>c.id===current);if(!n)throw invalid('Induk kategori tidak ditemukan.');if(chain.length&&chain[0].kind!==n.kind)throw invalid('Kategori bahan dan produk tidak boleh tercampur.');chain.unshift(n);current=n.parent_id;}
 return {path:chain.map(n=>n.name).join(' / '),depth:chain.length,selectable:chain.every(n=>!!n.active)};
}
export function categoryDescendants(id:number,nodes:CategoryNode[]){const result=new Set([id]);let changed=true;while(changed){changed=false;for(const n of nodes)if(n.parent_id!==null&&result.has(n.parent_id)&&!result.has(n.id)){result.add(n.id);changed=true;}}return [...result];}
export function validateCategoryTree(nodes:CategoryNode[]){for(const node of nodes)if(categoryPath(node.id,nodes).depth>3)throw invalid('Maksimal tiga tingkat kategori, termasuk seluruh subkategori.');}
