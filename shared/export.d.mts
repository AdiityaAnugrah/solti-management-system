export type ExportValue=string|number|null|undefined;
export type ExportType='text'|'number'|'datetime'|'date';
export function exportDate(value:ExportValue,withTime?:boolean):string;
export function exportNumber(value:ExportValue):string;
export function serializeCsv(headers:string[],rows:ExportValue[][],types?:ExportType[]):string;
export function exportFilename(name:string,now?:Date,extension?:'csv'|'pdf'):string;
