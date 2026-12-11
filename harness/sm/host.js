const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('requestfailed',r=>errs.push('FAIL '+r.url()));
 await p.goto('http://localhost:8766/'); await p.waitForTimeout(2500);
 console.log('title',await p.title(),'| brand',await p.textContent('.topbar .mark'),'| fonts',await p.evaluate(async()=>{await document.fonts.ready; return [...document.fonts].filter(f=>f.status==='loaded').length;}));
 const pages=await p.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o.concat(['download']); });
 for(const pg of pages){ await p.evaluate(h=>location.hash=h,pg); await p.waitForTimeout(200); const bad=await p.evaluate(()=>{ const e=document.querySelector('#main .issue.err'); return e&&/could not/.test(e.textContent)?e.textContent:''; }); if(bad) console.log('DRAW',pg,bad); }
 // Excel export via browser download
 await p.evaluate(()=>location.hash='afs'); await p.waitForTimeout(800);
 const [d1]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="xl-export"]')]); console.log('download 1',d1.suggestedFilename());
 await p.evaluate(()=>location.hash='reports.pl'); await p.waitForTimeout(500); await p.click('[data-act="rp-pdf"]'); await p.waitForTimeout(500);
 const [d2]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#modal >> text=Save PDF')]); console.log('download 2',d2.suggestedFilename());
 await p.evaluate(()=>closeModal());
 await p.evaluate(()=>location.hash='inv.inv18'); await p.waitForTimeout(500); await p.click('text=Download PDF'); await p.waitForTimeout(700);
 const [d3]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#modal >> text=Save PDF')]); console.log('download 3',d3.suggestedFilename()); await d3.saveAs('/tmp/claude-0/host_inv.pdf');
 await p.evaluate(()=>closeModal());
 const [d4]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>ACTS['co-export']())]); console.log('download 4',d4.suggestedFilename());
 await p.evaluate(()=>{ S.company.name='Persist Co'; dirty(); }); await p.waitForTimeout(1200); await p.reload(); await p.waitForTimeout(2000); console.log('after reload',await p.evaluate(()=>S.company.name));
 await p.evaluate(()=>location.hash='download'); await p.waitForTimeout(400); console.log('dl href', await p.getAttribute('.dl-cta a','href'));
 console.log(errs.join('\n')||'no errors'); await b.close(); })();
