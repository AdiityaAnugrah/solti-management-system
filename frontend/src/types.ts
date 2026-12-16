export interface User { id:number;name:string;username:string;email:string|null;role:string;role_label:string;role_level:number;permissions:string[] }
export interface ManagedUser {id:number;name:string;username:string;email:string|null;role:string;role_label:string;role_level:number;active:number;manageable:boolean;created_at:string}
export interface AccessRole {code:string;label:string;level:number;description:string;system_role:number;active:number;version:number;permissions:string[];manageable:boolean;assignable:boolean}
export interface Permission {code:string;label:string;module:string;implemented:number;dependencies:string[]}
export interface Session { user:User|null;csrf:string|null;setup_required:boolean;public_demo?:boolean }
export interface Item {id:number;sku:string;name:string;category:string;category_id:number;kind:'raw'|'packaging'|'consumable';unit:string;package_qty:string;package_cost:string;stock:string;min_stock:string;location:string;supplier:string;expiry_tracking:number;review_days:number;reviewed_at:string|null;notes:string;version:number}
export interface RecipeDoc {
 name:string;sku:string;category:string;category_id?:number;production_mode:'stock'|'to_order';yield_qty:string;order_qty:string;waste_pct:string;
 pricing_mode:'markup'|'margin';profit_pct:string;discount_pct:string;tax_pct:string;rounding:'1'|'100'|'500'|'1000';
   overhead_enabled:boolean;costs_confirmed:boolean;notes:string;status:'draft'|'needs_completion'|'published';version?:number;
 items:{item_id:number;quantity:string;unit?:string;stage:string}[];
 labour:{name:string;rate:string;hours:string;minutes:string}[];
 expenses:{name:string;quantity:string;unit_cost:string;basis:'batch'|'unit'|'order';group:'packaging'|'operations'}[];
}
export interface Calculation {ingredients:string;labour:string;packaging:string;operations:string;overhead:string;batch_cost:string;good_yield:string;unit_cost:string;order_cost:string;list_price:string;discount:string;before_tax:string;tax:string;selling_price:string;profit:string;actual_margin:string|null;complete:boolean;warnings:string[];lines:{name:string;quantity:string;unit:string;unit_cost:string;total:string}[]}
export interface Recipe {id:number;name:string;sku:string;category:string;category_id:number;production_mode:string;status:'draft'|'needs_completion'|'published'|'archived';version:number;updated_at:string;document?:RecipeDoc;calculation?:Calculation;yield_qty?:string;notes?:string;items?:{name:string;quantity:string;unit:string;stage:string}[]}
export interface Settings {business_name:string;monthly_target:number;tax_enabled:number;service_enabled:number;timezone:string}
export interface Dashboard {items:number;recipes:number;published:number;low_stock:number;reviews:number;expiring:number;low:Item[];activity:{id:number;action:string;actor:string;created_at:string}[];settings:Settings}
