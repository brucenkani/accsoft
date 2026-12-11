// Desktop walk-through: record once (recurring entries, lease and loan payments), reporting period chooser, interactive dashboard.
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const app = await pw._electron.launch({ executablePath: __dirname + '/elin/electron', args: ['--no-sandbox', __dirname + '/app'] });
  const w = await app.firstWindow(); const errs = []; w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); w.on('dialog', d => d.accept()); w.on('requestfailed', r => errs.push('request failed: ' + r.url())); await w.waitForTimeout(2500);
  await w.setViewportSize({ width: 1400, height: 900 }).catch(() => { });
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  const go = async (h, t) => { await w.evaluate(x => { location.hash = x; }, h); await w.waitForTimeout(t || 700); };
  const drawErr = async () => w.evaluate(() => { const e = document.querySelector('#main .issue.err'); return e && /could not/.test(e.textContent) ? e.textContent : ''; });
  const shot = n => w.screenshot({ path: '/tmp/claude-0/r1-' + n + '.png', fullPage: true });
  const txt = () => w.evaluate(() => document.querySelector('#main').textContent);
  await w.evaluate(async () => { await coCreate(sampleBooksState()); }); await w.waitForTimeout(1500);
  const today = await w.evaluate(() => todayISO()); const autoTo = await w.evaluate(() => bkIfrsAutoDate(S)); console.log('today', today, 'posting to', autoTo);
  const monthsTo = s => { const a = s.split('-').map(Number), b = autoTo.split('-').map(Number); return (b[0] - a[0]) * 12 + b[1] - a[1] + 1; };

  // ---------- recurring entry through the form ----------
  await go('recurring'); ok(!(await drawErr()) && /No recurring entries yet/.test(await txt()), 'Recurring entries page draws (empty)');
  await go('recurring.new'); await w.fill('#ix-name', 'Office rent'); await w.dispatchEvent('#ix-name', 'input');
  await w.fill('#ix-payee', 'Main Road Properties'); await w.dispatchEvent('#ix-payee', 'input');
  await w.fill('#ix-start', '2026-01-25'); await w.dispatchEvent('#ix-start', 'input'); await w.dispatchEvent('#ix-start', 'change');
  await w.evaluate(() => { const box = document.querySelector('.cbx[data-name="ix.lines.0.acc"]'); cbxPick(box, S.accounts.find(a => /rent/i.test(a.desc || a.name || '') && /^IS/.test(a.acc)).acc); });
  await w.fill('[data-ix="lines.0.amount"]', '11500'); await w.dispatchEvent('[data-ix="lines.0.amount"]', 'input');
  await shot('recur-form'); await w.click('[data-act="rc-save"]'); await w.waitForTimeout(1200);
  const rent = await w.evaluate(() => { const d = S.books.docs.bank.filter(x => x.src && x.src.h === 'recur'); return { n: d.length, dates: d.map(x => x.date).sort(), amt: d[0] && d[0].lines.reduce((s, l) => s + l.amount, 0), led: d[0] && bkLedgerCached(S).lines.filter(l => l.docId === d[0].id && l.acc === S.books.banks.find(b => b.id === d[0].bank).acc).reduce((s, l) => s + l.amt, 0) }; });
  ok(rent.n === monthsTo('2026-01-25') && rent.dates[0] === '2026-01-25', `rent posted once per month up to ${autoTo} (${rent.n}: ${rent.dates.join(', ')})`);
  ok(Math.abs(rent.amt - 11500) < 0.01 && Math.abs(rent.led + 11500) < 0.01, 'each rent payment takes 11 500 incl. VAT out of the bank (' + rent.led + ')');
  await go('recurring'); ok(/Office rent/.test(await txt()), 'list shows the entry with its next date'); await shot('recur-list');
  // change the amount: all posted entries follow
  await go('recurring.' + await w.evaluate(() => bkIfrs(S).recur[0].id)); await w.fill('[data-ix="lines.0.amount"]', '12000'); await w.dispatchEvent('[data-ix="lines.0.amount"]', 'input'); await w.click('[data-act="rc-save"]'); await w.waitForTimeout(1000);
  ok(await w.evaluate(() => S.books.docs.bank.filter(x => x.src && x.src.h === 'recur').every(d => Math.abs(d.lines[0].amount - 12000) < .01)), 'changing the amount updates every posted payment');
  // a posted payment is read-only
  await go('bank.' + await w.evaluate(() => S.books.docs.bank.find(x => x.src && x.src.h === 'recur').id)); ok(/recurring|Recurring/.test(await txt()) && !(await w.$('[data-act="sf-save"]')), 'a posted payment is read-only and links back');

  // ---------- lease paid automatically ----------
  await go('leases.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); for (const [id, v] of [['#ix-name', 'Warehouse lease'], ['#ix-start', '2026-02-01'], ['#ix-term', '36'], ['#ix-payment', '18000'], ['#ix-rate', '12']]) { await w.fill(id, v); await w.dispatchEvent(id, 'input'); }
  const bankId = await w.evaluate(() => S.books.banks[0].id); await w.selectOption('#ix-autoPay', bankId); await w.dispatchEvent('#ix-autoPay', 'change'); await w.waitForTimeout(300);
  ok(/posted to the bank account on its due date/.test(await txt()), 'lease form explains the automatic payments'); await shot('lease-auto');
  await w.click('[data-act="lease-save"]'); await w.waitForTimeout(1200);
  const lp = await w.evaluate(() => S.books.docs.bank.filter(x => x.src && x.src.h === 'leasepay').map(x => x.date).sort());
  ok(lp.length >= 1 && lp.every(d => d <= autoTo), 'lease payments posted automatically (' + lp.length + ': ' + lp.join(', ') + ')');
  ok(await w.evaluate(() => S.books.docs.jnl.some(x => x.src && x.src.h === 'lease')), 'lease accounting journals posted without pressing Post');

  // ---------- loan with automatic drawdown and instalments ----------
  await go('loans.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); for (const [id, v] of [['#ix-name', 'Vehicle finance'], ['#ix-start', '2026-03-01'], ['#ix-principal', '240000'], ['#ix-rate', '12'], ['#ix-term', '36']]) { await w.fill(id, v); await w.dispatchEvent(id, 'input'); }
  await w.selectOption('#ix-autoPay', bankId); await w.dispatchEvent('#ix-autoPay', 'change'); await w.waitForTimeout(300);
  const hasDraw = !!(await w.$('[data-ix="autoDraw"]')); if (hasDraw) { await w.click('[data-ix="autoDraw"]'); await w.waitForTimeout(200); } console.log('    autoDraw box', hasDraw, await w.evaluate(() => IX.rec.autoDraw));
  await w.evaluate(() => { IX.rec.acc = IX.rec.acc || 'BS-1810'; }); await w.click('[data-act="loan-save"]'); await w.waitForTimeout(1200);
  const lnp = await w.evaluate(() => { const d = S.books.docs.bank.filter(x => x.src && x.src.h === 'loanpay'); return { n: d.length, draw: d.some(x => x.src.k.startsWith('d-')) }; });
  ok(lnp.n >= 6, 'loan instalments posted automatically (' + lnp.n + ')'); ok(lnp.draw, 'the loan drawdown is posted to the bank too');
  const integ = await w.evaluate(() => bkIntegrityChecks(S).filter(c => !c.ok && c.lvl === 'err').map(c => c.name)); ok(!integ.length, 'no integrity errors: ' + integ.join(', '));
  // navigating again does not repost
  const cnt = () => w.evaluate(() => S.books.docs.bank.length + S.books.docs.jnl.length); const c1 = await cnt(); await go('dash'); await go('banks'); ok(await cnt() === c1, 'moving between pages posts nothing new');
  // a new month arrives: simulate by moving the automatic date
  const c2 = await w.evaluate(() => { const I = bkIfrs(S); I.upTo = isoAddMonths(bkIfrsAutoDate(S), 2); dirty(); return S.books.docs.bank.length; }); await go('dash'); await go('banks');
  ok(await w.evaluate(() => S.books.docs.bank.length) > c2, 'when the date moves on, the next months are posted on their own');
  await w.evaluate(() => { delete bkIfrs(S).upTo; dirty(); }); await go('banks');

  // ---------- reporting period chooser ----------
  await go('afs', 1500); ok(await w.evaluate(() => !!document.querySelector('#modal [data-act="rep-go"]')), 'the statements ask for the reporting period the first time');
  await shot('rep-modal');
  await w.click('#modal input[name="rep-t"][value="ytd"]'); await w.fill('#rep-ytd', '2026-06'); await w.click('#modal [data-act="rep-cmp"][data-v="0"]'); await w.click('[data-act="rep-go"]'); await w.waitForTimeout(1800);
  let P = await w.evaluate(() => ({ r: S.report, t: model().P.perText, d: model().P.docTitle, e: model().issues.filter(i => i.lvl === 'err').map(i => i.msg) }));
  ok(P.r.type === 'ytd' && P.r.end === '2026-06-30' && P.r.comparatives === false, 'year to date June 2026, current period only saved');
  ok(/six months ended 30 June 2026/.test(P.t) && /Interim/.test(P.d), 'wording: ' + P.d + ' ' + P.t);
  ok(!P.e.length, 'interim statements have no errors: ' + P.e.join(' | '));
  const afsT = await txt(); ok(/Interim financial statements/.test(afsT) && /six months ended 30 June 2026/.test(afsT), 'AFS shows the interim title and period');
  ok(!(await w.evaluate(() => [...document.querySelectorAll('#main table thead th')].some(t => /^(Dec 2025|2025)$/.test(t.textContent.trim())))), 'no prior-period columns in the statements');
  ok(/Reporting period:.*current period only/.test(afsT), 'banner shows the chosen period'); await shot('afs-ytd');
  // six months revenue equals the ledger
  const rv = await w.evaluate(() => { const L = bkLedgerCached(S); const s = dashPL(L, '2026-01-01', '2026-06-30').rev; const m = model(); const rr = (m.pl || []).find(r => /^Revenue/.test(r.label || '')); return { s, m: rr ? rr.v[0] : null }; });
  ok(rv.m !== null && Math.abs(Math.abs(rv.m) - rv.s) < 1, 'interim revenue agrees with the ledger (' + rv.m + ' vs ' + rv.s + ')');
  // twelve months ending August with comparatives
  await w.click('[data-act="rep-choose"]'); await w.waitForTimeout(400); await w.click('#modal input[name="rep-t"][value="12m"]'); await w.fill('#rep-12m', '2026-08'); await w.click('#modal [data-act="rep-cmp"][data-v="1"]'); await w.click('[data-act="rep-go"]'); await w.waitForTimeout(1800);
  P = await w.evaluate(() => ({ t: model().P.perText, l: model().P.lab, e: model().issues.filter(i => i.lvl === 'err').map(i => i.msg) }));
  ok(/twelve months ended 31 August 2026/.test(P.t) && !P.e.length, '12 months to Aug 2026: ' + P.t + ' ' + JSON.stringify(P.l) + ' ' + P.e.join(' | '));
  ok(/with comparatives/.test(await txt()), 'banner shows comparatives are included'); await shot('afs-12m');
  // an earlier financial year
  await w.click('[data-act="rep-choose"]'); await w.waitForTimeout(400); const years = await w.evaluate(() => [...document.querySelectorAll('#rep-fy option')].map(o => o.value)); console.log('years offered', years);
  await w.click('#modal input[name="rep-t"][value="fy"]'); const ye = await w.evaluate(() => S.company.yearEnd); const prior = years.find(y => y < ye);
  if (prior) { await w.selectOption('#rep-fy', prior); await w.click('[data-act="rep-go"]'); await w.waitForTimeout(1800); P = await w.evaluate(() => ({ e0: model().P.ends[0].iso || model().P.ends[0].text, e: model().issues.filter(i => i.lvl === 'err').map(i => i.msg) })); ok(!P.e.length, 'prior financial year ' + prior + ' draws without errors (' + P.e0 + ') ' + P.e.join(' | ')); }
  else ok(false, 'a prior financial year is offered');
  for (const p of ['ma-dash', 'ma-is', 'ma-bs', 'tb', 'supp', 'home']) { await go(p, 1200); const e = await drawErr(); ok(!e && /Reporting period:/.test(await txt()), p + ' draws with the period banner' + (e ? ': ' + e : '')); }
  // back to the current year for the rest
  await w.evaluate(() => { S.report = { type: 'fy', end: S.company.yearEnd, comparatives: true }; _M = null; _MA = null; dirty(); });

  // ---------- dashboard ----------
  await go('dash', 1500); ok(await w.evaluate(() => !!Chart.getChart('ch-ie') && !!Chart.getChart('ch-cash')), 'dashboard draws its charts'); await shot('dash');
  for (const k of ['m', 'lm', 'q', 'lq', 'fytd', 'lfy', 'l12']) { await w.click(`[data-act="dash-p"][data-v="${k}"]`); await w.waitForTimeout(700); const s = await w.evaluate(() => ({ r: dashRange(), on: document.querySelector('[data-act="dash-p"].on').dataset.v, sub: document.querySelector('.pagehead').textContent })); ok(s.on === k && !(await drawErr()), `preset ${k}: ${s.r.from} – ${s.r.to} vs ${s.r.cf} – ${s.r.ct}`); }
  await w.click('[data-act="dash-p"][data-v="lfy"]'); await w.waitForTimeout(700);
  const lfy = await w.evaluate(() => ({ rev: document.querySelector('.kpi .val').textContent, tb: -Object.entries(S.tb).filter(([a]) => (clsBy(accByNo(a).cls) || {}).role === 'revenue').reduce((s, [, r]) => s + num(r.py), 0), note: /uploaded trial balance/.test(document.querySelector('#main').textContent) }));
  ok(lfy.note && Number(lfy.rev.replace(/[^0-9.-]/g, '')) === Math.round(lfy.tb), 'last financial year (before the books) comes from the uploaded trial balance: ' + lfy.rev + ' / ' + lfy.tb);
  await w.click('[data-act="dash-p"][data-v="fytd"]'); await w.waitForTimeout(700);
  ok(await w.evaluate(() => DASH.cmp !== 'py' || /not available/.test(document.querySelector('#main').textContent) || document.querySelectorAll('.kpi .delta').length > 0), 'year to date against last year: changes shown, or the gap is explained');
  const kp = await w.evaluate(() => [...document.querySelectorAll('.kpi')].map(k => k.textContent.replace(/\s+/g, ' ').trim()).slice(0, 4)); console.log('   ', kp.join(' | '));
  await w.click('[data-act="dash-p"][data-v="q"]'); await w.waitForTimeout(500); await w.selectOption('#dash-cmp', 'prev'); await w.waitForTimeout(700);
  ok(await w.evaluate(() => document.querySelectorAll('.kpi .delta').length) >= 5, 'this quarter against the previous quarter shows the changes on each KPI'); await shot('dash-q');
  ok(await w.evaluate(() => DASH.cmp === 'prev' && /compared with/.test(document.querySelector('.pagehead').textContent)), 'compare with the previous period');
  await w.selectOption('#dash-cmp', 'none'); await w.waitForTimeout(700); ok(await w.evaluate(() => !document.querySelector('.kpi .delta')), 'no comparison removes the changes');
  await w.fill('#dash-from', '2026-03-01'); await w.dispatchEvent('#dash-from', 'change'); await w.waitForTimeout(600); await w.fill('#dash-to', '2026-05-31'); await w.dispatchEvent('#dash-to', 'change'); await w.waitForTimeout(800);
  const cu = await w.evaluate(() => ({ p: DASH.preset, r: dashRange(), labs: Chart.getChart('ch-ie').data.labels })); ok(cu.p === 'custom' && cu.r.from === '2026-03-01' && cu.r.to === '2026-05-31' && cu.labs.length === 3, 'custom range Mar–May by month: ' + cu.labs.join(', '));
  await w.evaluate(() => { const c = Chart.getChart('ch-ie'); c.options.onClick({ native: { target: c.canvas } }, [{ index: 1 }]); }); await w.waitForTimeout(900);
  const dd = await w.evaluate(() => ({ r: dashRange(), labs: Chart.getChart('ch-ie').data.labels.length })); ok(dd.r.from === '2026-04-01' && dd.r.to === '2026-04-30' && dd.labs === 30, 'clicking April drills into its days (' + dd.labs + ' bars)');
  await shot('dash-apr');
  const pl = await w.evaluate(() => { const L = bkLedgerCached(S); const a = dashPL(L, '2026-01-01', '2026-12-31'); const m = model(); const r = (m.pl || []).find(x => /^Revenue/.test(x.label || '')); return { a: a.rev, m: r && r.v[0], n: a.net }; });
  ok(pl.m !== undefined && Math.abs(Math.abs(pl.m) - pl.a) < 1, 'dashboard revenue for the year agrees with the statements (' + pl.a + ' vs ' + pl.m + ')');
  await w.evaluate(() => { DASH.preset = 'fytd'; DASH.cmp = 'py'; dashSave(); });
  // reload keeps the choice
  await w.reload(); await w.waitForTimeout(2500); ok(await w.evaluate(() => DASH.preset === 'fytd' && S.report && S.report.type === 'fy'), 'dashboard and report choices survive a restart');
  for (const p of ['recurring', 'leases', 'loans', 'ifrs', 'banks', 'reports.integrity', 'afs']) { await go(p, 1000); const e = await drawErr(); ok(!e, p + ' draws' + (e ? ': ' + e : '')); }
  const real = errs.filter(e => !/favicon|Autofill/.test(e)); console.log(real.length ? 'PAGE ERRORS: ' + real.join(' | ') : 'no page errors'); if (real.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await app.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
