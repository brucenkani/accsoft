// Trial balance import: multi-year file (Bruce's Book1N.xlsx) into a new books company, then a mid-year debit/credit file; next-step tips.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','Bruce'); await p.fill('input[name=email]','b@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ try{ localStorage.removeItem('afs.guide'); }catch(e){} });
 const mk=async(name,start,etype)=>{ await p.evaluate(async([name,start,etype])=>{ WZ={step:3,name,regNo:'',country:'ZM',etype,vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2026-12-31',start,mode:'books'}; await ACTS['wz-create'](); },[name,start,etype]); await p.waitForTimeout(1200); await p.evaluate(()=>{ if(location.hash!=='#dash') location.hash='dash'; }); await p.waitForTimeout(800); };
 await mk('Hope Foundation','2026-01-01','npo');
 ok(await p.locator('.guide').count()===1&&(await p.textContent('.guide')).includes('Bring in your balances'),'new company: next steps shown');
 ok(await p.locator('.guide-list').count()===1,'dashboard: setup checklist shown');
 const upload=async f=>{ await p.evaluate(()=>location.hash='tbimport'); await p.waitForTimeout(600); const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#tbi-drop')]); await fc.setFiles(f); await p.waitForTimeout(1500); };
 await upload('/tmp/claude-0/sm/Book1N.xlsx');
 const per=await p.textContent('.tbi-per');
 ok(/Opening balances for your books \(31 Dec 2025\)/.test(per)&&/Comparative: year before/.test(per),'2025 becomes the opening balances and prior year, 2024 the year before');
 ok((per.match(/Not imported: the statements show/g)||[]).length===2,'2022 and 2023 are listed but not imported');
 ok(await p.locator('.tbi-per .ok-t').count()===4,'each year balances');
 const roll=await p.textContent('.tbi-roll');
 ok(/difference 29,999\.99/.test(roll)&&/difference 38,206\.98/.test(roll)&&/2,968,950\.33 · agrees/.test(roll),'retained earnings roll-forward: 2022→2023 and 2023→2024 differences found, 2024→2025 agrees');
 const acc=await p.evaluate(()=>Object.fromEntries(TBI.lines.map(l=>[l.desc,l.acc])));
 ok(acc['Bank Account']==='BS-BB1'&&acc['Retained Earnings']==='BS-RTG','bank and retained earnings go to the control accounts');
 ok(acc['Depreciation']==='IS-0505'&&acc['Land & Buildings - Accum Depreciation']==='BS-0105','depreciation expense and accumulated depreciation kept apart');
 ok(acc['Donations']==='IS-E311'&&acc['Contributions - Cash']==='IS-E305','non-profit chart: donations paid to "Donations and grants made", contributions to "Contributions received"');
 const off=await p.evaluate(()=>{ const ids=tbiCands().map(a=>a.acc); return {tax:ids.includes('IS-0700'),div:ids.includes('IS-1000')||ids.includes('BS-1405'),gw:ids.includes('BS-0205'),npo:ids.includes('IS-E301')}; });
 ok(!off.tax&&!off.div&&!off.gw&&off.npo,'non-profit chart: no income tax, dividend or goodwill accounts offered; non-profit accounts are');
 ok(await p.locator('[data-act=tbi-go]').isDisabled(),'import waits until every line has an account');
 await shot(p,'t1-alloc');
 // allocate the rest: new accounts
 const todo=await p.evaluate(()=>TBI.lines.filter(l=>!l.acc).map(l=>l.key));
 for(const k of todo){ await p.selectOption(`select[data-tbl="${k}"]`,'__new'); await p.waitForTimeout(200); }
 const needCls=await p.evaluate(()=>TBI.lines.filter(l=>l.acc==='__new'&&!(l.nw&&l.nw.cls)).map(l=>[l.key,Object.values(l.vals).reduce((a,v)=>a+v,0)]));
 for(const [k,v] of needCls){ const cls=await p.evaluate(v=>{ const want=v<0?'revenue':'opex'; return S.classes.find(c=>c.role===want).code; },v); await p.selectOption(`select[data-tbn=cls][data-k="${k}"]`,cls); await p.waitForTimeout(200); }
 ok(!(await p.locator('[data-act=tbi-go]').isDisabled()),'every line allocated: import enabled');
 const nw=await p.evaluate(()=>TBI.lines.filter(l=>l.acc==='__new').map(l=>l.nw.acc)); ok(nw.length===1&&nw.every(a=>/^(IS|BS)-M\d{3}$/.test(a)),'new accounts numbered in the system format: '+nw.join(', '));
 await shot(p,'t2-ready');
 await p.click('[data-act=tbi-go]'); await p.waitForTimeout(250); await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1500);
 ok(await p.evaluate(()=>location.hash)==='#opening','after import: opening balances page');
 const st=await p.evaluate(()=>{ const j=obJournal(); const g=a=>{ const l=j.lines.filter(x=>x.acc===a); return Math.round(l.reduce((s,x)=>s+x.dr-x.cr,0)*100)/100; }; return {date:j.date,bank:g('BS-BB1'),re:g('BS-RTG'),lb:g('BS-0005'),is:j.lines.some(l=>bkIsIS(S,l.acc)),py:S.tb['BS-BB1'].py,ppy:S.tb['BS-BB1'].ppy,pyDep:S.tb['IS-0505'].py,map:Object.keys(S.tbMap||{}).length}; });
 ok(st.date==='2025-12-31'&&st.bank===8358.71&&st.lb===4423604.51,'opening journal at 31 Dec 2025 with the bank and property balances');
 ok(st.re===-2662275.66&&!st.is,'2025 income and expenses closed into accumulated funds (−2,662,275.66)');
 ok(st.py===8358.71&&st.ppy===253.16&&st.pyDep===256780.22,'comparative columns filled for 2025 and 2024');
 ok(st.map===18,'all 18 allocations remembered');
 await p.evaluate(()=>location.hash='accounts'); await p.waitForTimeout(700);
 const cb=await p.textContent('[data-act=acc-off]').catch(()=>''); ok(/Show \d+ accounts? not used by an organisation/.test(cb),'chart of accounts: accounts a non-profit does not use are set aside ('+cb.trim()+')');
 const before=await p.locator('table tbody tr').count(); await p.click('[data-act=acc-off]'); await p.waitForTimeout(400); ok(await p.locator('table tbody tr').count()>before,'and can be shown');
 await p.evaluate(()=>location.hash='opening'); await p.waitForTimeout(600);
 ok((await p.textContent('.guide')).includes('Balances imported'),'next steps after the import');
 const issues=await p.evaluate(()=>model().issues.filter(i=>/Opening balances|clearing/i.test(i.msg)).map(i=>i.lvl+': '+i.msg));
 ok(!issues.some(x=>/^(err|warn)/.test(x)),'checks: opening balances agree with the imported trial balance '+issues.join(' | '));
 await shot(p,'t3-opening');
 // same file again: everything remembered
 await upload('/tmp/claude-0/sm/Book1N.xlsx');
 ok(await p.evaluate(()=>TBI.lines.every(l=>l.how==='remembered')),'second upload: every line remembered');
 await p.click('[data-act=tbi-clear]');
 // dismiss for this task
 await p.evaluate(()=>{ guideAfter('tb-import',{opening:true}); location.hash='opening'; }); await p.waitForTimeout(600);
 await p.click('.guide [data-act=guide-hide]'); await p.waitForTimeout(300);
 ok(await p.evaluate(()=>{ guideAfter('tb-import',{opening:true}); return GUIDE_NOW===null; }),"'Don't show again' stops that list");
 // mid-year start, debit and credit columns, account numbers
 await mk('Mid Year Traders','2026-07-01','pty');
 await upload('/tmp/claude-0/sm/tb_midyear.xlsx');
 const m=await p.evaluate(()=>({hdr:TBI.hdr,code:TBI.cCode,desc:TBI.cDesc,cols:TBI.cols.filter(c=>c.use).map(c=>c.side+'@'+c.date),acc:Object.fromEntries(TBI.lines.map(l=>[l.desc,l.acc])),role:tbiRoleText(tbiRole('2026-06-30'))}));
 ok(m.cols.join()==='dr@2026-06-30,cr@2026-06-30','debit and credit columns under a merged date heading');
 ok(m.code===0&&m.desc===1,'account number and name columns found');
 ok(/Opening balances for your books \(30 Jun 2026\)/.test(m.role),'30 June 2026 is the opening balance date');
 ok(m.acc['Trade debtors']==='BS-RCG'&&m.acc['Trade creditors']==='BS-PAG'&&m.acc['FNB cheque account']==='BS-BB1','debtors, creditors and bank to their control accounts');
 const left=await p.evaluate(()=>TBI.lines.filter(l=>!l.acc).map(l=>l.key)); for(const k of left){ await p.selectOption(`select[data-tbl="${k}"]`,'__new'); await p.waitForTimeout(150); }
 const need2=await p.evaluate(()=>TBI.lines.filter(l=>l.acc==='__new'&&!(l.nw&&l.nw.cls)).map(l=>l.key)); for(const k of need2){ const cls=await p.evaluate(()=>S.classes.find(c=>c.role==='opex').code); await p.selectOption(`select[data-tbn=cls][data-k="${k}"]`,cls); await p.waitForTimeout(150); }
 ok(/part of the way through the financial year/.test(await p.textContent('#tbi-body')),'explains that year-to-date income and expenses are kept');
 await shot(p,'t4-mid');
 await p.click('[data-act=tbi-go]'); await p.waitForTimeout(250); await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1500);
 const o=await p.evaluate(()=>{ const j=obJournal(); const K=obCtl(); return {is:j.lines.filter(l=>bkIsIS(S,l.acc)).length,clr:j.lines.filter(l=>l.acc==='BS-9990').map(l=>l.dr-l.cr),K,debt:j.lines.some(l=>l.acc==='BS-RCG')}; });
 ok(o.is===3,'year-to-date income and expenses brought in as they are');
 ok(o.K.tgt&&o.K.cust===120000&&o.K.supp===45000&&!o.debt,'debtors 120,000 and creditors 45,000 held for invoice detail, not posted to the control accounts');
 const ob=await p.textContent('#main'); ok(/Still to enter: customers 120,000\.00, suppliers 45,000\.00/.test(ob),'opening balances page shows what is still to enter');
 const cl=await p.evaluate(()=>model().issues.filter(i=>/clearing/i.test(i.msg)).map(i=>i.lvl).join()); ok(/warn/.test(cl),'clearing account check warns until the invoices are entered');
 await shot(p,'t5-mid-open');
 // turn tips off
 await p.evaluate(()=>{ guideAfter('ob-save'); location.hash='opening'; guidePlace(); }); await p.waitForTimeout(500);
 await p.click('.guide [data-act=guide-off]'); await p.waitForTimeout(300);
 await p.evaluate(()=>location.hash='dash'); await p.waitForTimeout(600);
 ok(await p.locator('.guide, .guide-list').count()===0,'tips off: no lists and no checklist');
 await p.evaluate(()=>location.hash='setup'); await p.waitForTimeout(800);
 ok(await p.locator('#guide-set input').count()===1&&!(await p.locator('#guide-set input').isChecked()),'Settings has the switch, now off');
 await p.evaluate(()=>document.querySelector('#guide-set input').click()); await p.waitForTimeout(500); /* the checkbox sits under its switch, so it is clicked directly */
 ok(await p.evaluate(()=>guideOn()),'switched back on in Settings');
 // trial-balance mode (no books): the file fills the current year and both comparatives
 await p.evaluate(async()=>{ WZ={step:3,name:'TB Only',regNo:'',country:'ZM',etype:'npo',vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2025-12-31',start:'2025-01-01',mode:'tb'}; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
 await p.evaluate(()=>location.hash='tb'); await p.waitForTimeout(600);
 const [fc2]=await Promise.all([p.waitForEvent('filechooser'),p.click('[data-act=upload-tb]')]); await fc2.setFiles('/tmp/claude-0/sm/Book1N.xlsx'); await p.waitForTimeout(1500);
 const tbm=await p.evaluate(()=>({hash:location.hash,roles:tbiPlan().sets.map(x=>x.s.date+':'+(x.role.col||x.role.note||x.role.post)),todo:TBI.lines.filter(l=>!l.acc).length}));
 ok(tbm.hash==='#tbimport'&&tbm.roles.join()==='2025-12-31:cy,2024-12-31:py,2023-12-31:ppy,2022-12-31:old','trial-balance mode: 2025 current, 2024 and 2023 comparatives, 2022 posted to the ledger as history');
 const nc=await p.evaluate(()=>TBI.lines.filter(l=>l.acc==='__new'&&!(l.nw&&l.nw.cls)).map(l=>l.key)); for(const k of nc){ const cls=await p.evaluate(k=>{ const L=TBI.lines.find(x=>x.key===k); const v=Object.values(L.vals).reduce((a,b)=>a+b,0); return S.classes.find(c=>c.role===(v<0?'revenue':'opex')).code; },k); await p.selectOption(`select[data-tbn=cls][data-k="${k}"]`,cls); await p.waitForTimeout(150); }
 ok(!(await p.locator('[data-act=tbi-go]').isDisabled()),'trial-balance mode: unmatched lines become new accounts, ready to import');
 await p.click('[data-act=tbi-go]'); await p.waitForTimeout(250); await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1200);
 const t3=await p.evaluate(()=>{ const tot=k=>Math.round(Object.values(S.tb).reduce((a,t)=>a+(+t[k]||0),0)*100)/100; return {h:location.hash,cy:tot('cy'),py:tot('py'),ppy:tot('ppy'),bank:(Object.entries(S.tb).find(([a])=>(accByNo(a)||{}).desc==='Bank Account'||a==='BS-BB1')||[,{}])[1].cy}; });
 ok(t3.h==='#tb'&&t3.cy===0&&t3.py===0&&t3.ppy===0,'trial balance page: all three years balance');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
