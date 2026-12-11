// Desktop: PDF bank statements import (pdf.js from the app's own files).
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1'})}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
  await w.waitForTimeout(2500); await w.evaluate(()=>location.hash='stmtimport'); await w.waitForTimeout(800);
  const [fc]=await Promise.all([w.waitForEvent('filechooser'),w.click('#st-drop')]); await fc.setFiles(['fnb_2026_03.pdf','zanaco_2026_03.pdf','absa_protected.pdf'].map(f=>'/tmp/claude-0/stm-za/'+f));
  for(let i=0;i<60;i++){ await w.waitForTimeout(500); if(!(await w.evaluate(()=>STMT.files.some(f=>f.status==='reading')))) break; }
  const st=await w.evaluate(()=>STMT.files.map(f=>[f.name,f.status,f.res&&f.res.status,f.res&&f.res.rows.length]));
  console.log(JSON.stringify(st));
  ok(st[0][2]==='ok'&&st[0][3]===35,'desktop: FNB PDF reconciled (35 lines)'); ok(st[1][2]==='ok'&&st[1][3]===31,'desktop: Zanaco PDF reconciled (31 lines)'); ok(st[2][1]==='password','desktop: password asked');
  await w.screenshot({path:'/tmp/claude-0/bill/d6-stmt.png'});
  ok(!errs.length,'no page errors '+errs.join(' | ')); await app.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
