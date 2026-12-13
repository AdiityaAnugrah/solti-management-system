// Shared export formatting: decimal strings stay exact; spreadsheets receive numeric cells.
function parts(value){return Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(value).map(p=>[p.type,p.value]));}
export function exportDate(value,withTime=true){
 if(value===null||value===undefined||value==='')return '';
 const text=String(value);if(/^\d{4}-\d{2}-\d{2}$/.test(text)){const [y,m,d]=text.split('-');const parsed=new Date(text+'T00:00:00Z');if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==text)throw Error('Tanggal ekspor tidak valid.');return `${d}/${m}/${y}`+(withTime?' 00:00:00 WIB':'');}
 const normalized=text.replace(' ','T');const calendar=normalized.slice(0,10),calendarDate=new Date(calendar+'T00:00:00Z');if(!Number.isFinite(calendarDate.getTime())||calendarDate.toISOString().slice(0,10)!==calendar)throw Error('Tanggal ekspor tidak valid.');const date=new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(normalized)?normalized:normalized+'Z');if(!Number.isFinite(date.getTime()))throw Error('Tanggal ekspor tidak valid.');const p=parts(date);return `${p.day}/${p.month}/${p.year}`+(withTime?` ${p.hour}:${p.minute}:${p.second} WIB`:'');
}
export function exportNumber(value){
 if(value===null||value===undefined||value==='')return '';
 const text=String(value).trim();if(!/^-?\d+(?:\.\d+)?$/.test(text))throw Error('Angka ekspor tidak valid.');let [whole,decimal='']=text.split('.');whole=whole.replace(/^(-?)0+(?=\d)/,'$1');decimal=decimal.replace(/0+$/,'');if(/^[-]?0$/.test(whole)&&!decimal)whole='0';return whole+(decimal?','+decimal:'');
}
function safeText(value){const text=String(value??'').replace(/\0/g,'');return /^[\s\u0001-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+@-]/u.test(text)||/^[\t\r\n]/.test(text)?"'"+text:text;}
export function serializeCsv(headers,rows,types=headers.map(()=> 'text')){
 if(!headers.length||types.length!==headers.length||types.some(t=>!['text','number','datetime','date'].includes(t)))throw Error('Kolom ekspor tidak sesuai.');
 const quote=v=>'"'+String(v).replace(/"/g,'""')+'"';const lines=[headers.map(h=>quote(safeText(h))).join(';')];
 for(const row of rows){if(row.length!==headers.length)throw Error('Jumlah kolom ekspor tidak sesuai.');lines.push(row.map((v,i)=>quote(types[i]==='number'?exportNumber(v):types[i]==='datetime'?exportDate(v):types[i]==='date'?exportDate(v,false):safeText(v))).join(';'));}
 return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
export function exportFilename(name,now=new Date(),extension='csv'){
 const p=parts(now),base=String(name).replace(/\.(csv|pdf)$/i,'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120)||'solti-ekspor';
 if(!['csv','pdf'].includes(extension))throw Error('Ekstensi ekspor tidak valid.');return `${base}-${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}-wib.${extension}`;
}
