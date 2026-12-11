const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); await w.waitForTimeout(2500);
 const pages=await w.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o.concat(['download','archive','server','team','inv.new','employees.E1','reports.pl']); });
 let bad=0; for(const pg of pages){ await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(250); const t=await w.evaluate(()=>{ const e=document.querySelector('#main .issue.err'); return e&&/could not/.test(e.textContent)?e.textContent:''; }); if(t){ bad++; console.log('DRAW',pg,t); } }
 console.log('pages',pages.length,'bad',bad, errs.join('|')||'no errors'); await app.close(); })();
