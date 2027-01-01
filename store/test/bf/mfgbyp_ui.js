// Browser test: by-products and subcontract work on a bill of materials, through to the ledger. Needs: bash static.sh; node mkprev.js
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const errs=[]; const c=await b.newContext({viewport:{width:1440,height:900}}); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>{ errs.push('dialog: '+d.message()); d.dismiss(); });
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200); await p.evaluate(async()=>{ await ACTS['try-demo'](); }); await p.waitForTimeout(1500); await p.click('[data-act="guide-x"]').catch(()=>{});
  const go=async h=>{ await p.evaluate(x=>{ location.hash=x; },h); await p.waitForTimeout(600); }; const T=()=>p.evaluate(()=>document.querySelector('#main').innerText);
  const pick=async(name,text)=>{ const box=p.locator(`.cbx[data-name="${name}"] input.inp`).last(); await box.click(); await box.fill(text); await p.waitForTimeout(250); await p.keyboard.press('Enter'); await p.waitForTimeout(400); };
  const toastOf=()=>p.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | '));
  /* a by-product item with a known cost, and stock of every component so nothing is short */
  const X=await p.evaluate(()=>{ const B=BKS(), C=B.controls, M=bkMfg(S); const bom=M.boms.find(x=>x.status==='active'); const it=B.items.find(i=>i.id===bom.item);
    const bp={id:bkNewId('I'),code:'PULP-T',desc:'Fruit pulp for animal feed',type:'stock',kind:'goods',unit:'kg',salePrice:4,costPrice:2.5,salesAcc:C.sales,cosAcc:C.cos,invAcc:C.inventory,purchAcc:C.purchases,taxSale:'S',taxPurch:'S',reorder:0,openQty:0,openCost:0,active:true}; B.items.push(bp);
    const adj={id:bkNewId('adj'),no:bkTakeNo('adj'),date:todayISO(),status:'posted',notes:'test stock',lines:bom.comps.map(c=>{ const ci=B.items.find(i=>i.id===c.item); return {item:c.item,qty:1000000,cost:bkNum(ci.costPrice)||1,desc:''}; })};
    dirty(); bkInvalidate(); const st=bkMfgStd(S,bom,bkMfgUnitCost(S)); return {bom:bom.id,batch:bkNum(bom.batch)||1,item:it.id,desc:it.desc,bp:bp.id,supp:B.suppliers[0].id,suppName:B.suppliers[0].name,unit0:st.unit,oh0:st.oh,onHand:JSON.stringify(bom.comps.map(c=>(bkLedger(S).stock[c.item]||{}).qty||0))}; });
  await go('bom.'+X.bom); ok(/Work sent out \(subcontract\)/.test(await T())&&/By-products from one batch/.test(await T()),'the bill of materials has cards for work sent out and by-products');
  await p.click('[data-act="bb-add"]'); await pick('bb.0',X.desc); await p.click('[data-act="bom-save"]'); ok(/cannot be the product itself/.test(await toastOf()),'the product cannot be its own by-product');
  await pick('bb.0','Fruit pulp'); await p.fill('[data-bb="0"]',String(X.batch*0.2)); await p.click('[data-act="bs-add"]'); await p.fill('[data-bs="0.cost"]','0.5'); await p.click('[data-act="bom-save"]'); await p.waitForTimeout(300); ok(/needs a description/.test(await toastOf()),'work sent out needs a description');
  await p.fill('[data-bs="0.name"]','Shrink sleeving'); await p.selectOption('[data-bs="0.supp"]',X.supp); await p.waitForTimeout(700); await p.click('[data-act="bom-save"]'); await p.waitForTimeout(600);
  const st=await p.evaluate(x=>{ const bom=bkMfg(S).boms.find(b=>b.id===x.bom); const s=bkMfgStd(S,bom,bkMfgUnitCost(S)); return {byp:(bom.byp||[]).length,subs:(bom.subs||[]).length,unit:s.unit,oh:s.oh,bypv:s.bypv,sub:s.sub}; },X);
  ok(st.byp===1&&st.subs===1,'by-product and subcontract line saved on the bill');
  ok(Math.abs(st.bypv-0.5)<1e-6&&Math.abs(st.sub-0.5)<1e-6,'by-product is worth 0.2 kg x 2.50 = 0.50 per unit; work sent out costs 0.50 per unit');
  ok(Math.abs(st.oh-(X.oh0+0.5))<1e-4&&Math.abs(st.unit-X.unit0)<1e-4,'standard cost = before + 0.50 work sent out - 0.50 by-product ('+st.unit+')');
  /* a work order through to the ledger */
  const wid=await p.evaluate(x=>{ const w=mfgNewWO({item:x.item,qty:x.batch*2}); w.no=bkTakeNo('wo'); w.status='released'; w.snap=bkMfgSnap(S,w); w.released=todayISO(); docsOf('wo').push(w); dirty(); bkInvalidate(); return w.id; },X);
  ok(await p.evaluate(id=>{ const w=docBy('wo',id); return w.snap.byp.length===1&&w.snap.subs.length===1&&Math.abs(w.snap.std.byp-0.5)<1e-6; },wid),'the released order keeps its own copy of the by-product and the work sent out');
  await go('wo.'+wid); ok(await p.locator('[data-act="wo-subpo"]').count()===1,'the work order offers to order the subcontract work'); const po0=await p.evaluate(()=>docsOf('po').length); await p.click('[data-act="wo-subpo"]'); await p.waitForTimeout(600);
  ok(await p.evaluate(a=>{ const d=docsOf('po').slice(-1)[0]; return docsOf('po').length===a.n+1&&d.supp===a.x.supp&&d.lines[0].qty===a.x.batch*2&&d.lines[0].price===0.5&&/Shrink sleeving/.test(d.lines[0].desc)&&!d.lines[0].item&&!!d.lines[0].acc; },{n:po0,x:X}),'one purchase order to the supplier: order quantity x 0.50, as a non-stock line');
  await go('wo.'+wid); await p.click('[data-act="wo-subpo"]'); await p.waitForTimeout(300); ok(await p.evaluate(n=>docsOf('po').length===n+1&&!!document.querySelector('#modal'),po0),'asking again lists the order instead of making a second one'); await p.click('[data-act="close-modal"]');
  await go('prd.new'); await p.selectOption('#pd-wo',wid); await p.waitForTimeout(500); ok(/By-products that go into stock/.test(await T())&&/Fruit pulp/.test(await T()),'recording output shows the by-product that will go into stock');
  await p.click('[data-act="prd-post"]'); await p.waitForTimeout(900);
  const L=await p.evaluate(a=>{ bkInvalidate(); const L=bkLedger(S); const w=docBy('wo',a.wid); const P=L.mfg.wo[w.id]; const d=docsOf('prd').slice(-1)[0]; let s=0; Object.values(L.bal||{}).forEach(v=>{ s+=+v||0; }); return {bpQty:(L.stock[a.x.bp]||{}).qty,bpVal:(L.stock[a.x.bp]||{}).value,byp:d.byp,wip:P.wip,fg:P.fg,mat:P.mat,lab:P.lab,oh:P.oh,bypv:P.byp,sum:s,good:d.good}; },{wid,x:X});
  ok(Math.abs(L.bpQty-X.batch*2*0.2)<1e-6&&Math.abs(L.bpVal-X.batch*2*0.5)<0.011,'the by-product is in stock: '+L.bpQty+' kg worth '+L.bpVal);
  ok(Math.abs(L.bypv-X.batch*2*0.5)<0.011,'its value came out of work in progress');
  ok(Math.abs(L.wip)<0.06,'nothing is left in work in progress: materials + labour + overheads = finished goods + by-product (left '+L.wip+')');
  ok(Math.abs(L.sum)<0.01,'the ledger balances');
  await p.evaluate(wid=>{ const w=docBy('wo',wid); w.status='done'; dirty(); },wid); await go('wo.'+wid); await p.click('[data-act="wo-close"]').catch(()=>{}); await p.waitForTimeout(300); await p.click('[data-act="wo-close-go"]').catch(()=>{}); await p.waitForTimeout(600);
  const V=await p.evaluate(wid=>{ bkInvalidate(); const w=docBy('wo',wid); const P=bkLedger(S).mfg.wo[wid]; return {st:w.status,v:P.var,wip:P.wip}; },wid); ok(V.st!=='closed'||Math.abs(V.v)<0.06,'closing the order posts no material variance (status '+V.st+', variance '+V.v+')');
  /* voiding takes the by-product out again */
  const pid=await p.evaluate(()=>docsOf('prd').slice(-1)[0].id); if(V.st!=='closed'){ await go('prd.'+pid); await p.click('[data-act="prd-void"]'); await p.click('[data-act="prd-void-go"]'); await p.waitForTimeout(600); ok(await p.evaluate(x=>{ bkInvalidate(); const q=(bkLedger(S).stock[x.bp]||{}).qty||0; return Math.abs(q)<1e-6; },X),'voiding the output takes the by-product out of stock again'); }
  await go('reports.mfg-cost'); ok(/Product costing/.test(await T()),'product costing report still opens');
  ok(!errs.length,'no page errors or pop-ups '+JSON.stringify(errs.slice(0,3)));
  await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.log('CRASH',e.message.slice(0,700)); process.exit(1); });
