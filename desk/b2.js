const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
await w.setViewportSize({width:1440,height:900}).catch(()=>{}); await w.waitForTimeout(2500);
await w.hover('.mg[data-g="rep"] > .mi'); await w.waitForTimeout(400); await w.screenshot({path:'/tmp/claude-0/e_rep.png'});
await w.click('.dd-i[data-p="archive"]'); await w.waitForTimeout(800); console.log(await w.evaluate(()=>location.hash+' '+document.querySelector('#main h1').textContent));
await w.click('.co-btn'); await w.waitForTimeout(300); console.log(await w.evaluate(()=>[...document.querySelectorAll('.co-mg .dd b')].map(b=>b.textContent).join(' | ')));
console.log('errors', errs.join('|')||'none'); await app.close(); })();
