import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hasPermission,canManageLevel,assertAssignable,routePermissions,publicRoutes,permissionDependencies } from '../src/rbac.js';
const actor={role:'admin',role_level:80,permissions:['users.read','users.write','dashboard.read']};
test('rank tidak otomatis memberi izin',()=>{assert.equal(hasPermission({...actor,role_level:99},'costing.read'),false);assert.equal(hasPermission({...actor,permissions:['costing.read']},'costing.read'),true);});
test('hierarki non-dev hanya dapat mengelola tingkat lebih rendah',()=>{assert.equal(canManageLevel(actor,40),true);assert.equal(canManageLevel(actor,80),false);assert.equal(canManageLevel(actor,90),false);assert.equal(canManageLevel({...actor,role:'dev',role_level:100},100),true);});
test('wildcard izin Developer dikenali; akun kosong default deny',()=>{assert.equal(hasPermission({permissions:['*']},'roles.write'),true);assert.equal(hasPermission(null,'users.read'),false);assert.equal(hasPermission({permissions:[]},'users.read'),false);});
test('pemberian role tidak boleh melampaui rank maupun izin actor',()=>{assert.throws(()=>assertAssignable(actor,{code:'owner',level:90,permissions:[]}));assert.throws(()=>assertAssignable(actor,{code:'lower',level:20,permissions:['roles.write']}));assert.doesNotThrow(()=>assertAssignable(actor,{code:'lower',level:20,permissions:['dashboard.read']}));});
test('dependensi izin tidak membentuk siklus',()=>{function walk(code:string,path:string[]){assert.ok(!path.includes(code),[...path,code].join(' > '));for(const dependency of permissionDependencies[code]||[])walk(dependency,[...path,code]);}for(const code of Object.keys(permissionDependencies))walk(code,[]);});
test('semua route bisnis terdaftar dalam kebijakan default-deny',async()=>{
 for(const file of ['routes.ts','access-routes.ts','operations.ts','sales.ts','corrections.ts','unit-routes.ts','category-routes.ts']){const source=await readFile(new URL('../src/'+file,import.meta.url),'utf8');for(const match of source.matchAll(/app\.(get|post|put|patch|delete)\('([^']+)'/g)){const key=match[1].toUpperCase()+' '+match[2];assert.ok(publicRoutes.has(key)||routePermissions[key],key);}}
 assert.equal(routePermissions['PUT /api/v1/users/:id'],'users.write');assert.equal(routePermissions['POST /api/v1/roles'],'roles.write');
});
