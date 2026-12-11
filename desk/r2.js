// Desktop walk-through of the second set of IFRS helpers and group consolidation, through the screens.
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
(async () => {
  const app = await pw._electron.launch({ executablePath: __dirname + '/elin/electron', args: ['--no-sandbox', __dirname + '/app'] });
  const w = await app.firstWindow(); const errs = []; w.on('pageerror', e => errs.push(e.message)); w.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); w.on('dialog', d => d.accept()); await w.waitForTimeout(2500);
  await w.setViewportSize({ width: 1400, height: 900 }).catch(() => { });
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  const go = async (h, t) => { await w.evaluate(x => { location.hash = x; }, h); await w.waitForTimeout(t || 700); };
  const drawErr = async () => w.evaluate(() => { const e = document.querySelector('#main .issue.err'); return e && /could not/.test(e.textContent) ? e.textContent : ''; });
  const shot = n => w.screenshot({ path: '/tmp/claude-0/r2-' + n + '.png', fullPage: true });
  const txt = () => w.evaluate(() => document.querySelector('#main').textContent);
  const fill = async (sel, v) => { await w.fill(sel, String(v)); await w.dispatchEvent(sel, 'input'); await w.dispatchEvent(sel, 'change'); };
  const pick = (name, v) => w.evaluate(([n, v]) => { const b = document.querySelector(`.cbx[data-name="${n}"]`); cbxPick(b, v); }, [name, v]);
  const save = async () => { await w.click('[data-act="ix2-save"]'); await w.waitForTimeout(900); };
  const addRow = async l => { await w.click(`[data-act="ix2-add"][data-l="${l}"]`); await w.waitForTimeout(250); };
  await w.evaluate(async () => { await coCreate(sampleBooksState()); }); await w.waitForTimeout(1500);
  // every new page draws
  for (const p of ['fx', 'revenue15', 'blloans', 'bio', 'lessor', 'iprops', 'decom', 'grants', 'bcap', 'sbp', 'assocs', 'ias8', 'discops', 'hyper', 'group']) { await go(p); const e = await drawErr(); ok(!e && !errs.length, p + ' draws' + (e ? ': ' + e : '') + (errs.length ? ' ' + errs.join('|') : '')); }
  ok(await w.evaluate(() => menuModel().find(m => m.id === 'ifrs').cols.length === 5), 'IFRS menu has five columns');
  // data the helpers work on: a USD account, an investment property purchase, a grant received, construction spending, an associate
  await w.evaluate(() => { const B = S.books; const bank = B.banks[0].acc; const add = (acc, desc, cls) => { if (!S.accounts.some(a => a.acc === acc)) S.accounts.push({ acc, desc, cls }); };
    add('BS-0621', 'Bank - USD', 'B-06G'); add('BS-0051', 'Capital work in progress', 'B-0002G');
    const J = (date, lines, ref) => B.docs.jnl.push({ id: 'T' + Math.random().toString(36).slice(2, 8), no: bkTakeNo('jnl'), date, ref, status: 'posted', lines: lines.map(([acc, dr, cr]) => ({ acc, desc: ref, dr, cr, tax: '' })) });
    J('2026-01-15', [['BS-0621', 18000, 0], [bank, 0, 18000]], 'Buy USD'); J('2026-01-20', [['BS-0051', 300000, 0], [bank, 0, 300000]], 'Construction');
    J('2026-04-01', [[bank, 240000, 0], [bkIfrsAcc(S, 'grantDef'), 0, 240000]], 'Grant'); dirty(); });
  // IAS 21
  await go('fx'); await w.click('[data-act="fxr-add"]'); await w.waitForTimeout(300); await fill('[data-fxr="0.date"]', '2026-01-15'); await fill('[data-fxr="0.ccy"]', 'USD'); await fill('[data-fxr="0.rate"]', '18');
  await w.click('[data-act="fxr-add"]'); await w.waitForTimeout(300); await fill('[data-fxr="1.date"]', '2026-08-31'); await fill('[data-fxr="1.rate"]', '19');
  await go('fx.new'); await fill('#ix-name', 'USD account'); await pick('ix.acc', 'BS-0621'); await fill('[data-ix="bals.0.date"]', '2026-01-15'); await fill('[data-ix="bals.0.fc"]', '1000'); await save();
  await go('banks'); await go('fx'); ok(await w.evaluate(() => Math.abs(bkAccBalance(L_(), 'BS-0621', '2026-09-30') - 19000) < 0.01), 'IAS 21: the USD account is translated at 19 automatically'); await shot('fx');
  // IFRS 15
  await w.evaluate(() => { const B = S.books; const acc = S.accounts.find(a => a.cls === 'I-0102G').acc; B.docs.inv.push({ id: 'CTRI', no: bkTakeNo('inv'), date: '2026-04-01', cust: B.customers[2].id, status: 'posted', incl: false, lines: [{ item: '', desc: 'Annual service', acc, qty: 1, price: 120000, disc: 0, tax: 'N' }] }); dirty(); window.__svc = acc; });
  await go('revenue15.new'); await fill('#ix-name', 'Annual service plan'); await pick('ix.cust', await w.evaluate(() => S.books.customers[2].id)); await pick('ix.revAcc', await w.evaluate(() => window.__svc)); await fill('#ix-price', '120000'); await fill('#ix-start', '2026-04-01'); await fill('#ix-end', '2027-03-31'); await w.waitForTimeout(300);
  ok(/Invoiced/.test(await txt()), 'IFRS 15: the form shows earned against invoiced'); await save(); await go('banks'); await go('revenue15');
  ok(await w.evaluate(() => bkAccBalance(L_(), bkIfrsAcc(S, 'contractLiab'), '2026-09-30') < -50000), 'IFRS 15: the unearned part of the invoice is deferred'); await shot('rev15');
  // IFRS 9 below market
  await go('blloans.new'); await fill('#ix-name', 'Loan from shareholder'); await pick('ix.acc', await w.evaluate(() => S.accounts.find(a => a.cls === 'B-1802G').acc)); await fill('#ix-start', '2026-01-01'); await fill('#ix-principal', '500000'); await fill('#ix-mkt', '10'); await fill('#ix-term', '48');
  ok(/Fair value on day one/.test(await txt()), 'IFRS 9: day-one fair value shown'); await save();
  // IAS 41
  await go('bio.new'); await fill('#ix-name', 'Beef herd'); await addRow('vals'); await fill('[data-ix="vals.0.date"]', '2026-06-30'); await fill('[data-ix="vals.0.fvlcs"]', '150000'); await save();
  const herd = await w.evaluate(() => bkIfrs(S).bioGroups[0].acc); ok(!!herd, 'IAS 41: the herd has its own account ' + herd);
  // lessor, IAS 40, IAS 37, IAS 20, IAS 23, IFRS 2, IAS 28
  await go('lessor.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await fill('#ix-name', 'Shop let'); await fill('#ix-start', '2026-01-01'); await fill('#ix-term', '36'); await fill('#ix-payment', '12000'); await fill('#ix-escalation', '8'); await save();
  await go('iprops.new'); await fill('#ix-name', 'Warehouse to let'); await addRow('vals'); await fill('[data-ix="vals.0.date"]', '2026-06-30'); await fill('[data-ix="vals.0.fv"]', '2500000'); await save();
  await w.evaluate(() => { const p = bkIfrs(S).iprops[0]; S.books.docs.jnl.push({ id: 'IPB', no: bkTakeNo('jnl'), date: '2026-03-01', ref: 'Warehouse bought', status: 'posted', lines: [{ acc: p.acc, dr: 2200000, cr: 0, desc: '', tax: '' }, { acc: S.books.banks[0].acc, dr: 0, cr: 2200000, desc: '', tax: '' }] }); dirty(); });
  await go('decom.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await fill('#ix-name', 'Site restoration'); await pick('ix.assetAcc', await w.evaluate(() => S.accounts.find(a => a.cls === 'B-0002G').acc)); await pick('ix.adAcc', await w.evaluate(() => S.accounts.find(a => a.cls === 'B-0102G').acc));
  await fill('[data-ix="estimates.0.date"]', '2026-02-28'); await fill('[data-ix="estimates.0.amount"]', '400000'); await fill('[data-ix="estimates.0.settle"]', '2031-02-28'); await fill('[data-ix="estimates.0.rate"]', '9'); await save();
  await go('grants.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await fill('#ix-name', 'Equipment grant'); await fill('#ix-amount', '240000'); await fill('#ix-from', '2026-04-01'); await fill('#ix-life', '48'); await save();
  await go('bcap.new'); await fill('#ix-name', 'New factory'); await pick('ix.assetAcc', 'BS-0051'); await fill('#ix-from', '2026-01-01'); await fill('#ix-to', '2026-06-30'); await fill('#ix-rate', '12'); await save();
  await go('sbp.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); await fill('#ix-name', 'Management options'); await fill('#ix-grantDate', '2026-01-01'); await fill('#ix-units', '10000'); await fill('#ix-fv', '12'); await fill('#ix-vestMonths', '36'); await save();
  await go('assocs.new'); await fill('#ix-name', 'Citrus Co'); await fill('#ix-pct', '30'); await addRow('results'); await fill('[data-ix="results.0.date"]', '2026-06-30'); await fill('[data-ix="results.0.profit"]', '100000'); await save();
  // IAS 8 correction with journal lines
  await go('ias8.new'); await fill('#ix-desc', 'Office expenses of 10,000 for last year were not accrued.');
  await pick('ix.lines.0.acc', await w.evaluate(() => S.accounts.find(a => a.cls === 'I-0309G').acc)); await fill('[data-ix="lines.0.dr"]', '10000'); await pick('ix.lines.1.acc', await w.evaluate(() => S.accounts.find(a => a.cls === 'B-13G').acc)); await fill('[data-ix="lines.1.cr"]', '10000'); await save();
  // IFRS 16 change and IAS 16 revaluation through the existing forms
  await go('leases.new'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(300); for (const [id, v] of [['#ix-name', 'Showroom'], ['#ix-start', '2026-01-01'], ['#ix-term', '36'], ['#ix-payment', '10000'], ['#ix-rate', '10']]) await fill(id, v);
  ok(/Changes during the term/.test(await txt()), 'IFRS 16: the lease form has a changes section'); await w.click('[data-act="ix2-add"][data-l="mods"]'); await w.waitForTimeout(300); await fill('[data-ix="mods.0.date"]', '2026-07-01'); await fill('[data-ix="mods.0.payment"]', '12000'); await fill('[data-ix="mods.0.term"]', '30'); await fill('[data-ix="mods.0.rate"]', '11');
  await w.click('[data-act="lease-save"]'); await w.waitForTimeout(900); ok(await w.evaluate(() => (bkIfrs(S).leases.find(l => l.name === 'Showroom') || {}).mods.length === 1), 'IFRS 16: the change is saved');
  await go('fa.new'); ok(await w.locator('.fa-kind button').count()===2,'new asset: asks whether it is new or existing'); await w.click('.fa-kind [data-k=new]'); await w.waitForTimeout(400); ok(/Revaluation model/.test(await txt()) && /Held for sale/.test(await txt()), 'IAS 16 / IFRS 5: the asset form has revaluation and held-for-sale sections');
  await fill('#ix-name', 'Head office'); await w.selectOption('#ix-cls', 'B-0001G'); await w.dispatchEvent('#ix-cls', 'change'); await w.waitForTimeout(300); await fill('#ix-acqDate', '2026-01-01'); await fill('#ix-cost', '1200000'); await fill('#ix-lifeY', '50');
  await w.click('[data-act="ix2-add"][data-l="revals"]'); await w.waitForTimeout(300); await fill('[data-ix="revals.0.date"]', '2026-06-30'); await fill('[data-ix="revals.0.fv"]', '1300000'); await w.click('[data-act="fa-save"]'); await w.waitForTimeout(900);
  ok(await w.evaluate(() => (bkIfrs(S).assets.find(a => a.name === 'Head office') || {}).revals.length === 1), 'IAS 16: the revaluation is saved');
  // IFRS 5 discontinued operation
  await go('discops.new'); await fill('#ix-name', 'Vegetable juice division'); await w.evaluate(() => { S.accounts.filter(a => a.cls === 'I-0102G').forEach(a => { const el = document.querySelector(`[data-disc-acc="${a.acc}"]`); el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }); }); await save();
  // post everything to the year end and check the statements
  await go('ifrs'); await fill('#ifrs-upto', '2026-12-31'); await w.click('[data-act="ifrs-post"]'); await w.waitForTimeout(4000); await shot('hub');
  const hs = await w.evaluate(() => { const c = {}; S.books.docs.jnl.filter(d => d.src && d.status !== 'void').forEach(d => { const h = d.src.h.split('-')[0]; c[h] = (c[h] || 0) + 1; }); return c; });
  ok(['fx', 'rev15', 'blm', 'bio', 'lessor', 'ip', 'decom', 'grant', 'bcap', 'sbp', 'assoc', 'ias8', 'reval', 'lease'].every(h => hs[h] > 0), 'every new helper posted: ' + JSON.stringify(hs));
  const again = await w.evaluate(() => bkIfrsRun(S, null, '2026-12-31')); const churn = Object.values(again).reduce((s, x) => s + x.added + x.updated + x.removed, 0); ok(churn === 0, 'posting again changes nothing (' + churn + ')');
  const integ = await w.evaluate(() => bkIntegrityChecks(S).filter(c => !c.ok && c.lvl === 'err').map(c => c.name)); ok(!integ.length, 'no integrity errors: ' + integ.join(', '));
  await w.evaluate(() => { S.report = { type: 'fy', end: S.company.yearEnd, comparatives: true }; REP_OK = true; _M = null; });
  const m = await w.evaluate(() => { _M = null; const m = model(); const L = l => m.sofp.filter(r => r.label === l && r.v).reduce((s, r) => s + r.v[0], 0); return { errs: m.issues.filter(i => i.lvl === 'err').map(i => i.msg), warns: m.issues.filter(i => /cash flows|out of balance|PPE note|negative/.test(i.msg)).map(i => i.msg), ip: L('Investment property'), bio: L('Biological assets'), assoc: L('Investments in associates and joint ventures'), disc: (m.pl.find(r => /discontinued operations$/.test(r.label) && r.t === 'line') || { v: [0] }).v[0], lab: m.P.lab[1], notes: m.notes.filter(n => n.no).map(n => n.key) }; });
  ok(!m.errs.length, 'statements have no errors: ' + m.errs.join(' | ')); ok(!m.warns.length, 'cash flows reconcile and notes agree: ' + m.warns.join(' | '));
  ok(m.ip === 2500000 && m.bio > 0 && m.assoc > 0 && m.disc !== 0, 'new lines on the statements: investment property ' + m.ip + ', biological assets ' + m.bio + ', associates ' + m.assoc + ', discontinued ' + m.disc);
  ok(/restated/.test(m.lab), 'IAS 8: comparatives labelled restated (' + m.lab + ')');
  ok(['iprop', 'bio', 'grants', 'sbp', 'assoc', 'contracts', 'bcap', 'fx', 'blm', 'ias8', 'disc'].every(k => m.notes.includes(k)), 'notes for the new helpers: ' + m.notes.join(','));
  for (const p of ['afs', 'ma-dash', 'reports.integrity', 'reports.pl', 'reports.bs', 'dash']) { await go(p, 1500); const e = await drawErr(); ok(!e, p + ' draws' + (e ? ': ' + e : '')); }
  await w.evaluate(() => closeModal && closeModal()); await go('afs', 1500); await w.evaluate(() => closeModal && closeModal()); await shot('afs');
  // IAS 29 on, with an index pasted in, then off again
  await go('hyper'); await w.click('#hy-on'); await w.waitForTimeout(500); await w.click('[data-act="hy-paste"]'); await w.waitForTimeout(300);
  const lines = []; for (let k = 0; k <= 30; k++) { const d = new Date(Date.UTC(2024, 11 + k, 1)); lines.push(d.toISOString().slice(0, 7) + '\t' + (100 * Math.pow(1.02, k)).toFixed(2)); } await w.fill('#hy-txt', lines.join('\n')); await w.click('[data-act="hy-paste-go"]'); await w.waitForTimeout(500);
  await fill('#ifrs-upto', '2026-12-31'); await w.click('[data-act="ifrs-post"]'); await w.waitForTimeout(4000);
  const hy = await w.evaluate(() => { _M = null; const m = model(); return { j: S.books.docs.jnl.filter(d => d.src && d.src.h === 'hyper').length, errs: m.issues.filter(i => i.lvl === 'err' || /out of balance/.test(i.msg)).map(i => i.msg), note: m.notes.some(n => n.key === 'hyper' && n.no) }; });
  ok(hy.j >= 12 && !hy.errs.length && hy.note, `IAS 29: ${hy.j} restatement journals, statements balance, note present ${hy.errs.join(' | ')}`); await shot('hyper');
  await w.click('#hy-on'); await w.waitForTimeout(400); await w.evaluate(() => bkIfrsRun(S, ['hyper'], '2026-12-31')); ok(await w.evaluate(() => !S.books.docs.jnl.some(d => d.src && d.src.h === 'hyper')), 'IAS 29 off: the restatement journals are removed');
  // IFRS 10: a subsidiary from a company file
  const sub = await w.evaluate(() => { const s = sampleBooksState(); s.company.name = 'Juice Distribution (Pty) Ltd'; delete s.isSample; return JSON.stringify(Object.assign({ format: 'bizmanager', savedAt: new Date().toISOString() }, s)); }); fs.writeFileSync('/tmp/claude-0/sub.bizmanager', sub);
  await go('group'); await w.click('[data-act="grp-add"] >> nth=0'); await w.waitForTimeout(300); const [fc] = await Promise.all([w.waitForEvent('filechooser'), w.click('[data-act="grp-imp-file"]')]); await fc.setFiles('/tmp/claude-0/sub.bizmanager'); await w.waitForTimeout(2500);
  ok(/Juice Distribution/.test(await txt()), 'IFRS 10: subsidiary loaded from its company file'); await fill('[data-grpe="pct"]', '75'); await fill('[data-grpe="cost"]', '1500000'); await fill('[data-grpe="scAcq"]', '1000000'); await fill('[data-grpe="reAcq"]', '300000'); await w.waitForTimeout(500); await shot('group-entity');
  await go('group'); await w.click('[data-act="grp-view"]'); await w.waitForTimeout(2500); await w.evaluate(() => closeModal && closeModal()); await w.waitForTimeout(300);
  const g = await w.evaluate(() => { _M = null; const m = model(); return { nci: (m.sofp.find(r => r.label === 'Non-controlling interests') || { v: [0] }).v[0], title: document.querySelector('#main').textContent.includes('Consolidated statement of financial position'), errs: m.issues.filter(i => i.lvl === 'err' || /out of balance/.test(i.msg)).map(i => i.msg), attr: m.pl.some(r => r.label === 'Owners of the parent') }; });
  ok(g.nci > 0 && g.title && g.attr && !g.errs.length, `IFRS 10: consolidated statements with NCI ${g.nci}, titles, attribution ${g.errs.join(' | ')}`); await shot('group-afs');
  ok(/Group \(consolidated\)/.test(await txt()), 'IFRS 10: the reporting banner shows the group');
  await w.click('[data-act="rep-choose"]'); await w.waitForTimeout(400); ok(await w.evaluate(() => !!document.querySelector('#modal [data-act="rep-ent"]')), 'IFRS 10: the chooser offers company or group'); await w.click('#modal [data-act="rep-ent"][data-v="company"]'); await w.click('[data-act="rep-go"]'); await w.waitForTimeout(1500);
  ok(await w.evaluate(() => { _M = null; return !model().sofp.some(r => r.label === 'Non-controlling interests'); }), 'IFRS 10: back to the company on its own');
  // everything survives a restart
  await w.reload(); await w.waitForTimeout(3000); ok(await w.evaluate(() => bkIfrs(S).contracts.length === 1 && grpCfg(S).entities.some(e => /Juice Distribution/.test(e.name)) && bkIfrs(S).corrections.length === 1), 'everything is saved in the company');
  for (const p of ['fx', 'revenue15', 'blloans', 'bio', 'lessor', 'iprops', 'decom', 'grants', 'bcap', 'sbp', 'assocs', 'ias8', 'discops', 'hyper', 'group', 'ifrs', 'fa', 'leases']) { await go(p, 500); const e = await drawErr(); if (e) ok(false, p + ' after restart: ' + e); }
  const real = errs.filter(e => !/favicon|Autofill/.test(e)); console.log(real.length ? 'PAGE ERRORS: ' + real.join(' | ') : 'no page errors'); if (real.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await app.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
