const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}});
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]','Rel'); await p.fill('input[name=email]','s120@x.test'); await p.fill('input[name=password]','simulator pass 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async()=>{ const s=sampleState(); await coCreate(s); }); await p.waitForTimeout(1800);
  await p.evaluate(()=>{ const B=S.books; const d=B.docs.inv.find(x=>x.status!=='draft'&&x.status!=='void'); for(let i=0;i<3;i++){ const n=JSON.parse(JSON.stringify(d)); n.id=bkNewId('inv'); n.no='OVD-'+i; n.cust=B.customers[i].id; n.date=addDays(todayISO(),-60-i*20); n.due=addDays(todayISO(),-30-i*20); delete n.fiscal; n.nofiscal=true; B.docs.inv.push(n); } B.customers[0].collect={last:todayISO(),n:2,promise:{date:addDays(todayISO(),5),amount:5000,note:'Spoke to accounts'}}; dirty(); MC='2026-03'; });
  for(const [h,f] of [['close','close'],['collect','collect'],['reports.changes','changes'],['reports.cash13','cash']]){ await p.evaluate(h=>go(h),h); await p.waitForTimeout(600); await p.screenshot({path:'/tmp/claude-0/out/s-'+f+'.png'}); }
  await b.close(); })();
