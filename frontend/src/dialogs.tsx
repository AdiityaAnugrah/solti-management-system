import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import {AlertTriangle,Info,MessageSquareText} from 'lucide-react';
import {DialogQueue,type DialogOptions} from './dialog-queue';
const queue=new DialogQueue();
async function request(options:DialogOptions){const origin=document.activeElement;const result=await queue.enqueue(options);requestAnimationFrame(()=>{if(!queue.getSnapshot()&&origin instanceof HTMLElement&&origin.isConnected)origin.focus({preventScroll:true});});return result;}
export async function askConfirm(message:string,options:Partial<Omit<DialogOptions,'kind'|'message'>>={}){return await request({kind:'confirm',message,destructive:/arsip|hapus|batalk|nonaktif|tolak|hilang/i.test(message),...options})===true;}
export async function askPrompt(message:string,options:Partial<Omit<DialogOptions,'kind'|'message'>>={}){const result=await request({kind:'prompt',message,minLength:3,...options});return typeof result==='string'?result:null;}
export async function showAlert(message:string){await request({kind:'alert',message});}
export function DialogHost(){
 const current=useSyncExternalStore(queue.subscribe,queue.getSnapshot,queue.getSnapshot),[value,setValue]=useState(''),[error,setError]=useState(''),input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{setValue(current?.defaultValue||'');setError('');if(current?.kind==='prompt')requestAnimationFrame(()=>input.current?.focus());},[current?.id]);
 useEffect(()=>{const cancel=()=>queue.cancelAll();window.addEventListener('hashchange',cancel);return()=>{window.removeEventListener('hashchange',cancel);queue.cancelAll();};},[]);
 const cancel=()=>{if(current)queue.answer(current.id,current.kind==='prompt'?null:false);};
 return <AlertDialog.Root open={!!current} onOpenChange={open=>{if(!open)cancel();}}>{current&&<AlertDialog.Portal><AlertDialog.Overlay className="decision-overlay"/><AlertDialog.Content className="decision-dialog" aria-describedby="decision-message" onOpenAutoFocus={e=>{if(current.kind==='prompt'){e.preventDefault();requestAnimationFrame(()=>input.current?.focus());}}} onCloseAutoFocus={e=>e.preventDefault()}>
 <div className={'decision-symbol '+(current.destructive?'danger':'')}>{current.kind==='prompt'?<MessageSquareText size={25}/>:current.destructive?<AlertTriangle size={25}/>:<Info size={25}/>}</div><AlertDialog.Title className="decision-title">{current.title||(current.kind==='prompt'?'Isi alasan tindakan':current.kind==='alert'?'Informasi':'Konfirmasi tindakan')}</AlertDialog.Title><AlertDialog.Description id="decision-message" className="decision-description">{current.message}</AlertDialog.Description>
 <form noValidate onSubmit={e=>{e.preventDefault();if(current.kind==='prompt'&&value.trim().length<(current.minLength??3)){setError('Isi alasan minimal '+(current.minLength??3)+' karakter.');input.current?.focus();return;}queue.answer(current.id,current.kind==='prompt'?value:true);}}>
 {current.kind==='prompt'&&<div className="field"><label htmlFor="decision-reason">Alasan tindakan</label><textarea id="decision-reason" ref={input} rows={3} maxLength={1000} value={value} onChange={e=>{setValue(e.target.value);setError('');}} aria-invalid={!!error} aria-describedby={error?'decision-error':undefined} placeholder="Jelaskan alasan dengan singkat…"/>{error&&<p id="decision-error" className="decision-error" role="alert">{error}</p>}</div>}
 <div className="decision-actions">{current.kind!=='alert'&&<AlertDialog.Cancel asChild><button type="button" className="button" onClick={cancel}>{current.cancelLabel||'Batal'}</button></AlertDialog.Cancel>}<button type="submit" className={'button '+(current.destructive?'danger-solid':'primary')}>{current.confirmLabel||(current.kind==='prompt'?'Simpan alasan':current.kind==='alert'?'Mengerti':'Ya, lanjutkan')}</button></div></form>
 </AlertDialog.Content></AlertDialog.Portal>}</AlertDialog.Root>;
}
