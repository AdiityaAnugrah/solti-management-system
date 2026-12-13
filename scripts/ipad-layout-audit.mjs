import {webkit,expect} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await webkit.launch();const page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true});const results=[];
// Reuse a read-only data snapshot across viewport changes; no production rate-limit change.
const snapshots=new Map();await page.route('**/api/v1/**',async route=>{const request=route.request();if(request.method()!=='GET'||request.url().endsWith('/session'))return route.continue();let cached=snapshots.get(request.url());if(!cached){let response=await route.fetch();if(response.status()===429){await new Promise(r=>setTimeout(r,65000));response=await route.fetch();}assert.equal(response.status(),200,request.url());cached={status:response.status(),headers:response.headers(),body:await response.body()};snapshots.set(request.url(),cached);}await route.fulfill(cached);});
try{
await page.goto('http://127.0.0.1:5178');await page.getByRole('banner').getByRole('button',{name:'Masuk',exact:true}).click();let modal=page.getByRole('dialog');await modal.getByLabel('Username atau email').fill('owner_demo');await modal.getByLabel('Kata sandi',{exact:true}).fill('DemoSolti123!');await modal.getByRole('button',{name:'Masuk',exact:true}).click();await modal.waitFor({state:'hidden'});
for(const width of [768,820,1024,1180,1366])for(const route of ['ringkasan','bahan','resep','belanja','produksi','penjualan','laporan','bantuan','pengaturan']){
await page.setViewportSize({width,height:width<1000?1180:820});await page.goto('http://127.0.0.1:5178/#'+route);
if(process.argv[2]==='baseline'){const css=await readFile('docs/artifacts/ipad-responsive-fix/baseline/tablet-ui.css','utf8');await page.evaluate(css=>{const el=[...document.querySelectorAll('style[data-vite-dev-id]')].find(el=>el.dataset.viteDevId.endsWith('/tablet-ui.css'));if(!el)throw Error('Missing stylesheet');el.textContent=css;},css);}
await page.waitForTimeout(400);
await expect(page.locator('main .error')).toHaveCount(0);
if(route==='ringkasan')await expect(page.locator('.stat').first().locator('strong')).toContainText('159');
if(route==='bahan')await expect(page.locator('main tbody tr').first()).toBeVisible();
const issues=await page.locator('main').evaluate(main=>[...main.querySelectorAll('*')].filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&!el.closest('.table-scroll')&&s.overflowX==='visible'&&(r.right>innerWidth+1||r.left<0||el.scrollWidth>el.clientWidth+3);}).map(el=>({tag:el.tagName,cls:el.className,text:el.textContent?.slice(0,70),client:el.clientWidth,scroll:el.scrollWidth,right:Math.round(el.getBoundingClientRect().right)})).slice(0,16));results.push({width,route,issues});
if(issues.length)console.log(JSON.stringify(results.at(-1)));
if(route==='ringkasan'){const metrics=await page.evaluate(()=>({cards:getComputedStyle(document.querySelector('.overview-stats')).gridTemplateColumns.split(' ').length,panels:getComputedStyle(document.querySelector('.dashboard-main')).gridTemplateColumns.split(' ').length,labelFont:parseFloat(getComputedStyle(document.querySelector('.stat-top')).fontSize)}));results.at(-1).metrics=metrics;console.log('DASHBOARD '+width+' '+JSON.stringify(metrics));if(process.argv[2]==='modified'){assert.equal(metrics.cards,2);assert.equal(metrics.panels,width<1024?1:2);assert.ok(metrics.labelFont>=14);}}
if(process.argv[2]==='modified')assert.equal(issues.length,0,JSON.stringify(results.at(-1)));
if([820,1024,1180].includes(width)&&['ringkasan','bahan','pengaturan'].includes(route))await page.screenshot({path:'docs/artifacts/ipad-responsive-fix/'+(process.argv[2]||'baseline')+'-'+width+'-'+route+'.png',fullPage:true});
}await writeFile('docs/artifacts/ipad-responsive-fix/'+(process.argv[2]||'baseline')+'-audit.json',JSON.stringify(results,null,2));console.log('AUDIT '+results.length+' pages; affected='+results.filter(r=>r.issues.length).length);
}finally{await browser.close();}
