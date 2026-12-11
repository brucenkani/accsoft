const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500); await p.evaluate(async()=>{ await coCreate(sampleBooksState()); }); await p.waitForTimeout(1500);
  for(const h of ['ifrs','fx','revenue15','blloans','bio','lessor','iprops','decom','grants','bcap','sbp','assocs','ias8','discops','hyper','group','fa.new','leases.new','afs','dash']){ await p.evaluate(x=>location.hash=x,h); await p.waitForTimeout(700); const bad=await p.evaluate(()=>{ const e=document.querySelector('#main .issue.err'); return e&&/could not/.test(e.textContent)?e.textContent:''; }); if(bad) errs.push(h+': '+bad); }
  console.log(errs.length?'ERRORS '+errs.join(' | '):'web pages ok'); await b.close(); })();
