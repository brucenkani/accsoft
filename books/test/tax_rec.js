// Income taxes paid and the current tax reconciliation (deferred tax with and without a deferred tax expense).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const TB = require(__dirname + '/firstyear_tb.json');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Fy'); await p.fill('input[name=email]', 'fy@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  const r = await p.evaluate(async TB => {
    const s = bkNewCompanyState({ name: 'First Year Transport CC', regNo: 'CC/2024/00001', country: 'NA', etype: 'cc', vatReg: false, vatNo: '', currencyName: 'Namibia Dollar', symbol: 'N$', yearEnd: '2026-06-30', start: '2025-07-01', origin: 'move', obDate: '', mode: 'tb' });
    await coCreate(s); await new Promise(r => setTimeout(r, 800));
    const load = (adj) => { S.tb = {}; TB.forEach(([acc, desc, cls, cy, py, ppy]) => { let a = S.accounts.find(x => x.acc === acc); if (!a) { a = { acc, desc, cls }; S.accounts.push(a); } else a.cls = cls; S.tb[acc] = { cy, py, ppy }; });
      Object.entries(adj).forEach(([acc, [cls, d]]) => { let a = S.accounts.find(x => x.acc === acc); if (!a) { a = { acc, desc: acc, cls }; S.accounts.push(a); } S.tb[acc] = S.tb[acc] || { cy: 0, py: 0, ppy: 0 }; S.tb[acc].cy = Math.round((S.tb[acc].cy + d) * 100) / 100; }); };
    const run = () => { _M = null; const m = model(); const n = (m.notes || []).find(x => x.key === 'tax'); const rec = n ? n.blocks.findIndex(b => /current tax payable/i.test(b.h || '')) : -1;
      return { tp: m.cfV.taxPaid, warn: m.issues.find(i => /Income taxes paid for/.test(i.msg)), rec: rec >= 0 ? n.blocks[rec + 1].table.rows.map(x => [x.label, x.v[0]]) : null }; };
    S.settings.pyFirst = true;
    load({ 'BS-1505': ['B-15G', 152563.32], 'BS-2000': ['B-20G', -152563.32] }); const a = run();      // provision corrected to 290,387.40; deferred tax raised against equity
    load({ 'BS-1505': ['B-15G', 152563.32], 'IS-0705': ['I-07G', 152563.32], 'BS-2000': ['B-20G', -305126.64] }); const b = run();   // deferred tax expense booked
    return { a, b };
  }, TB);
  ok(Math.abs(r.a.tp[0] - 14984) <= 1 && r.a.warn && r.a.warn.go === 'tb', 'deferred tax without a deferred tax expense: tax paid comes out as received (14,984) and a warning explains why '+JSON.stringify(r.a.tp));
  const ra = Object.fromEntries(r.a.rec || []); ok(ra['At the beginning of the year'] === 137579 && ra['Current tax charge for the year'] === 137824 && Math.abs(ra['Income taxes paid'] - 14984) <= 1 && Math.abs(ra['At the end of the year'] - 290387) <= 1 && ra['At the beginning of the year'] + ra['Current tax charge for the year'] + ra['Income taxes paid'] === ra['At the end of the year'], 'the income tax note reconciles current tax payable: 137,579 + 137,824 + 14,984 = 290,387 (rounded to balance) '+JSON.stringify(r.a.rec));
  ok(r.b.tp[0] === -137579 && !r.b.warn, 'with the deferred tax expense booked, tax paid is 137,579 and there is no warning '+JSON.stringify(r.b.tp));
  const rb = Object.fromEntries(r.b.rec || []); ok(rb['Current tax charge for the year'] === 290387 && rb['Income taxes paid'] === -137579, 'reconciliation: 137,579 + 290,387 − 137,579 = 290,387');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
