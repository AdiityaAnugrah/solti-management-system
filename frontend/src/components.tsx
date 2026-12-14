import * as Dialog from '@radix-ui/react-dialog';
import React,{ useEffect,useRef,useState,useId,Children,isValidElement,cloneElement,type ReactElement,type ReactNode,type FormEvent } from 'react';
import { X,AlertCircle,PackageOpen,LoaderCircle,ChevronLeft,ChevronRight } from 'lucide-react';
import { ApiError } from './api';
import { canonical,localized } from './format';
export function Field({label,hint,children}:{label:string;hint?:string;children:ReactNode}){
 const id=useId();let assigned=false;
 return <div className="field"><label htmlFor={id}>{label}</label>{Children.map(children,child=>{if(!assigned&&isValidElement(child)){assigned=true;return cloneElement(child as ReactElement<{id:string;'aria-describedby'?:string}>,{id,...(hint?{'aria-describedby':id+'-hint'}:{})});}return child;})}{hint&&<small id={id+'-hint'}>{hint}</small>}</div>;
}
export function DecimalInput({value,onChange,...props}:{value:string;onChange:(v:string)=>void;required?:boolean;placeholder?:string;disabled?:boolean}){
 const [text,setText]=useState(localized(value)),focused=useRef(false);useEffect(()=>{if(!focused.current)setText(localized(value));},[value]);
 return <input {...props} inputMode="decimal" value={text} onFocus={()=>{focused.current=true;}} onChange={e=>{setText(e.target.value);const parsed=canonical(e.target.value);e.target.setCustomValidity(parsed==='INVALID'?'Gunakan format Indonesia, misalnya 1.000 atau 0,5.':'');onChange(parsed);}} onBlur={()=>{focused.current=false;if(value!=='INVALID')setText(localized(value));}}/>;
}
export function IntegerInput({value,onChange,min,max,required,disabled,placeholder,id,'aria-describedby':describedBy}:{value:string|number;onChange:(value:string)=>void;min?:number;max?:number;required?:boolean;disabled?:boolean;placeholder?:string;id?:string;'aria-describedby'?:string}){
 const validate=(input:HTMLInputElement,next:string)=>{
  if(!next){input.setCustomValidity('');return;}
  if(!/^\d+$/.test(next)){input.setCustomValidity('Masukkan bilangan bulat tanpa tanda titik atau koma.');return;}
  const number=Number(next);
  if(min!==undefined&&number<min){input.setCustomValidity(`Nilai minimal ${min}.`);return;}
  if(max!==undefined&&number>max){input.setCustomValidity(`Nilai maksimal ${max}.`);return;}
  input.setCustomValidity('');
 };
 return <input id={id} aria-describedby={describedBy} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value} required={required} disabled={disabled} placeholder={placeholder} aria-valuemin={min} aria-valuemax={max} onChange={event=>{validate(event.currentTarget,event.currentTarget.value);onChange(event.currentTarget.value);}} onBlur={event=>validate(event.currentTarget,event.currentTarget.value)}/>;
}
export function ModalForm({children,onSubmit}:{children:ReactNode;onSubmit:(event:FormEvent<HTMLFormElement>)=>void}){
 const parts=Children.toArray(children),isAction=(child:ReactNode)=>isValidElement<{className?:string}>(child)&&child.props.className?.split(/\s+/).includes('form-actions');
 const actions=parts.filter(isAction),body=parts.filter(child=>!isAction(child));
 return <form className="modal-form" onSubmit={onSubmit}><div className="modal-body">{body}</div>{actions.length>0&&<div className="modal-footer modal-actions">{actions}</div>}</form>;
}
export function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}){
 const origin=useRef<HTMLElement|null>(document.activeElement instanceof HTMLElement?document.activeElement:null);
 return <Dialog.Root open onOpenChange={open=>{if(!open)onClose();}}><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className={wide?'modal wide':'modal'} aria-describedby={undefined} onInteractOutside={e=>e.preventDefault()} onCloseAutoFocus={e=>{e.preventDefault();if(origin.current?.isConnected)origin.current.focus({preventScroll:true});}}><div className="modal-head"><Dialog.Title asChild><h2>{title}</h2></Dialog.Title><button type="button" className="icon-button" aria-label="Tutup formulir" onClick={onClose}><X size={20}/></button></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}
export function ErrorMessage({error}:{error:unknown}){if(!error)return null;return <div className="error" role="alert"><AlertCircle size={18}/><div>{error instanceof Error?error.message:'Terjadi kesalahan.'}{error instanceof ApiError&&error.issues.length>0&&<ul>{error.issues.map((i,n)=><li key={n}>{i.path}: {i.message}</li>)}</ul>}</div></div>;}
export function Empty({title,description,action,icon}:{title:string;description:string;action?:ReactNode;icon?:ReactNode}){return <div className="empty"><div className="empty-icon">{icon||<PackageOpen size={29} strokeWidth={1.4}/>}</div><h3>{title}</h3><p>{description}</p>{action}</div>;}
export function Submit({busy,children}:{busy:boolean;children:ReactNode}){return <button className="button primary" disabled={busy} type="submit">{busy&&<LoaderCircle size={17} className="spin"/>}{busy?'Menyimpan…':children}</button>;}
export function Pagination({page,total,limit=25,onChange}:{page:number;total:number;limit?:number;onChange:(p:number)=>void}){return <div className="pagination"><span>{total?`${(page-1)*limit+1}–${Math.min(page*limit,total)} dari ${total} data`:'0 data'}</span><div><button className="icon-button" aria-label="Halaman sebelumnya" disabled={page<=1} onClick={()=>onChange(page-1)}><ChevronLeft size={18}/></button><span>{page}</span><button className="icon-button" aria-label="Halaman berikutnya" disabled={page*limit>=total} onClick={()=>onChange(page+1)}><ChevronRight size={18}/></button></div></div>;}
export function useResource<T>(loader:()=>Promise<T>,deps:unknown[]){
 const [data,setData]=useState<T|null>(null),[error,setError]=useState<unknown>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;setLoading(true);setError(null);loader().then(d=>{if(active)setData(d);}).catch(e=>{if(active)setError(e);}).finally(()=>{if(active)setLoading(false);});return ()=>{active=false;};},deps);
 return {data,error,loading};
}
export function Loading(){return <div className="loading" role="status"><LoaderCircle className="spin" size={22}/>Memuat data…</div>;}
export function useFormAction(action:()=>Promise<void>){const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null),inFlight=useRef(false);return {busy,error,submit:async(e:FormEvent)=>{e.preventDefault();if(inFlight.current)return;inFlight.current=true;setBusy(true);setError(null);try{await action();}catch(e){setError(e);}finally{inFlight.current=false;setBusy(false);}}};}
