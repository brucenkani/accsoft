const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
  h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
  fs.writeFileSync('app.html','<!doctype html><meta charset=utf-8>'+h);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:900}});
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  const list=process.argv.slice(2);
  const pages=list.length?list:await p.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o.concat(['customers.C2','items.I1','banks.B1','employees.E1','reports']); });
  for(const pg of pages){ await p.evaluate(h=>location.hash=h,pg); await p.waitForTimeout(700); await p.screenshot({path:'all/'+pg.replace(/\./g,'_')+'.png',fullPage:true}); }
  await b.close(); })();
