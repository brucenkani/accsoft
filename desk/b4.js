const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
 await w.waitForTimeout(2500);
 await w.evaluate(()=>location.hash='online'); await w.waitForTimeout(1200); await w.screenshot({path:'/tmp/claude-0/cl/d1-online.png'});
 await w.click('.ol-adv summary'); await w.fill('#ol-f input[name=server]','http://localhost:8770'); await w.fill('#ol-f input[name=email]','bob@firm.test'); await w.fill('#ol-f input[name=password]','another good password'); await w.click('#ol-f button[type=submit]'); await w.waitForTimeout(2000);
 await w.screenshot({path:'/tmp/claude-0/cl/d2-signedin.png'});
 const n=await w.evaluate(()=>document.querySelectorAll('[data-act="ol-open"]').length); console.log('online companies listed',n);
 await w.click('tr:has-text("Example Juices") [data-act="ol-open"]'); await w.waitForTimeout(3000);
 console.log('opened locally',await w.evaluate(()=>S.company.name+' | '+CO_PATH+' | linked '+(S.cloud&&S.cloud.role)));
 await w.evaluate(()=>{ S.books.customers.push({id:'DESK1',code:'CUS777',name:'Added On Desktop'}); dirty(); }); await w.waitForTimeout(800);
 // someone changes online at the same time (Alice via API)
 const alice=await (async()=>{ const r=await fetch('http://localhost:8770/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-AFS':'1'},body:JSON.stringify({email:'alice@biz.test',password:'correct horse battery',client:'desktop'})}); return (await r.json()).token; })();
 const H={'Content-Type':'application/json','X-AFS':'1',Authorization:'Bearer '+alice}; const cid=await w.evaluate(()=>S.cloud.id);
 let g=await (await fetch('http://localhost:8770/api/companies/'+cid,{headers:H})).json(); g.data.books.suppliers.push({id:'WEB1',code:'SUP777',name:'Added Online'});
 let pr=await fetch('http://localhost:8770/api/companies/'+cid,{method:'PUT',headers:H,body:JSON.stringify({data:g.data,baseVersion:g.version})}); console.log('alice online save',pr.status);
 await w.evaluate(()=>location.hash='online'); await w.waitForTimeout(1200); await w.click('[data-act="ol-sync"]'); await w.waitForTimeout(3000);
 console.log('local after sync', await w.evaluate(()=>[S.books.customers.some(c=>c.id==='DESK1'),S.books.suppliers.some(c=>c.id==='WEB1'),S.cloud.version]));
 g=await (await fetch('http://localhost:8770/api/companies/'+cid,{headers:H})).json(); console.log('server after sync',g.version,g.data.books.customers.some(c=>c.id==='DESK1'),g.data.books.suppliers.some(c=>c.id==='WEB1'));
 await w.screenshot({path:'/tmp/claude-0/cl/d3-linked.png'});
 // upload another local company
 await w.evaluate(async()=>{ const l=await coList(); await coOpen(l.find(c=>!/\(2\)/.test(c.name)&&c.key!==CO_PATH).key); }); await w.waitForTimeout(1500);
 await w.evaluate(()=>location.hash='online'); await w.waitForTimeout(1200); await w.click('[data-act="ol-upload"]'); await w.waitForTimeout(2000);
 console.log('uploaded', await w.evaluate(()=>S.cloud&&S.cloud.id));
 await w.click('.co-mg[data-g="co"] .co-btn'); await w.waitForTimeout(300); await w.screenshot({path:'/tmp/claude-0/cl/d4-menu.png'});
 console.log(errs.join('\n')||'no errors'); await app.close(); })();
