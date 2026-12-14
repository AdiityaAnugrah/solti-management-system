import {useEffect,useState} from 'react';
import {Download, X, Share} from 'lucide-react';

type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
function installed(){return window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;}
function appleMobile(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}

export function PwaInstall({active}:{active:boolean}){
 const [prompt,setPrompt]=useState<InstallPromptEvent|null>(null),[show,setShow]=useState(false),[help,setHelp]=useState(false),[isInstalled,setInstalled]=useState(installed);
 useEffect(()=>{
  const before=(event:Event)=>{event.preventDefault();setPrompt(event as InstallPromptEvent);};
  const done=()=>{setInstalled(true);setShow(false);setHelp(false);setPrompt(null);};
  window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',done);
  return()=>{window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',done);};
 },[]);
 useEffect(()=>{if(!active||isInstalled)return;let dismissed=false;try{dismissed=sessionStorage.getItem('solti.install.dismissed')==='1';}catch{}if(!dismissed)setShow(true);},[active,isInstalled]);
 if(!active||isInstalled||(!show&&!help))return null;
 const dismiss=()=>{setShow(false);setHelp(false);try{sessionStorage.setItem('solti.install.dismissed','1');}catch{}};
 const install=async()=>{if(prompt){const request=prompt['prompt'];await request.call(prompt);const choice=await prompt.userChoice;if(choice.outcome==='accepted')setShow(false);setPrompt(null);return;}setHelp(true);};
 return <>
  {show&&<aside className="pwa-install-card" aria-label="Pasang aplikasi SOLTI"><button className="pwa-dismiss" aria-label="Tutup saran pemasangan" onClick={dismiss}><X size={17}/></button><span className="pwa-install-icon"><Download size={19}/></span><div className="pwa-install-copy"><b>Pasang SOLTI di perangkat ini</b><small>Buka dari layar utama seperti aplikasi, tanpa mencari alamat situs.</small><button className="button primary small" onClick={()=>void install()}>{prompt?'Pasang sekarang':appleMobile()?'Lihat cara di iPad':'Tambahkan ke layar utama'}</button></div></aside>}
  {help&&<div className="pwa-help-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setHelp(false);}}><section className="pwa-help" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title"><button className="icon-button" aria-label="Tutup panduan" onClick={()=>setHelp(false)}><X size={20}/></button><span className="pwa-install-icon"><Share size={20}/></span><h2 id="pwa-help-title">Tambahkan SOLTI ke layar utama</h2><ol><li>Tekan tombol <b>Bagikan</b> <Share size={14}/> di Safari.</li><li>Pilih <b>Tambahkan ke Layar Utama</b>.</li><li>Tekan <b>Tambah</b>. Ikon SOLTI akan muncul seperti aplikasi.</li></ol><p>Di Android/Chrome, gunakan menu browser <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</p><button className="button primary" onClick={()=>{setHelp(false);dismiss();}}>Mengerti</button></section></div>}
 </>;
}
