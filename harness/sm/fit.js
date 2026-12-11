const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:300}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(1500);
 for(const w of [1920,1600,1440,1366,1280,1100]){ await p.setViewportSize({width:w,height:300}); await p.waitForTimeout(300); const r=await p.evaluate(()=>{ const m=document.querySelector('.topbar .menu'); return document.querySelector('.topbar').className+' over:'+([...m.children].reduce((a,k)=>a+k.getBoundingClientRect().width,0)-m.clientWidth); }); console.log(w,r); await p.screenshot({path:'fit'+w+'.png',clip:{x:0,y:0,width:w,height:62}}); }
 console.log(errs.join('\n')); await b.close(); })();
