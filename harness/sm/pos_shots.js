const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => { const b = await chromium.launch(); for (const [W,H,tag] of [[1366,860,'d'],[820,1180,'t'],[390,844,'m']]) { const c = await b.newContext({ viewport: { width: W, height: H } }); const p = await c.newPage(); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200); await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Sally'); await p.fill('input[name=email]', 's'+tag+'@x.test'); await p.fill('input[name=password]', 'point of sale 26'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  await p.evaluate(() => { posSetup(); S.books.items.slice(0,8).forEach(i=>i.posQuick=true); location.hash = 'pos'; }); await p.waitForTimeout(500); await p.click('.pos-regbtn'); await p.click('[data-act="pos-open"]'); await p.waitForTimeout(600);
  await p.evaluate(() => { const its=S.books.items.filter(i=>i.active!==false); posAddItem(its[0]); posAddItem(its[0]); posAddItem(its[2]); posAddItem(its[4]); }); await p.fill('#pos-q','co'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/claude-0/cl/pos-till-'+tag+'.png' });
  if(tag==='d'){ await p.fill('#pos-q',''); await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300); await p.fill('#pay-amt','50'); await p.click('.pos-tend [data-k="card"]'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/claude-0/cl/pos-pay.png' });
    await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1000); await p.screenshot({ path: '/tmp/claude-0/cl/pos-done.png' });
    const html=await p.evaluate(()=>posSlipHTML(POS.last)); const q=await c.newPage(); await q.setViewportSize({width:340,height:900}); await q.setContent(html); await q.screenshot({path:'/tmp/claude-0/cl/pos-slip.png',fullPage:true});
    await p.click('[data-act="pos-next"]'); await p.click('[data-act="pos-close"]'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/claude-0/cl/pos-close.png' }); await p.evaluate(()=>closeModal());
    await p.evaluate(() => { location.hash = 'pos-setup'; }); await p.waitForTimeout(600); await p.screenshot({ path: '/tmp/claude-0/cl/pos-setup.png', fullPage: true }); }
  await c.close(); } await b.close(); })();
