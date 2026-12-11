const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const U='http://localhost:8770/';
const mails=()=>fs.readFileSync('/tmp/claude-0/afs-mail.log','utf8').trim().split('\n').map(JSON.parse);
const vlinkFor=e=>mails().filter(m=>m.to===e&&/#verify\//.test(m.url)).pop().url;
let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const c=await b.newContext({viewport:{width:1400,height:900}}); const A=await c.newPage(); const errs=[]; A.on('pageerror',e=>errs.push(e.message));
await A.goto(U); await A.waitForTimeout(1200); await A.evaluate(()=>{ location.hash='signup'; }); await A.waitForTimeout(300);
await A.fill('input[name=name]','Pat Both'); await A.fill('input[name=email]','pat@biz.test'); await A.fill('input[name=password]','correct horse battery'); await A.check('input[name=terms]'); await A.click('button[type=submit]'); await A.waitForTimeout(1500);
await A.goto(vlinkFor('pat@biz.test')); await A.waitForTimeout(1500); await A.goto(U+'#companies'); await A.waitForTimeout(1200);
await A.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; }); await A.waitForTimeout(2500);
// a colleague saves first (done straight to the server from a second request), so this page's next save is stale
await A.evaluate(async()=>{ const g=await api('GET','companies/'+CO.id); g.data.books.customers.push({id:'COL1',code:'CUS901',name:'Colleague Customer'}); await api('PUT','companies/'+CO.id,{data:g.data,baseVersion:g.version}); });
// the host replaces the 409 answer with an empty page (as a firewall or proxy may), once
let hit=0;
await A.route('**/api/companies/*',r=>{ const q=r.request(); if(q.method()==='PUT'&&!hit){ hit++; return r.fulfill({status:409,contentType:'text/html',body:''}); } return r.continue(); });
await A.evaluate(()=>{ S.books.customers.push({id:'MINE1',code:'CUS902',name:'My Customer'}); dirty(); });
for(let i=0;i<40&&!hit;i++) await A.waitForTimeout(250);
await A.waitForTimeout(1200);
ok(hit===1,'the first save was answered with an empty 409');
const quick=await A.evaluate(async()=>{ const g=await api('GET','companies/'+CO.id); return g.data.books.customers.some(x=>x.id==='MINE1'); });
ok(quick,'saved within about a second, without waiting for a later retry');
await A.waitForTimeout(6000);
ok(await A.locator('#savefail').count()===0,'no red bar');
const r=await A.evaluate(async()=>{ const g=await api('GET','companies/'+CO.id); const ids=g.data.books.customers.map(x=>x.id); return {col:ids.includes('COL1'),mine:ids.includes('MINE1'),local:S.books.customers.some(x=>x.id==='COL1')}; });
ok(r.col&&r.mine,'both the colleague\'s customer and mine are on the server '+JSON.stringify(r));
ok(r.local,'this screen shows the colleague\'s customer too');
ok(!errs.length,'no page errors '+errs.join('|')); await b.close(); console.log(fails?'FAILED '+fails:'ALL PASSED'); process.exit(fails?1:0); })();
