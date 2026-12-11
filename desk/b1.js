const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); w.on('requestfailed',r=>console.log('FAIL',r.url().slice(0,120),'on',cur));
let cur=''; await w.waitForTimeout(2500); await w.evaluate(async()=>{ const l=await coList(); await coOpen(l.find(c=>/Juices/.test(c.name)).key); });
const pages=await w.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o; });
for(const pg of pages){ cur=pg; await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(300); } await app.close(); })();
