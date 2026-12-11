// Desktop: the till in the desktop app. Slips next to the company file, silent receipt printing, cash-up posting.
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
let fails=0; function r2x(x){ return Math.round(x*100)/100; }
const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{
  const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app'],env:Object.assign({},process.env,{AFS_NO_UPDATE_CHECK:'1'})}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message)); w.on('dialog',d=>d.accept());
  await w.setViewportSize({width:1366,height:860}); await w.waitForTimeout(2500);
  await w.evaluate(async()=>{ const s=sampleBooksState(); s.company.name='Desk Till Shop'; await coCreate(s); S.isSample=false; S.books.lockDate=''; await saveNow(); }); await w.waitForTimeout(1200);
  ok(await w.evaluate(()=>posTillsAllowed())===2,'the desktop licence says how many tills are covered (2)');
  await w.evaluate(()=>{ location.hash='pos-setup'; }); await w.waitForTimeout(500); await w.click('[data-act="pos-setup-go"]'); await w.waitForTimeout(600);
  const printers=await w.evaluate(()=>window.desktop.posPrinters()); ok(Array.isArray(printers),'receipt printers listed ('+printers.length+')');
  ok(!!(await w.$('#pos-printers'))&&!!(await w.$('[data-pos="hw.silent"]')),'setup offers the receipt printer and silent printing');
  await w.evaluate(()=>{ const c=S.books.pos.cfg; c.receipt.autoPrint=false; c.registers.push({id:'R2x',name:'Till 2',prefix:'T2',cashBank:c.registers[0].cashBank,active:true}); c.registers.push({id:'R3x',name:'Till 3',prefix:'T3',cashBank:c.registers[0].cashBank,active:true}); dirty(); location.hash='pos'; });
  await w.waitForTimeout(700); const offs=await w.$$('.pos-regbtn.off'); ok(offs.length===1,'the third till is not covered by the licence and cannot be chosen');
  await w.click('.pos-regbtn'); await w.fill('#pos-float','200'); await w.click('[data-act="pos-open"]'); await w.waitForTimeout(600);
  const it=await w.evaluate(()=>{ const i=S.books.items.find(x=>x.type==='stock'&&x.active!==false); i.barcode='600999'; return i.id; });
  await w.fill('#pos-q','600999'); await w.press('#pos-q','Enter'); await w.click('[data-act="pos-pay"]'); await w.waitForTimeout(300); await w.click('.pos-tend [data-k="cash"]'); await w.click('#pay-done'); await w.waitForTimeout(1500);
  const p=await w.evaluate(()=>CO_PATH); const month=new Date().toISOString().slice(0,7); const f=p+'.pos/'+month+'.jsonl';
  ok(fs.existsSync(f)&&/T1-000001/.test(fs.readFileSync(f,'utf8')),'the slip is kept next to the company file ('+f.split('/').slice(-2).join('/')+')');
  ok(!fs.readFileSync(p,'utf8').includes('T1-000001'),'and not inside the company file');
  const pr=await w.evaluate(async()=>{ const html=posSlipHTML(POS.last); return await window.desktop.posPrint({html,printer:'',widthMM:80,silent:true}); }); ok(pr&&typeof pr.ok==='boolean','silent printing answers ('+(pr.ok?'printed':pr.error)+')');
  await w.click('[data-act="pos-next"]');
  // Return: the question is asked in the app (the desktop app has no browser prompt)
  await w.click('[data-act="pos-return"]'); await w.waitForTimeout(400); const hasDlg=!!(await w.$('#uif-0'));
  if(hasDlg){ await w.fill('#uif-0','T1-000001'); await w.click('#modal [data-act="uif-ok"]'); await w.waitForTimeout(900); }
  const rt=await w.evaluate(()=>({kind:POS.cart.kind,n:POS.cart.lines.length})); ok(hasDlg&&rt.kind==='return'&&rt.n===1,'Return works in the desktop app: slip number asked in the app, the sale found');
  await w.evaluate(()=>{ POS.cart=posNewCart(); posDrawCart(); });
  // stage 2, the same as the web: live stock across two tills, a promotion, a lay-by taken and collected
  const st2=await w.evaluate(async id=>{ const B=S.books, out={}; await posLiveRefresh(); out.oh0=posOnHand(id);
    const reg=POS.reg; B.pos.shifts.push({id:posHex(12),reg:'R2x',no:'T2-Z0001',status:'open',openedAt:posStamp(),openedBy:'Till 2',float:0}); POS.reg='R2x';
    POS.cart=posNewCart(); POS.cart.lines.push(Object.assign(posLine(B.items.find(i=>i.id===id)),{qty:2})); let t=posTotals(POS.cart.lines); PAY={due:t.total,tenders:[{kind:'cash',amount:t.total}],kind:'sale'}; await posComplete(posBuildSale()); closeModal(); POS.reg=reg;
    await posLiveRefresh(); out.oh1=posOnHand(id);
    B.pos.cfg.promos=[{id:'XD',name:'Half price',type:'pct',pct:50,items:'',on:true}]; POS.cart=posNewCart(); POS.cart.lines.push(posLine(B.items.find(i=>i.id===id))); posApplyPromos(POS.cart); out.full=r2(bkNum(POS.cart.lines[0].qty)*bkNum(POS.cart.lines[0].price)); out.promo=posTotals(POS.cart.lines).total; B.pos.cfg.promos=[];
    const cu=B.customers.find(c=>!c.pos&&c.active!==false).id; POS.cart=posNewCart(); POS.cart.lines.push(posLine(B.items.find(i=>i.id===id))); POS.cart.cust=cu; ACTS['pos-layby']();
    ACTS['pay-k']({dataset:{k:'cash'}}); await ACTS['pay-done2'](document.querySelector('#pay-done')); closeModal(); const lb=B.pos.laybys[0]; out.held=posOnHand(id);
    ACTS['lb-collect']({dataset:{id:lb.id}}); await new Promise(r=>setTimeout(r,200)); ACTS['pay-k']({dataset:{k:'cash'}}); await ACTS['pay-done2'](document.querySelector('#pay-done')); closeModal();
    out.lb=lb.status; out.last=POS.last.tenders.map(x=>x.kind).join('+'); return out; },it);
  ok(st2.oh1===st2.oh0-2,'a sale on Till 2 shows at once in the stock on Till 1 ('+st2.oh0+' → '+st2.oh1+')');
  ok(Math.abs(st2.promo-r2x(st2.full/2))<0.011,'promotions apply at the desktop till ('+st2.full+' → '+st2.promo+')');
  ok(st2.held===st2.oh1-1&&st2.lb==='collected'&&st2.last==='layby+cash','lay-by: held out of stock, then collected and paid from the lay-by plus cash');
  await w.click('[data-act="pos-close"]'); await w.waitForTimeout(800); await w.click('[data-act="pos-close-go"]'); await w.waitForTimeout(1500);
  const post=await w.evaluate(()=>{ bkInvalidate(); const sh=S.books.pos.shifts[0]; return {st:sh.status,docs:sh.docs,issues:bkIntegrity(S).filter(i=>i.lvl==='err').length}; });
  ok(post.st==='closed'&&post.docs.some(d=>/^INV/.test(d))&&post.docs.some(d=>/^RCP/.test(d))&&!post.issues,'cash-up posts to the books ('+post.docs.join(', ')+')');
  await w.waitForTimeout(800); const saved=JSON.parse(fs.readFileSync(p,'utf8')); ok(saved.books.pos.shifts[0].status==='closed','the company file has the closed shift');
  // read-only company: no selling
  const ro=await w.evaluate(async p=>window.desktop.posAdd(p+'x',{id:'a'.repeat(24)}),p); ok(ro&&ro.error,'slips can only be written next to a known company file');
  ok(!errs.length,'no page errors '+errs.join(' | '));
  await app.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
