export type SkuKind='product'|'raw'|'packaging'|'consumable';
const prefixes:Record<SkuKind,string>={product:'PRD',raw:'BHN',packaging:'KMS',consumable:'BHP'};
export function formatSku(kind:SkuKind,name:string,id:number,collision=0){
 if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(collision)||collision<0)throw new Error('Nomor SKU tidak valid.');
 const prefix=prefixes[kind];if(!prefix)throw new Error('Jenis SKU tidak valid.');
 const number=String(id).padStart(4,'0')+(collision?'-'+String(collision+1):'');
 const normalized=name.normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-+|-+$/g,'')||(kind==='product'?'PRODUK':'BARANG');
 const slug=normalized.slice(0,Math.min(32,50-prefix.length-number.length-2)).replace(/-+$/,'');
 return `${prefix}-${slug}-${number}`;
}
