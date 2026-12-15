import {toast} from 'sonner';
import type {ExportType,ExportValue} from '../../shared/export.mjs';
// Intl accepts exact decimal strings at runtime; the cast only accommodates TS's older signature.
export const money=(value:string|number|undefined,digits=6)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:digits,minimumFractionDigits:0}).format((value||0) as number).replace(/\s/g,'');
export const num=(value:string|number|undefined,digits=6)=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:digits}).format((value||0) as number);
export const date=(value:string)=>new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(value.includes('T')?value:value.replace(' ','T')+'Z'));
export const roles:Record<string,string>={dev:'Developer',owner:'Pemilik',admin:'Admin',manager:'Manajer',finance:'Keuangan',production:'Produksi',purchasing:'Pembelian',warehouse:'Gudang',cashier:'Kasir',viewer:'Pengamat'};
// Localized text input → canonical string; avoid float parsing before sending money.
export function canonical(value:string){const v=value.trim().replace(/\s|Rp/gi,'');if(!v)return '';if(!/^(\d+|\d{1,3}(?:\.\d{3})+)(,\d{0,6})?$/.test(v))return 'INVALID';return v.replace(/\./g,'').replace(',','.');}
export function localized(value:string){const [whole,decimal]=value.split('.');return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(decimal?','+decimal:'');}
const MONEY_SCALE=1_000_000n;
function scaled(value:string|number){const match=/^([+-]?)(\d+)(?:\.(\d{1,6}))?$/.exec(String(value));if(!match)throw new TypeError('Nominal harus berupa desimal kanonis maksimal 6 angka pecahan.');const abs=BigInt(match[2])*MONEY_SCALE+BigInt((match[3]||'').padEnd(6,'0')||'0');return match[1]==='-'?-abs:abs;}
function fromScaled(value:bigint){const negative=value<0n,abs=negative?-value:value,whole=abs/MONEY_SCALE,fraction=(abs%MONEY_SCALE).toString().padStart(6,'0').replace(/0+$/,'');return `${negative?'-':''}${whole}${fraction?'.'+fraction:''}`;}
export function multiplyDecimal(value:string|number,multiplier:number){if(!Number.isSafeInteger(multiplier))throw new TypeError('Pengali harus bilangan bulat aman.');return fromScaled(scaled(value)*BigInt(multiplier));}
export function divideDecimal(value:string|number,divisor:string|number,places=6){if(!Number.isInteger(places)||places<0||places>6)throw new TypeError('Presisi hasil harus antara 0 dan 6.');const input=scaled(value),denominator=scaled(divisor);if(denominator===0n)throw new TypeError('Pembagi tidak boleh nol.');const negative=(input<0n)!==(denominator<0n),absInput=input<0n?-input:input,absDenominator=denominator<0n?-denominator:denominator,numerator=absInput*(10n**BigInt(places)),q=numerator/absDenominator,r=numerator%absDenominator,rounded=q+(r*2n>=absDenominator?1n:0n);return fromScaled((negative?-1n:1n)*rounded*(10n**BigInt(6-places)));}
export function sumDecimal(values:(string|number)[]){return fromScaled(values.reduce((sum,value)=>sum+scaled(value),0n));}
export function compareDecimal(a:string|number,b:string|number){const left=scaled(a),right=scaled(b);return left<right?-1:left>right?1:0;}
export async function csv(filename:string,headers:string[],rows:ExportValue[][],types?:ExportType[]):Promise<boolean>{
 try{const {serializeCsv,exportFilename}=await import('../../shared/export.mjs');const blob=new Blob([serializeCsv(headers,rows,types)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=exportFilename(filename);a.hidden=true;document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}return true;}catch(error){toast.error(error instanceof Error?error.message:'Ekspor belum berhasil. Silakan coba lagi.');return false;}
}
export type {ExportType} from '../../shared/export.mjs';
