import {config} from './config.js';
import {isLoopback,publicDemoWriteAllowed} from './environment.js';
import {registerCategoryRoutes} from './category-routes.js';
import {registerUnitRoutes} from './unit-routes.js';
import {registerSales} from './sales.js';
import {registerCorrections} from './corrections.js';
import {registerOrders} from './orders.js';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { z,ZodError } from 'zod';
import { authenticate,enforcePermission } from './auth.js';
import { registerRoutes } from './routes.js';
import { registerAccessRoutes } from './access-routes.js';
import { registerOperations } from './operations.js';
z.config(z.locales.id());
export async function createApp(logging=false){
 // Authorization is enforced for every registered API route before its handler.
 const app=Fastify({trustProxy:config.trustProxy?((address,hop)=>hop===0&&isLoopback(address)):false,logger:logging?{redact:['req.headers.cookie','req.headers.authorization','req.body.password','req.body.current_password','req.body.new_password','req.body.token']}:false,bodyLimit:256*1024,ajv:{customOptions:{removeAdditional:false}}});
 await app.register(cookie);await app.register(rateLimit,{max:180,timeWindow:'1 minute'});
 app.decorateRequest('user',null);app.decorateRequest('csrf',null);
 app.addHook('onRequest',async(req,reply)=>{reply.header('Cache-Control','no-store');reply.header('X-Content-Type-Options','nosniff');reply.header('X-Frame-Options','DENY');reply.header('Referrer-Policy','no-referrer');reply.header('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");if(config.production)reply.header('Strict-Transport-Security','max-age=31536000');await authenticate(req);});
 app.addHook('preHandler',async req=>{if(config.publicDemo&&!publicDemoWriteAllowed(req.method,req.routeOptions.url||''))throw Object.assign(new Error('Akun dan akses demo publik dikelola oleh sistem reset.'),{statusCode:403});enforcePermission(req);});
 app.setErrorHandler((err,req,reply)=>{
  if(err instanceof ZodError){return reply.status(400).send({code:'VALIDATION_ERROR',message:'Periksa isian formulir.',fieldErrors:err.flatten(),issues:err.issues.map(i=>({path:i.path.join('.'),message:i.message})),requestId:req.id});}
  const e=err as Error&{statusCode?:number;code?:string};
  if(e.code==='ER_DUP_ENTRY')return reply.status(409).send({code:'DUPLICATE',message:'Kode, username, atau email sudah digunakan. Pilih yang berbeda.',requestId:req.id});
  if(e.code==='ER_LOCK_DEADLOCK'||e.code==='ER_LOCK_WAIT_TIMEOUT')return reply.status(409).send({code:'CONCURRENT_TRANSACTION',message:'Transaksi berbenturan dengan perubahan lain. Muat ulang dan coba kembali; perubahan yang gagal tidak diposting.',requestId:req.id});
  const status=e.statusCode||500;if(status>=500)req.log.error(err);
  return reply.status(status).send({code:status>=500?'INTERNAL_ERROR':'REQUEST_ERROR',message:status>=500?'Terjadi masalah pada server. Periksa koneksi database dan coba kembali.':e.message,requestId:req.id});
 });
 app.setNotFoundHandler((req,reply)=>reply.status(404).send({code:'NOT_FOUND',message:'Endpoint tidak ditemukan.',requestId:req.id}));
 await registerRoutes(app);await registerAccessRoutes(app);await registerOperations(app);await registerOrders(app);await registerSales(app);await registerCorrections(app);await registerUnitRoutes(app);await registerCategoryRoutes(app);return app;
}
