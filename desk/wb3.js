const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ let b; for(let i=0;i<60;i++){ try{ b=await pw.chromium.connectOverCDP('http://127.0.0.1:9333'); break; }catch(e){ await new Promise(r=>setTimeout(r,1500)); } }
 const ctx=b.contexts()[0]; let w; for(let i=0;!w&&i<30;i++){ await new Promise(r=>setTimeout(r,1000)); w=ctx.pages().find(p=>p.url().startsWith('file:')); } const errs=[]; w.on('pageerror',e=>errs.push(e.message)); await w.waitForTimeout(4000);
 console.log('version', await w.evaluate(()=>AFS.version), '| company', await w.evaluate(()=>S.company.name));
 await w.evaluate(()=>location.hash='online'); await w.waitForTimeout(1500); console.log('online page', await w.evaluate(()=>document.querySelector('#main h1').textContent+' | '+!!document.querySelector('#ol-f')));
 console.log('cloud info', JSON.stringify(await w.evaluate(()=>window.desktop.cloudInfo())));
 console.log(errs.join('|')||'no errors'); await b.close(); })();
