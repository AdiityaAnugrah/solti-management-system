export interface AccessPrincipal {role:string;role_level:number;permissions:string[]}
export const permissionDependencies:Record<string,string[]>={
 'items.price':['items.read'],'items.write':['items.read','items.price','stock.read'],'items.archive':['items.read'],
 'recipes.write':['recipes.read','costing.read'],'recipes.publish':['recipes.write'],
 'costing.read':['recipes.read','items.read','items.price'],'costs.write':['costs.read'],
 'users.write':['users.read','roles.read'],'users.reset':['users.read'],
 'roles.write':['roles.read'],'settings.write':['settings.read'],
 'stock.adjust':['stock.read'],'stock.approve':['stock.read'],
 'purchases.write':['purchases.read','items.read','items.price'],'purchases.receive':['purchases.read','stock.read'],'purchases.pay':['purchases.read'],'purchases.reverse':['purchases.read','purchases.pay'],
 'production.write':['production.read','recipes.read','stock.read'],'production.reverse':['production.read','production.write'],
 'sales.write':['sales.read'],'sales.reverse':['sales.read'],'orders.write':['orders.read'],'orders.pay':['orders.read'],
};
export const hasPermission=(user:Pick<AccessPrincipal,'permissions'>|null|undefined,permission:string)=>
 !!user && (user.permissions.includes('*') || user.permissions.includes(permission));
// Level mengatur siapa yang boleh dikelola. Izin tidak diwarisi berdasarkan angka level.
export function canManageLevel(actor:AccessPrincipal,targetLevel:number){
 return actor.role==='dev'||actor.role_level>targetLevel;
}
export function assertAssignable(actor:AccessPrincipal,role:{code:string;level:number;permissions:string[]}){
 if(!canManageLevel(actor,role.level))throw Object.assign(new Error('Role tujuan harus berada di bawah tingkat aksesmu.'),{statusCode:403});
 if(actor.role!=='dev'&&role.permissions.some(p=>!hasPermission(actor,p)))throw Object.assign(new Error('Role tujuan memiliki izin yang tidak kamu miliki.'),{statusCode:403});
}
// Default deny: setiap route bisnis harus memiliki entri izin eksplisit.
export const routePermissions:Record<string,string>={
 'GET /api/v1/search':'@authenticated','POST /api/v1/auth/password':'@authenticated',
 'GET /api/v1/sales/products':'sales.read','GET /api/v1/sales/scope':'sales.read',
 'GET /api/v1/sales':'sales.read','GET /api/v1/sales/:id':'sales.read',
 'POST /api/v1/sales/preview':'sales.write','POST /api/v1/sales':'sales.write','POST /api/v1/sales/reopen':'sales.reverse','POST /api/v1/sales/:id/void':'sales.reverse','POST /api/v1/sales/:id/returns':'sales.reverse',
 'GET /api/v1/customers':'orders.read','POST /api/v1/customers':'orders.write',
 'GET /api/v1/orders/products':'orders.read','GET /api/v1/orders':'orders.read','GET /api/v1/orders/reminders':'orders.read','GET /api/v1/orders/:id':'orders.read',
 'POST /api/v1/orders':'orders.write','POST /api/v1/orders/:id/status':'orders.write','POST /api/v1/orders/:id/cancel':'orders.write','POST /api/v1/orders/:id/payments':'orders.pay',
 'GET /api/v1/finished-stock/adjustments':'stock.read','POST /api/v1/finished-stock/adjustments':'stock.adjust','POST /api/v1/finished-stock/adjustments/:id/decide':'stock.approve',
 'GET /api/v1/units':'items.read','POST /api/v1/units/convert':'items.read',
 'POST /api/v1/units':'settings.write','POST /api/v1/units/:code/archive':'settings.write',
 'GET /api/v1/categories':'settings.read','GET /api/v1/item-categories':'items.read','GET /api/v1/product-categories':'recipes.read',
 'POST /api/v1/categories':'settings.write','PUT /api/v1/categories/:id':'settings.write','POST /api/v1/categories/:id/archive':'settings.write',
 'GET /api/v1/settings':'settings.read','PUT /api/v1/settings':'settings.write',
 'GET /api/v1/dashboard':'dashboard.read','GET /api/v1/dashboard/charts':'dashboard.read','GET /api/v1/items':'items.read',
 'GET /api/v1/items/:id/history':'items.price','POST /api/v1/items':'items.write','POST /api/v1/items/import-production-source':'items.write',
 'PUT /api/v1/items/:id':'items.write','POST /api/v1/items/:id/archive':'items.archive',
 'POST /api/v1/costing/preview':'costing.read','GET /api/v1/recipes':'recipes.read',
 'POST /api/v1/recipes':'recipes.write','POST /api/v1/recipes/import-needs-completion':'recipes.write','PUT /api/v1/recipes/:id':'recipes.write',
 'GET /api/v1/recipes/:id/history':'costing.read',
 'GET /api/v1/costs':'costs.read','POST /api/v1/costs':'costs.write',
 'POST /api/v1/costs/:id/archive':'costs.write','GET /api/v1/audit':'audit.read',
 'GET /api/v1/stock':'stock.read','GET /api/v1/users':'users.read',
 'POST /api/v1/users':'users.write','PUT /api/v1/users/:id':'users.write',
 'POST /api/v1/users/:id/password':'users.reset',
 'GET /api/v1/roles':'roles.read','GET /api/v1/permissions':'roles.read',
 'POST /api/v1/roles':'roles.write','PUT /api/v1/roles/:code':'roles.write',
 'POST /api/v1/roles/:code/archive':'roles.write',
 'GET /api/v1/suppliers':'purchases.read','POST /api/v1/suppliers':'purchases.write','PUT /api/v1/suppliers/:id':'purchases.write',
 'GET /api/v1/purchases':'purchases.read','GET /api/v1/purchases/:id':'purchases.read',
 'POST /api/v1/purchases':'purchases.write','POST /api/v1/purchases/:id/order':'purchases.write',
 'POST /api/v1/purchases/:id/cancel':'purchases.write','POST /api/v1/purchases/:id/receipts':'purchases.receive','POST /api/v1/purchases/:id/receipts/:receiptId/reverse':'purchases.reverse',
 'POST /api/v1/purchases/:id/payments':'purchases.pay',
 'POST /api/v1/purchases/:id/payments/:paymentId/reverse':'purchases.reverse',
 'GET /api/v1/inventory/lots':'stock.read','GET /api/v1/inventory/adjustments':'stock.read',
 'POST /api/v1/inventory/adjustments':'stock.adjust','POST /api/v1/inventory/adjustments/:id/decide':'stock.approve',
 'GET /api/v1/production':'production.read','GET /api/v1/production/:id':'production.read',
 'POST /api/v1/production':'production.write','POST /api/v1/production/:id/complete':'production.write',
 'POST /api/v1/production/:id/start':'production.write',
 'POST /api/v1/production/:id/cancel':'production.write','POST /api/v1/production/:id/reverse':'production.reverse','GET /api/v1/finished-stock':'stock.read',
};
export const publicRoutes=new Set(['GET /api/v1/health','GET /api/v1/session','POST /api/v1/auth/setup','POST /api/v1/auth/login','POST /api/v1/auth/logout']);
