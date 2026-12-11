// Desktop: run the BizManager Company Server on this computer, connect this window to it, and come back.
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'), path=require('path'), os=require('os');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let DATA=null;
const launch=()=>pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1'})});
const health=async()=>{ try{ return await (await fetch('http://127.0.0.1:8797/api/health')).json(); }catch(e){ return null; } };
const winWith=async(app,re)=>{ for(let i=0;i<40;i++){ const w=app.windows().find(x=>{ try{ return re.test(x.url()); }catch(e){ return false; } }); if(w) return w; await sleep(250); } return null; };
(async()=>{
  let app=await launch(); let w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); await w.waitForTimeout(2500);
  DATA=(await w.evaluate(()=>window.desktop.srvStatus())).dataDir; fs.rmSync(DATA,{recursive:true,force:true}); console.log('data',DATA);
  await w.evaluate(()=>go('server')); await w.waitForTimeout(1200);
  const t=await w.textContent('#main'); ok(/Connect to your company server/.test(t)&&/Run the company server on this computer/.test(t)&&/never go to bizmanager\.co\.za/.test(t),'Company server page: connect, or run the server here');
  ok(!(await w.evaluate(()=>typeof window.desktop.cloudReq)).includes('function')&&!(await w.evaluate(()=>typeof PAGES.online==='function')),'no sync with bizmanager.co.za in the desktop app');
  // a wrong address
  await w.fill('#sv-url','127.0.0.1:1'); await w.click('#sv-conn button[type=submit]'); await w.waitForTimeout(1500);
  ok(/No BizManager Company Server answered/.test(await w.textContent('.toast').catch(()=>'')),'a wrong address: clear message');
  await w.fill('#sv-port','8797'); await w.click('[data-act="sv-start"]'); await w.waitForTimeout(2000);
  let h=await health(); ok(h&&h.selfhost,'server started on port 8797 and answers on the network');
  const t2=await w.textContent('#main'); ok(/Running/.test(t2)&&new RegExp('https?://'+os.hostname()+':8797').test(await w.evaluate(()=>[...document.querySelectorAll('.sv-addr input')].map(i=>i.value).join(' '))),'running: shows the addresses to give to others');
  await w.fill('#sva-n','Sipho Admin'); await w.fill('#sva-e','sipho@office.test'); await w.fill('#sva-p','server admin password'); await w.click('#sv-admin button[type=submit]'); await w.waitForTimeout(1200);
  ok(!(await w.$('#sv-admin')),'administrator created');
  await w.check('#sv-auto'); await w.waitForTimeout(400); ok((await w.evaluate(()=>window.desktop.srvStatus())).autostart,'start with Windows can be switched on');
  // open the server in this window
  await w.click('[data-act="sv-open"]'); const r=await winWith(app,/^http:\/\/localhost:8797/); ok(!!r,'this window now shows the company server');
  r.on('pageerror',e=>errs.push(e.message)); await r.waitForTimeout(2000);
  ok(await r.evaluate(()=>typeof window.desktop==='undefined'&&typeof window.afsRemote==='object'&&!!window.AFS_SELFHOST),'the server page has no access to this computer (only a way back)');
  await r.fill('input[name=email]','sipho@office.test'); await r.fill('input[name=password]','server admin password'); await r.click('button[type=submit]'); await r.waitForTimeout(1500);
  await r.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await r.waitForTimeout(3000);
  const cid=await r.evaluate(()=>CO&&CO.id); ok(cid&&fs.existsSync(path.join(DATA,'companies',cid+'.json')),'company created on the server, in its data folder');
  await r.evaluate(()=>{ document.querySelector('.co-mg button, .um-btn').click(); }); await r.waitForTimeout(300);
  ok(!!(await r.$('[data-act="sh-local"]')),'menu: Work on this computer');
  await r.evaluate(()=>ACTS['sh-local']()); const l=await winWith(app,/^file:/); ok(!!l,'back to the companies on this computer'); await l.waitForTimeout(1500);
  ok(!!(await health()),'the server keeps running');
  await app.close(); await sleep(1500);
  ok(!(await health()),'exiting BizManager stops the server');
  // it starts again with BizManager
  app=await launch(); w=await app.firstWindow(); await w.waitForTimeout(3000);
  h=await health(); ok(h&&h.selfhost,'the server starts again when BizManager opens');
  const lock=JSON.parse(fs.readFileSync(path.join(DATA,'server.lock'),'utf8')); ok(lock.host===os.hostname(),'one server per data folder (lock with this computer\'s name)');
  await w.evaluate(()=>window.desktop.srvStop()); await sleep(800); ok(!(await health()),'the server can be stopped');
  ok((await w.evaluate(()=>window.desktop.srvStatus())).running===false,'status: not running');
  await w.evaluate(()=>window.desktop.srvConfig({autostart:false}));
  ok(!errs.length,'no page errors '+errs.join(' | '));
  await app.close();
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
