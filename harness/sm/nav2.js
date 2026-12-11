const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:700},colorScheme:'dark'}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  await p.hover('.mg[data-g="bank"] > .mi'); await p.waitForTimeout(400); await p.screenshot({path:'n_dark.png'});
  await p.evaluate(()=>{ S.books.enabled=false; renderShell(); location.hash='home'; route(); }); await p.waitForTimeout(400);
  console.log(await p.evaluate(()=>[...document.querySelectorAll('.menu > .mi, .menu > .mg > .mi')].map(x=>x.textContent.trim()).join(' | ')));
  await p.click('.mg[data-g="rep"] > .mi'); await p.waitForTimeout(300); await p.screenshot({path:'n_tb.png'});
  console.log(errs.join('\n')); await b.close(); })();
