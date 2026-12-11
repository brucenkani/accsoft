// Fixed asset register: new or existing assets, start date worked out from accumulated depreciation, tax base, and the register against the imported trial balance.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','Bruce'); await p.fill('input[name=email]','f@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 await p.evaluate(async()=>{ WZ={step:3,name:'Hope Foundation',regNo:'',country:'ZM',etype:'npo',vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2026-12-31',start:'2026-01-01',mode:'books'}; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
 // import Bruce's trial balance
 await p.evaluate(()=>location.hash='tbimport'); await p.waitForTimeout(600);
 const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#tbi-drop')]); await fc.setFiles('/tmp/claude-0/sm/Book1N.xlsx'); await p.waitForTimeout(1500);
 for(const k of await p.evaluate(()=>TBI.lines.filter(l=>!l.acc).map(l=>l.key))){ await p.selectOption(`select[data-tbl="${k}"]`,'__new'); await p.waitForTimeout(150); }
 for(const k of await p.evaluate(()=>TBI.lines.filter(l=>l.acc==='__new'&&!(l.nw&&l.nw.cls)).map(l=>l.key))){ const cls=await p.evaluate(()=>S.classes.find(c=>c.role==='opex').code); await p.selectOption(`select[data-tbn=cls][data-k="${k}"]`,cls); await p.waitForTimeout(150); }
 await p.click('[data-act=tbi-go]'); await p.waitForTimeout(250); await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ S.supp.assets['B-0001G'].rate='50 years'; }); // property policy
 await p.evaluate(()=>location.hash='fa'); await p.waitForTimeout(800);
 let rec=await p.textContent('.fa-rec'); ok(/differ from the opening balances/.test(rec),'register against the opening balances: differences shown before any assets are added');
 ok(/Accumulated depreciation with no cost in the ledger/.test(rec),'computer equipment: accumulated depreciation with no cost is pointed out');
 await shot(p,'f1-rec');
 // import opening balances: property at 50 years
 await p.click('.pagehead [data-act=fa-import]'); await p.waitForTimeout(500);
 const md=await p.textContent('.modal'); ok(/Land & buildings/i.test(md)&&/Jul 2006/.test(md),'import: property in use from about Jul 2006 (39% of 50 years used)');
 await shot(p,'f2-import');
 await p.click('[data-act=fa-import-go]'); await p.waitForTimeout(800);
 const lb=await p.evaluate(()=>{ const a=ifrsI().assets[0]; return {kind:a.kind,acq:a.acqDate,used:a.usedMonths,dep:faSchedule(S,a,'2026-01').rows[0].dep}; });
 ok(lb.kind==='existing'&&lb.acq==='2006-07-01'&&lb.used===234,'existing asset: 234 of 600 months used, in use from July 2006');
 ok(Math.abs(lb.dep-7367.17)<0.02,'depreciation carries on over the remaining 366 months: 7,367.17 a month ('+lb.dep+')');
 rec=await p.textContent('.fa-rec'); ok(!/Land & Buildings[^]*Add existing asset/.test(rec)&&/Agrees/.test(rec),'property now agrees with the opening balances');
 // new asset
 await p.evaluate(()=>location.hash='fa.new'); await p.waitForTimeout(600);
 ok(await p.locator('.fa-kind button').count()===2&&await p.locator('.docform').count()===0,'new asset: asks first whether it is new or existing');
 await p.click('.fa-kind [data-k=new]'); await p.waitForTimeout(300);
 await p.fill('#ix-name','Laptop'); await p.selectOption('#ix-cls','B-0005G'); await p.waitForTimeout(200); await p.fill('#ix-acqDate','2025-11-10'); await p.fill('#ix-cost','30000'); await p.fill('#ix-lifeY','3');
 await p.click('[data-act=fa-save]'); await p.waitForTimeout(400); ok(/first used on or after/.test(await p.textContent('.toast, #toast, body')),'a new asset dated before the books start is refused');
 await p.fill('#ix-acqDate','2026-03-10'); await p.click('[data-act=fa-save]'); await p.waitForTimeout(600);
 ok(await p.evaluate(()=>ifrsI().assets.some(a=>a.name==='Laptop'&&a.kind==='new'&&a.acqDate==='2026-03-10')),'new asset saved; depreciation from March 2026');
 ok(await p.evaluate(()=>/3 years straight line/.test(S.supp.assets['B-0005G'].rate)),'computer equipment had no policy: the life entered becomes the policy');
 // existing asset, date worked out
 await p.evaluate(()=>location.hash='fa.new'); await p.waitForTimeout(600); await p.click('.fa-kind [data-k=existing]'); await p.waitForTimeout(300);
 await p.fill('#ix-name','Delivery van'); await p.selectOption('#ix-cls','B-0006G'); await p.waitForTimeout(300); await p.fill('#ix-cost','200000'); await p.fill('#ix-lifeY','5'); await p.fill('#ix-openAD','80000'); await p.waitForTimeout(300);
 const d=await p.textContent('.fa-derived'); ok(/January 2024/.test(d)&&/2 of 5 years/.test(d)&&/3 years/.test(d),'existing van: in use from about January 2024, 2 of 5 years used, 3 left');
 await p.fill('#ix-taxRate','20'); await shot(p,'f3-existing');
 await p.click('[data-act=fa-save]'); await p.waitForTimeout(600);
 const tb=await p.evaluate(()=>{ const a=ifrsI().assets.find(x=>x.name==='Delivery van'); return {acq:a.acqDate,tax:faTaxBase(S,a,'2026-12-31'),cv:faCarryingAt(S,a,'2026-12-31')}; });
 ok(tb.acq==='2024-01-01'&&Math.abs(tb.tax-80000)<300,'tax value follows the worked-out date: 200,000 less 3 years at 20% ≈ 80,000 ('+tb.tax+')');
 ok(Math.abs(tb.cv-80000)<1,'carrying amount at 31 Dec 2026: 80,000 ('+tb.cv+')');
 // tax value known at the opening date, and the actual date known
 await p.evaluate(()=>{ const a=ifrsI().assets.find(x=>x.name==='Delivery van'); location.hash='fa.'+a.id; }); await p.waitForTimeout(700);
 await p.fill('#ix-taxOpen','90000'); await p.check('.fa-derived input[type=checkbox]'); await p.waitForTimeout(300); await p.fill('#ix-acqDate','2023-06-01'); await p.waitForTimeout(200);
 await p.click('[data-act=fa-save]'); await p.waitForTimeout(600);
 const t2=await p.evaluate(()=>{ const a=ifrsI().assets.find(x=>x.name==='Delivery van'); return {used:a.usedMonths,tax:faTaxBase(S,a,'2026-12-31'),dep:faSchedule(S,a,'2026-01').rows[0].dep}; });
 ok(t2.used===31,'date known: 31 months used before the books start');
 ok(Math.abs(t2.tax-50000)<200,'tax value given at the opening date: 90,000 less one year at 20% ≈ 50,000 ('+t2.tax+')');
 ok(Math.abs(t2.dep-(120000/29))<0.02,'remaining carrying amount spread over the 29 months left ('+t2.dep+')');
 // after posting, the register agrees with the ledger now
 await p.evaluate(()=>location.hash='fa'); await p.waitForTimeout(500);
 await p.evaluate(()=>{ bkIfrsRun(S,['fa'],ifrsUpTo()); dirty(); FAR_AT='now'; rerender(); }); await p.waitForTimeout(800);
 rec=await p.textContent('.fa-rec'); const lbRow=await p.evaluate(()=>{ const r=faRecon(ifrsUpTo()).find(x=>x.p.c.code==='B-0001G'); return [r.dc,r.dad]; });
 ok(lbRow[0]===0&&lbRow[1]===0,'after posting, property agrees with the ledger');
 ok(/Motor Vehicles|Computer/.test(rec),'classes with assets not bought through the books show where they differ');
 await shot(p,'f4-now');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
