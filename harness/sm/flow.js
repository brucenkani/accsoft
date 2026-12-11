const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:950}});
  const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n')[1]));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  const shot=async(n)=>{ await p.waitForTimeout(300); await p.screenshot({path:n+'.png'}); };
  const go=async h=>{ await p.evaluate(h=>location.hash=h,h); await p.waitForTimeout(400); };
  // balance sheet check
  await go('reports.bs'); console.log(await p.evaluate(()=>[...document.querySelectorAll('tr.grand')].map(r=>r.textContent).join(' | ')));
  await go('reports.pl'); console.log(await p.evaluate(()=>[...document.querySelectorAll('tr.grand')].map(r=>r.textContent).join(' | ')));
  await shot('pl');
  await go('employees.E1'); await shot('emp');
  await go('payrun'); await p.click('text=New pay run'); await p.waitForTimeout(500); await shot('payrun_new');
  const inp=await p.$('[data-pr="0.overtime"]'); await inp.fill('2500'); await p.waitForTimeout(1200);
  console.log('net0', await p.evaluate(()=>document.querySelector('[data-prc="0.net"]').textContent));
  await p.click('text=Finalise and post'); await p.waitForTimeout(500); await shot('payrun_final');
  await p.click('text=Record salary payment'); await p.waitForTimeout(300); await p.click('#modal >> text=Record payment'); await p.waitForTimeout(400);
  await p.click('text=Payslip >> nth=0'); await p.waitForTimeout(600); await shot('payslip'); await p.click('#modal >> text=Close');
  await go('payset'); await shot('payset');
  await go('opening'); await shot('opening');
  await go('vat'); await shot('vat');
  await go('reports'); await shot('reports');
  await go('accounts'); await shot('accounts');
  await go('inv.inv18'); await p.waitForTimeout(300); await p.click('text=PDF >> nth=0').catch(e=>console.log('nopdf',e.message.slice(0,80))); await p.waitForTimeout(700); await shot('invpdf');
  await p.evaluate(()=>closeModal());
  await go('customers.C2'); await p.click('text=Statement PDF'); await p.waitForTimeout(600); await shot('stmt'); await p.evaluate(()=>closeModal());
  const iss=await p.evaluate(()=>bkLedger(S).issues.filter(i=>i.lvl==='err').length+' ledger errs; model issues '+model().issues.filter(i=>i.lvl==='err').map(i=>i.msg).join(';'));
  console.log(iss);
  console.log(errs.join('\n')); await b.close(); })();
