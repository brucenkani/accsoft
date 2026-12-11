const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  let h=fs.readFileSync('/home/claude/books/closing-pack.html','utf8');
  h=h.replace('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js','xlsx.full.min.js').replace('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js','chart.umd.js');
  fs.writeFileSync('/tmp/claude-0/sm/app.html','<!doctype html><meta charset=utf-8>'+h);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:950}});
  await p.route('**/jspdf.umd.min.js',r=>r.fulfill({body:fs.readFileSync('/tmp/claude-0/jspdf/dist/jspdf.umd.min.js'),contentType:'text/javascript'}));
  await p.route('**/html2canvas.min.js',r=>r.fulfill({body:fs.readFileSync('/tmp/claude-0/h2c.js'),contentType:'text/javascript'}));
  const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  await p.evaluate(()=>{ DOWNLOADS={save:async({filename,data})=>{ window.__f={filename,data:Array.from(data instanceof Uint8Array?data:new Uint8Array(data))}; }}; });
  for(const [h,btn,out] of [['reports.gl','PDF','gl.pdf'],['customers.C2','Statement PDF','st.pdf']]){
    await p.evaluate(h=>location.hash=h,h); await p.waitForTimeout(600); await p.click('text='+btn); await p.waitForTimeout(800);
    await p.click('#modal >> text=Save PDF'); await p.waitForFunction(()=>window.__f,null,{timeout:120000});
    const f=await p.evaluate(()=>{ const x=window.__f; window.__f=null; return x; }); fs.writeFileSync(out,Buffer.from(f.data)); console.log(f.filename, f.data.length); await p.evaluate(()=>closeModal()); }
  console.log(errs.join('\n')); await b.close(); })();
