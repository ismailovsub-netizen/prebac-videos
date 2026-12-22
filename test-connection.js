// Checks that saving survives a silent or cut-off connection: node test-connection.js . (needs the maths videos and Playwright).
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),A=require('assert');const root=process.argv[2];
const T={'.html':'text/html','.js':'text/javascript','.mp4':'video/mp4','.png':'image/png','.webmanifest':'application/manifest+json'};const n={};
const srv=http.createServer((q,r)=>{const f=path.join(root,new URL(q.url,'http://x').pathname.replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}const b=fs.readFileSync(f);n[f]=(n[f]||0)+1;
r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});if(/maths.(02|06).mp4/.test(f)&&n[f]==1)return r.write(b.subarray(0,1e6));if(/maths.04.mp4/.test(f)&&n[f]==1)return r.end(b.subarray(0,1e6));r.end(b)});
(async()=>{await new Promise(k=>srv.listen(0,k));const u=`http://localhost:${srv.address().port}/`;const b=await chromium.launch();const p=await(await b.newContext()).newPage();await p.goto(u);await p.waitForFunction(()=>navigator.serviceWorker.controller);await p.goto(u+'#maths');
await p.click('#save button:first-child');await p.waitForFunction(()=>saved.size==1);await p.waitForTimeout(500);await p.click('#save button:first-child');await p.waitForFunction(()=>!saving,null,{timeout:2000});A.equal(await p.textContent('#save [role=alert]'),'');console.log('stop works at once');
for(const k in n)n[k]=0;await p.click('#save button:first-child');await p.waitForFunction(()=>saved.size==15,null,{timeout:40000});console.log('recovers from silence and cut-offs');
A.ok(await p.evaluate(async()=>{const c=await caches.open('prebac-videos-media');for(const v of VIDEOS.filter(v=>v.s=='maths'))if((await(await c.match(url(v))).blob()).size!=v.bytes)return false;return true}));
await b.close();process.exit()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)})
