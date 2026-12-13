export type Environment=Record<string,string|undefined>;
export function parseEnvironment(env:Environment){
 const production=env.NODE_ENV==='production',publicDemo=env.PUBLIC_DEMO==='1';
 const port=(name:string,fallback:number)=>{const raw=env[name]??String(fallback);if(!/^\d+$/.test(raw)||Number(raw)<1||Number(raw)>65535)throw Error(name+' harus port 1–65535.');return Number(raw);};
 const host=env.HOST||'127.0.0.1',originInput=env.APP_ORIGIN||(production?'':'http://127.0.0.1:5173');let url:URL;try{url=new URL(originInput);}catch{throw Error('APP_ORIGIN harus berupa origin aplikasi yang valid.');}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('APP_ORIGIN harus origin tanpa path,credential,query atau fragment.');
 const origin=url.origin,trustProxy=env.TRUST_PROXY||'false';if(!['false','loopback'].includes(trustProxy))throw Error('TRUST_PROXY hanya false atau loopback; proxy global tidak diizinkan.');
 const db={host:env.DB_HOST||'127.0.0.1',port:port('DB_PORT',3306),database:env.DB_NAME||'solti_management',user:env.DB_USER||'root',password:env.DB_PASSWORD||''};
 if(!/^[A-Za-z0-9_]{1,64}$/.test(db.database))throw Error('DB_NAME tidak valid.');
 const setupToken=env.SETUP_TOKEN||'';
 if(production){if(url.protocol!=='https:'||!env.APP_ORIGIN)throw Error('Produksi memerlukan APP_ORIGIN HTTPS eksplisit.');if(!['127.0.0.1','::1'].includes(host))throw Error('Backend produksi harus bind ke loopback di belakang proxy.');if(db.user.toLowerCase()==='root'||!env.DB_USER||db.password.length<16||/^(CHANGE|REPLACE|EXAMPLE|DUMMY)/i.test(db.password))throw Error('Produksi memerlukan user DB khusus dan password privat minimal16 karakter.');if(trustProxy!=='loopback')throw Error('Produksi OpenLiteSpeed memerlukan TRUST_PROXY=loopback.');if(setupToken&&setupToken.length<32)throw Error('SETUP_TOKEN produksi minimal32 karakter; kosong berarti setup ditutup.');}
 const localDemo=env.SOLTI_DEMO_LOCAL==='1'&&!production&&['localhost','127.0.0.1'].includes(url.hostname);
 if(publicDemo&&(!(url.hostname.startsWith('demo.')||localDemo)||!/demo/i.test(db.database)))throw Error('PUBLIC_DEMO memerlukan origin demo.* dan database khusus demo.');
 return{host,port:port('PORT',4311),origin,production,publicDemo,trustProxy:trustProxy==='loopback',setupToken,sessionCookieName:production?'__Host-solti_session':'solti_session',db};
}
export function isLoopback(address:string){return address==='127.0.0.1'||address==='::1'||address==='::ffff:127.0.0.1';}
export function publicDemoWriteAllowed(method:string,route:string){return ['GET','HEAD','OPTIONS'].includes(method)||!(/^\/api\/v1\/(users|roles)(?:\/|$)/.test(route)||['/api/v1/auth/setup','/api/v1/auth/password'].includes(route));}
