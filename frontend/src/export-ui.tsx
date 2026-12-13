import {toast} from 'sonner';
import {useEffect,useRef} from 'react';
import {exportDate,exportFilename} from '../../shared/export.mjs';
import './export-print.css';
export function PrintHeader({title,scope,actor}:{title:string;scope:string;actor:string}){
 const time=useRef<HTMLTimeElement>(null);useEffect(()=>{const update=()=>{if(time.current)time.current.textContent=exportDate(new Date().toISOString());};window.addEventListener('beforeprint',update);return()=>window.removeEventListener('beforeprint',update);},[]);
 return <header className="print-document-header"><div className="print-identity"><img src="/brand/solti-logo.jpg" alt="Logo SOLTI" width={52} height={52}/><div><strong>SOLTI MANAGEMENT SYSTEM</strong><h1>{title}</h1></div></div><dl><div><dt>Cakupan</dt><dd>{scope}</dd></div><div><dt>Dicetak oleh</dt><dd>{actor}</dd></div><div><dt>Waktu cetak</dt><dd><time ref={time}>{exportDate(new Date().toISOString())}</time></dd></div></dl></header>;
}
export function printDocument(name:string){const previous=document.title;const restore=()=>{document.title=previous;};document.title=exportFilename(name,new Date(),'pdf').replace(/\.pdf$/,'');window.addEventListener('afterprint',restore,{once:true});try{window.print();}catch{restore();window.removeEventListener('afterprint',restore);toast.error('Cetak belum berhasil. Silakan coba lagi.');}}
