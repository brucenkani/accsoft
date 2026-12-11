const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.waitForTimeout(800);
  await p.fill('input[name=name]','Enti'); await p.fill('input[name=email]','e@x.test'); await p.fill('input[name=password]','entity types 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async()=>{ await coCreate(sampleBooksState()); S.isSample=false; location.hash='afs'; }); /* a copy of the demo data as an ordinary company: the demo company itself can no longer be edited */ await p.waitForTimeout(1500);
  const base=await p.evaluate(()=>({pl:model().pl.length,prof:model().kpi.profit[0],eq:(model().sofp.find(r=>r.label==='Total equity')||{}).v}));
  const cases=[['ZA','pty',["Directors' report","Directors' responsibilities and approval",'Share capital','Retained earnings','Statement of changes in equity','Companies Act 71 of 2008']],
    ['ZA','public',["Directors' report",'Share capital','Retained earnings',"Independent auditor's report"]],
    ['ZA','npc',["Directors' report",'Accumulated funds','Surplus / (deficit) for the year']],
    ['ZA','sole',["Owner's responsibilities and approval","Owner's capital",'Drawings',"Statement of changes in owner's equity"]],
    ['ZA','partnership',["Partners' responsibilities and approval","Partners' capital accounts","Partners' current accounts",'Allocated to the partners',"Partners' capital and current accounts"]],
    ['ZA','trust',["Trustees' report","Trustees' responsibilities and approval",'Trust capital','Distributions to beneficiaries','Statement of changes in trust funds']],
    ['ZA','bodycorp',['Reserve fund','Administrative fund','Surplus / (deficit) for the year']],
    ['ZA','school',['Accumulated funds','Surplus / (deficit) for the year']],
    ['ZA','npo',['Accumulated funds','Restricted funds']]];
  for(const [cty,k,want] of cases){
    await p.evaluate(([cty,k])=>{ S.books.country=cty; S.company.country=BK_COUNTRIES[cty].name; if(k==='partnership') S.company.directors='Alice Banda (60%)\nBob Phiri (40%)'; else S.company.directors='T. Mwale\nN. Dlamini'; entSetType(k); location.hash='afs'; rerender(); },[cty,k]); await p.waitForTimeout(900);
    const txt=await p.evaluate(()=>document.getElementById('afs-doc').innerText);
    const miss=want.filter(w=>!txt.includes(w)); ok(!miss.length,`${cty} ${k}: ${miss.length?'missing '+miss.join(' | '):'wording, reports and signatories'}`);
    const m=await p.evaluate(()=>({prof:model().kpi.profit[0],issues:model().issues.filter(i=>i.go==='setup').map(i=>i.msg)}));
    ok(Math.abs(m.prof-base.prof)<0.01,`${cty} ${k}: numbers unchanged (profit ${m.prof})`);
    if(k!=='pty'&&k!=='npc'&&k!=='cc'&&!txt.includes('Company secretary')) {} 
    if(k==='partnership'||k==='bodycorp'||k==='school') await p.screenshot({path:`/tmp/claude-0/bill/e-${cty}-${k}.png`,fullPage:false});
    if(m.issues.length) console.log('      checks:',m.issues.join(' // '));
  }
  // the settings page
  await p.evaluate(()=>{ S.books.country='ZA'; S.company.country='South Africa'; entSetType('pty'); location.hash='setup'; rerender(); }); await p.waitForTimeout(800);
  ok(await p.locator('.ent-card').count()===1,'settings: legal form card');
  await p.screenshot({path:'/tmp/claude-0/bill/e-setup.png',fullPage:true});
  await p.selectOption('#en-type','bodycorp'); await p.waitForTimeout(800);
  ok(await p.evaluate(()=>S.company.entityType==='bodycorp'&&S.company.assurance==='audit'&&S.classes.some(c=>c.desc==='Levies - administrative fund')&&S.accounts.some(a=>a.acc==='IS-E101')),'changing to body corporate: audit set, levy accounts added');
  ok(await p.evaluate(()=>S.classes.some(c=>c.role==='sharecap'&&c.desc==='Reserve fund')&&S.accounts.some(a=>a.acc==='BS-RTG'&&a.desc==='Administrative fund')),'equity accounts renamed');
  await p.screenshot({path:'/tmp/claude-0/bill/e-setup-bc.png',fullPage:true});
  // Excel and Word exports still work
  const x=await p.evaluate(()=>{ try{ return !!workbookBytes()&&!!afsDocxBytes(); }catch(e){ return e.message; } }); ok(x===true,'Excel and Word exports build: '+x);
  // wizard
  await p.evaluate(()=>{ ACTS['co-new'](); }); await p.waitForTimeout(500); ok(await p.locator('#wz-etype').count()===1,'wizard asks for the type of entity');
  ok(!errs.length,'no page errors '+errs.slice(0,3).join(' | '));
  await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
