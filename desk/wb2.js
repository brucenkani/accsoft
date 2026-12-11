const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
(async()=>{ let b; for(let i=0;i<60;i++){ try{ b=await pw.chromium.connectOverCDP('http://127.0.0.1:9333'); break; }catch(e){ await new Promise(r=>setTimeout(r,1500)); } }
  const ctx=b.contexts()[0]; let w; for(let i=0;!w&&i<30;i++){ await new Promise(r=>setTimeout(r,1000)); w=ctx.pages().find(p=>p.url().startsWith('file:')); } await w.waitForTimeout(4000);
  const get=async(js,f)=>{ const a=await w.evaluate(js); fs.writeFileSync(f,Buffer.from(a)); console.log(f,a.length); };
  await get(async()=>Array.from(await window.desktop.renderPDF(pdocFull(bkPayslipHTML(S.books.docs.payrun[0],[0]),true),false,'x')),'/tmp/claude-0/w_slip.pdf');
  await get(async()=>Array.from(await window.desktop.renderPDF('<html><body><h1>Hello</h1><p>plain</p></body></html>',false,'x')),'/tmp/claude-0/w_plain.pdf');
  await get(async()=>Array.from(await window.desktop.renderPDF(afsDocHTML('pdf'),false,'x')),'/tmp/claude-0/w_afs.pdf');
  await b.close(); })();
