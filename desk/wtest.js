const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{
  let b; for(let i=0;i<40;i++){ try{ b=await pw.chromium.connectOverCDP('http://127.0.0.1:9333'); break; }catch(e){ await new Promise(r=>setTimeout(r,1500)); } }
  if(!b){ console.log('no CDP'); process.exit(1); }
  const ctx=b.contexts()[0]; let w=ctx.pages().find(p=>p.url().startsWith('file:')); for(let i=0;!w&&i<20;i++){ await new Promise(r=>setTimeout(r,1000)); w=ctx.pages().find(p=>p.url().startsWith('file:')); }
  const errs=[]; w.on('pageerror',e=>errs.push(e.message));
  await w.waitForTimeout(2000);
  console.log('url',w.url().slice(0,90));
  console.log('fonts', await w.evaluate(async()=>{ await document.fonts.ready; return [...document.fonts].map(f=>f.family+' '+f.weight+' '+f.status).join(', '); }));
  await w.evaluate(()=>location.hash='afs'); await w.waitForTimeout(1500);
  await w.click('[data-act="report-pack"] >> nth=0'); await w.waitForTimeout(500);
  await w.fill('#rp-label','Wine test'); await w.click('[data-act="rp-go"]');
  await w.waitForSelector('text=Report pack saved',{timeout:120000});
  console.log('modal:', (await w.textContent('.modal .bd')).replace(/\s+/g,' ').slice(0,420));
  await w.click('[data-act="close-modal"] >> nth=0'); await w.evaluate(()=>location.hash='home'); await w.waitForTimeout(1200);
  console.log('errors:', errs.join(' | ')||'none');
  await b.close();
})().catch(e=>{ console.log('FAIL',e.message); process.exit(1); });
