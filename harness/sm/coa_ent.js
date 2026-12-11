const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','B'); await p.fill('input[name=email]','c@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 const mk=async(etype)=>p.evaluate(async(etype)=>{ WZ={step:3,name:'T '+etype,regNo:'',country:'ZM',etype,vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:2,yearEnd:'2027-02-28',start:'2026-03-01',mode:'books'}; await ACTS['wz-create'](); const off=S.accounts.filter(a=>entAccOff(a)).map(a=>a.desc); const list=CBX_SOURCES.accj().map(x=>x.l); return {off,list}; },etype);
 let r=await mk('pty'); ok(!r.off.length,'company: every standard account available');
 r=await mk('sole'); ok(r.off.includes('Taxation')&&!r.list.includes('Taxation')&&r.list.includes("Owner's loan account")&&r.list.some(x=>/Drawings/.test(x)),'sole trader: no income tax accounts; owner\'s loan and drawings offered');
 r=await mk('bodycorp'); ok(r.off.includes('Sales - goods')&&r.list.includes('Levies - administrative fund')&&!r.list.includes('Dividends'),'body corporate: no sales or dividends; levy accounts offered');
 r=await mk('trust'); ok(r.list.includes("Trustees' fees")&&r.list.includes('Taxation')&&!r.list.includes('Levies - administrative fund'),'trust: trustee accounts, tax kept, no body corporate accounts');
 r=await mk('school'); ok(r.list.includes('School fees')&&!r.list.includes('Taxation'),'school: school fee accounts, no tax (exempt)');
 // switching type keeps used accounts
 const kept=await p.evaluate(()=>{ S.tb['IS-0700']={cy:100,py:0,ppy:0}; dirty(); return !entAccOff(accByNo('IS-0700')); }); ok(kept,'an account with a balance is never set aside');
 ok(!errs.length,'no page errors '+errs.join('|')); await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })();
