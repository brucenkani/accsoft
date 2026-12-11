const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1100,height:1500}});
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]','Rel'); await p.fill('input[name=email]','s130@x.test'); await p.fill('input[name=password]','simulator pass 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async()=>{ const s=sampleState(); await coCreate(s); }); await p.waitForTimeout(1800);
  const html=await p.evaluate(()=>{ const B=S.books; const e=B.employees[0]; Object.assign(e,{dept:'Admin',costCentre:'LUSAKA',grade:'M2',nhimaNo:'NH-20311',napsaNo:'143232224',payMethod:'Transfer',gratuityPct:25,gratBasis:'pct'}); B.staffLoans=[{id:'SL1',emp:e.id,name:'Staff loan',amount:12000,instalment:1000,date:'2026-06-01',from:'2026-07',acc:'BS-0915',adj:[]}]; const d=docsOf('payrun').filter(x=>x.status!=='draft').slice(-1)[0]; d.status='draft'; runCalc(d); d.status='final'; dirty(); return pdocFull(bkPayslipHTML(d,[d.lines.findIndex(l=>l.emp===e.id)]),true); });
  const q=await b.newPage({viewport:{width:900,height:1250}}); await q.setContent(html); await q.waitForTimeout(500); await q.screenshot({path:'/tmp/claude-0/out/s-slip.png'});
  await b.close(); })();
