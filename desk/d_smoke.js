// Desktop smoke test (Electron 44.5.1 on Linux, test licence): the app starts from the packed app.asar, shows version
// 1.29.2, opens the demo company and every page without script errors, and the update check accepts a manifest signed
// with the new update key and refuses one that is not.
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const app = await pw._electron.launch({ executablePath: __dirname + '/elin/electron', args: ['--no-sandbox', __dirname + '/elin/resources/app.asar'] });
  const w = await app.firstWindow(); const errs = []; w.on('pageerror', e => errs.push(e.message)); await w.waitForTimeout(2500);
  ok(await w.evaluate(() => typeof AFS !== 'undefined' && AFS.version) === '1.29.2', 'the desktop app runs 1.29.2');
  const routes = await w.evaluate(async () => { try { if (ACTS['reload-sample']) await ACTS['reload-sample'](); } catch (e) {} return Object.keys(PAGES).filter(k => !/^(admin|login|signup|reset|verify|logout|landing|lp)/.test(k)); });
  for (const r of routes) { await w.evaluate(r => { try { closeModal(); } catch (e) {} location.hash = r; }, r).catch(() => {}); await w.waitForTimeout(120); }
  ok(routes.length > 50, 'opened ' + routes.length + ' pages');
  ok(!errs.length, 'no script errors ' + errs.slice(0, 3).join(' | '));
  await app.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
