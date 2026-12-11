// Existing leases, loans, prepayments and grants taken over at the opening date, and each helper reconciled with the trial balance.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','Bruce'); await p.fill('input[name=email]','e@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 await p.evaluate(async()=>{ WZ={step:3,name:'Takeover Ltd',regNo:'',country:'ZM',etype:'pty',vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2026-12-31',start:'2026-01-01',mode:'books'}; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
 // opening balances as they would come from the trial balance
 await p.evaluate(()=>{ const g={}; const put=(acc,v)=>{ g[acc]={dr:v>0?v:0,cr:v<0?-v:0}; };
   put(bkIfrsAcc(S,'leaseLiab'),-100000); put(bkIfrsAcc(S,'rouCost'),150000); put(bkIfrsAcc(S,'rouAD'),-60000); put('BS-1805',-500000); put(bkIfrsAcc(S,'prepay'),6000); put(bkIfrsAcc(S,'grantDef'),-48000); put('BS-BB1',600000); put(BKS().controls.re,-48000);
   OBF={gl:g,q:'',all:false}; obWrite(true); dirty(); });
 // lease
 await p.evaluate(()=>location.hash='leases.new'); await p.waitForTimeout(700);
 ok(await p.locator('.fa-kind button').count()===2&&await p.locator('.docform').count()===0,'lease: asks first whether it is new or existing');
 await p.click('.fa-kind [data-k=existing]'); await p.waitForTimeout(400);
 await p.fill('#ix-name','Head office'); await p.fill('#ix-openLiab','100000'); await p.fill('#ix-rouCost','150000'); await p.fill('#ix-rouAD','60000'); await p.fill('#ix-payment','3000'); await p.fill('#ix-nextPay','2026-01-01'); await p.fill('#ix-paysLeft','40'); await p.waitForTimeout(400);
 const ld=await p.textContent('#ex-der'); const lr=await p.evaluate(()=>{ const d=exLeaseDerive(IX.rec); return d; });
 ok(/Discount rate worked out/.test(ld)&&lr.annual>10&&lr.annual<13,'lease: discount rate worked out from the liability and 40 payments left ('+lr.annual.toFixed(2)+'%)');
 ok(lr.remain===40&&lr.orig===67&&lr.start==='2023-10-01','lease: 40 months left, a 67-month lease that commenced about October 2023');
 await p.selectOption('#ix-autoPay','B1'); await p.waitForTimeout(300); await shot(p,'x1-lease');
 await p.click('[data-act=lease-save]'); await p.waitForTimeout(600);
 const ls=await p.evaluate(()=>{ const l=ifrsI().leases[0]; const s=leaseSchedule(l); return {mode:l.mode,close:s.rows[s.rows.length-1].close,dep:s.rows[0].dep,rouEnd:leaseROUAt(l,'2029-04-30'),n:s.rows.length}; });
 ok(ls.mode==='existing'&&ls.close===0&&ls.dep===2250&&ls.n===40,'lease schedule: liability runs to nil over 40 months; right-of-use asset depreciated 2,250 a month');
 // loan: instalments left worked out
 await p.evaluate(()=>location.hash='loans.new'); await p.waitForTimeout(700); await p.click('.fa-kind [data-k=existing]'); await p.waitForTimeout(400);
 await p.fill('#ix-name','Bank One term loan'); await p.fill('#ix-openBal','500000'); await p.fill('#ix-nextPay','2026-01-31'); await p.fill('#ix-instalment','11122.22'); await p.fill('#ix-rate','12');
 await p.evaluate(()=>{ IX.rec.acc='BS-1805'; IX.rec.autoPay='B1'; IX.live(); }); await p.waitForTimeout(300);
 const od=await p.textContent('#ex-der'); ok(/60 \(worked out\)/.test(od)&&/12\.6[78]%/.test(od)&&/December 2030/.test(od),'loan: 60 instalments left worked out, effective 12.68% a year, paid off by December 2030');
 await shot(p,'x2-loan'); await p.click('[data-act=loan-save]'); await p.waitForTimeout(600);
 const lo=await p.evaluate(()=>{ const o=ifrsI().loans[0]; const s=loanSchedule(o); return {close:s.rows[s.rows.length-1].close,int0:s.rows[0].interest,bal:loanBalanceAt(o,'2026-12-31')}; });
 ok(lo.close===0&&Math.abs(lo.int0-5000)<0.05,'loan schedule: January interest 5,000 on the opening balance before the month-end instalment; runs to nil');
 // prepayment
 await p.evaluate(()=>location.hash='prepay'); await p.waitForTimeout(600); await p.click('[data-act=pp-new]'); await p.waitForTimeout(400);
 await p.selectOption('#pp-mode','existing'); await p.fill('#pp-name','Insurance 2025/26'); await p.fill('#pp-open','6000'); await p.fill('#pp-amt','12000'); await p.fill('#pp-to','2026-06-30'); await p.waitForTimeout(300);
 ok(/Covers about/.test(await p.textContent('#pp-der')),'prepayment: the original period is worked out from the amount paid and the balance left');
 await p.evaluate(()=>{ const i=document.querySelector('#modal .cbx[data-name="pp.exp"] input[type=hidden]'); i.value='IS-0340'; }); await p.click('[data-act=pp-save]'); await p.waitForTimeout(600);
 ok(await p.evaluate(()=>{ const pp=ifrsI().prepay[0]; return pp.mode==='existing'&&prepayLeftAt(pp,'2025-12-31')===6000&&prepayLeftAt(pp,'2026-06-30')===0; }),'prepayment: 6,000 at the opening date, released by 30 June 2026');
 // grant
 await p.evaluate(()=>location.hash='grants.new'); await p.waitForTimeout(700); await p.click('.fa-kind [data-k=existing]'); await p.waitForTimeout(400);
 await p.fill('#ix-name','Equipment grant'); await p.fill('#ix-openBal','48000'); await p.fill('#ix-lifeLeft','24'); await p.fill('#ix-amount','60000'); await p.evaluate(()=>IX.redraw()); await p.waitForTimeout(300);
 const gd=await p.textContent('.fa-derived'); ok(/2,000\.00/.test(gd)&&/December 2027/.test(gd)&&/July 2025/.test(gd),'grant: 2,000 a month to December 2027; started about July 2025');
 await p.click('[data-act=ix2-save]'); await p.waitForTimeout(600);
 // reconciliation at the opening date
 for(const [h,w] of [['leases','lease'],['loans','loan'],['prepay','prepay'],['grants','grant']]){ await p.evaluate(x=>location.hash=x,h); await p.waitForTimeout(600); const t=await p.textContent('.fa-rec').catch(()=>''); ok(/agree with the opening balances/.test(t),w+': agrees with the opening balances from the trial balance'); }
 await p.evaluate(()=>location.hash='leases'); await p.waitForTimeout(500); await shot(p,'x3-lease-rec');
 // post everything to 31 Aug 2026 and compare again
 await p.evaluate(()=>{ bkIfrsRun(S,['lease','leasepay','loan','loanpay','prepay','grant'],ifrsUpTo()); dirty(); });
 for(const [h,w] of [['leases','lease'],['loans','loan'],['prepay','prepay'],['grants','grant']]){ await p.evaluate(([x,w])=>{ EX_AT[w]='now'; if(location.hash==='#'+x) rerender(); else location.hash=x; },[h,w]); await p.waitForTimeout(600); const t=await p.textContent('.fa-rec').catch(()=>''); if(!/agree with the ledger/.test(t)) console.log(t.replace(/\s+/g,' ').slice(0,600)); ok(/agree with the ledger/.test(t),w+': after posting, agrees with the ledger at '+await p.evaluate(()=>ifrsUpTo())); }
 const pl=await p.evaluate(()=>{ const J=S.books.docs.jnl.filter(d=>d.src&&d.status!=='void'); return {start:J.some(d=>/commencement/i.test(d.ref)),int:J.filter(d=>/Leases: interest/.test(d.ref)).length,bank:S.books.docs.bank.filter(d=>d.src).length}; });
 const nm=await p.evaluate(()=>ymDiff('2026-01',ymOf(ifrsUpTo()))+1); ok(!pl.start&&pl.int===nm&&pl.bank>=16,'no commencement entry for the existing lease; a month of interest and depreciation for each month of interest and depreciation; lease and loan payments posted to the bank');
 // a new lease dated before the start is refused
 await p.evaluate(()=>location.hash='leases.new'); await p.waitForTimeout(600); await p.click('.fa-kind [data-k=new]'); await p.waitForTimeout(300); await p.fill('#ix-name','Van'); await p.fill('#ix-start','2025-06-01'); await p.fill('#ix-payment','1000'); await p.click('[data-act=lease-save]'); await p.waitForTimeout(300);
 ok(/choose Existing lease/.test(await p.textContent('body')),'a new lease dated before the books start is refused');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
