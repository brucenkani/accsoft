// Parity: the web app and the desktop app must offer the same pages, menus and actions. The only differences allowed
// are about connectivity (storage, sharing, licence, updates), listed in ALLOW. Run after every change.
// Needs: static server on :8765 serving /tmp/claude-0/sm (prev.html), and the Electron build in /home/claude/desk.
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const EXTRA=['archive','inv.new','employees.E1','reports.pl','afs','ma-is','ma-dash'];
const SKIP=new Set(['download','licence','billing','pricing','server','team','companies','account','admin','practice','online']);   // pages about connection and account
const ALLOW=new Set(['da-menu','da-lock','da-pw','da-newkey','da-out','co-dir','open-co-dir','lock-retry','goto-licence','lic-site','lic-check','lic-import','upd-go','upd-install','upd-file','check-updates','act-copy','goto-server','sign-out','resend-verify','leave-demo','try-demo','dl-hide','co-sample','co-open','co-new','co-import','co-export','goto-companies','goto-reports','open-reports-dir','change-reports-dir','open-path','show-path','trash-path','open-snapshot','mg','nav-toggle','#history','co-close','mv-push','mv-desk']);   // the last four: file history, closing a company file and moving a company between web and desktop
async function collect(p){
  const pages=await p.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o; });
  const res={__nav:pages.slice().sort()};
  for(const pg of [...new Set(pages.concat(EXTRA))]){ if(SKIP.has(pg.split('.')[0])) continue;
    await p.evaluate(h=>{ try{ if(typeof DESKTOP!=='undefined'&&DESKTOP) LICD=Object.assign({},LICD,{ok:true}); }catch(e){} location.hash=h; },pg); await p.waitForTimeout(300);
    res[pg]=await p.evaluate(()=>[...new Set([...document.querySelectorAll('#main [data-act]')].map(e=>e.dataset.act))].sort()); }
  res.__menu=await p.evaluate(()=>[...new Set([...document.querySelectorAll('.topbar [data-act], .topbar a[href^="#"]')].map(e=>e.dataset.act||e.getAttribute('href')))].sort());
  return res;
}
(async()=>{
  let fails=0; const errs=[];
  const app=await pw._electron.launch({executablePath:'/home/claude/desk/elin/electron',args:['--no-sandbox','/home/claude/desk/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1',AFS_TEST_NOAUTH:'1'})});
  const w=await app.firstWindow(); w.on('pageerror',e=>errs.push('desktop: '+e.message)); await w.setViewportSize({width:1400,height:900}); await w.waitForTimeout(2500);
  await w.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; LICD=Object.assign({},LICD,{ok:true,signedIn:true,state:'active'}); await saveNow(); }); await w.waitForTimeout(1500);
  const D=await collect(w); await app.close();
  const b=await pw.chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); p.on('pageerror',e=>errs.push('web: '+e.message));
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.click('.lp-cta >> text=Start free trial'); await p.fill('input[name=name]','Parity'); await p.fill('input[name=email]','parity@x.test'); await p.fill('input[name=password]','parity password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  const W=await collect(p); await b.close();
  const diff=(a,c)=>a.filter(x=>!c.includes(x)&&!ALLOW.has(x)&&!/^#(download|licence|people-pc|billing|pricing|server|team|companies|account|admin|practice|online)$/.test(x));
  for(const k of new Set([...Object.keys(D),...Object.keys(W)])){ const d=D[k]||[], x=W[k]||[]; if(!D[k]||!W[k]){ console.log('  FAIL page only in '+(D[k]?'desktop':'web')+': '+k); fails++; continue; }
    const od=diff(d,x), ow=diff(x,d); if(od.length||ow.length){ fails++; console.log('  FAIL '+k+(od.length?' · desktop only: '+od.join(', '):'')+(ow.length?' · web only: '+ow.join(', '):'')); } }
  console.log('  pages compared: '+Object.keys(D).length+(errs.length?' · errors: '+errs.join(' | '):''));
  if(errs.length) fails++;
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
