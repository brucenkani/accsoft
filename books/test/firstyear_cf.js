// Comparative statement of cash flows when the comparative year was the first year of trading (no opening balances).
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
    S.tb = {}; TB.forEach(([acc, desc, cls, cy, py, ppy]) => { let a = S.accounts.find(x => x.acc === acc); if (!a) { a = { acc, desc, cls }; S.accounts.push(a); } else a.cls = cls; S.tb[acc] = { cy, py, ppy }; });
    const run = () => { _M = null; const m = model(); return { v: m.cfV, warn: m.issues.some(i => /No opening balances/.test(i.msg)), cash: m.sofp ? null : null }; };
    S.settings.pyFirst = false; const a = run();
    S.settings.pyFirst = true; const c = run();
    return { a: { close: a.v.close, open: a.v.open, net: a.v.net, warn: a.warn }, c: { close: c.v.close, open: c.v.open, net: c.v.net, loanIn: c.v.loanIn, loanOut: c.v.loanOut, warn: c.warn } };
  }, TB);
  ok(r.a.close[1] === 0 && r.a.open[1] === 0 && r.a.net[1] === 0 && r.a.warn, 'no opening balances: the comparative cash flow is left blank (no invented closing cash) and a warning says why');
  ok(r.a.close[0] === 564673, 'the current year still reconciles to cash (564,673)');
  ok(!r.c.warn && r.c.open[1] === 0 && r.c.close[1] === 543028 && r.c.net[1] === 543028, 'first year of trading: comparative cash flow worked out from nil opening balances, closing cash 543,028 as in the statement of financial position');
  ok(r.c.loanIn[0] === 322726 && r.c.loanOut[0] === 0 && r.c.loanIn[1] === 83699, 'a net increase in borrowings shows as proceeds from borrowings, not as a repayment');
  await p.evaluate(() => { location.hash = 'tb'; }); await p.waitForTimeout(800);
  ok(await p.isVisible('#tb-pyfirst') && await p.isChecked('#tb-pyfirst input'), 'the Trial balance page has the "first year of trading" tick box, ticked');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
