const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); w.on('requestfailed',r=>errs.push('FAIL '+r.url().slice(0,100)));
 await w.waitForTimeout(3000);
 console.log('title',await w.evaluate(()=>document.title),'| window',await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].getTitle()));
 console.log('company',await w.evaluate(()=>S.company.name+' | '+CO_PATH));
 console.log('companies',await w.evaluate(async()=>(await coList()).map(c=>c.name+' ['+c.file+']').join(' | ')));
 console.log('dl button on desktop?',await w.evaluate(()=>!!document.querySelector('.dl-btn')),'banner?',await w.evaluate(()=>{location.hash='dash'; return !!document.querySelector('.dl-banner');}));
 const pages=await w.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o.concat(['download','archive']); });
 for(const pg of pages){ await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(200); const bad=await w.evaluate(()=>{ const e=document.querySelector('#main .issue.err'); return e&&/could not/.test(e.textContent)?e.textContent:''; }); if(bad) console.log('DRAW',pg,bad); }
 await w.evaluate(()=>location.hash='afs'); await w.waitForTimeout(800); console.log('afs tools',await w.evaluate(()=>[...document.querySelectorAll('.pagehead .tools .btn')].map(b=>b.textContent).join(' | ')));
 await w.evaluate(()=>location.hash='dash'); await w.waitForTimeout(800); await w.screenshot({path:'/tmp/claude-0/e_dash.png'});
 await w.evaluate(()=>{ S.books.customers[0].name='Migrated OK'; dirty(); }); await w.waitForTimeout(1200);
 console.log(errs.join('\n')||'no errors'); await app.close();
 console.log('new dir', fs.readdirSync(process.env.HOME).filter(f=>/BizManager|ClosingPack/.test(f)), fs.existsSync(process.env.HOME+'/.config/BizManager/settings.json')?fs.readFileSync(process.env.HOME+'/.config/BizManager/settings.json','utf8').slice(0,300):'');
})();
