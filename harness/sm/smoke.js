const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
  h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
  fs.writeFileSync('/tmp/claude-0/sm/app.html','<!doctype html><meta charset=utf-8>'+h);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}});
  const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2500);
  const pages=process.argv.slice(2).length?process.argv.slice(2):await p.evaluate(()=>{ const out=[]; NAV.forEach(([g,it])=>it.forEach(([k])=>out.push(k))); return out; });
  const extra=['inv.inv18','customers.C2','suppliers.'+'','items.I1','banks.B1','employees.E1','payrun','bank.new','jnl.new','trf.new','adj.new','quote.new','inv.new','rcp.new','spay.new','sinv.new','po.new','employees.new','accounts.IS-0105','accounts.BS-BB1','reports.tb','reports.pl','reports.bs','reports.gl','reports.audit','reports.aged-debtors','reports.salescust','reports.salesitem','reports.aged-creditors','reports.purchsupp','reports.stock','reports.cashbook','reports.bankrec','reports.payreg','reports.vatdetail'];
  const pr=await p.evaluate(()=>S.books.docs.payrun[0].id); extra.push('payrun.'+pr);
  for(const pg of pages.concat(extra)){ await p.evaluate(h=>{location.hash=h;},pg); await p.waitForTimeout(250);
    const t=await p.evaluate(()=>{ const m=document.querySelector('#main'); const e=m.querySelector('.issue.err'); return (e&&/could not be drawn|could not be prepared/.test(e.textContent)?'DRAWERR '+e.textContent:'')+'|'+(m.querySelector('h1')||{}).textContent; });
    console.log(pg.padEnd(26),t.slice(0,150)); }
  console.log(errs.join('\n')); await b.close(); })();
