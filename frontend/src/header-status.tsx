import {useEffect,useState} from 'react';
import {CalendarDays,Wifi,WifiOff,LoaderCircle} from 'lucide-react';
type Connection='checking'|'online'|'offline'|'unreachable';
const labels:Record<Connection,string>={checking:'Memeriksa koneksi',online:'Terhubung',offline:'Offline',unreachable:'Server terputus'};
export function HeaderStatus(){
 const [now,setNow]=useState(()=>new Date()),[connection,setConnection]=useState<Connection>(()=>navigator.onLine?'checking':'offline');
 useEffect(()=>{let stopped=false,controller:AbortController|undefined;
 const check=async()=>{setNow(new Date());controller?.abort();if(!navigator.onLine){setConnection('offline');return;}const current=new AbortController();controller=current;const timeout=setTimeout(()=>current.abort('timeout'),5000);
 try{const res=await fetch('/api/v1/health',{signal:current.signal,credentials:'same-origin',cache:'no-store'});const data=await res.json();if(!stopped&&controller===current)setConnection(res.ok&&data.status==='ok'?'online':'unreachable');}
 catch{if(!stopped&&controller===current)setConnection(navigator.onLine?'unreachable':'offline');}finally{clearTimeout(timeout);}};
 const offline=()=>{controller?.abort();controller=undefined;setConnection('offline');};const visible=()=>{if(document.visibilityState==='visible')void check();};
 void check();const timer=setInterval(visible,30000);window.addEventListener('online',visible);window.addEventListener('offline',offline);document.addEventListener('visibilitychange',visible);
 return()=>{stopped=true;controller?.abort();clearInterval(timer);window.removeEventListener('online',visible);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',visible);};
 },[]);
 const date=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(now),iso=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Jakarta'}).format(now);
 const Icon=connection==='checking'?LoaderCircle:connection==='online'?Wifi:WifiOff;
 return <div className="header-status"><time className="header-date" dateTime={iso} aria-label={'Tanggal '+date+' WIB'}><CalendarDays size={15} aria-hidden="true"/><span>{date}</span><small>WIB</small></time><span className="header-connection" role="status" aria-live="polite" aria-label="Status koneksi" data-state={connection}><Icon size={15} aria-hidden="true" className={connection==='checking'?'spin':undefined}/><span>{labels[connection]}</span></span></div>;
}
