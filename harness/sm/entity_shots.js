const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1300,height:900}});
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ DEMO=true; S=sampleBooksState(); CO=null; VIEW='co'; _M=null; REP_OK=true; renderShell(); });
  for(const [k,secs] of [['partnership',['afs-appr','afs-pl','note-partners','afs-sofp']],['bodycorp',['afs-dr','afs-sofp','afs-soce']],['cc',['afs-rev','afs-appr']],['school',['afs-appr']]]){
    await p.evaluate(k=>{ S.company.directors=k==='partnership'?'Alice Banda (60%)\nBob Phiri (40%)':'T. Mwale\nN. Dlamini'; entSetType(k); REP_OK=true; location.hash='afs'; rerender(); closeModal&&closeModal(); },k); await p.waitForTimeout(1000);
    for(const id of secs){ const el=p.locator('#'+id); if(await el.count()) await el.first().screenshot({path:`/tmp/claude-0/bill/x-${k}-${id}.png`}); } }
  await b.close(); })();
