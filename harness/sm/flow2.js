const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
  h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
  fs.writeFileSync('app.html','<!doctype html><meta charset=utf-8>'+h);
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:950}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n')[1]));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  const go=async h=>{ await p.evaluate(h=>location.hash=h,h); await p.waitForTimeout(400); };
  await go('tb'); await p.screenshot({path:'tb.png'});
  // new Zambian company through the wizard
  await p.evaluate(()=>ACTS['co-new']()); await p.waitForTimeout(400); await p.screenshot({path:'wz1.png'});
  await p.evaluate(()=>{ Object.assign(WZ,{name:'Copperbelt Traders Ltd',country:'ZM',currencyName:'Zambian Kwacha',symbol:'K',vatNo:'1002003004'}); });
  await p.evaluate(()=>ACTS['wz-create']()); await p.waitForTimeout(1200);
  console.log('co', await p.evaluate(()=>[S.company.name,S.books.country,S.books.startDate,S.books.taxCodes.map(t=>t.code+t.rate).join(','),S.accounts.length, location.hash]));
  await p.screenshot({path:'zm_dash.png'});
  // add employee
  await go('employees.new');
  await p.fill('[data-ef="first"]','Mwila'); await p.fill('[data-ef="last"]','Banda'); await p.fill('[data-ef="basic"]','12000'); await p.fill('[data-ef="taxNo"]','1000200030');
  await p.click('text=Save employee'); await p.waitForTimeout(500);
  console.log('emp', await p.evaluate(()=>JSON.stringify(bkPayCalc(S.books.payroll.tables,S.books.employees[0],{},'2026-10'))));
  await go('payrun'); await p.click('text=New pay run >> nth=0'); await p.waitForTimeout(500); await p.screenshot({path:'zm_payrun.png'});
  // bank account and opening balances
  await p.evaluate(()=>{ S.books.banks.push({id:'B1',name:'Zanaco Current',acc:S.accounts.find(a=>/BS-BB1|bank/i.test(a.acc+a.desc)).acc,type:'bank'}); dirty(); });
  await go('opening'); await p.click('text=+ Add customer balance'); await p.waitForTimeout(300); await p.screenshot({path:'zm_open.png'});
  // companies page with both companies
  await go('companies'); await p.waitForTimeout(600); await p.screenshot({path:'companies.png'});
  console.log('list', await p.evaluate(async()=>(await coList()).map(c=>c.name+(c.current?'*':'')).join(' | ')));
  // reload persists
  await p.reload(); await p.waitForTimeout(2000); console.log('after reload', await p.evaluate(()=>S.company.name+' emps '+S.books.employees.length));
  // switch back to sample
  await p.evaluate(async()=>{ const l=await coList(); await coOpen(l.find(c=>/Juices/.test(c.name)).key); }); await p.waitForTimeout(800); console.log('now', await p.evaluate(()=>S.company.name));
  console.log(errs.join('\n')); await b.close(); })();
