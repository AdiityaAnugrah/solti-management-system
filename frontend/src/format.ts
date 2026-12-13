import {toast} from 'sonner';
import type {ExportType,ExportValue} from '../../shared/export.mjs';
// Intl accepts exact decimal strings at runtime; the cast only accommodates TS's older signature.
export const money=(value:string|number|undefined,digits=0)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:digits,minimumFractionDigits:0}).format((value||0) as number).replace(/\s/g,'');
export const num=(value:string|number|undefined,digits=2)=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:digits}).format((value||0) as number);
export const date=(value:string)=>new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(value.includes('T')?value:value.replace(' ','T')+'Z'));
export const roles:Record<string,string>={dev:'Developer',owner:'Pemilik',admin:'Admin',manager:'Manajer',finance:'Keuangan',production:'Produksi',purchasing:'Pembelian',warehouse:'Gudang',cashier:'Kasir',viewer:'Pengamat'};
// Localized text input → canonical string; avoid float parsing before sending money.
export function canonical(value:string){const v=value.trim().replace(/\s|Rp/gi,'');if(!v)return '';if(!/^(\d+|\d{1,3}(?:\.\d{3})+)(,\d{0,6})?$/.test(v))return 'INVALID';return v.replace(/\./g,'').replace(',','.');}
export function localized(value:string){const [whole,decimal]=value.split('.');return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(decimal?','+decimal:'');}
export async function csv(filename:string,headers:string[],rows:ExportValue[][],types?:ExportType[]):Promise<boolean>{
 try{const {serializeCsv,exportFilename}=await import('../../shared/export.mjs');const blob=new Blob([serializeCsv(headers,rows,types)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=exportFilename(filename);a.hidden=true;document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}return true;}catch(error){toast.error(error instanceof Error?error.message:'Ekspor belum berhasil. Silakan coba lagi.');return false;}
}
export type {ExportType} from '../../shared/export.mjs';
