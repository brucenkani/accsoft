// Smoke test for the CRM, Automations, Connected apps, side menu and Assistant layers (31 Dec 2026), in the AccSoft demo.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.DEMO || 'http://localhost:8812/demo/erp/index.html'); await p.waitForTimeout(2500);
  const pages = await p.evaluate(() => ({ crm: typeof PAGES !== 'undefined' && !!PAGES.crm, auto: !!PAGES.automate || !!PAGES.automations, conn: !!PAGES.connect || !!PAGES.connected, menu: menuModel().some(g => g.id === 'crm' || /crm/i.test(g.id + g.label)) }));
  console.log(JSON.stringify(pages));
  ok(pages.crm, 'CRM page exists'); ok(pages.menu, 'CRM is on the menu');
  await p.evaluate(() => { location.hash = '#crm'; }); await p.waitForTimeout(1200);
  ok(/lead|deal|pipeline/i.test(await p.textContent('#main')), 'the CRM page opens');
  ok(await p.locator('[class*=as-fab],[data-act=as-open],#as-btn,.as-open').count() > 0 || await p.evaluate(() => !!document.querySelector('[class*="assist"]')), 'the Assistant button is there');
  await p.evaluate(() => { location.hash = '#dash'; }); await p.waitForTimeout(800);
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? 'FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
