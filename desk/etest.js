const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']});
  const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); w.on('console',m=>{ if(m.type()==='error') errs.push('console: '+m.text()); });
  await w.waitForTimeout(1500);
  console.log('title', await w.title(), '| desktop api', await w.evaluate(()=>!!window.desktop), '| XLSX', await w.evaluate(()=>typeof XLSX), '| Chart', await w.evaluate(()=>typeof Chart));
  console.log('fonts', await w.evaluate(async()=>{ await document.fonts.ready; return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight).join(', '); }));
  for(const pg of ['home','tb','coa','supp','narr','afs','ma-data','ma-dash','ma-is','ma-bs','ma-cf','ma-month','ma-check','reports']){ await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(350); }
  await w.evaluate(()=>location.hash='afs'); await w.waitForTimeout(300);
  await w.click('[data-act="report-pack"] >> nth=0'); await w.waitForTimeout(300);
  await w.fill('#rp-label','Draft'); await w.click('[data-act="rp-go"]');
  await w.waitForSelector('text=Report pack saved',{timeout:30000});
  console.log('modal:', (await w.textContent('.modal .bd')).replace(/\s+/g,' ').slice(0,400));
  await w.click('[data-act="goto-reports-close"]'); await w.waitForTimeout(800);
  console.log('reports page rows', await w.evaluate(()=>document.querySelectorAll('#rep-list tbody tr').length));
  const pagePdf=await w.evaluate(async()=>{ location.hash='ma-dash'; await new Promise(r=>setTimeout(r,800)); document.body.classList.add('printing'); const b=await window.desktop.windowPDF(true); return b.length; });
  console.log('dashboard pdf bytes', pagePdf);
  // persistence
  await w.evaluate(()=>{ S.company.name='Persist Test Ltd'; save(); }); await w.waitForTimeout(800);
  await app.close();
  const st=JSON.parse(fs.readFileSync(process.env.HOME+'/.config/ClosingPack/state.json','utf8')); console.log('state saved company:', st.company.name);
  console.log('errors:', errs.join(' || ')||'none');
})().catch(e=>{ console.error('FAIL',e); process.exit(1); });
