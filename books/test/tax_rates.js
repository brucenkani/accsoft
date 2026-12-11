// Income tax rates by financial year: each year its own rate, the reconciliation, the rate-change effect and deferred tax.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const TB = require(__dirname + '/firstyear_tb.json');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Fy'); await p.fill('input[name=email]', 'fy@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  const r = await p.evaluate(async TB => {
    const s = bkNewCompanyState({ name: 'First Year Transport CC', regNo: 'CC/2024/00001', country: 'OTHER', etype: 'cc', vatReg: false, vatNo: '', currencyName: 'Namibia Dollar', symbol: 'N$', yearEnd: '2026-06-30', start: '2025-07-01', origin: 'move', obDate: '', mode: 'tb' });
    await coCreate(s); await new Promise(r => setTimeout(r, 800));
    S.tb = {}; TB.forEach(([acc, desc, cls, cy, py, ppy]) => { let a = S.accounts.find(x => x.acc === acc); if (!a) { a = { acc, desc, cls }; S.accounts.push(a); } else a.cls = cls; S.tb[acc] = { cy, py, ppy }; });
    S.tb['BS-1505'].cy = -290387.40; S.tb['BS-RTG'].cy -= 152563.32;   // corrected provision
    S.tb['BS-2200'].py = -100000; S.tb['BS-E501'].py += 100000;        // deferred tax at the comparative year end
    S.settings.pyFirst = true; const out = {};
    const run = () => { _M = null; const m = model(); const n = m.notes.find(x => x.key === 'tax'); const i = n.blocks.findIndex(b => /Reconciliation of the tax expense/.test(b.h || '')); return n.blocks[i + 1].table.rows.map(x => [x.label, x.v[0], x.v[1]]); };
    out.years = taxRateYears(S); out.def = [taxRateAt(S, '2026-06-30'), taxRateAt(S, '2025-06-30')];
    S.supp.taxRates = { '2026-06-30': 27, '2025-06-30': 28 }; out.set = [taxRateAt(S, '2026-03-31'), taxRateAt(S, '2025-01-15'), taxRateAt(S, '2024-06-30')];
    out.fwd = taxRateAt(S, '2027-03-31');
    out.rec = run(); _M = null; const m = model(); out.pbt = m.notes.find(x => x.key === 'tax').blocks;
    S.supp.dts = Object.assign(S.supp.dts || {}, { on: true }); const d = dtsCompute(S, S); out.dtsRates = d.rates;
    return out;
  }, TB);
  ok(r.years.length === 3 && r.years[0] === '2026-06-30' && r.years[2] === '2024-06-30', 'a rate for each financial year in the trial balance (' + r.years.join(', ') + ')');
  ok(r.def[0] === 25 && r.def[1] === 25, 'years not set use the company rate for the country (25%), not the 27% template ' + JSON.stringify(r.def));
  ok(r.set[0] === 27 && r.set[1] === 28 && r.set[2] === 25, 'each date takes the rate of its own financial year ' + JSON.stringify(r.set));
  ok(r.fwd === 27, 'a later year without its own rate carries the last rate forward (27%) ' + r.fwd);
  const rec = Object.fromEntries(r.rec.map(x => [x[0], [x[1], x[2]]])); const pbt = rec['Profit before tax'];
  ok(rec['Tax at the statutory rate'][0] === Math.round(pbt[0] * 0.27) && rec['Tax at the statutory rate'][1] === Math.round(pbt[1] * 0.28), 'the reconciliation uses 27% for the current year and 28% for the comparative ' + JSON.stringify(rec['Tax at the statutory rate']));
  ok(rec['Effect of the change in tax rate on opening deferred tax'] && rec['Effect of the change in tax rate on opening deferred tax'][0] === -3571, 'the effect of the rate change on the opening deferred tax (100,000 × (27 − 28) / 28 = −3,571) has its own line ' + JSON.stringify(rec['Effect of the change in tax rate on opening deferred tax']));
  const tot = rec['Income tax expense']; const sumRows = r.rec.filter(x => !/Profit before tax|Income tax expense|Effective tax rate/.test(x[0])).reduce((t, x) => t + x[1], 0); ok(sumRows === tot[0], 'the reconciliation still adds up to the tax expense');
  ok(JSON.stringify(r.dtsRates) === '[27,28,25]', 'the deferred tax schedule measures each year end at that year\'s rate ' + JSON.stringify(r.dtsRates));
  await p.evaluate(() => { location.hash = 'supp'; }); await p.waitForTimeout(900); await p.click('#sec-tax summary'); await p.waitForTimeout(200);
  ok(/27%/.test(await p.textContent('#tax-rates-link')) && await p.$('#sec-tax [data-taxrate]') === null, 'Supplementary information shows the rates and links to Company settings, without its own rate fields');
  await p.click('#tax-rates-link a'); await p.waitForTimeout(1200);
  ok(/setup/.test(await p.evaluate(() => location.hash)) && await p.isVisible('#taxrates-set') && /Income tax rates/.test(await p.textContent('#taxrates-set')), 'the link opens Company settings › Accounting & tax at Income tax rates');
  const rows = await p.$$eval('#tax-rates tbody tr', t => t.length); ok(rows === 3, 'the three financial years each have a rate');
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/claude-0/scratch/rates.png' });
  await p.fill('[data-taxrate="2024-06-30"]', '32'); await p.dispatchEvent('[data-taxrate="2024-06-30"]', 'change'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => S.supp.taxRates['2024-06-30'] === 32 && taxRateAt(S, '2024-06-30') === 32), 'changing a year\'s rate on the page stores it for that year only');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
