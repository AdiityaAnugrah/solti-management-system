export function chartDates(end:string,days:7|30){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(end)||![7,30].includes(days))throw Error('Periode diagram tidak valid.');
 const date=new Date(end+'T00:00:00Z');if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==end)throw Error('Tanggal diagram tidak valid.');
 return Array.from({length:days},(_,i)=>new Date(date.getTime()-(days-1-i)*86400000).toISOString().slice(0,10));
}
export function utcDayBounds(from:string,to:string){return {start:new Date(from+'T00:00:00+07:00').toISOString().slice(0,19).replace('T',' '),end:new Date(new Date(to+'T00:00:00+07:00').getTime()+86400000).toISOString().slice(0,19).replace('T',' ')};}
type Count=number|string|null;export interface DailyProduction {day:string;good:Count;bad:Count}export interface DailySales {day:string;sold:Count}
const count=(n:Count)=>{const value=Number(n||0);if(!Number.isSafeInteger(value)||value<0)throw Error('Jumlah diagram melampaui batas atau tidak valid.');return value;};
export function buildOperationalChart(dates:string[],production:DailyProduction[],sales:DailySales[],allowProduction:boolean,allowSales:boolean){
 const produced=new Map<string,{good:number;bad:number}>(),sold=new Map<string,number>();
 for(const r of production)if(allowProduction&&dates.includes(r.day)){const old=produced.get(r.day)||{good:0,bad:0};produced.set(r.day,{good:count(old.good+count(r.good)),bad:count(old.bad+count(r.bad))});}
 for(const r of sales)if(allowSales&&dates.includes(r.day))sold.set(r.day,count((sold.get(r.day)||0)+count(r.sold)));
 const points=dates.map(date=>({date,...(allowProduction?{produced:produced.get(date)?.good||0}:{}),...(allowSales?{sold:sold.get(date)||0}:{})}));
 const good=count([...produced.values()].reduce((sum,r)=>sum+r.good,0)),bad=count([...produced.values()].reduce((sum,r)=>sum+r.bad,0)),salesTotal=count([...sold.values()].reduce((sum,n)=>sum+n,0));
 return {from:dates[0],to:dates.at(-1),days:dates.length,timezone:'Asia/Jakarta',unit:'pcs',series:[...(allowProduction?['produced']:[]),...(allowSales?['sold']:[])],points,totals:{...(allowProduction?{produced:good}:{}),...(allowSales?{sold:salesTotal}:{})},...(allowProduction?{quality:{good,bad}}:{})};
}
