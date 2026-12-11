const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const U='http://localhost:8770/';
const mails=()=>fs.readFileSync('/tmp/claude-0/afs-mail.log','utf8').trim().split('\n').map(JSON.parse);
const vlinkFor=e=>mails().filter(m=>m.to===e&&/#verify\//.test(m.url)).pop().url;
let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const c=await b.newContext({viewport:{width:1400,height:900}}); const A=await c.newPage(); const errs=[]; A.on('pageerror',e=>errs.push(e.message));
await A.goto(U); await A.waitForTimeout(1200); await A.evaluate(()=>{ location.hash='signup'; }); await A.waitForTimeout(300);
await A.fill('input[name=name]','Sam Saver'); await A.fill('input[name=email]','sam@biz.test'); await A.fill('input[name=password]','correct horse battery'); await A.check('input[name=terms]'); await A.click('button[type=submit]'); await A.waitForTimeout(1500);
await A.goto(vlinkFor('sam@biz.test')); await A.waitForTimeout(1500); await A.goto(U+'#companies'); await A.waitForTimeout(1200);
await A.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; }); await A.waitForTimeout(2500);
// block saves with a host-style 413 HTML page
await A.route('**/api/companies/**',r=>{ if(r.request().method()==='PUT'||/savepart/.test(r.request().url())) return r.fulfill({status:413,contentType:'text/html',body:'<html>Request Entity Too Large</html>'}); return r.continue(); });
await A.evaluate(()=>{ S.books.customers.push({id:'CX1',code:'CUS777',name:'Unsaved Customer'}); dirty(); });
await A.waitForTimeout(9000);
ok(await A.locator('#savefail').count()===1,'red bar shown when the save is refused');
const txt=await A.locator('#savefail').innerText(); ok(/not saved yet/i.test(txt)&&/too large/i.test(txt),'bar says why: '+txt.slice(0,110).replace(/\n/g,' '));
ok(await A.locator('#savefail [data-act="sf-retry"]').count()===1&&await A.locator('#savefail [data-act="co-export"]').count()===1,'has Try again and Download backup buttons');
const act=await A.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id+'/activity'); return (r.activity||r.items||r).filter(x=>x.action==='save.failed').map(x=>x.detail); });
ok(act.length===1&&/HTTP 413/.test(act[0]),'failure reported to the server: '+JSON.stringify(act));
// let it through
await A.unroute('**/api/companies/**'); await A.click('#savefail [data-act="sf-retry"]'); await A.waitForTimeout(3000);
ok(await A.locator('#savefail').count()===0,'bar clears after the save succeeds');
const saved=await A.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id); return r.data.books.customers.some(x=>x.id==='CX1'); }); ok(saved,'the change reached the server');
ok(!errs.length,'no page errors '+errs.join('|')); await b.close(); console.log(fails?'FAILED '+fails:'ALL PASSED'); process.exit(fails?1:0); })();
