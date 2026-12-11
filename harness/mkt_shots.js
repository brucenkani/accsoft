// Screenshots of the demo company for the marketing pages (marketing/shots/*.png and marketing/static/shot-*.jpg).
// Needs the test preview: bash /tmp/claude-0/sm/static.sh
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 860 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T08:00:00Z') });
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Demo'); await p.fill('input[name=email]', 'demo@x.test'); await p.fill('input[name=password]', 'demo pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); }); await p.waitForTimeout(2500);
  const M = '/home/claude/marketing';
  for (const [n, h] of [['invoices', 'inv'], ['payroll', 'payrun'], ['vat', process.argv[2] || 'vat'], ['statements', 'afs']]) {
    await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(2200);
    if (await p.locator('text=Show these statements').count()) { await p.click('text=Show these statements'); await p.waitForTimeout(2500); }
    if (h === 'afs') { await p.evaluate(() => { const s = document.querySelector('#afs-sopl, section.page#afs-sofp, section.page:nth-of-type(4), section.page'); if (s) s.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }); await p.waitForTimeout(600); }
    await p.screenshot({ path: M + '/shots/' + n + '.png' });
    await p.screenshot({ path: M + '/static/shot-' + n + '.jpg', type: 'jpeg', quality: 80 });
    console.log(n, h, (await p.evaluate(() => (document.querySelector('#main h1') || {}).textContent || '')).slice(0, 80)); }
  console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
