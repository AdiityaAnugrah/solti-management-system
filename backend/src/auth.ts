import { randomBytes, createHash, scrypt as rawScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { rows, execute,type Connection } from './db.js';
import { config } from './config.js';
import { hasPermission,routePermissions,publicRoutes } from './rbac.js';
const scrypt=promisify(rawScrypt);
export interface User {id:number;name:string;username:string;email:string|null;role:string;role_label:string;role_level:number;permissions:string[]}
declare module 'fastify' { interface FastifyRequest { user:User|null; csrf:string|null; } }
export const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
export const privileged=(user:User|null)=>hasPermission(user,'costing.read');
export function fail(status:number,message:string):never { throw Object.assign(new Error(message),{statusCode:status}); }
export function requireUser(req:FastifyRequest){ if(!req.user)fail(401,'Silakan masuk terlebih dahulu.'); return req.user; }
export function requirePermission(req:FastifyRequest,permission:string){const user=requireUser(req);if(!hasPermission(user,permission))fail(403,'Akunmu tidak memiliki izin untuk tindakan ini.');return user;}
export async function loadUser(userId:number,c?:Connection):Promise<User|null>{
 const [u]=await rows('SELECT u.id,u.name,u.username,u.email,u.role,r.label role_label,r.level role_level FROM app_users u JOIN app_roles r ON r.code=u.role WHERE u.id=? AND u.active=1 AND r.active=1',[userId],c);
 if(!u||config.publicDemo&&u.role==='dev')return null;
 const grants=await rows('SELECT permission_code FROM app_role_permissions WHERE role_code=? ORDER BY permission_code',[u.role],c);
 return {id:u.id,name:u.name,username:u.username,email:u.email,role:u.role,role_label:u.role_label,role_level:u.role_level,permissions:u.role==='dev'?['*']:grants.map(g=>g.permission_code)};
}
export function enforcePermission(req:FastifyRequest){
 const url=req.routeOptions.url;if(!url)return;
 const key=req.method+' '+url;if(publicRoutes.has(key))return;
 const permission=routePermissions[key];
 if(!permission)fail(403,'Endpoint ini belum memiliki kebijakan izin.');
 if(permission==='@authenticated'){requireUser(req);return;}
 requirePermission(req,permission);
}
export async function passwordHash(password:string){const salt=randomBytes(16).toString('hex');const hash=await scrypt(password,salt,64) as Buffer;return `${salt}:${hash.toString('hex')}`;}
export async function passwordMatches(password:string,stored:string){const [salt,key]=stored.split(':');if(!salt||!key)return false;const hash=await scrypt(password,salt,64) as Buffer;const expected=Buffer.from(key,'hex');return hash.length===expected.length&&timingSafeEqual(hash,expected);}
export function setSessionCookie(reply:FastifyReply,token:string){reply.setCookie(config.sessionCookieName,token,{path:'/',httpOnly:true,secure:config.production,sameSite:'strict',maxAge:43200});}
export async function issueSession(userId:number,c?:Connection){const token=randomBytes(32).toString('hex'),csrf=randomBytes(32).toString('hex');await execute('INSERT INTO app_sessions(token_hash,user_id,csrf,expires_at) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 12 HOUR))',[sha(token),userId,csrf],c);return{token,csrf};}
export async function createSession(reply:FastifyReply,userId:number){const session=await issueSession(userId);setSessionCookie(reply,session.token);return session.csrf;}
export async function authenticate(req:FastifyRequest){
 req.user=null;req.csrf=null;
 const token=req.cookies[config.sessionCookieName];
 if(token){const [s]=await rows('SELECT user_id,csrf FROM app_sessions WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()',[sha(token)]);if(s){req.user=await loadUser(s.user_id);if(req.user)req.csrf=s.csrf;}}
 if(['POST','PUT','PATCH','DELETE'].includes(req.method)){
  const origin=req.headers.origin;
  const allowed=new Set([config.origin,...(!config.production?['http://127.0.0.1:5173','http://localhost:5173']:[])]);
  if(origin && !allowed.has(origin))fail(403,'Asal permintaan tidak sesuai konfigurasi aplikasi.');
  if(req.user && req.headers['x-csrf-token']!==req.csrf)fail(403,'Sesi formulir berubah. Muat ulang halaman.');
 }
}
