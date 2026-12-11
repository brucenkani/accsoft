// Existing provisions, decommissioning, lessor leases, share-based payments and lease changes, reconciled with the trial balance.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
 await p.fill('input[name=name]','Bruce'); await p.fill('input[name=email]','g@x.test'); await p.fill('input[name=password]','bruce password 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
 await p.evaluate(async()=>{ WZ={step:3,name:'Takeover Ltd',regNo:'',country:'ZM',etype:'pty',vatReg:false,vatNo:'',currencyName:'Zambian Kwacha',symbol:'K',yeMonth:12,yearEnd:'2026-12-31',start:'2026-01-01',mode:'books'}; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
 await p.evaluate(()=>{ S.accounts.push({acc:'BS-1611',desc:'Decommissioning provision',cls:'B-16G'}); const g={}; const put=(acc,v)=>{ g[acc]={dr:v>0?v:0,cr:v<0?-v:0}; };
   put(bkIfrsAcc(S,'leaseLiab'),-100000); put(bkIfrsAcc(S,'rouCost'),150000); put(bkIfrsAcc(S,'rouAD'),-60000); put('BS-1610',-25000); put('BS-1611',-40000); put(bkIfrsAcc(S,'lessorSL'),6000); put('BS-1305',-4000); put(bkIfrsAcc(S,'sbpRes'),-1500); put('BS-BB1',600000); put(BKS().controls.re,-525500);
   OBF={gl:g,q:'',all:false}; if(obWrite(true)) throw new Error('unbalanced'); dirty(); rerender(); });
 await p.waitForTimeout(600);
 const card=await p.textContent('.ex-detect').catch(()=>''); ok(/Provisions of 65,000\.00/.test(card)&&/straight-lining balance of 6,000\.00/.test(card),'dashboard: provisions and the lessor straight-lining balance with nothing recorded are listed');
 // provision through the form
 await p.evaluate(()=>location.hash='provisions.new'); await p.waitForTimeout(700); ok(await p.locator('.fa-kind button').count()===2,'provision: new or existing');
 await p.click('.fa-kind [data-k=existing]'); await p.waitForTimeout(400);
 await p.fill('#ix-name','Legal claim'); await p.selectOption('#ix-srcAcc','BS-1610'); await p.waitForTimeout(300); await p.fill('#ix-openBal','25000'); await p.fill('#ix-estimates-0-amount','30000'); await p.fill('#ix-estimates-0-settle','2027-12-31'); await p.waitForTimeout(300);
 const pd=await p.textContent('#ex-der'); ok(/9\.5\d% a year \(worked out\)/.test(pd)&&/Difference from the balancenone/.test(pd),'provision: discount rate worked out from the balance (about 9.5%) so the present value equals it');
 await shot(p,'y1-prov'); await p.click('[data-act=pv-save]'); await p.waitForTimeout(600);
 // the others (as the forms would save them)
 await p.evaluate(()=>{ const I=ifrsI();
   I.decoms.push({id:'D1',name:'Restore site',mode:'existing',srcAcc:'BS-1611',openBal:40000,expCost:50000,settle:'2030-12-31',rate:'',assetAcc:'BS-0010',adAcc:'BS-0110',openCarry:0,estimates:[]});
   I.decoms[0].rate=exImpliedRate(50000,40000,'2025-12-31','2030-12-31'); decomAcc(S,I.decoms[0]);
   I.lessor.push({id:'O1',name:'Shop 3',mode:'existing',openSL:6000,payment:10000,freq:1,nextPay:'2026-01-01',paysLeft:24,escalation:0,revAcc:'',start:'2025-12-31',term:24});
   I.sbp.push({id:'S1',name:'Phantom shares',mode:'existing',settle:'cash',grantDate:'2025-01-01',units:1000,fv:12,vestMonths:36,forfeit:0,forfeits:[],fvs:[],srcAcc:'BS-1305',openBal:4000});
   I.sbp.push({id:'S2',name:'Options 2025',mode:'existing',settle:'equity',grantDate:'2025-07-01',units:600,fv:10,vestMonths:24,forfeit:0,forfeits:[],fvs:[]});
   I.leases.push({id:'L1',name:'Head office',mode:'existing',openLiab:100000,rouCost:150000,rouAD:60000,payment:3000,freq:1,timing:'advance',nextPay:'2026-01-01',paysLeft:40,escalation:0,autoPay:'B1',xmods:[{date:'2026-07-01',payment:3500,nextPay:'2026-07-01',paysLeft:30,rate:''}]});
   dirty(); rerender(); });
 await p.waitForTimeout(500);
 ok(await p.evaluate(()=>!exDetect().length),'once recorded, nothing is left to take over');
 for(const [h,w] of [['provisions','prov'],['decom','decom'],['lessor','lessor'],['sbp','sbp'],['leases','lease']]){ await p.evaluate(x=>location.hash=x,h); await p.waitForTimeout(600); const t=await p.textContent('.fa-rec').catch(()=>''); if(!/agree with the opening balances/.test(t)) console.log(t.replace(/\s+/g,' ').slice(0,400)); ok(/agree with the opening balances/.test(t),w+': agrees with the opening balances'); }
 await p.evaluate(()=>{ bkIfrsRun(S,['lease','leasepay','prov','decom','lessor','sbp'],ifrsUpTo()); dirty(); });
 for(const [h,w] of [['provisions','prov'],['decom','decom'],['lessor','lessor'],['sbp','sbp'],['leases','lease']]){ await p.evaluate(([x,w])=>{ EX_AT[w]='now'; if(location.hash==='#'+x) rerender(); else location.hash=x; },[h,w]); await p.waitForTimeout(600); const t=await p.textContent('.fa-rec').catch(()=>''); if(!/agree with the ledger/.test(t)) console.log(t.replace(/\s+/g,' ').slice(0,400)); ok(/agree with the ledger/.test(t),w+': after posting, agrees with the ledger'); }
 const r=await p.evaluate(()=>{ const L=L_(); const at='2026-09-30'; /* the balances checked below are those at the end of September, whatever today's date is */ const b=a=>bkAccBalance(L,a,at); const l=ifrsI().leases[0]; const s=leaseSchedule(l); const J=S.books.docs.jnl.filter(d=>d.src&&d.status!=='void');
   return {src:b('BS-1610'),sl:b(bkIfrsAcc(S,'lessorSL')),mod:!!J.find(d=>/Lease changed/.test(d.ref)),end:s.rows[s.rows.length-1].close,n:s.rows.length,ev:s.events[0],unw:J.filter(d=>/Provision: Legal/.test(d.ref)).length,sbpL:-b(ifrsI().sbp[0].acc)}; });
 ok(Math.abs(r.src)<0.01,'the provision was moved out of Other provisions into its own account');
 ok(Math.abs(r.sl-3750)<0.01,'lessor: straight-lining balance runs down evenly (3,750 at the end of September)');
 ok(r.mod&&r.end===0&&r.n===36&&r.ev.delta>0,'lease changed in July: liability remeasured up, right-of-use asset adjusted, runs to nil after 36 months');
 ok(Math.abs(r.sbpL-7000)<0.01,'cash-settled award: liability 7,000 at the end of September');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
