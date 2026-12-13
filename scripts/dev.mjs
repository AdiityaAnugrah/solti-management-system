import { spawn } from 'node:child_process';
const children = ['backend', 'frontend'].map(name => process.platform === 'win32'
 ? spawn(process.env.ComSpec || 'cmd.exe', ['/d','/s','/c',`npm.cmd run dev --workspace ${name}`],{stdio:'inherit'})
 : spawn('npm',['run','dev','--workspace',name],{stdio:'inherit'}));
for (const p of children) p.on('exit', code => { if(code) { for (const c of children) c.kill(); process.exitCode = code; } });
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { for (const c of children) c.kill(); process.exit(); });
