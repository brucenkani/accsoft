const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const U='http://localhost:8770/';
const mails=()=>fs.readFileSync('/tmp/claude-0/afs-mail.log','utf8').trim().split('\n').map(JSON.parse);
const vlinkFor=e=>mails().filter(m=>m.to===e&&/#verify\//.test(m.url)).pop().url;
let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const c=await b.newContext({viewport:{width:1400,height:900}}); const A=await c.newPage(); const errs=[]; A.on('pageerror',e=>errs.push(e.message));
await A.goto(U); await A.waitForTimeout(1200); await A.evaluate(()=>{ location.hash='signup'; }); await A.waitForTimeout(300);
await A.fill('input[name=name]','Pat Parts'); await A.fill('input[name=email]','pat@biz.test'); await A.fill('input[name=password]','correct horse battery'); await A.check('input[name=terms]'); await A.click('button[type=submit]'); await A.waitForTimeout(1500);
await A.goto(vlinkFor('pat@biz.test')); await A.waitForTimeout(1500); await A.goto(U+'#companies'); await A.waitForTimeout(1200);
await A.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; }); await A.waitForTimeout(2500);
// 1. a normal save still goes in one request, never in parts
let puts=0, parts=0, dones=0; A.on('request',q=>{ const u=q.url(),m=q.method(); if(m==='PUT'&&/\/api\/companies\//.test(u)) puts++; if(/savepart/.test(u)) parts++; if(/savedone/.test(u)) dones++; });
await A.evaluate(()=>{ S.books.customers.push({id:'N1',code:'CUS801',name:'Normal Customer'}); dirty(); }); await A.waitForTimeout(3500);
ok(puts>=1&&parts===0&&dones===0,'a normal save is one request, no parts (puts '+puts+', parts '+parts+')');
// 2. the host refuses the large save (413): fallback to parts, slowly enough to see the bar
await A.route('**/api/companies/*',r=>{ if(r.request().method()==='PUT') return r.fulfill({status:413,contentType:'text/html',body:'<html>Request Entity Too Large</html>'}); return r.continue(); });
await A.route('**/savepart',async r=>{ await new Promise(z=>setTimeout(z,700)); r.continue(); });
parts=0; dones=0; puts=0;
await A.evaluate(()=>{ window.CHUNK_PART=15000; S.books.customers.push({id:'BIG1',code:'CUS802',name:'Saved In Parts'}); dirty(); });
await A.waitForSelector('#savechunk',{timeout:8000});
const t=await A.locator('#savechunk').innerText(); ok(/Saving your company in parts/.test(t)&&/Keep this page open/.test(t),'progress bar shows with its message: '+t.replace(/\n/g,' ').slice(0,120));
await A.waitForTimeout(1500); await A.screenshot({path:'/tmp/claude-0/bill/chunk-bar.png',clip:{x:0,y:0,width:1400,height:260}}); const v1=await A.evaluate(()=>+document.querySelector('#savechunk progress').value), mx=await A.evaluate(()=>+document.querySelector('#savechunk progress').max);
ok(mx>=3&&v1>=1&&v1<=mx,'the bar moves: part '+v1+' of '+mx);
ok(await A.locator('#savefail').count()===0,'no red failure bar while saving in parts');
await A.waitForSelector('#savechunk',{state:'detached',timeout:60000}); await A.waitForTimeout(800);
ok(parts>=3&&dones===1,'sent in '+parts+' parts and finished once ('+dones+')');
const srv=await A.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id); return {has:r.data.books.customers.some(x=>x.id==='BIG1')&&r.data.books.customers.some(x=>x.id==='N1'),v:r.version,mine:CO.version}; });
ok(srv.has,'the whole company reached the server, nothing lost'); ok(srv.v===srv.mine,'versions agree ('+srv.v+')');
ok(!(await A.evaluate(()=>CO.pending)),'nothing left pending');
const act=await A.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id+'/activity'); return (r.activity||r.items||r).filter(x=>x.action==='save.chunked').map(x=>x.detail); });
ok(act.length===1&&/saved in \d+ parts/.test(act[0]),'the fallback is recorded in the activity: '+JSON.stringify(act));
// 3. a second large save soon after goes straight to parts (no wasted big upload)
puts=0; parts=0; dones=0;
await A.evaluate(()=>{ S.books.customers.push({id:'BIG2',code:'CUS803',name:'Second'}); dirty(); }); await A.waitForTimeout(2500); await A.waitForSelector('#savechunk',{state:'detached',timeout:60000}); await A.waitForTimeout(500);
ok(puts===0&&dones===1,'the next save goes straight to parts (puts '+puts+', done '+dones+')');
// 4. parts that cannot be sent: red bar, work kept
await A.unroute('**/savepart'); await A.route('**/savepart',r=>r.fulfill({status:413,contentType:'text/html',body:'<html>no</html>'}));
await A.evaluate(()=>{ S.books.customers.push({id:'BIG3',code:'CUS804',name:'Third'}); dirty(); }); await A.waitForTimeout(9000);
ok(await A.locator('#savefail').count()===1,'if the parts are refused too, the red bar appears');
ok(await A.evaluate(()=>CO.pending),'the change is still pending, not lost');
const bt=await A.evaluate(()=>{ const x=document.querySelector('#savefail [data-act=sf-retry]'); const cs=getComputedStyle(x); return cs.color+' on '+cs.backgroundColor; }); ok(!(/rgb\(255, 255, 255\) on rgb\(255, 255, 255\)/.test(bt)),'Try again button text is visible ('+bt+')');
// 5. the host recovers: it saves normally again
await A.unroute('**/savepart'); await A.unroute('**/api/companies/*'); await A.evaluate(()=>{ CO.bigLen=0; }); await A.click('#savefail [data-act=sf-retry]'); await A.waitForTimeout(3500);
ok(await A.locator('#savefail').count()===0,'bar clears once saving works'); 
const all3=await A.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id); return ['BIG1','BIG2','BIG3'].every(i=>r.data.books.customers.some(x=>x.id===i)); }); ok(all3,'every change is on the server');
ok(!errs.length,'no page errors '+errs.join('|')); await b.close(); console.log(fails?'FAILED '+fails:'ALL PASSED'); process.exit(fails?1:0); })();
