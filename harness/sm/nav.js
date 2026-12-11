const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
  h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
  fs.writeFileSync('app.html','<!doctype html><meta charset=utf-8>'+h);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:900}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  await p.evaluate(()=>location.hash='inv'); await p.waitForTimeout(500);
  await p.hover('.mg[data-g="sales"] > .mi'); await p.waitForTimeout(400); await p.screenshot({path:'n_sales.png'});
  await p.hover('.mg[data-g="rep"] > .mi'); await p.waitForTimeout(400); await p.screenshot({path:'n_rep.png'});
  await p.mouse.move(700,700); await p.waitForTimeout(400);
  await p.click('.co-btn'); await p.waitForTimeout(300); await p.screenshot({path:'n_co.png'});
  await p.keyboard.press('Escape');
  // click navigation
  await p.click('.mg[data-g="pay"] > .mi'); await p.waitForTimeout(200); await p.click('.mg[data-g="pay"] .dd-i[data-p="payrun"]'); await p.waitForTimeout(500);
  console.log('hash', await p.evaluate(()=>location.hash+' open:'+document.querySelectorAll('.mg.open').length+' cur:'+[...document.querySelectorAll('.mg.cur')].map(g=>g.dataset.g)));
  await p.setViewportSize({width:1280,height:800}); await p.waitForTimeout(300); await p.screenshot({path:'n_1200.png',clip:{x:0,y:0,width:1280,height:120}});
  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300); await p.click('.burger'); await p.waitForTimeout(300); await p.click('.mg[data-g="sales"] > .mi'); await p.waitForTimeout(300); await p.screenshot({path:'n_mob.png'});
  console.log(errs.join('\n')); await b.close(); })();
