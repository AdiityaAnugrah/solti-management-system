export type DialogAnswer=boolean|string|null;
export interface DialogOptions {kind:'confirm'|'prompt'|'alert';message:string;title?:string;confirmLabel?:string;cancelLabel?:string;defaultValue?:string;minLength?:number;destructive?:boolean}
export interface DialogRequest extends DialogOptions {id:number}
export class DialogQueue {
 private nextId=0;private pending:{request:DialogRequest;resolve:(value:DialogAnswer)=>void}[]=[];private listeners=new Set<()=>void>();
 getSnapshot=():DialogRequest|null=>this.pending[0]?.request||null;
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 enqueue(options:DialogOptions){return new Promise<DialogAnswer>(resolve=>{this.pending.push({request:{...options,id:++this.nextId},resolve});this.emit();});}
 answer(id:number,value:DialogAnswer){const entry=this.pending[0];if(!entry||entry.request.id!==id)return false;
  if(entry.request.kind==='prompt'&&value!==null&&(typeof value!=='string'||value.trim().length<(entry.request.minLength??3)))return false;
  if(entry.request.kind!=='prompt'&&typeof value!=='boolean')return false;
  this.pending.shift();entry.resolve(typeof value==='string'?value.trim():value);this.emit();return true;
 }
 cancelAll(){for(const e of this.pending)e.resolve(e.request.kind==='prompt'?null:false);this.pending=[];this.emit();}
 private emit(){for(const listener of this.listeners)listener();}
}
