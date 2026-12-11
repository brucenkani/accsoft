// Payroll: retirement funds, allowance flags, other pay for one pay run, before-tax deductions, pension relief per
// country, and the month-by-month deductions control on a draft pay run (preview on :8765).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const SH = !!process.env.SHOTS; let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 1000 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Funds'); await p.fill('input[name=email]', 'funds@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);

  const E = await p.evaluate(() => {
    const T = c => bkPayrollTables(c); const per = '2026-09'; const o = {};
    const F = (ee, er, base, mode) => [{ type: 'pension', name: 'Staff pension', base: base || 'basic', ee: { mode: mode || 'pct', v: ee }, er: { mode: mode || 'pct', v: er }, acc: '' }];
    const za = (emp, inp) => bkPayCalc(T('ZA'), Object.assign({ basic: 30000, dob: '1985-01-01' }, emp), inp || {}, per);
    const a = za({ funds: F(7.5, 10) }), a0 = za({});
    o.zaFund = [a.pensionEe, a.pensionEr, a.paye < a0.paye];
    const fx = za({ funds: F(500, 800, 'basic', 'amt') }); o.zaFixed = [fx.pensionEe, fx.pensionEr];
    const alw = [{ name: 'Pensionable allowance', amount: 2000, pens: true }, { name: 'Other', amount: 3000 }];
    o.base = ['basic', 'pensionable', 'gross'].map(bs => za({ allowances: alw, funds: F(10, 0, bs) }).pensionEe);
    o.uif = [bkPayCalc(T('ZA'), { basic: 10000, allowances: [{ name: 'Reimbursement', amount: 5000, taxPct: 0, noSS: true }] }, {}, per).uifEe, bkPayCalc(T('ZA'), { basic: 10000, allowances: [{ name: 'Allowance', amount: 5000 }] }, {}, per).uifEe];
    const reg = za({}, { extraPay: [{ name: 'Acting', amount: 20000, irr: false }] }), irr = za({}, { extraPay: [{ name: 'Award', amount: 20000, irr: true }] });
    o.other = [reg.gross === irr.gross, irr.paye < reg.paye, irr.paye > a0.paye];
    const dp = za({}, { deductions: [{ name: 'Allowed', amount: 1000, preTax: true }] }), dn = za({}, { deductions: [{ name: 'Loan', amount: 1000 }] });
    o.preTax = [dp.paye < dn.paye, dn.paye === a0.paye];
    const c = (ct, basic, ee, x) => bkPayCalc(T(ct), Object.assign({ basic, funds: ee ? F(ee, 0) : [] }, x || {}), {}, per);
    // no bonus unless one is entered for the month
    o.noBonus = [za({}).bonus, za({}, { bonus: 0 }).bonus, za({ bonus13: true, bonusPct: 10 }, {}).bonus];
    return o;
  });
  ok(E.zaFund[0] === 2250 && E.zaFund[1] === 3000 && E.zaFund[2], 'ZA: a pension fund at 7.5% / 10% of basic, and PAYE falls');
  ok(E.zaFixed[0] === 500 && E.zaFixed[1] === 800, 'a fixed amount a month for each side');
  ok(E.base[0] === 3000 && E.base[1] === 3200 && E.base[2] === 3500, 'fund contributions on basic, pensionable or gross pay');
  ok(E.uif[0] === 100 && E.uif[1] === 150, 'an allowance not counted for UIF leaves it out of the UIF base');
  ok(E.other.every(Boolean), 'other pay: once-off is taxed like a bonus, less than regular pay');
  ok(E.preTax.every(Boolean), 'a before-tax deduction reduces PAYE; an ordinary deduction does not');
  ok(E.noBonus.every(v => v === 0), 'a pay run pays no bonus unless one is entered (a 13th cheque or bonus % only builds the IAS 19 provision)');

  // the pay run: deductions this month, shown as a control
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; dirty(); location.hash = 'payrun'; }); await p.waitForTimeout(900);
  await p.evaluate(() => { try { closeModal(); } catch (e) {} }); await p.click('#main [data-act=pr-new]'); await p.waitForTimeout(900);
  ok(/click the amount under Other deductions/.test(await p.textContent('#main')) && await p.isVisible('button.prd-edit[data-i="0"]'), 'the pay run says how to change deductions; the Other deductions amount is a button');
  await p.click('button.prd-edit[data-i="0"]'); await p.waitForTimeout(400);
  ok(await p.isVisible('[data-act=pyd-add]'), 'the button opens the deductions for this month');
  await p.click('[data-act=pyd-add]'); await p.waitForTimeout(300);
  const n = await p.$$eval('[data-prd$=".name"]', x => x.length) - 1;
  await p.fill(`[data-prd="${n}.name"]`, 'Salary advance'); await p.fill(`[data-prd="${n}.amount"]`, '750');
  await p.evaluate(j => { const acc = S.accounts.find(a => /BS/.test(a.acc) && /loan|advance|suspense/i.test(a.desc)) || S.accounts.find(a => /^BS/.test(a.acc)); document.dispatchEvent(new CustomEvent('cbx', { detail: { name: 'prd.' + j, value: acc.acc } })); }, n);
  await p.click('[data-act=pyd-save]'); await p.waitForTimeout(700);
  ok(/Changed this month/.test(await p.textContent('#main')) && await p.evaluate(() => prDoc().lines[0].inp.deductions.some(x => x.name === 'Salary advance' && x.amount === 750)), 'a one-off advance is saved for this month and marked "Changed this month"');
  await p.fill('[data-pr="0.overtime"]', '1200'); await p.waitForTimeout(200);
  ok(await p.isVisible('button.prd-edit[data-i="0"] .prc-v'), 'typing overtime keeps the deductions button');
  await p.evaluate(() => { const B = BKS(); B.employees.forEach((e, i) => { e.bonus13 = i === 0; e.bonusPct = i === 1 ? 10 : 0; }); ifrsI().emp.on = true; dirty(); location.hash = 'empben'; }); await p.waitForTimeout(900);
  const bt = await p.evaluate(() => { const c = [...document.querySelectorAll('#main .card')].find(c => /Bonuses/.test(c.querySelector('h2') ? c.querySelector('h2').textContent : '')); return c ? c.innerText : ''; });
  ok(/13th cheque/.test(bt) && /10% of annual basic/.test(bt) && /Only employees with a 13th cheque/.test(bt) && (bt.match(/ mo/g) || []).length === 2, 'IAS 19: the bonus provision lists only the employees with a 13th cheque or bonus %, and says why');
  await p.evaluate(() => { const B = BKS(); B.employees.forEach((e, i) => { e.gratuityPct = i === 0 ? 1000 : (i === 1 ? 10 : 0); e.gratBasis = ''; }); dirty(); rerender(); }); await p.waitForTimeout(700);
  ok(await p.isVisible('#eb-gratwarn') && /1,000% of/.test(await p.textContent('#eb-gratwarn')) && (await p.$$('#eb-gratwarn tr')).length === 1, 'IAS 19: a gratuity over 100% of basic is flagged as looking like an amount (only that employee)');
  if (SH) await (await p.$('#eb-gratwarn')).screenshot({ path: '/home/claude/guide/shots/empben-grat.png' });
  await p.click('[data-act=eb-grat-amt]'); await p.waitForTimeout(700);
  const g = await p.evaluate(() => { const B = BKS(); const e = B.employees[0]; const r = gratAccrued(S, ifrsUpTo()).rows.find(x => x.emp.id === e.id); return { basis: e.gratBasis, other: B.employees[1].gratBasis || '', pm: r && r.perMonth, warn: !!document.querySelector('#eb-gratwarn') }; });
  ok(g.basis === 'amt' && g.other === '' && g.pm === 1000 && !g.warn, 'IAS 19: one click turns the flagged gratuity into 1,000 a month and leaves the 10% employee alone');
  await p.evaluate(() => { location.hash = 'employees.' + BKS().employees[1].id; }); await p.waitForTimeout(700);
  await p.selectOption('#ef-gratBasis', 'amt'); await p.waitForTimeout(200);
  ok(/amount a month/.test(await p.textContent('label[for="ef-gratuityPct"]')) && /Accrues .*10\.00 a month|Accrues .*10 a month/.test(await p.textContent('#ef-grathint')), 'employee form: choosing a fixed amount relabels the gratuity field and shows the monthly accrual');
  await p.fill('#ef-gratuityPct', '500'); await p.selectOption('#ef-gratBasis', ''); await p.waitForTimeout(200);
  ok(/Over 100% of basic/.test(await p.textContent('#ef-grathint')), 'employee form: a gratuity % over 100 warns that it looks like an amount');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
