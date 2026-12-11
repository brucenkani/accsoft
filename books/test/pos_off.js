// A till on bizmanager.co.za (PHP test server on :8770, installable web app) that loses its connection: the page still
// opens, the till keeps selling from what the device kept, and when the connection is back the slips are sent, the
// shift can be cashed up and the books are right. Someone without a till on the device gets the plain offline page.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const { execSync } = require('child_process');
const U = 'http://localhost:8770/'; const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const stop = () => { execSync("pkill -f 'php -S localhos[t]:8770' || true"); };
const start = () => { execSync("cd /home/claude/site/public_html && (AFS_CONFIG=/home/claude/server/test/config.php setsid nohup php -S localhost:8770 /home/claude/server/test/router.php > /tmp/claude-0/php8770.log 2>&1 < /dev/null &)"); };
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1366, height: 860 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept(d.defaultValue()));
  await p.addInitScript(() => { window.print = () => {}; window.AFS_RETRY_MS = 3000; try { window.__it = localStorage.getItem('t.it'); } catch (e) {} });
  try {
    await p.goto(U); await p.waitForTimeout(2500);
    await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Olu Offline'); await p.fill('input[name=email]', 'olu' + Date.now() + '@till.test'); await p.fill('input[name=password]', 'offline till 26'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(2000);
    require('child_process').execFileSync('php', ['-r', "$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec('UPDATE users SET email_verified_at=1');"]); await p.reload(); await p.waitForTimeout(2000); /* accounts confirm their email before working */
    await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(3000);
    await p.evaluate(() => { S.books.lockDate = ''; posSetup(); const it = S.books.items.find(i => i.type === 'stock' && i.active !== false); it.posQuick = true; it.posPrice = 11.5; it.barcode = '6009990001112'; window.__it = it.id; localStorage.setItem('t.it', it.id); dirty(); });
    await p.waitForTimeout(3500); ok(await p.evaluate(() => !CO.pending), 'point of sale set up and saved');
    await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(800); await p.click('.pos-regbtn'); await p.waitForTimeout(500); await p.fill('#pos-float', '100'); await p.click('[data-act="pos-open"]'); await p.waitForTimeout(3500);
    await p.evaluate(async () => { const it = S.books.items.find(i => i.id === window.__it); POS.cart = posNewCart(); POS.cart.lines.push(posLine(it)); const t = posTotals(POS.cart.lines); PAY = { due: t.total, tenders: [{ kind: 'cash', amount: t.total }], kind: 'sale' }; await posComplete(posBuildSale()); closeModal(); });
    await p.waitForTimeout(1500); const stock0 = await p.evaluate(() => posOnHand(window.__it));
    const snap = await p.evaluate(async () => { const s = await posKv('snap:' + CO.id); return s && { items: s.data.books.items.length, shift: s.data.books.pos.shifts.some(x => x.status === 'open'), accounts: s.data.accounts.length, docs: !!s.data.books.docs }; });
    ok(snap && snap.items > 0 && snap.shift && !snap.docs && snap.accounts === 0, 'the device keeps what the till needs (items, prices, the open shift), not the books');
    const cached = await p.evaluate(async () => { const out = []; for (const k of await caches.keys()) { const cc = await caches.open(k); for (const r of await cc.keys()) out.push(k + ' ' + new URL(r.url).pathname); } return out; });
    ok(cached.includes('afs-page /') && !cached.some(x => /\/api\//.test(x)), 'the app page is kept for opening without a connection; no server answers are');
    // the connection drops, and the till is reopened (a restart, or the app opened again)
    stop(); await sleep(800); await p.reload().catch(() => {}); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => typeof POS_OFF !== 'undefined' && POS_OFF === true), 'no connection: the app opens from the device');
    ok(/No connection/.test(await p.textContent('.off-bar')) && !!(await p.$('#pos-q')), 'straight into the till, with a clear "No connection" bar');
    const oh1 = await p.evaluate(async () => { await posLiveRefresh(); return [posOnHand(window.__it), S.books.items_stock[window.__it], POS_LIVE.sold[window.__it]]; }); ok(oh1[0] === stock0, 'stock at the till as it was when the connection dropped (' + stock0 + ' / ' + oh1.join(',') + ')');
    // sell without a connection: a scan, cash with change; and a card sale
    await p.fill('#pos-q', '6009990001112'); await p.press('#pos-q', 'Enter'); await p.fill('#pos-q', '6009990001112'); await p.press('#pos-q', 'Enter'); await p.waitForTimeout(200);
    await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300); await p.fill('#pay-amt', '50'); await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1500);
    const o1 = await p.evaluate(() => ({ last: POS.last, q: posQueue().length })); ok(o1.last && o1.last.total === 23 && o1.last.change === 27 && o1.q === 1, 'sold without a connection: R23.00, change R27.00, slip ' + (o1.last && o1.last.no) + ' kept on the device');
    await p.click('[data-act="pos-next"]');
    await p.evaluate(async () => { const it = S.books.items.find(i => i.id === window.__it); POS.cart = posNewCart(); POS.cart.lines.push(posLine(it)); const t = posTotals(POS.cart.lines); PAY = { due: t.total, tenders: [{ kind: 'card', amount: t.total, ref: 'OFF1' }], kind: 'sale' }; await posComplete(posBuildSale()); closeModal(); });
    ok(await p.evaluate(() => posQueue().length) === 2, 'a second slip, also kept');
    await p.click('[data-act="pos-close"]'); await p.waitForTimeout(500); ok(/connection is back/.test(await p.textContent('body')) && !(await p.$('#modal')), 'the shift cannot be closed without a connection (closing posts it to the books)');
    await p.click('[data-act="pos-layby"]'); await p.waitForTimeout(300); ok(/need a connection/.test(await p.textContent('body')), 'lay-bys wait for the connection (they are kept with the company)');
    // a reload while still offline keeps everything
    await p.reload().catch(() => {}); await p.waitForTimeout(3000); ok(await p.evaluate(() => POS_OFF && posQueue().length === 2 && !!posShift()), 'opened again while still offline: the shift and both slips are still there');
    // the connection is back
    start(); await sleep(1200); await p.waitForTimeout(9000);
    const back = await p.evaluate(async () => ({ off: typeof POS_OFF !== 'undefined' && POS_OFF, me: !!ME, co: !!(CO && !CO.offline), q: posQueue().length, n: (await POS_STORE.list({ shift: posShift().id })).length, hash: location.hash }));
    ok(!back.off && back.me && back.co && back.hash === '#pos', 'back online: signed in, the company open, still on the till');
    ok(back.q === 0 && back.n === 3, 'the slips made without a connection are stored with the company (' + back.n + ' in the shift, ' + back.q + ' waiting)');
    await p.click('[data-act="pos-close"]'); await p.waitForTimeout(1000); await p.click('[data-act="pos-close-go"]'); await p.waitForTimeout(2000); await p.evaluate(() => closeModal()); await p.waitForTimeout(3500);
    const post = await p.evaluate(() => { bkInvalidate(); const L = bkLedgerCached(S); const sh = S.books.pos.shifts[0]; return { status: sh.status, gross: sh.summary.gross, stock: (L.stock[window.__it] || {}).qty, issues: bkIntegrity(S).filter(i => i.lvl === 'err').length, pending: CO.pending }; });
    ok(post.status === 'closed' && Math.abs(post.gross - 46) < 0.005 && post.stock === stock0 - 3 && !post.issues, 'cashed up and posted: R46.00 of sales, 3 items out of stock, the books pass every check');
    // someone without a till on this device gets the plain offline page
    const c2 = await b.newContext(); const p2 = await c2.newPage(); await p2.goto(U); await p2.waitForTimeout(2500); await p2.reload(); await p2.waitForTimeout(1500);
    stop(); await sleep(800); await p2.reload().catch(() => {}); await p2.waitForTimeout(2500);
    ok(/You are offline/.test(await p2.textContent('body')), 'without a till on the device: the plain "You are offline" page'); start(); await sleep(1000); await c2.close();
  } finally { start(); }
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { start(); console.error(e); process.exit(1); });
