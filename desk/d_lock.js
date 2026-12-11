// Desktop: company files on a shared folder. The second person to open a company gets it read only; a lock left behind is taken over.
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'), path=require('path'), os=require('os');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{
  const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1'})}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
  await w.waitForTimeout(2500);
  await w.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; await saveNow(); }); await w.waitForTimeout(1200);
  const p=await w.evaluate(()=>CO_PATH); const lf=p+'.lock';
  let st=await w.evaluate(()=>window.desktop.lockState()); const mine=JSON.parse(fs.readFileSync(lf,'utf8'));
  ok(fs.existsSync(lf)&&!st.ro&&st.path===p&&mine.host===os.hostname(),'opening a company puts a lock next to its file');
  ok(await w.evaluate(()=>licEditable()),'the person who opened it can change it');
  // someone else on the network has it open
  fs.writeFileSync(lf,JSON.stringify({user:'thandi',host:'ACCOUNTS-2',id:'other',since:Math.floor(Date.now()/1000)-600,beat:Math.floor(Date.now()/1000)}));
  st=await w.evaluate(()=>window.desktop.relock()); await w.waitForTimeout(400);
  ok(st.ro&&st.by.user==='thandi'&&st.by.host==='ACCOUNTS-2','opened while someone else has it: read only, with their name and computer');
  await w.evaluate(async()=>{ DESK_LOCK=await window.desktop.lockState(); applyLicence(); }); await w.waitForTimeout(300);
  const bar=await w.textContent('.lic-bar').catch(()=>''); ok(/Read only\. thandi on ACCOUNTS-2 has this company open/.test(bar)&&!(await w.evaluate(()=>licEditable())),'read-only bar, and nothing can be changed');
  const before=fs.readFileSync(p,'utf8'); const saved=await w.evaluate(p=>window.desktop.saveCompany(p,'{"x":1}'),p); ok(saved===false&&fs.readFileSync(p,'utf8')===before,'a read-only copy never writes over the file');
  await w.screenshot({path:'/tmp/claude-0/bill/k1-readonly.png'});
  // they still have it
  st=await w.evaluate(()=>window.desktop.relock()); ok(st.ro,'Try again while they still have it: still read only');
  // their computer crashed: no heartbeat for more than two minutes
  fs.writeFileSync(lf,JSON.stringify({user:'thandi',host:'ACCOUNTS-2',id:'other',since:1,beat:Math.floor(Date.now()/1000)-600}));
  st=await w.evaluate(()=>window.desktop.relock()); ok(!st.ro&&JSON.parse(fs.readFileSync(lf,'utf8')).host===os.hostname(),'a lock left behind is taken over after two minutes');
  ok(typeof await w.evaluate(()=>window.desktop.companiesDir())==='string','the companies folder can be shown and changed');
  ok(!errs.length,'no page errors '+errs.join(' | '));
  await app.close(); await new Promise(r=>setTimeout(r,800));
  ok(!fs.existsSync(lf),'closing the app removes the lock');
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
