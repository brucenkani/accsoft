const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
 const r=await p.evaluate(()=>bkStandardAccounts('ZA').map(a=>{ const c=DEFAULT_CLASSES.find(x=>x.code===a.cls)||{}; return a.acc+'|'+a.desc+'|'+c.role+'|'+c.code; }));
 console.log(r.join('\n')); await b.close(); })();
