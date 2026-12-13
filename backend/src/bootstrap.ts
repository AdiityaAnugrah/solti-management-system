import { z } from 'zod';
import { transaction,rows,execute,audit } from './db.js';
import { passwordHash,passwordMatches,fail } from './auth.js';
const schema=z.object({username:z.string().trim().toLowerCase().min(3).max(40).regex(/^[a-z0-9][a-z0-9_.-]*$/),name:z.string().min(2).max(100),password:z.string().min(10).max(128)}).strict();
// CLI-only bootstrap. Tidak ada endpoint HTTP yang membuat Developer tanpa autentikasi.
export async function bootstrapDeveloper(input:unknown){
 const d=schema.parse(input),hash=await passwordHash(d.password);
 return transaction(async c=>{
  await rows('SELECT id FROM app_settings WHERE id=1 FOR UPDATE',[],c);
  const [existing]=await rows('SELECT id,role,password_hash,active FROM app_users WHERE username=?',[d.username],c);
  if(existing){if(existing.role!=='dev'||!existing.active||!await passwordMatches(d.password,existing.password_hash))fail(409,'Username bootstrap sudah digunakan; akun lama tidak ditimpa.');return {username:d.username,role:'dev',status:'existing_verified'};}
  const r=await execute("INSERT INTO app_users(name,username,email,password_hash,role) VALUES(?,?,NULL,?,'dev')",[d.name,d.username,hash],c);
  await audit(c,r.insertId,'Akun Developer awal dibuat','user',r.insertId,{username:d.username,role:'dev'});
  return {username:d.username,role:'dev',status:'created'};
 });
}
