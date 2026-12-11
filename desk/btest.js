const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
const launch=()=>pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']});
(async()=>{
  let app=await launch(); let w=await app.firstWindow(); const errs=[]; const hook=w=>{ w.on('pageerror',e=>errs.push(e.message)); w.on('console',m=>{ if(m.type()==='error') errs.push('console: '+m.text()); }); }; hook(w);
  await w.waitForTimeout(2500);
  console.log('title', await w.title(), '| company', await w.evaluate(()=>S.company.name+' | '+CO_PATH));
  const pages=await w.evaluate(()=>{ const o=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>o.push(k))); return o; });
  for(const pg of pages){ await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(250); const bad=await w.evaluate(()=>{ const e=document.querySelector('#main .issue.err'); return e&&/could not be drawn/.test(e.textContent)?e.textContent:''; }); if(bad) console.log('DRAW',pg,bad); }
  // invoice PDF via Electron printToPDF
  const n=await w.evaluate(async()=>{ const d=S.books.docs.inv[0]; const b=await window.desktop.renderPDF(pdocFull(bkDocHTML('inv',d),true),false,'x'); return b.length; }); console.log('invoice pdf bytes',n);
  const ps=await w.evaluate(async()=>{ const r=S.books.docs.payrun[0]; const b=await window.desktop.renderPDF(pdocFull(bkPayslipHTML(r,r.lines.map((_,i)=>i)),true),false,'x'); require=null; return b.length; }).catch(e=>'err '+e.message); console.log('payslips pdf bytes',ps);
  const pdf=await w.evaluate(async()=>{ const r=S.books.docs.payrun[0]; return Array.from(await window.desktop.renderPDF(pdocFull(bkPayslipHTML(r,[0,1]),true),false,'Example')); }); fs.writeFileSync('/tmp/claude-0/slips.pdf',Buffer.from(pdf));
  const pdf2=await w.evaluate(async()=>Array.from(await window.desktop.renderPDF(pdocFull(bkDocHTML('inv',S.books.docs.inv[0]),true),false,'Example'))); fs.writeFileSync('/tmp/claude-0/inv.pdf',Buffer.from(pdf2));
  // report pack
  await w.evaluate(()=>location.hash='afs'); await w.waitForTimeout(500);
  await w.click('[data-act="report-pack"] >> nth=0'); await w.waitForTimeout(300); await w.click('[data-act="rp-go"]');
  await w.waitForSelector('text=Report pack saved',{timeout:60000}); console.log('pack:', (await w.textContent('.modal .bd')).replace(/\s+/g,' ').slice(0,300));
  await w.click('[data-act="goto-reports-close"]'); await w.waitForTimeout(800); console.log('archive rows', await w.evaluate(()=>document.querySelectorAll('#rep-list tbody tr').length));
  // new company
  await w.evaluate(async()=>{ ACTS['co-new'](); Object.assign(WZ,{name:'Lusaka Foods Ltd',country:'ZM',currencyName:'Zambian Kwacha',symbol:'K'}); await ACTS['wz-create'](); }); await w.waitForTimeout(1500);
  console.log('new co', await w.evaluate(()=>S.company.name+' | '+CO_PATH));
  await w.evaluate(()=>{ S.books.customers.push({id:'C1',code:'CUS001',name:'Test Customer',terms:30,active:true}); dirty(); }); await w.waitForTimeout(1200);
  console.log('companies', await w.evaluate(async()=>(await coList()).map(c=>c.name+(c.current?'*':'')).join(' | ')));
  await app.close();
  console.log('files', fs.readdirSync(process.env.HOME+'/ClosingPack Companies'));
  app=await launch(); w=await app.firstWindow(); hook(w); await w.waitForTimeout(2500);
  console.log('after restart', await w.evaluate(()=>S.company.name+' customers '+S.books.customers.length), await w.title());
  await app.close();
  console.log('errors:', errs.join(' || ')||'none');
})().catch(e=>{ console.error('FAIL',e); process.exit(1); });
