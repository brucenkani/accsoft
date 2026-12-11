// A building bought with a mortgage paid straight to the seller (preview on :8765): the loan helper posts Dr the asset,
// Cr the loan on the drawdown date (no bank entry); the property goes into the fixed asset register as a building and a
// separate land asset that is not depreciated (IAS 16.58); land in an asset class whose policy says "not depreciated".
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const SH = !!process.env.SHOTS;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Bruce'); await p.fill('input[name=email]', 'mort@x.test'); await p.fill('input[name=password]', 'mortgage pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { WZ = { step: 3, name: 'Property Holdings Ltd', regNo: '', country: 'ZA', etype: 'pty', vatReg: false, vatNo: '', currencyName: 'South African Rand', symbol: 'R', yeMonth: 12, yearEnd: '2026-12-31', start: '2026-01-01', mode: 'books' }; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
  const A = await p.evaluate(() => { const c = S.classes.find(c => c.role === 'ppe_cost' && /land|build|propert/i.test(c.desc)) || S.classes.find(c => c.role === 'ppe_cost'); const loan = S.accounts.find(a => /borrow|loan/i.test(a.desc) && /^BS/.test(a.acc) && !/receiv|director|shareholder/i.test(a.desc));
    return { cls: c.code, asset: bkAccOfClass(S, c.code), loan: loan && loan.acc }; });
  ok(A.asset && A.loan, 'a land and buildings account and a borrowings account ' + JSON.stringify(A));

  await p.evaluate(() => { location.hash = 'loans.new'; }); await p.waitForTimeout(800);
  if (await p.$('.fa-kind [data-k=new]')) { await p.click('.fa-kind [data-k=new]'); await p.waitForTimeout(400); }
  await p.fill('#ix-name', 'Home Bank mortgage bond'); await p.fill('#ix-start', '2026-03-01'); await p.fill('#ix-principal', '1000000'); await p.fill('#ix-fees', '10000'); await p.fill('#ix-rate', '11'); await p.fill('#ix-term', '240');
  await p.evaluate(acc => document.dispatchEvent(new CustomEvent('cbx', { detail: { name: 'ix.acc', value: acc } })), A.loan);
  await p.selectOption('#ix-direct', 'asset'); await p.waitForTimeout(400);
  ok(/Asset account/.test(await p.textContent('#main')) && /no money passes through your bank/.test(await p.textContent('#main')), 'choosing "directly to the seller" asks for the asset account and explains the entry');
  await p.click('#main [data-act=loan-save]'); await p.waitForTimeout(500);
  ok(/Choose the asset account/.test(await p.evaluate(() => (document.querySelector('.toast,#toast') || {}).textContent || '')), 'the asset account is required');
  await p.evaluate(acc => document.dispatchEvent(new CustomEvent('cbx', { detail: { name: 'ix.directAcc', value: acc } })), A.asset);
  if (SH) { await p.evaluate(() => { IX.redraw(); }); await p.waitForTimeout(300); await (await p.$('.docform')).screenshot({ path: '/home/claude/guide/shots/loan-direct.png' }); }
  await p.click('#main [data-act=loan-save]'); await p.waitForTimeout(800);
  const L = await p.evaluate(() => { const o = ifrsI().loans[0]; bkIfrsRun(S, ['loan', 'loanpay'], '2026-06-30'); const J = BKS().docs.jnl.filter(d => d.src && d.src.k === 'dd-' + o.id && d.status !== 'void');
    const bank = (BKS().docs.bank || []).filter(d => d.src && d.src.h === 'loanpay' && /drawdown/i.test(d.ref || '')); return { o, j: J.map(d => ({ date: d.date, lines: d.lines.map(l => [l.acc, l.dr, l.cr]) })), bank: bank.length, int: BKS().docs.jnl.filter(d => d.src && d.src.h === 'loan' && /Effective interest/.test(d.ref)).length }; });
  ok(L.o.direct === 'asset' && L.o.directAcc === A.asset, 'the loan is saved as paid directly for the asset');
  ok(L.j.length === 1 && L.j[0].date === '2026-03-01' && L.j[0].lines.some(l => l[0] === A.asset && l[1] === 1000000) && L.j[0].lines.some(l => l[0] === A.loan && l[2] === 1000000), 'the drawdown journal: Dr land and buildings, Cr the loan, 1,000,000 on 1 March ' + JSON.stringify(L.j));
  ok(L.bank === 0, 'no bank entry for the drawdown');
  ok(L.int >= 4, 'effective interest is posted each month from March');

  await p.evaluate(id => { location.hash = 'loans.' + id; }, L.o.id); await p.waitForTimeout(800);
  ok(await p.isVisible('[data-act=lfa-open]'), 'the saved loan offers "Add to the fixed asset register"');
  await p.click('[data-act=lfa-open]'); await p.waitForTimeout(400);
  await p.fill('#lfa-cost', '1250000'); await p.fill('#lfa-land', '300000'); await p.fill('#lfa-life', '50');
  if (SH) await (await p.$('.modal')).screenshot({ path: '/home/claude/guide/shots/mortgage-fa.png' });
  await p.click('[data-act=lfa-save]'); await p.waitForTimeout(800);
  const F = await p.evaluate(() => { const as = ifrsI().assets.filter(a => a.srcLoan); return as.map(a => { const s = faSchedule(S, a, '2026-12'); return { name: a.name, cost: a.cost, method: a.method, life: a.life, dep: r2(s.rows.reduce((t, r) => t + r.dep, 0)), costAcc: a.costAcc }; }); });
  const bld = F.find(x => /building/.test(x.name)), land = F.find(x => /land/.test(x.name));
  ok(F.length === 2 && bld && land && bld.cost === 950000 && land.cost === 300000 && land.method === 'none' && bld.life === 600, 'two assets: building 950,000 over 50 years, land 300,000 not depreciated ' + JSON.stringify(F));
  ok(land && land.dep === 0 && Math.abs(bld.dep - 950000 / 600 * 10) < 1, 'land is not depreciated; the building is, from March (10 months)');
  ok(/2 assets in the register/.test(await p.textContent('#main')), 'the loan shows the assets are in the register');

  await p.evaluate(() => { const a = ifrsI().assets.find(x => /land/.test(x.name)); location.hash = 'fa.' + a.id; }); await p.waitForTimeout(800);
  const t = await p.textContent('#main');
  ok(/Not depreciated/.test(t) && await p.inputValue('#ix-method') === 'none' && !(await p.$('#ix-lifeY')), 'the land asset shows "Not depreciated" and asks for no useful life');

  await p.evaluate(cls => { S.supp = S.supp || {}; S.supp.assets = S.supp.assets || {}; S.supp.assets[cls] = { rate: 'Land: not depreciated', disp: [] }; IX = null; FA_PRE = { cls }; location.hash = 'fa.new'; }, A.cls); await p.waitForTimeout(800);
  if (await p.$('.fa-kind [data-k=new]')) { await p.click('.fa-kind [data-k=new]'); await p.waitForTimeout(400); }
  ok(await p.inputValue('#ix-method') === 'none', 'a class with a "not depreciated" policy starts new assets as not depreciated');
  await p.evaluate(cls => { S.supp.assets[cls] = { rate: 'Land: not depreciated; buildings 2%', disp: [] }; IX = null; FA_PRE = { cls }; location.hash = 'dashboard'; }, A.cls); await p.waitForTimeout(500);
  await p.evaluate(() => { location.hash = 'fa.new'; }); await p.waitForTimeout(800);
  if (await p.$('.fa-kind [data-k=new]')) { await p.click('.fa-kind [data-k=new]'); await p.waitForTimeout(400); }
  ok(await p.inputValue('#ix-method') === 'sl' && await p.inputValue('#ix-lifeY') === '50', 'a mixed policy ("Land: not depreciated; buildings 2%") keeps straight line over 50 years');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
