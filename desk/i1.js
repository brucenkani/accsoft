// Desktop walk-through of the IFRS helpers and leave management on the sample company.
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const app = await pw._electron.launch({ executablePath: __dirname + '/elin/electron', args: ['--no-sandbox', __dirname + '/app'] });
  const w = await app.firstWindow(); const errs = []; w.on('pageerror', e => errs.push(e.message)); w.on('dialog', d => d.accept()); await w.waitForTimeout(2500);
  await w.setViewportSize({ width: 1400, height: 900 }).catch(() => { });
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  const go = async (h, t) => { await w.evaluate(x => { location.hash = x; }, h); await w.waitForTimeout(t || 600); };
  const drawErr = async () => w.evaluate(() => { const e = document.querySelector('#main .issue.err'); return e && /could not/.test(e.textContent) ? e.textContent : ''; });
  const shot = n => w.screenshot({ path: '/tmp/claude-0/if-' + n + '.png', fullPage: true });
  await w.evaluate(async () => { await coCreate(sampleBooksState()); }); await w.waitForTimeout(1500);
  ok(await w.evaluate(() => menuModel().some(m => m.id === 'ifrs') && menuModel().find(m => m.id === 'pay').cols.flatMap(c => c.items).some(i => i[0] === 'leave')), 'IFRS menu and Payroll › Leave are in the navigation');
  for (const p of ['ifrs', 'fa', 'imptest', 'nrv', 'leases', 'loans', 'ecl', 'empben', 'provisions', 'prepay', 'tax', 'leave']) { await go(p); const e = await drawErr(); ok(!e, p + ' draws' + (e ? ': ' + e : '')); }
  // fixed assets: import the opening balances, void the hand-made depreciation, post the register
  await go('fa'); await w.click('[data-act="fa-import"]'); await w.waitForTimeout(400); await w.click('[data-act="fa-import-go"]'); await w.waitForTimeout(800);
  ok(await w.evaluate(() => bkIfrs(S).assets.length >= 8), 'opening balances imported as one asset per class');
  ok(await w.evaluate(() => /already post depreciation/.test(document.querySelector('#main').textContent)), 'register warns about the hand-made depreciation journals');
  await w.click('[data-act="fa-void-manual"]'); await w.waitForTimeout(600);
  await w.fill('#ifrs-upto', '2026-12-31'); await w.click('[data-act="ifrs-post"]'); await w.waitForTimeout(1500);
  const dep = await w.evaluate(() => S.books.docs.jnl.filter(d => d.src && d.src.h === 'fa').length); ok(dep >= 12, 'depreciation posted for each month (' + dep + ' journals)');
  await shot('fa');
  // an asset from an unregistered addition
  await w.click('[data-act="fa-find"]'); await w.waitForTimeout(500); const found = await w.evaluate(() => document.querySelectorAll('#modal [data-act="fa-reg"]').length);
  if (found) { await w.click('#modal [data-act="fa-reg"] >> nth=0'); await w.waitForTimeout(600); await w.fill('#ix-lifeY', '4'); await w.dispatchEvent('#ix-lifeY', 'input'); await w.click('[data-act="fa-save"]'); await w.waitForTimeout(800); }
  ok(found > 0, 'unregistered additions found in the ledger (' + found + ') and one registered');
  // a lease through the form
  await go('leases.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await w.fill('#ix-name', 'Head office lease'); await w.dispatchEvent('#ix-name', 'input');
  for (const [id, v] of [['#ix-start', '2026-03-01'], ['#ix-term', '60'], ['#ix-payment', '25000'], ['#ix-escalation', '7'], ['#ix-rate', '11.5']]) { await w.fill(id, v); await w.dispatchEvent(id, 'input'); }
  await w.waitForTimeout(300); ok(await w.evaluate(() => /Lease liability at commencement/.test(document.querySelector('#ix-side').textContent)), 'lease form shows the liability and right-of-use asset as you type');
  await shot('lease'); await w.click('[data-act="lease-save"]'); await w.waitForTimeout(800);
  ok(await w.evaluate(() => bkIfrs(S).leases.length === 1 && S.accounts.some(a => a.acc === 'BS-0035') && S.classes.some(c => c.code === 'B-0007G')), 'lease saved; right-of-use accounts and reporting classes added');
  // a loan
  await go('loans.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); for (const [id, v] of [['#ix-name', 'Equipment finance'], ['#ix-start', '2026-05-01'], ['#ix-principal', '300000'], ['#ix-fees', '4500'], ['#ix-rate', '13'], ['#ix-term', '48']]) { await w.fill(id, v); await w.dispatchEvent(id, 'input'); }
  await w.evaluate(() => { IX.rec.acc = 'BS-1810'; }); await w.click('[data-act="loan-save"]'); await w.waitForTimeout(800); ok(await w.evaluate(() => bkIfrs(S).loans.length === 1), 'loan saved');
  // credit losses, inventory, employee benefits, provisions, prepayments, tax
  await go('ecl'); await w.click('#ecl-on'); await w.waitForTimeout(500); ok(await w.evaluate(()=>bkIfrs(S).ecl.on), 'credit losses switched on'); await shot('ecl');
  await go('nrv'); await w.fill('[data-nrv$=".nrv"] >> nth=0', '1'); await w.dispatchEvent('[data-nrv$=".nrv"] >> nth=0', 'change'); await w.waitForTimeout(500); await w.click('[data-act="nrv-rec"]'); await w.waitForTimeout(800);
  ok(await w.evaluate(() => bkIfrs(S).nrvReviews.length === 1 && bkIfrs(S).nrvReviews[0].total > 0), 'inventory review recorded with a write-down');
  await go('empben'); await w.click('#eb-on'); await w.waitForTimeout(500);
  await go('employees.' + await w.evaluate(() => S.books.employees[0].id)); await w.waitForTimeout(400);
  ok(await w.evaluate(() => /Leave and benefits \(IAS 19\)/.test(document.querySelector('#main').textContent)), 'employee form has the leave and benefits section');
  await w.fill('#ef-leaveOpen', '6'); await w.dispatchEvent('#ef-leaveOpen', 'input'); await w.check('[data-ef="bonus13"]'); await w.fill('#ef-gratuityPct', '10'); await w.dispatchEvent('#ef-gratuityPct', 'input'); await w.click('[data-act="ef-save"]'); await w.waitForTimeout(600);
  await go('leave'); await w.click('[data-act="lv-new"]'); await w.waitForTimeout(300); await w.selectOption('#lv-type', 'unpaid'); await w.fill('#lv-from', '2026-10-05'); await w.dispatchEvent('#lv-from', 'change'); await w.fill('#lv-to', '2026-10-07'); await w.dispatchEvent('#lv-to', 'change');
  ok(await w.inputValue('#lv-days') === '3', 'leave days counted as working days (5–7 Oct = 3)'); await w.click('[data-act="lv-save"]'); await w.waitForTimeout(500);
  await w.evaluate(() => { const B = S.books; const d = { id: bkNewId('payrun'), no: bkTakeNo('payrun'), period: '2026-10', date: '2026-10-25', status: 'draft', lines: B.employees.filter(e => e.active !== false).map(e => ({ emp: e.id, inp: {} })) }; B.docs.payrun = B.docs.payrun.filter(x => x.period !== '2026-10'); B.docs.payrun.push(d); runCalc(d); dirty(); window.__pr = d.id; });
  await go('payrun.' + await w.evaluate(() => window.__pr)); const upl = await w.evaluate(() => { const d = docBy('payrun', window.__pr); const l = d.lines.find(x => x.emp === S.books.employees[0].id); return l.calc.unpaidLeave; });
  ok(upl > 0 && await w.evaluate(() => /unpaid leave 3 d/.test(document.querySelector('#main').textContent)), 'the October pay run deducts the 3 days of unpaid leave (' + upl + ')');
  await shot('payrun');
  await go('provisions.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await w.fill('#ix-name', 'Legal claim'); await w.dispatchEvent('#ix-name', 'input'); await w.fill('[data-ix="estimates.0.amount"]', '120000'); await w.dispatchEvent('[data-ix="estimates.0.amount"]', 'input'); await w.fill('[data-ix="estimates.0.rate"]', '9'); await w.dispatchEvent('[data-ix="estimates.0.rate"]', 'input'); await w.click('[data-act="pv-save"]'); await w.waitForTimeout(700);
  ok(await w.evaluate(() => { const p = bkIfrs(S).provisions[0]; return p && /^BS-16/.test(p.acc) && S.accounts.some(a => a.acc === p.acc); }), 'provision saved with its own ledger account');
  await go('prepay'); await w.click('[data-act="pp-new"]'); await w.waitForTimeout(300); await w.fill('#pp-name', 'Software licence'); await w.fill('#pp-amt', '36000'); await w.fill('#pp-from', '2026-04-01'); await w.fill('#pp-to', '2027-03-31');
  await w.evaluate(() => { const box = document.querySelector('#modal .cbx[data-name="pp.exp"]'); cbxPick(box, 'IS-0305'); }); await w.click('[data-act="pp-save"]'); await w.waitForTimeout(700);
  ok(await w.evaluate(() => bkIfrs(S).prepay.length === 1), 'prepayment added');
  await go('tax'); await w.click('#dt-on'); await w.waitForTimeout(400); await w.click('#ct-on'); await w.waitForTimeout(400); await shot('tax');
  // run everything to the year end
  await go('ifrs'); await w.fill('#ifrs-upto', '2026-12-31'); await w.click('[data-act="ifrs-post"]'); await w.waitForTimeout(3000); await shot('hub');
  const hs = await w.evaluate(() => { const c = {}; S.books.docs.jnl.filter(d => d.src && d.status !== 'void').forEach(d => { const h = d.src.h.split('-')[0]; c[h] = (c[h] || 0) + 1; }); return c; });
  ok(['fa', 'lease', 'loan', 'ecl', 'nrv', 'ias19', 'prov', 'prepay', 'ctax', 'dtax'].every(h => hs[h] > 0), 'every helper posted journals: ' + JSON.stringify(hs));
  const again = await w.evaluate(() => bkIfrsRun(S, null, '2026-12-31')); const churn = Object.values(again).reduce((s, x) => s + x.added + x.updated + x.removed, 0); ok(churn === 0, 'posting again changes nothing (' + churn + ')');
  const integ = await w.evaluate(() => bkIntegrityChecks(S).filter(c => !c.ok && c.lvl === 'err').map(c => c.name)); ok(!integ.length, 'no integrity errors: ' + integ.join(', '));
  const m = await w.evaluate(() => { _M = null; const m = model(); return { errs: m.issues.filter(i => i.lvl === 'err').map(i => i.msg), warns: m.issues.filter(i => /PPE note|intangible|cash flows|out of balance/.test(i.msg)).map(i => i.msg), prov: (m.notes || []).some(n => n.id === 'prov' || /Provisions/.test(n.title || '')) }; });
  ok(!m.errs.length, 'statements have no errors: ' + m.errs.join(' | ')); ok(!m.warns.length, 'notes agree with the statements: ' + m.warns.join(' | '));
  // journal created by a helper is read-only with a link back
  await go('jnl.' + await w.evaluate(() => S.books.docs.jnl.find(d => d.src && d.src.h === 'lease').id)); ok(await w.evaluate(() => /Created by the Leases helper/.test(document.querySelector('#main').textContent) && !document.querySelector('[data-act="sf-save"]')), 'a helper journal is read-only and links back to the helper');
  for (const p of ['afs', 'ma-dash', 'reports.integrity', 'reports.pl', 'reports.bs']) { await go(p, 1200); const e = await drawErr(); ok(!e, p + ' draws after the helpers' + (e ? ': ' + e : '')); }
  await go('afs', 1500); await shot('afs');
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await app.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
