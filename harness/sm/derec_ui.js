// Balances with no register are pointed out; leases ended early, loans settled early, grants repaid and prepayments cancelled are derecognised.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','Bruce'); await p.fill('input[name=email]','d@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 await p.evaluate(async()=>{ WZ={step:3,name:'Takeover Ltd',regNo:'',country:'ZM',etype:'pty',vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2026-12-31',start:'2026-01-01',mode:'books'}; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
 await p.evaluate(()=>{ const g={}; const put=(acc,v)=>{ g[acc]={dr:v>0?v:0,cr:v<0?-v:0}; };
   put(bkIfrsAcc(S,'leaseLiab'),-100000); put(bkIfrsAcc(S,'rouCost'),150000); put(bkIfrsAcc(S,'rouAD'),-60000); put('BS-1805',-500000); put(bkIfrsAcc(S,'prepay'),6000); put(bkIfrsAcc(S,'grantDef'),-48000); put('BS-0030',200000); put('BS-0130',-80000); put('BS-1610',-25000); put('BS-BB1',600000); put(BKS().controls.re,-143000); OBF={gl:g,q:'',all:false}; if(obWrite(true)) throw new Error('unbalanced');
   dirty(); if(location.hash==='#dash') rerender(); else location.hash='dash'; });
 await p.waitForTimeout(900);
 const card=await p.textContent('.ex-detect').catch(()=>''); if(!card) console.log('CARDDBG',await p.evaluate(()=>{ try{ return cur+' '+exDetectCard('dash').length+' '+document.querySelectorAll('.pagehead').length; }catch(e){ return 'E '+e.message; } })); await shot(p,'d1-detect');
 ok(/Motor Vehicles[^]*120,000|200,000\.00 cost/.test(card),'dashboard: motor vehicles in the trial balance but not in the register');
 ok(/Lease liabilities of 100,000\.00/.test(card)&&/Bank loans: 500,000\.00/.test(card)&&/Prepayments of 6,000\.00/.test(card)&&/Deferred grant income of 48,000\.00/.test(card)&&/Provisions of 25,000\.00/.test(card),'dashboard: lease, loan, prepayment, grant and provision balances with nothing recorded are listed');
 const iss=await p.evaluate(()=>model().issues.filter(i=>/not in the/.test(i.msg)).length); ok(iss>=6,'the same items are on the Overview checks ('+iss+')');
 // record them (as the forms would)
 await p.evaluate(()=>{ const I=ifrsI();
   I.leases.push({id:'L1',name:'Head office',mode:'existing',openLiab:100000,rouCost:150000,rouAD:60000,payment:3000,freq:1,timing:'advance',nextPay:'2026-01-01',paysLeft:40,escalation:0,autoPay:'B1',endDate:'2026-06-30'});
   I.loans.push({id:'N1',name:'Bank One',mode:'existing',kind:'borrowing',kind2:'amortising',acc:'BS-1805',openBal:500000,instalment:11122.22,rate:12,nextPay:'2026-01-31',autoPay:'B1',settleDate:'2026-07-15'});
   I.prepay.push({id:'Q1',name:'Insurance',kind:'prepay',mode:'existing',openBal:6000,amount:12000,from:'2025-07-01',to:'2026-06-30',expAcc:'IS-0340',cancelOn:'2026-04-15',refund:1000});
   (I.grants=I.grants||[]).push({id:'R1',name:'Equipment grant',mode:'existing',kind:'asset',openBal:48000,lifeLeft:24,amount:60000,from:'2025-07-01',repaidOn:'2026-05-10',repaidAmount:50000});
   I.assets.push(faDerive(S,faNew({id:'A1',name:'Van',cls:'B-0006G',kind:'existing',cost:200000,openAD:80000,life:60})));
   I.provisions=I.provisions||[]; I.provisions.push({id:'P1',name:'Legal claim',mode:'existing',srcAcc:'BS-1610',openBal:25000,estimates:[{date:'2025-12-31',amount:25000,settle:'',rate:0}]});
   // settlement amount: 1,000 less than the amortised cost on the day
   const o=I.loans[0]; const s=loanSchedule(Object.assign({},o,{settleDate:''})); o.settleAmount=r2(loanSchedule(o).settleBal-1000);
   dirty(); rerender(); });
 await p.waitForTimeout(600);
 console.log('LEFT',await p.evaluate(()=>JSON.stringify(exDetect().map(x=>x.title)))); ok(await p.locator('.ex-detect').count()===0,'once recorded, nothing is left to take over');
 // post everything
 console.log('RUN',await p.evaluate(()=>{ try{ return JSON.stringify(bkIfrsRun(S,['fa','lease','leasepay','loan','loanpay','prepay','grant','prov'],ifrsUpTo())).slice(0,300); }catch(e){ return 'ERR '+e.message+e.stack; } })); await p.evaluate(()=>{ bkIfrsRun(S,['fa','lease','leasepay','loan','loanpay','prepay','grant','prov'],ifrsUpTo()); dirty(); });
 const r=await p.evaluate(()=>{ const J=S.books.docs.jnl.filter(d=>d.src&&d.status!=='void'); const f=re=>J.find(d=>re.test(d.ref)); const L=L_(); const bal=a=>bkAccBalance(L,a,ifrsUpTo());
   const term=f(/Lease ended early/), settle=f(/Loan settled early/), rep=f(/grant repaid/i), can=f(/Prepayment cancelled/);
   const l=ifrsI().leases[0]; const lp=S.books.docs.bank.filter(d=>d.src&&/Lease payment/.test(d.ref)).length;
   return {term:!!term,termBal:[bal('BS-1815'),bal('BS-0035'),bal('BS-0135')],lp,settle:settle&&settle.lines.map(x=>[x.acc,x.dr,x.cr]),loanBal:bal('BS-1805'),rep:rep&&rep.lines.map(x=>[x.acc,x.dr,x.cr]),can:can&&can.lines.map(x=>[x.acc,x.dr,x.cr]),leaseAfter:leaseBalanceAt(l,'2026-07-31')}; });
 ok(r.term&&r.termBal.every(v=>Math.abs(v)<0.01)&&r.leaseAfter===0,'lease ended early: liability, right-of-use cost and accumulated depreciation all cleared ('+r.termBal.join(', ')+')');
 ok(r.lp===6,'lease payments stop after the early end (6 posted)');
 console.log('SET',r.loanBal, await p.evaluate(()=>JSON.stringify(S.books.docs.bank.filter(d=>d.src&&/Loan/.test(d.ref)).map(d=>[d.date,d.src.k,d.lines[0].amount]))), await p.evaluate(()=>JSON.stringify(S.books.docs.jnl.filter(d=>d.src&&/interest/i.test(d.ref)&&d.status!=='void').map(d=>[d.date,(d.lines.find(l=>l.acc==='BS-1805')||{}).cr])))) ; ok(r.settle&&r.settle.some(x=>x[0]==='BS-1805'&&x[1]===1000)&&r.settle.some(x=>x[0]==='IS-0846'&&x[2]===1000)&&Math.abs(r.loanBal)<0.01,'loan settled early: 1,000 gain on derecognition and the loan account is nil');
 ok(r.rep&&r.rep.some(x=>x[0]==='IS-0847'&&x[1]>0),'grant repaid: more repaid than was deferred, the excess is an expense');
 ok(r.can&&r.can.some(x=>x[0]==='IS-0340'),'prepayment cancelled: what was not refunded goes to the expense');
 // form fields
 await p.evaluate(()=>location.hash='loans.N1'); await p.waitForTimeout(700); ok(await p.locator('[data-ix=settleDate]').count()===1,'loan form: settled early section');
 await p.evaluate(()=>location.hash='leases.L1'); await p.waitForTimeout(700); ok(await p.locator('[data-ix=endDate]').count()===1,'existing lease form: ended early field');
 await p.evaluate(()=>location.hash='grants.R1'); await p.waitForTimeout(700); ok(await p.locator('[data-ix=repaidOn]').count()===1,'grant form: repaid section');
 await p.evaluate(()=>location.hash='prepay'); await p.waitForTimeout(700); ok(/Cancelled 15 Apr 2026/.test(await p.textContent('#main')),'prepayments list shows the cancellation');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
