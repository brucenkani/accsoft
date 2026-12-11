const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1360,height:860},deviceScaleFactor:1});
 await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
 await p.evaluate(()=>{ try{ sessionStorage.setItem('afs.dlhide','1'); }catch(e){} DL_HIDE=true; S.isSample=false; location.hash='ma-dash'; }); await p.waitForTimeout(400); await p.evaluate(()=>location.hash='dash'); await p.waitForTimeout(1200);
 await p.screenshot({path:'/tmp/claude-0/hero.png',clip:{x:0,y:0,width:1360,height:860}}); await b.close(); })();
