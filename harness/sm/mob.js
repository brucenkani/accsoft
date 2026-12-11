const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  for(const h of ['payrun.'+'x','employees.E1']){ }
  const pr=await p.evaluate(()=>S.books.docs.payrun[0].id);
  for(const [h,n] of [['dash','m_dash'],['payrun.'+pr,'m_pr'],['reports.pl','m_pl']]){ await p.evaluate(h=>location.hash=h,h); await p.waitForTimeout(600); const w=await p.evaluate(()=>document.documentElement.scrollWidth); console.log(h,w); await p.screenshot({path:n+'.png'}); }
  await b.close(); })();
