import {useEffect,useId,useState} from 'react';
import {Search,ArrowUpRight,LoaderCircle,ArrowDown,CornerDownLeft} from 'lucide-react';
import {Modal,ErrorMessage} from './components';
import {api} from './api';
import {can,canPage} from './access';
import {normalizeSearch,searchScore,searchHref} from '../../shared/search.mjs';
import type {User} from './types';
interface Result {key:string;type:string;title:string;subtitle:string;score:number;target:{page:string;view?:string;search?:string;id?:number}}
const menus=[
 {page:'ringkasan',title:'Ringkasan',keywords:'dashboard beranda diagram grafik home'},
 {page:'bahan',title:'Bahan & stok',keywords:'inventory stock gudang bahan baku lot persediaan'},
 {page:'resep',title:'Resep & harga',keywords:'hpp produk recipe costing biaya formula sku'},
 {page:'belanja',title:'Belanja',keywords:'pembelian purchase order po supplier pemasok tagihan penerimaan bayar'},
 {page:'produksi',title:'Produksi',keywords:'production batch hasil baik rusak reservasi'},
 {page:'penjualan',title:'Penjualan',keywords:'sales kasir transaksi struk rekap'},
 {page:'laporan',title:'Laporan',keywords:'report audit csv ekspor'},
 {page:'pengaturan',title:'Pengaturan',keywords:'settings preferensi usaha'},
 {page:'bantuan',title:'Pusat bantuan',keywords:'help panduan petunjuk'},
 {page:'bahan',view:'units',title:'Satuan & konversi',keywords:'unit gram kg ml liter pcs kemasan',permission:'items.read'},
 {page:'bahan',view:'inventory',title:'Lot & persetujuan',keywords:'karantina koreksi waste lot batch stok',permission:'stock.read'},
 {page:'pengaturan',view:'kategori',title:'Master kategori',keywords:'category kelompok kategori',permission:'settings.read'},
 {page:'pengaturan',view:'tim',title:'Tim & akses',keywords:'role rbac pengguna akun user izin tingkat',permission:'users.read|roles.read'},
 {page:'pengaturan',view:'biaya',title:'Biaya tetap',keywords:'overhead sewa listrik bulanan',permission:'costs.read'}
];
export function SmartSearch({user,onClose,onNavigate}:{user:User;onClose:()=>void;onNavigate:(href:string)=>void}){
 const [query,setQuery]=useState(''),[remote,setRemote]=useState<Result[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState<unknown>(null),[active,setActive]=useState(0);const listId=useId();const normalized=normalizeSearch(query);
 const available=menus.filter(m=>canPage(user,m.page)&&(!m.permission||m.permission.split('|').some(p=>can(user,p))));
 const local:Result[]=available.map((m,i)=>({key:'menu:'+m.page+':'+(m.view||''),type:'menu',title:m.title,subtitle:'Menu',score:normalized?searchScore(normalized,m):100-i,target:{page:m.page,...(m.view?{view:m.view}:{})}})).filter(m=>m.score>0).sort((a,b)=>b.score-a.score);
 const results=[...local,...remote];
 useEffect(()=>{setRemote([]);setError(null);setActive(0);if(normalized.length<2){setLoading(false);return;}const controller=new AbortController();setLoading(true);const timer=setTimeout(()=>{api<{results:Result[]}>('/search?q='+encodeURIComponent(query.trim()),{signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setRemote(r.results);}).catch(e=>{if(!controller.signal.aborted)setError(e);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});},250);return()=>{clearTimeout(timer);controller.abort();};},[query,user.id,normalized,user.permissions.join('|')]);
 useEffect(()=>{setActive(0);},[query,remote]);
 useEffect(()=>{document.getElementById(listId+'-'+active)?.scrollIntoView({block:'nearest'});},[active,listId]);
 const choose=(r:Result)=>{onClose();onNavigate(searchHref(r.target));};
 return <Modal title="Cari menu dan data" onClose={onClose}><div className="modal-body smart-search"><label className="smart-query"><Search size={20}/><input autoFocus role="combobox" aria-label="Cari menu atau data" aria-autocomplete="list" aria-controls={listId} aria-expanded="true" aria-activedescendant={results[active]?listId+'-'+active:undefined} placeholder="Nama, SKU, nomor dokumen, atau menu…" maxLength={80} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(results.length)setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);}else if(e.key==='Enter'){e.preventDefault();if(results[active])choose(results[active]);}}}/>{loading&&<LoaderCircle size={18} className="spin"/>}{query&&<button type="button" className="text-button" aria-label="Hapus pencarian" onClick={()=>setQuery('')}>Hapus</button>}</label><p className="smart-hint">Contoh: hpp, tepung, PRD-00001, atau nama supplier. Hasil mengikuti izin akun.</p><ErrorMessage error={error}/><div className="smart-status" role="status" aria-live="polite">{loading?'Mencari data…':normalized?results.length+' hasil teratas':'Menu cepat'}</div><div id={listId} role="listbox" aria-label="Hasil pencarian" className="smart-results">{results.map((r,i)=><button type="button" role="option" aria-selected={active===i} id={listId+'-'+i} key={r.key} data-result-type={r.type} className={'smart-result'+(i===active?' selected':'')} onMouseMove={()=>setActive(i)} onClick={()=>choose(r)}><span className="smart-result-type">{r.type==='menu'?'Menu':'Data'}</span><span><b>{r.title}</b><small>{r.subtitle}</small></span><ArrowUpRight size={18}/></button>)}</div>{!loading&&normalized&&results.length===0&&<p className="smart-empty">Belum ada hasil. Coba nama yang lebih pendek, SKU, atau kata lain.</p>}<div className="smart-footer"><span><ArrowDown size={14}/>Pilih hasil</span><span><CornerDownLeft size={14}/>Buka</span><span>Esc untuk menutup</span></div></div></Modal>;
}
