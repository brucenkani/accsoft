/* Home pages: the signed-in web home, and the Windows program's Welcome page (chooser on first run only). */
const pw=require('playwright'); const {execFileSync}=require('child_process'); const fs=require('fs'), os=require('os'), path=require('path');
const sql=q=>execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec(stream_get_contents(STDIN));`],{input:q});
let fails=0; const ok=(c,m)=>{ if(!c){ fails++; console.log('FAIL',m); } else console.log('ok',m); };
(async()=>{ const U='http://localhost:8770/', A=U+'api/'; const em='home'+Date.now().toString(36)+'@biz.test'; const errs=[];
 const r=await fetch(A+'auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-AFS':'1'},body:JSON.stringify({name:'Mwila Banda',email:em,password:'correct horse battery'})}); sql(`UPDATE users SET email_verified_at=1 WHERE email='${em}'`);
 const ck=/afs_sess=([^;]*)/.exec(r.headers.get('set-cookie'))[1]; const H={'Content-Type':'application/json','X-AFS':'1',Cookie:'afs_sess='+ck};
 const b=await pw.chromium.launch(); const c=await b.newContext({viewport:{width:1440,height:900}}); await c.addCookies([{name:'afs_sess',value:ck,url:U}]); const p=await c.newPage(); p.on('pageerror',e=>errs.push('web: '+e.message));
 const load=async()=>{ await p.goto(U); await p.reload(); await p.waitForFunction(()=>typeof ME!=='undefined'&&!!ME,{timeout:25000}); await p.waitForSelector('.home.web',{timeout:15000}); await p.waitForTimeout(800); };
 const T=()=>p.evaluate(()=>document.querySelector('#main').innerText);
 /* web, no company yet */
 await load(); let t=await T();
 ok(/Good (morning|afternoon|evening), Mwila/.test(t),'web: greets by first name');
 ok(!(await p.$('.home.web .hm-go')),'web: no carry-on card before a company exists');
 ok(await p.evaluate(()=>!/\b(We|Our)\b/.test(document.querySelector('.home').innerText)),'web: no first person');
 /* web, with companies */
 const sample=JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json','utf8'));
 for(const n of ['Lakeside Cafes Limited']){ /* the trial plan allows one company online */ const d=JSON.parse(JSON.stringify(sample)); d.company.name=n; delete d.isSample; await fetch(A+'companies',{method:'POST',headers:H,body:JSON.stringify({data:d})}); }
 await load(); t=await T();
 ok(/Carry on where you left off/.test(t)&&(await p.$$('.home.web .hm-go')).length===1,'web: one carry-on card');
 ok((await p.$$('.cocard.cloud')).length===1,'web: the full company list is still below');
 ok((await p.$$('.home.web .hm-tile')).length>=3,'web: tiles for the next step');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'web: no sideways scroll');
 /* opening the second company makes it the one to carry on with */
 await p.evaluate(()=>{ const el=[...document.querySelectorAll('.cocard.cloud')].find(x=>/Lakeside/.test(x.innerText)); el.click(); }); await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.company&&/Lakeside/.test(S.company.name),{timeout:20000});
 await load(); ok(/Lakeside Cafes Limited/.test(await p.evaluate(()=>document.querySelector('.home.web .hm-go').innerText)),'web: carry-on card shows the company last opened');
 await p.click('.home.web .hm-go [data-act="co-open"]'); await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.company&&/Lakeside/.test(S.company.name)&&!/companies/.test(location.hash),{timeout:20000}); ok(true,'web: Open goes into the company');
 /* phone */
 await p.setViewportSize({width:390,height:800}); await load(); ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'phone: home fits the screen'); ok(await p.evaluate(()=>{ const b=document.querySelector('.home.web .hm-go [data-act="co-open"]').getBoundingClientRect(); return b.width>0&&b.right<=innerWidth; }),'phone: Open button on screen');
 await b.close();
 /* Windows program */
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'bfhome-'));
 const app=await pw._electron.launch({executablePath:'/home/claude/desk/elin/electron',args:['--no-sandbox','--user-data-dir='+home,'/home/claude/desk/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1',AFS_TEST_NOAUTH:'1',HOME:home,XDG_CONFIG_HOME:home})});
 const w=await app.firstWindow(); w.on('pageerror',e=>errs.push('desktop: '+e.message)); await w.setViewportSize({width:1440,height:900}); await w.waitForTimeout(2500);
 const go=async()=>{ await w.evaluate(()=>{ location.hash='welcome'; route(); }); await w.waitForTimeout(900); return w.evaluate(()=>document.querySelector('#main').innerText); };
 await w.evaluate(()=>{ try{ localStorage.removeItem('bf_kind'); }catch(e){} LICD=Object.assign({},LICD,{ok:false,signedIn:false,user:null}); });
 t=await go(); ok((await w.$$('.wl-path')).length>=2&&!(await w.$('.home')),'desktop: first run still shows the two ways to start');
 await w.evaluate(()=>{ LICD=Object.assign({},LICD,{ok:false,signedIn:true,state:'expired',reason:'Your free trial or yearly plan has ended.',user:{name:'Mwila Banda'}}); });
 t=await go(); ok(!(await w.$('.wl-path'))&&!!(await w.$('.home')),'desktop: signed-in user is not asked business or accountant again');
 ok(/Good (morning|afternoon|evening), Mwila/.test(t),'desktop: greets by first name'); ok(/plan has ended/.test(t)&&!!(await w.$('.hm-note.warn')),'desktop: plan note shown once, with a way to renew'); ok(/Create a company/.test(t),'desktop: with no company, says how to start');
 const dir=path.join(home,'BizFin Companies'); fs.mkdirSync(dir,{recursive:true}); ['Kabwe Hardware Limited','Lakeside Cafes Limited','Example Farms Limited'].forEach((n,i)=>{ const d=JSON.parse(JSON.stringify(sample)); d.company.name=n; delete d.isSample; const f=path.join(dir,n+'.bizfin'); fs.writeFileSync(f,JSON.stringify(d)); const x=new Date(Date.now()-i*86400000); fs.utimesSync(f,x,x); });
 await w.evaluate(()=>{ try{ localStorage.removeItem('bf_kind'); }catch(e){} LICD=Object.assign({},LICD,{ok:true,signedIn:false,state:'active',reason:'',user:null}); });
 t=await go(); ok(!(await w.$('.wl-path')),'desktop: a computer with companies skips the chooser even when signed out');
 ok(/Carry on where you left off/.test(t)&&/Kabwe Hardware Limited/.test(await w.evaluate(()=>document.querySelector('.hm-go:not(.prac)').innerText)),'desktop: carry-on card shows the company saved last'); ok((await w.$$('.hm-co')).length===2,'desktop: the other companies are one click away');
 ok(/Set up a practice/.test(t),'desktop: switching to a practice is a quiet link');
 await w.click('.hm-co'); await w.waitForFunction(()=>typeof S!=='undefined'&&S&&S.company&&/Lakeside/.test(S.company.name),{timeout:20000}); ok(true,'desktop: a company card opens the company');
 await w.evaluate(async()=>{ await saveNow(); if(window.desktop.closeCompany) await window.desktop.closeCompany(); });
 t=await go(); ok(/Lakeside Cafes Limited/.test(await w.evaluate(()=>{ const e=document.querySelector('.hm-go:not(.prac)'); return e?e.innerText:document.querySelector('#main').innerText; })),'desktop: carry-on card follows the company last opened');
 await w.evaluate(()=>{ const _p=pmdRead; pmdRead=async function(){ try{ await _p.apply(this,arguments); }catch(e){} PMD=Object.assign({},PMD||{},{file:{firm:{name:'Mwale & Associates'},clients:[1,2,3]}}); return PMD; }; });
 t=await go(); ok(!!(await w.$('.hm-go.prac'))&&/Mwale & Associates/.test(t)&&!/Set up a practice/.test(t),'desktop: a practice comes first and the set-up link goes');
 ok(await w.evaluate(()=>!/\b(We|Our)\b/.test(document.querySelector('.home').innerText)),'desktop: no first person');
 await app.close();
 ok(!errs.length,'no page errors '+JSON.stringify(errs.slice(0,3)));
 console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.log('CRASH',e.message); process.exit(1); });
