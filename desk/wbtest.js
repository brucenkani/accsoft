const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{
  let b; for(let i=0;i<60;i++){ try{ b=await pw.chromium.connectOverCDP('http://127.0.0.1:9333'); break; }catch(e){ await new Promise(r=>setTimeout(r,1500)); } }
  if(!b){ console.log('no CDP'); process.exit(1); }
  const ctx=b.contexts()[0]; let w=ctx.pages().find(p=>p.url().startsWith('file:')); for(let i=0;!w&&i<30;i++){ await new Promise(r=>setTimeout(r,1000)); w=ctx.pages().find(p=>p.url().startsWith('file:')); }
  const errs=[]; w.on('pageerror',e=>errs.push(e.message));
  await w.waitForTimeout(4000);
  console.log('company', await w.evaluate(()=>S.company.name+' | '+CO_PATH+' | books '+(S.books&&S.books.enabled)));
  for(const pg of ['dash','inv','payrun','reports.pl','vat','afs']){ await w.evaluate(h=>location.hash=h,pg); await w.waitForTimeout(1200); }
  await w.evaluate(()=>location.hash='dash'); await w.waitForTimeout(1500); await w.screenshot({path:'/tmp/claude-0/wine_dash.png'});
  const n=await w.evaluate(async()=>{ const r=S.books.docs.payrun?S.books.docs.payrun[0]:null; if(!r) return 'no payrun'; const b=await window.desktop.renderPDF(pdocFull(bkPayslipHTML(r,[0]),true),false,'x'); return b.length; }); console.log('payslip pdf', n);
  console.log('companies', await w.evaluate(async()=>(await coList()).map(c=>c.name+(c.current?'*':'')+' '+c.file).join(' | ')));
  console.log('errors:', errs.join(' | ')||'none'); await b.close();
})().catch(e=>{ console.log('FAIL',e.message); process.exit(1); });
