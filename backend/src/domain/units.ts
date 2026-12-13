import {Decimal} from 'decimal.js';
export interface MeasurementUnit {code:string;label:string;symbol:string;dimension:string;base_code:string;factor:string;active:number|boolean;system_unit?:number|boolean}
export function convertMeasurement(value:string,from:string,to:string,units:MeasurementUnit[]){
 const error=(message:string)=>Object.assign(new Error(message),{statusCode:400});
 const a=units.find(u=>u.code===from&&u.active),b=units.find(u=>u.code===to&&u.active);
 if(!a||!b)throw error('Satuan tidak ditemukan atau sudah nonaktif.');
 if(a.base_code!==b.base_code||a.dimension!==b.dimension)throw error('Satuan berbeda kelompok. Isi kemasan harus ditentukan; berat dan volume memerlukan densitas, bukan konversi otomatis.');
 const input=new Decimal(value);if(!input.isFinite()||input.lt(0))throw error('Jumlah konversi harus berupa angka nol atau positif.');
 const result=input.times(a.factor).div(b.factor);
 if(result.gt('99999999999999.999999')||result.decimalPlaces()>6)throw error('Hasil konversi melampaui batas atau memerlukan lebih dari 6 desimal. Gunakan satuan dasar yang lebih kecil; jumlah tidak dibulatkan diam-diam.');
 return result.toFixed(6);
}
