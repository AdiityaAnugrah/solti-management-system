import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
const app=await createApp(true);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await app.close();await pool.end();process.exit(0);});
await app.listen({host:config.host,port:config.port});
