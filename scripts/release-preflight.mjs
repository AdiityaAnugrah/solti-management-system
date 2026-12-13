import{readFile,readdir,lstat}from'node:fs/promises';import{createHash}from'node:crypto';import{resolve,join,relative}from'node:path';
const root=resolve(process.argv[2]||'');if(!process.argv[2])throw Error('Pass release directory.');const rootStat=await lstat(root);if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw Error('Use a real release directory,not a symlink.');const manifest=JSON.parse(await readFile(join(root,'release-manifest.json'),'utf8'));for(const[p,h]of Object.entries(manifest.files)){if(p.includes('..')||p.startsWith('/')||p.includes('\\'))throw Error('Invalid manifest path');const f=join(root,p),s=await lstat(f);if(!s.isFile()||s.isSymbolicLink())throw Error('Manifest file invalid: '+p);if(createHash('sha256').update(await readFile(f)).digest('hex')!==h)throw Error('Release hash mismatch: '+p);}
const actual=[];async function exact(path){for(const n of await readdir(path)){const full=join(path,n),st=await lstat(full);if(st.isSymbolicLink())throw Error('Release symlink');if(st.isDirectory())await exact(full);else if(st.isFile()){const p=relative(root,full).replaceAll('\\','/');if(p!=='release-manifest.json')actual.push(p);}else throw Error('Non-regular release entry');}}await exact(root);if(JSON.stringify(actual.sort())!==JSON.stringify(Object.keys(manifest.files).sort()))throw Error('Release file set differs from manifest.');
async function inspect(path){for(const n of await readdir(path)){const full=join(path,n),s=await lstat(full);if(s.isSymbolicLink())throw Error('Public symlink');if(n.startsWith('.')||/^(backend|database|docs|deployment|node_modules)$/i.test(n)||/\.(sql|gz|env|log|map|bak|key|pem)$/i.test(n)||/^package(?:-lock)?\.json$/.test(n))throw Error('Private material in document root: '+relative(root,full));if(s.isDirectory())await inspect(full);}}
for(const mode of['main','demo']){
 const publicRoot=join(root,mode,'public');
 await inspect(publicRoot);
 const headers=JSON.parse(await readFile(join(root,mode,'security-headers.json'),'utf8'));
 const html=await readFile(join(publicRoot,'index.html'),'utf8');
 if(/(?:src|href)=["']\/src\//i.test(html)||/\/src\/main\.tsx/i.test(html))throw Error(`${mode}: source/dev index found; deployment requires the Vite-built index.html`);
 const js=[...html.matchAll(/src=["'](\/assets\/[^"']+\.js)["']/g)].map(m=>m[1]);
 const css=[...html.matchAll(/href=["'](\/assets\/[^"']+\.css)["']/g)].map(m=>m[1]);
 if(js.length!==1||css.length!==1)throw Error(`${mode}: expected one built JavaScript bundle and stylesheet in index.html`);
 for(const asset of [...js,...css]){const path=join(publicRoot,asset.slice(1));const stat=await lstat(path);if(!stat.isFile()||stat.isSymbolicLink())throw Error(`${mode}: built asset missing: ${asset}`);}
 for(const asset of['favicon.ico','favicon.svg','favicon-32.png','favicon-48.png','apple-touch-icon.png'])if(!(await lstat(join(publicRoot,asset))).isFile())throw Error(`${mode}: brand icon missing: ${asset}`);
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim()&&!headers['Content-Security-Policy'].includes("'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'"))throw Error('Inline script missing CSP hash');
 if(headers['Content-Security-Policy'].includes("script-src 'unsafe-inline'"))throw Error('Unsafe script policy');
}
console.log('RELEASE_PREFLIGHT_OK: hashes, public roots, built JS/CSS entrypoints, brand icons, separate main/demo, and CSP.');
