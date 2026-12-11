const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); for(const [w,n] of [[1400,'lp-wide'],[390,'lp-phone']]){ const p=await b.newPage({viewport:{width:w,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8770/#landing'); await p.waitForTimeout(1500);
 for(const s of ['features','entities','countries']){ const el=p.locator('#sec-'+s); await el.screenshot({path:'/tmp/claude-0/bill/'+n+'-'+s+'.png'}); }
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth); console.log(n,'overflow',ov,'errs',errs.join('|'));
 if(n==='lp-wide'){ await p.goto('http://localhost:8770/#pricing'); await p.waitForTimeout(1000); await p.locator('.plan-all').screenshot({path:'/tmp/claude-0/bill/pr-all.png'}); } }
 await b.close(); })();
