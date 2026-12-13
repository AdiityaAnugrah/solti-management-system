import mysql from 'mysql2/promise';
import {createServer} from 'vite';
import {resolve} from 'node:path';
process.env.DB_NAME='solti_demo_reference_v1';process.env.APP_ORIGIN='http://127.0.0.1:5178';process.env.SOLTI_API_URL='http://127.0.0.1:4316';process.env.SOLTI_DEMO='1';process.env.PUBLIC_DEMO='1';process.env.SOLTI_DEMO_LOCAL='1';
const c=await mysql.createConnection({host:'127.0.0.1',user:'root',database:process.env.DB_NAME});const [meta]=await c.query("SELECT value FROM reference_demo_meta WHERE name='seed_complete'");await c.end();if(meta[0]?.value!=='1')throw Error('Jalankan seed-reference-demo.mjs terlebih dahulu.');
const app=await(await import('../backend/dist/app.js')).createApp(true);await app.listen({host:'127.0.0.1',port:4316});const vite=await createServer({root:resolve('frontend'),configFile:resolve('frontend/vite.config.ts'),server:{host:'127.0.0.1',port:5178,strictPort:true}});await vite.listen();
console.log('DEMO READY http://127.0.0.1:5178/ | DB solti_demo_reference_v1 | primary app unchanged');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await vite.close();await app.close();await(await import('../backend/dist/db.js')).pool.end();process.exit(0);});
