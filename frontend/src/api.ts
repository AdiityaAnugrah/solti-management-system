let csrf:string|null=null;
const pendingKeys=new Map<string,string>();
export function setCsrf(value:string|null){csrf=value;}
export class ApiError extends Error {constructor(message:string,public status:number,public issues:{path:string;message:string}[]=[]){super(message);}}
export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
 const method=options.method||'GET',headers:Record<string,string>={...(options.headers as Record<string,string>||{})};
 if(options.body)headers['Content-Type']='application/json';
 const signature=method+path+String(options.body||'');
 if(!['GET','HEAD'].includes(method)){let key=pendingKeys.get(signature);if(!key){key=crypto.randomUUID();pendingKeys.set(signature,key);}headers['Idempotency-Key']=key;if(csrf)headers['X-CSRF-Token']=csrf;}
 let res:Response;
 try{res=await fetch('/api/v1'+path,{...options,headers,credentials:'same-origin'});}
 catch{throw new ApiError('Koneksi ke server terputus. Periksa koneksi, lalu coba simpan kembali.',0);}
 const data=await res.json().catch(()=>({message:'Server tidak memberikan respons yang valid.'}));
 // Preserve the key after network/server failure so an explicit retry cannot post twice.
 if(res.status<500)pendingKeys.delete(signature);
 if(!res.ok){if(res.status===401||res.status===403)window.dispatchEvent(new Event('solti-access-changed'));throw new ApiError(data.message||'Permintaan gagal.',res.status,data.issues||[]);}
 return data;
}
export function write<T>(path:string,data:unknown,method='POST'){return api<T>(path,{method,body:JSON.stringify(data)});}
