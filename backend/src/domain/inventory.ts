import {Decimal} from 'decimal.js';
import {fail} from '../auth.js';
Decimal.set({precision:40,rounding:Decimal.ROUND_HALF_UP});
export const D=(v:Decimal.Value)=>new Decimal(v);
export function quantity(v:Decimal.Value){const x=D(v);if(!x.isFinite()||x.abs().gt('99999999999999.999999')||x.decimalPlaces()>6)fail(400,'Jumlah melampaui batas atau memiliki lebih dari 6 desimal.');return x.toFixed(6);}
export function money6(v:Decimal.Value){const x=D(v);if(!x.isFinite()||x.abs().gt('99999999999999.999999'))fail(400,'Nilai uang melampaui batas sistem.');return x.toFixed(6);}
export function cost12(v:Decimal.Value){const x=D(v);if(!x.isFinite()||x.lt(0)||x.gt('9999999999999999.999999999999'))fail(400,'Biaya satuan melampaui batas sistem. Periksa harga dan isi kemasan.');return x.toFixed(12);}
export function businessDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function aggregateMaterials(lines:{item_id:number;quantity:string}[],batches:string){
 const grouped=new Map<number,Decimal>();for(const l of lines)grouped.set(l.item_id,(grouped.get(l.item_id)||D(0)).plus(D(l.quantity).times(batches)));
 return [...grouped].sort((a,b)=>a[0]-b[0]).filter(([,q])=>q.gt(0)).map(([item_id,q])=>({item_id,quantity:quantity(q)}));
}
export function weightedAverage(stock:string,average:string,received:string,total:string){const next=D(stock).plus(received);return next.eq(0)?'0.000000000000':cost12(D(stock).times(average).plus(total).div(next));}
export function allocateFEFO(lots:{id:number;quantity:string;blocked_qty:string;reserved_qty?:string;expires_on:string|null}[],required:string,today=businessDate()){
 let remaining=D(required);if(remaining.lt(0))fail(400,'Pemakaian tidak boleh negatif.');const result:{lot_id:number;quantity:string}[]=[];
 const ordered=[...lots].filter(l=>!l.expires_on||l.expires_on>=today).sort((a,b)=>(a.expires_on||'9999-12-31').localeCompare(b.expires_on||'9999-12-31')||a.id-b.id);
 for(const lot of ordered){if(remaining.eq(0))break;const available=Decimal.max(0,D(lot.quantity).minus(lot.blocked_qty).minus(lot.reserved_qty||0));const take=Decimal.min(available,remaining);if(take.gt(0)){result.push({lot_id:lot.id,quantity:quantity(take)});remaining=remaining.minus(take);}}
 if(remaining.gt(0))fail(409,'Stok layak pakai tidak cukup. Periksa kedaluwarsa, karantina dan pemakaian terbaru.');return result;
}
