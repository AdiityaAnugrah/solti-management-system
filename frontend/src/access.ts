import type { User } from './types';
export function can(user:User|null|undefined,permission:string){return !!user&&(user.permissions.includes('*')||user.permissions.includes(permission));}
const pages:Record<string,string[]>={ringkasan:['dashboard.read'],bahan:['items.read','stock.read'],resep:['recipes.read'],belanja:['purchases.read'],produksi:['production.read'],penjualan:['sales.read'],pesanan:['orders.read'],laporan:['costing.read','audit.read'],pengaturan:['settings.read','users.read','roles.read'],bantuan:[]};
export function canPage(user:User|null,page:string){return !user||(pages[page]?.length===0)||!!pages[page]?.some(p=>can(user,p));}
