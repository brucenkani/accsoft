const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs');
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:950}});
  const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n')[1]));
  await p.goto('http://localhost:8765/app.html'); await p.waitForTimeout(2000);
  const go=async h=>{ await p.evaluate(h=>location.hash=h,h); await p.waitForTimeout(400); };
  const pick=async(sel,text)=>{ await p.click(sel+' input.inp'); await p.fill(sel+' input.inp',text); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(200); };
  await go('inv.new'); await p.screenshot({path:'inv_new.png'});
  await pick('.cbx[data-name="df.cust"]','Fresh'); 
  const itemBox=await p.$('.lines .cbx'); const nm=await itemBox.getAttribute('data-name'); await pick(`.cbx[data-name="${nm}"]`,'OJ1');
  await p.fill('[data-dl="0.qty"]','100'); await p.waitForTimeout(300);
  await p.screenshot({path:'inv_fill.png'});
  const before=await p.evaluate(()=>S.books.docs.inv.length);
  await p.click('.actionbar button.pri'); await p.waitForTimeout(700);
  console.log('inv', before, await p.evaluate(()=>{ const d=S.books.docs.inv[S.books.docs.inv.length-1]; return [d.no,d.status,d.cust,JSON.stringify(d.lines),location.hash]; }));
  await p.screenshot({path:'inv_posted.png'});
  await p.click('text=Receive payment').catch(e=>console.log('norcv')); await p.waitForTimeout(600); await p.screenshot({path:'rcp_new.png'});
  await p.click('.actionbar button.pri'); await p.waitForTimeout(600);
  console.log('rcp', await p.evaluate(()=>{ const d=S.books.docs.rcp[S.books.docs.rcp.length-1]; return [d.no,d.amount,JSON.stringify(d.alloc),location.hash]; }));
  // journal
  await go('jnl.new'); await p.screenshot({path:'jnl_new.png'});
  console.log('issues', await p.evaluate(()=>bkLedger(S).issues.filter(i=>i.lvl==='err').length));
  // feed page with CSV import through function
  await go('feed'); await p.screenshot({path:'feed.png'});
  await go('recon'); await p.screenshot({path:'recon.png'});
  await go('dash'); await p.waitForTimeout(600); await p.screenshot({path:'dash.png'});
  console.log(errs.join('\n')); await b.close(); })();
