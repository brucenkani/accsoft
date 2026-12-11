const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']});
  const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
  await w.waitForTimeout(1200);
  await w.evaluate(()=>{ ACTS['reload-sample'](); });
  const n=await w.evaluate(()=>{ const b=afsDocxBytes(); return Array.from(b); });
  fs.writeFileSync('/tmp/wordtest/afs.docx',Buffer.from(n));
  await app.close(); console.log('docx bytes',n.length,'errors',errs.join('|')||'none');
})();
