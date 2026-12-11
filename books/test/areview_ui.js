// Analytical review: the automatic procedures run on the demo company, findings can be answered, raised as review notes and signed, and the report prints.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();
 const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,200)); });
 await p.clock.install({ time: new Date('2026-12-31T08:00:00Z') });
 await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
 await p.evaluate(()=>{ ACTS['try-demo'](); }); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ location.hash='areview'; }); await p.waitForTimeout(1200);
 ok(await p.locator('h1',{hasText:'Analytical review'}).count()===1,'page opens');
 const n=await p.locator('.ar-f').count(); ok(n>5,'findings listed: '+n);
 await p.screenshot({path:'/home/claude/out/ar-top.png'});
 const menu=await p.evaluate(()=>JSON.stringify(menuModel()).includes('"areview"')); ok(menu,'menu has Analytical review');
 // respond + status
 const first=p.locator('.ar-f').first(); const title=await first.locator('.ar-fh b').innerText();
 await first.locator('textarea').fill('Explained by management: price increase in March, agreed to price list.'); await first.locator('textarea').blur();
 await first.locator('select').selectOption('explained'); await p.waitForTimeout(600);
 ok(await p.locator('.ar-f').count()===n-1,'dealt-with finding leaves the open list');
 await p.evaluate(()=>{ location.hash='areview.done'; }); await p.waitForTimeout(600);
 ok((await p.locator('.ar-f').count())===1&&(await p.locator('.ar-f textarea').inputValue()).includes('price increase'),'response kept under Dealt with');
 // sign disabled while open
 ok(await p.locator('[data-act="ar-sign"]').isDisabled(),'cannot sign while findings are open');
 // report
 await p.evaluate(()=>{ location.hash='areview'; }); await p.waitForTimeout(500);
 const html=await p.evaluate(()=>arReportHTML()); ok(/Analytical review report/.test(html)&&/Procedures that remain for the practitioner/.test(html)&&/price increase in March/.test(html),'report has findings, response and remaining procedures');
 ok(/not an auditor/.test(html),'report states it is not an auditor\'s report');
 await p.click('[data-act="ar-report"]'); await p.waitForTimeout(1500); await p.screenshot({path:'/home/claude/out/ar-preview.png'});
 await p.evaluate(()=>{ try{ closeModal(); }catch(e){} }); 
 require('fs').writeFileSync('/home/claude/out/ar-report.html','<!doctype html><meta charset=utf-8><style>body{font:14px/1.5 Georgia,serif;max-width:800px;margin:30px auto;color:#0b1d3a}table{border-collapse:collapse;width:100%}td,th{border:1px solid #c9d2df;padding:4px 7px;text-align:left;vertical-align:top}</style>'+html);
 // engagement file integration
 await p.evaluate(()=>{ location.hash='wp'; }); await p.waitForTimeout(600); ok(await p.locator('a[href="#areview"]').count()>=1,'engagement file start page links to the review');
 await p.click('[data-act="wp-start"]'); await p.waitForTimeout(800); ok(await p.locator('.wp-nav a[href="#areview"]').count()===1,'engagement file nav has the tab');
 await p.evaluate(()=>{ location.hash='wp.area-revenue'; }); await p.waitForTimeout(800); ok(await p.locator('.ar-wp').count()===1,'area page shows its findings');
 await p.evaluate(()=>{ location.hash='areview'; }); await p.waitForTimeout(800);
 await p.locator('[data-act="ar-note"]').first().click(); await p.waitForTimeout(600); const notes=await p.evaluate(()=>wpFile().notes.length); ok(notes===1,'finding raised as a review note');
 // clear all, sign
 await p.evaluate(()=>{ const R=arRun(); const A=arStore(); R.findings.forEach(f=>{ A.resp[f.id]=Object.assign(A.resp[f.id]||{}, {status:'explained',by:'T',at:new Date().toISOString()}); }); dirty(); rerender(); }); await p.waitForTimeout(600);
 ok(!(await p.locator('[data-act="ar-sign"]').isDisabled()),'can sign once all are dealt with');
 await p.click('[data-act="ar-sign"]'); await p.waitForTimeout(600); ok(await p.locator('[data-act="ar-unsign"]').count()===1,'signed'); ok(await p.evaluate(()=>!!(wpFile().comp.an||{}).ok),'completion item for final analytical review ticked');
 await p.locator('[data-arman]').first().check(); await p.waitForTimeout(500); ok(await p.evaluate(()=>Object.keys(arStore().man).length===1),'manual procedure ticked');
 await p.screenshot({path:'/home/claude/out/ar-bottom.png',fullPage:true});
 // scenarios: the engine reads the entity and its circumstances
 const sc=await p.evaluate(()=>{ const scen=fn=>{ const keep=JSON.stringify(S); let o; try{ fn(); AR_C=null; _M=null; _bkL=null; const X=arRun(); o={ids:X.findings.map(f=>f.id),prof:X.profLines.join(' '),man:arManual(X).map(g=>g[2].map(i=>i[0])).flat(),risk:X.risk.length,pic:X.picture.length}; }catch(e){ o={err:e.message}; } const T=JSON.parse(keep); Object.keys(S).forEach(k=>delete S[k]); Object.assign(S,T); AR_C=null; _M=null; _bkL=null; return o; };
   return {base:scen(()=>{}),novat:scen(()=>{ S.books.vatRegistered=false; }),sole:scen(()=>{ S.company.entityType='sole'; }),trust:scen(()=>{ S.company.entityType='trust'; }),npo:scen(()=>{ S.company.entityType='npo'; }),body:scen(()=>{ S.company.entityType='bodycorp'; }),audit:scen(()=>{ S.company.assurance='audit'; }),tb:scen(()=>{ S.company.dataMode='tb'; })}; });
 ok(!Object.values(sc).some(x=>x.err),'every scenario runs '+Object.entries(sc).filter(x=>x[1].err).map(x=>x[0]+': '+x[1].err).join('; '));
 ok(sc.base.risk>5&&sc.base.pic>=3&&/private company/i.test(sc.base.prof),'profile, narrative and risk ratings are built');
 ok(sc.novat.ids.includes('ent-vatreg')&&!sc.base.ids.includes('ent-vatreg'),'unregistered above the VAT threshold is found');
 ok(sc.sole.ids.includes('ent-owntax')&&!sc.sole.man.includes('law-cipc'),'sole proprietor: tax in the business flagged, no CIPC step');
 ok(sc.trust.ids.includes('ent-trust')&&sc.trust.man.includes('law-trust'),'trust: retained income and Master filings');
 ok(sc.npo.ids.includes('ent-npodist')&&sc.npo.man.includes('est-funds'),'non-profit: distributions flagged, restricted funds step');
 ok(sc.body.ids.includes('ent-reserve')&&sc.body.man.includes('law-csos'),'body corporate: reserve fund and CSOS');
 ok(sc.audit.man.includes('law-ri45')&&!sc.audit.man.includes('law-ri29')&&sc.base.man.includes('law-ri29'),'procedures follow the engagement type');
 ok(/imported trial balance/.test(sc.tb.prof),'trial balance only is recognised');
 // trial-balance-only company: no books
 const tbOnly=await p.evaluate(()=>{ const keep=S.company.dataMode; S.company.dataMode='tb'; AR_C=null; _M=null; let r; try{ const R=arRun(); r={n:R.findings.length,skipped:R.procs.filter(x=>x.na).length,books:R.books}; }catch(e){ r={err:e.message}; } S.company.dataMode=keep; AR_C=null; _M=null; return r; });
 ok(!tbOnly.err&&tbOnly.books===false&&tbOnly.skipped>10,'runs on a trial balance only: '+JSON.stringify(tbOnly));
 ok(!errs.length,'no page errors '+errs.slice(0,3).join(' | '));
 await b.close(); console.log(fails?fails+' FAILED':'ALL PASS'); process.exit(fails?1:0); })();
