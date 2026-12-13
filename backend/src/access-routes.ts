import type { FastifyInstance,FastifyRequest } from 'fastify';
import { z } from 'zod';
import { rows,execute,transaction,audit,type Connection } from './db.js';
import { loadUser,requirePermission,fail,passwordHash,type User } from './auth.js';
import { canManageLevel,assertAssignable,hasPermission,permissionDependencies } from './rbac.js';
import { keyed } from './routes.js';
const username=z.string().trim().toLowerCase().min(3).max(40).regex(/^[a-z0-9][a-z0-9_.-]*$/,'Username hanya memakai huruf kecil, angka, titik, garis bawah atau tanda hubung.');
const roleCode=z.string().regex(/^[a-z][a-z0-9_]{1,39}$/,'Kode role memakai huruf kecil, angka dan garis bawah.');
const email=z.email().max(190).transform(s=>s.toLowerCase()).nullable().optional();
const identity=z.object({name:z.string().trim().min(2).max(100),username:username.optional(),email,role:roleCode}).strict()
 .refine(d=>!!d.username||!!d.email,{message:'Username wajib diisi.',path:['username']});
const newUser=identity.safeExtend({password:z.string().min(10).max(128)});
const updateUser=z.object({name:z.string().trim().min(2).max(100),username,email,role:roleCode,active:z.boolean()}).strict();
const roleSchema=z.object({code:roleCode,label:z.string().trim().min(2).max(100),level:z.number().int().min(1).max(99),description:z.string().max(300),permissions:z.array(z.string().max(80)).max(100),version:z.number().int().positive().optional()}).strict();
type Role={code:string;label:string;level:number;description:string;system_role:number;active:number;version:number;permissions:string[]};
async function roleByCode(code:string,c?:Connection):Promise<Role>{
 const [r]=await rows('SELECT * FROM app_roles WHERE code=? AND active=1',[code],c);if(!r)fail(400,'Role tidak ditemukan atau tidak aktif.');
 const p=await rows('SELECT permission_code FROM app_role_permissions WHERE role_code=? ORDER BY permission_code',[code],c);
 return {...r,permissions:p.map(x=>x.permission_code)} as Role;
}
async function freshActor(req:FastifyRequest,c:Connection,permission:string){
 // Serialisasi perubahan tata kelola; periksa ulang izin/rank setelah memperoleh lock.
 await rows('SELECT id FROM app_settings WHERE id=1 FOR UPDATE',[],c);
 const actor=await loadUser(req.user!.id,c);if(!actor||!hasPermission(actor,permission))fail(403,'Hak akses sudah berubah. Muat ulang sesi.');return actor;
}
function assertTarget(actor:User,target:{id:number;role_level:number}){
 if(actor.id===target.id)fail(403,'Perubahan role atau status akun sendiri tidak diizinkan melalui pengelolaan tim.');
 if(!canManageLevel(actor,target.role_level))fail(403,'Akun setingkat atau lebih tinggi hanya dapat dikelola oleh tingkat di atasnya.');
}
async function validateGrants(actor:User,code:string,level:number,permissions:string[],c:Connection){
 const unique=[...new Set(permissions)].sort();
 const known=await rows('SELECT code FROM app_permissions',[],c),allowed=new Set(known.map(p=>p.code));
 if(unique.some(p=>!allowed.has(p)))fail(400,'Ada kode izin yang tidak terdaftar.');
 assertAssignable(actor,{code,level,permissions:unique});
 for(const p of unique)for(const required of permissionDependencies[p]||[])if(!unique.includes(required))fail(400,`Izin ${p} memerlukan ${required}.`);
 return unique;
}
export async function registerAccessRoutes(app:FastifyInstance){
 app.get('/api/v1/permissions',async req=>{requirePermission(req,'roles.read');return (await rows('SELECT * FROM app_permissions ORDER BY module,code')).map(p=>({...p,dependencies:permissionDependencies[p.code]||[]}));});
 app.get('/api/v1/roles',async req=>{
  const actor=requirePermission(req,'roles.read');
  const roles=await rows('SELECT * FROM app_roles WHERE active=1 ORDER BY level DESC,label');
  return Promise.all(roles.map(async r=>{const role=await roleByCode(r.code);const manageable=role.code!=='dev'&&canManageLevel(actor,role.level);return {...role,manageable,assignable:canManageLevel(actor,role.level)&&(actor.role==='dev'||role.permissions.every(p=>hasPermission(actor,p)))};}));
 });
 app.get('/api/v1/users',async req=>{
  const actor=requirePermission(req,'users.read');
  const users=await rows('SELECT u.id,u.name,u.username,u.email,u.role,u.active,u.created_at,r.label role_label,r.level role_level FROM app_users u JOIN app_roles r ON r.code=u.role ORDER BY r.level DESC,u.id');
  return users.map(u=>({...u,manageable:u.id!==actor.id&&canManageLevel(actor,u.role_level)}));
 });
 app.post('/api/v1/users',async req=>{
  requirePermission(req,'users.write');const d=newUser.parse(req.body),hash=await passwordHash(d.password);
  return keyed(req,async c=>{
   const actor=await freshActor(req,c,'users.write'),role=await roleByCode(d.role,c);assertAssignable(actor,role);
   const handle=username.parse(d.username||'user_'+d.email!.split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g,'_').slice(0,35));
   const r=await execute('INSERT INTO app_users(name,username,email,password_hash,role) VALUES(?,?,?,?,?)',[d.name,handle,d.email||null,hash,role.code],c);
   await audit(c,actor.id,'Akun pengguna ditambahkan','user',r.insertId,{name:d.name,username:handle,role:role.code});return {id:r.insertId};
  });
 });
 app.put('/api/v1/users/:id',async req=>{
  requirePermission(req,'users.write');const d=updateUser.parse(req.body),targetId=z.coerce.number().int().positive().parse((req.params as any).id);
  return keyed(req,async c=>{
   const actor=await freshActor(req,c,'users.write');
   const [target]=await rows('SELECT u.id,u.name,u.username,u.email,u.role,u.active,r.level role_level FROM app_users u JOIN app_roles r ON r.code=u.role WHERE u.id=? FOR UPDATE',[targetId],c);if(!target)fail(404,'Akun tidak ditemukan.');
   assertTarget(actor,target as any);const role=await roleByCode(d.role,c);assertAssignable(actor,role);
   if(target.role==='dev'&&(!d.active||d.role!=='dev')){const active=await rows("SELECT id FROM app_users WHERE role='dev' AND active=1 FOR UPDATE",[],c);if(active.length<=1)fail(409,'Setidaknya satu akun Developer aktif harus dipertahankan.');}
   await execute('UPDATE app_users SET name=?,username=?,email=?,role=?,active=? WHERE id=?',[d.name,d.username,d.email||null,d.role,d.active,targetId],c);
   await execute('DELETE FROM app_sessions WHERE user_id=?',[targetId],c);
   await audit(c,actor.id,'Akses akun diperbarui','user',targetId,{before:target,after:d});return {id:targetId};
  });
 });
 app.post('/api/v1/users/:id/password',async req=>{
  requirePermission(req,'users.reset');const d=z.object({password:z.string().min(10).max(128)}).strict().parse(req.body),hash=await passwordHash(d.password),targetId=z.coerce.number().int().positive().parse((req.params as any).id);
  return keyed(req,async c=>{
   const actor=await freshActor(req,c,'users.reset');const [target]=await rows('SELECT u.id,r.level role_level FROM app_users u JOIN app_roles r ON r.code=u.role WHERE u.id=? FOR UPDATE',[targetId],c);if(!target)fail(404,'Akun tidak ditemukan.');assertTarget(actor,target as any);
   await execute('UPDATE app_users SET password_hash=? WHERE id=?',[hash,targetId],c);await execute('DELETE FROM app_sessions WHERE user_id=?',[targetId],c);
   await audit(c,actor.id,'Kata sandi akun diatur ulang','user',targetId,{sessions_revoked:true});return {ok:true};
  });
 });
 app.post('/api/v1/roles',async req=>{
  requirePermission(req,'roles.write');const d=roleSchema.parse(req.body);
  return keyed(req,async c=>{
   const actor=await freshActor(req,c,'roles.write');if(d.code==='dev')fail(403,'Role Developer merupakan role sistem yang dilindungi.');
   const permissions=await validateGrants(actor,d.code,d.level,d.permissions,c);
   await execute('INSERT INTO app_roles(code,label,level,description) VALUES(?,?,?,?)',[d.code,d.label,d.level,d.description],c);
   for(const p of permissions)await execute('INSERT INTO app_role_permissions(role_code,permission_code) VALUES(?,?)',[d.code,p],c);
   await audit(c,actor.id,'Role baru dibuat','role',null,{...d,permissions});return {code:d.code};
  });
 });
 app.put('/api/v1/roles/:code',async req=>{
  requirePermission(req,'roles.write');const d=roleSchema.parse(req.body),code=(req.params as any).code;
  return keyed(req,async c=>{
   const actor=await freshActor(req,c,'roles.write'),old=await roleByCode(code,c);
   if(old.code==='dev'||!canManageLevel(actor,old.level))fail(403,'Role ini dilindungi atau setingkat/lebih tinggi.');
   if(d.code!==old.code)fail(400,'Kode role tidak dapat diganti.');if(d.version!==old.version)fail(409,'Role berubah. Muat ulang sebelum menyimpan.');
   if(old.system_role&&d.level!==old.level)fail(400,'Tingkat role bawaan dikunci; buat role khusus untuk tingkat berbeda.');
   const permissions=await validateGrants(actor,d.code,d.level,d.permissions,c);
   await execute('UPDATE app_roles SET label=?,level=?,description=?,version=version+1 WHERE code=?',[d.label,d.level,d.description,code],c);
   await execute('DELETE FROM app_role_permissions WHERE role_code=?',[code],c);for(const p of permissions)await execute('INSERT INTO app_role_permissions(role_code,permission_code) VALUES(?,?)',[code,p],c);
   await execute('DELETE s FROM app_sessions s JOIN app_users u ON u.id=s.user_id WHERE u.role=?',[code],c);
   await audit(c,actor.id,'Izin role diperbarui','role',null,{before:old,after:{...d,permissions}});return {code,version:old.version+1};
  });
 });
 app.post('/api/v1/roles/:code/archive',async req=>{
  requirePermission(req,'roles.write');const code=(req.params as any).code;
  return keyed(req,async c=>{const actor=await freshActor(req,c,'roles.write'),role=await roleByCode(code,c);
   if(role.system_role||!canManageLevel(actor,role.level))fail(403,'Hanya role khusus di bawah tingkatmu yang dapat diarsipkan.');
   const [used]=await rows('SELECT COUNT(*) count FROM app_users WHERE role=? AND active=1',[code],c);if(used.count)fail(409,'Role masih digunakan oleh akun aktif.');
   await execute('UPDATE app_roles SET active=0,version=version+1 WHERE code=?',[code],c);await audit(c,actor.id,'Role khusus diarsipkan','role',null,{code});return {ok:true};});
 });
}
