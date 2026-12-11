const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); await w.waitForTimeout(2500);
 await w.setViewportSize({width:1400,height:900}).catch(()=>{});
 await w.evaluate(()=>location.hash='reports.integrity'); await w.waitForTimeout(1500); console.log(await w.evaluate(()=>location.hash+' '+typeof REPORTS.integrity));
 console.log(await w.evaluate(()=>document.querySelector('#main .sub').textContent+' | rows '+document.querySelectorAll('#main table.rpt tbody tr').length+' | bad '+document.querySelectorAll('#main tr.bad').length));
 await w.screenshot({path:'/tmp/claude-0/integ.png'});
 await w.evaluate(()=>location.hash='checks'); await w.waitForTimeout(600);
 console.log('checks page:', await w.evaluate(()=>(document.querySelector('#main')||{}).innerText.slice(0,400)));
 console.log(errs.join('|')||'no errors'); await app.close(); })();
