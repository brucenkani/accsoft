// Manufacturing, end to end in the preview (:8765): the sample makes its juices. Bills of materials and costing,
// sales order -> work orders, planning -> purchase orders, material issue, output with backflush and rejects,
// QC and non-conformance, close with variance; the ledger, stock and statements stay in step.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= (t || 0.02);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(700); };
  const act = async (a, extra) => { await p.click(`#main [data-act="${a}"]${extra || ''}`); await p.waitForTimeout(500); };
  const pick = (name, id) => p.evaluate(([n, v]) => cbxPick(document.querySelector(`.cbx[data-name="${n}"]`), v), [name, id]);
  const L = () => p.evaluate(() => { bkInvalidate(); const L = L_(); const tb = bkTBAt(S, L, '2026-12-31'); const C = S.books.controls; return { tb, wo: (L.mfg || {}).wo || {}, stock: L.stock, wip: C.mfg_wip, lab: C.mfg_labour, oh: C.mfg_overhead, vr: C.mfg_variance, issues: bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg), warn: bkIntegrity(S).filter(i => /Work in progress|Stock valuation/.test(i.msg)).map(i => i.msg) }; });
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.AFS_ASSETS = 'assets/'; });
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Maker'); await p.fill('input[name=email]', 'maker@x.test'); await p.fill('input[name=password]', 'maker pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  // it is one system: the menu, the items and the same books
  ok(await p.evaluate(() => opsHas('mfg') && menuModel().some(g => g.id === 'mfg')), 'the sample is a manufacturer: Manufacturing menu');
  ok(await p.evaluate(() => menuModel().find(g => g.id === 'sales').cols[0].items.some(i => i[0] === 'so')), 'Sales has sales orders');
  await go('items'); ok(/Raw material/.test(await p.textContent('#main')) && /Finished good/.test(await p.textContent('#main')), 'items show their kind (raw material, finished good)');
  const base = await L(); ok(!base.issues.length, 'the books check out before production');
  // bill of materials and its standard cost
  await go('bom.BOM-OJ1'); const std = await p.evaluate(() => bkMfgStd(S, bkMfg(S).boms.find(b => b.id === 'BOM-OJ1'), bkMfgUnitCost(S)));
  ok(std.mat > 0 && std.lab > 0 && std.oh > 0 && near(std.unit, std.mat + std.lab + std.oh, 0.001), 'standard cost = materials + labour + overheads (' + std.unit.toFixed(2) + ' a bottle)');
  ok((await p.textContent('#main')).includes(std.unit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })), 'the bill shows it');
  await p.fill('#main [data-bc="0.scrap"]', '5'); await p.waitForTimeout(800);
  const std2 = await p.evaluate(() => bkMfgStd(S, BF.b, bkMfgUnitCost(S)).mat); ok(std2 > std.mat, 'more scrap, higher material cost (live)'); await p.fill('#main [data-bc="0.scrap"]', '2'); await p.waitForTimeout(800);
  // a new product: a bill of materials made on screen
  await go('bom.new'); await pick('bom.item', await p.evaluate(() => S.books.items.find(i => i.code === 'MF1').id)); await p.waitForTimeout(300);
  ok(/already|Version/.test(await p.textContent('#main')), 'bill of materials form');
  // sales order -> work orders
  const soId = await p.evaluate(() => { const it = S.books.items.find(i => i.code === 'MF1'); const d = newDoc('so', { cust: S.books.customers[0].id, reqd: '2026-10-20', lines: [{ item: it.id, desc: it.desc, acc: '', qty: 30000, price: it.salePrice, disc: 0, tax: 'S' }] }); d.no = bkTakeNo('so'); d.status = 'open'; docsOf('so').push(d); dirty(); return d.id; });
  await go('so.' + soId); await act('so-make'); const made = await p.evaluate(id => docsOf('wo').filter(w => w.so === id).map(w => ({ no: w.no, qty: w.qty, status: w.status })), soId);
  ok(made.length >= 1 && made.every(w => w.status === 'draft' && w.qty > 0), 'sales order makes draft work orders for what is not in stock (' + made.map(w => w.no + '×' + w.qty).join(', ') + ')');
  // planning -> purchase orders for the raw materials
  await go('mplan'); const plan = await p.evaluate(() => bkMfgPlan(S).filter(r => r.act).map(r => r.item.code + ':' + r.act));
  ok(plan.some(x => /^RM-ORC:buy/.test(x)) && plan.some(x => /^PK-B1L:buy/.test(x)), 'planning: raw materials to buy for the released order (' + plan.slice(0, 6).join(', ') + ')');
  const poBefore = await p.evaluate(() => docsOf('po').length); await act('mp-buy'); const pos = await p.evaluate(n => docsOf('po').slice(n).map(d => ({ supp: contactName('s', d.supp), n: d.lines.length })), poBefore);
  ok(pos.length >= 2 && pos.some(x => /Example Farms/.test(x.supp)) && pos.some(x => /PackRight/.test(x.supp)), 'purchase orders per usual supplier (' + pos.map(x => x.supp + ' ' + x.n).join(', ') + ')');
  // receive them: convert each to a supplier invoice (as a clerk would)
  await p.evaluate(n => { docsOf('po').slice(n).forEach(po => { const d = newDoc('sinv', { supp: po.supp, lines: clone(po.lines), ref: 'INV-' + po.no, date: '2026-09-30', due: '2026-10-30' }); d.no = bkTakeNo('sinv'); d.status = 'posted'; docsOf('sinv').push(d); po.status = 'received'; }); dirty(); }, poBefore);
  // work order 1 (released, backflush): record output with rejects
  await go('wo.WO1'); ok(/Released/.test(await p.textContent('#main')) && /Materials/.test(await p.textContent('#main')), 'work order shows materials, operations and costs');
  await act('wo-output'); ok(/Record output/.test(await p.textContent('#main')), 'Record output from the work order');
  await p.fill('#pd-date', '2026-09-30'); await p.dispatchEvent('#pd-date', 'change'); await p.fill('#pd-good', '7900'); await p.fill('#pd-rej', '100'); await p.dispatchEvent('#pd-rej', 'change'); await p.waitForTimeout(300);
  ok(/Components to be used/.test(await p.textContent('#main')), 'backflush: shows the components it will use');
  await act('prd-post'); const w1 = await p.evaluate(() => docBy('wo', 'WO1'));
  let s1 = await L(); const x1 = s1.wo.WO1; const unit = w1.snap.std.unit;
  ok(x1.good === 7900 && x1.reject === 100 && near(x1.fg, 7900 * unit, 0.05), 'output: 7,900 bottles into stock at standard ' + unit.toFixed(2)+' '+JSON.stringify(x1).slice(0,200)+' '+JSON.stringify(await p.evaluate(()=>docsOf('prd').map(d=>[d.no,d.wo,d.date,d.good,d.reject,d.status]))));
  ok(near(x1.lab, 8000 * w1.snap.std.lab, 0.05) && near(x1.oh, 8000 * w1.snap.std.oh, 0.05), 'labour and overheads absorbed for good + rejected units');
  ok(x1.mat > 0 && near(x1.wip, x1.mat + x1.lab + x1.oh - x1.fg, 0.01) && x1.wip > 0, 'work in progress = materials + labour + overheads − finished goods (' + x1.wip.toFixed(2) + ', the rejects)');
  ok(!s1.issues.length && !s1.warn.length, 'the books still check out (stock agrees to inventory accounts, WIP to open orders)');
  // QC fails the batch -> non-conformance
  const prdId = await p.evaluate(() => docsOf('prd').slice(-1)[0].id); await go('qc'); ok(/Output to inspect/.test(await p.textContent('#main')), 'quality control lists the output');
  await p.click(`#main [data-act="qc-set"][data-id="${prdId}"][data-v="failed"]`); await p.waitForTimeout(700);
  ok(/New non-conformance|Non-conformance/.test(await p.textContent('#main')) && (await p.inputValue('#nc-defect')).includes('Failed quality check'), 'failing QC opens a non-conformance, filled in');
  await p.fill('#nc-cause', 'Filler nozzle worn'); await p.fill('#nc-action', 'Nozzle replaced; operators retrained'); await act('ncr-save');
  ok(await p.evaluate(() => docsOf('ncr').length === 1 && docsOf('ncr')[0].wo === 'WO1'), 'non-conformance saved against the work order');
  // complete and close: the variance clears work in progress
  await go('wo.WO1'); await act('wo-done'); await act('wo-close'); await p.fill('#wo-cd', '2026-09-30'); await p.click('[data-act="wo-close-go"]'); await p.waitForTimeout(700);
  let s2 = await L(); const x2 = s2.wo.WO1;
  ok(near(x2.var, x1.wip, 0.01) && near(x2.wip, 0, 0.01), 'closed: variance ' + x2.var.toFixed(2) + ' to Production variances, nothing left in WIP');
  ok(near(s2.tb[s2.vr] || 0, x2.var, 0.01), 'variance is in the ledger');
  ok(!s2.issues.length, 'the books check out after closing');
  // a work order with manual issues (no backflush)
  await go('wo.new'); await pick('wo.item', await p.evaluate(() => S.books.items.find(i => i.code === 'AJ1').id)); await p.waitForTimeout(300);
  await p.fill('#wo-qty', '2000'); await p.dispatchEvent('#wo-qty', 'change'); await p.uncheck('#main [data-wo="backflush"]'); await p.dispatchEvent('#main [data-wo="backflush"]', 'change'); await p.waitForTimeout(200);
  await p.fill('#wo-start', '2026-09-30'); await act('wo-release');
  const w2 = await p.evaluate(() => docsOf('wo').slice(-1)[0]); ok(w2.status === 'released' && w2.snap && !w2.backflush, 'new work order released: recipe and standard cost fixed (' + w2.no + ')');
  await act('wo-issue'); await p.fill('#mi-date', '2026-09-30'); await p.waitForTimeout(100);
  ok((await p.$$('#main .lines tbody tr')).length === w2.snap.comps.length, 'material issue filled with what is still to issue');
  await act('mi-post'); let s3 = await L(); ok(s3.wo[w2.id].mat > 0 && Object.keys(s3.wo[w2.id].issued).length === w2.snap.comps.length, 'materials issued into work in progress');
  await act('wo-output'); await p.fill('#pd-date', '2026-09-30'); await p.fill('#pd-good', '2000'); await p.fill('#pd-rej', '0'); await p.dispatchEvent('#pd-rej', 'change'); await act('prd-post');
  s3 = await L(); ok(s3.wo[w2.id].good === 2000 && (await p.evaluate(id => (docsOf('prd').slice(-1)[0].consume || []).length, w2.id)) === 0, 'output without backflush uses only what was issued');
  // void the issue: stock back, WIP down
  const miId = await p.evaluate(id => docsOf('mi').find(d => d.wo === id).id, w2.id); await go('mi.' + miId); await act('mi-void'); await p.click('[data-act="mi-void-go"]'); await p.waitForTimeout(500);
  s3 = await L(); ok(s3.wo[w2.id].mat === 0, 'voiding the issue takes the materials out of WIP again');
  // reports
  for (const [r, re] of [['mfg-cost', /Orange juice/], ['mfg-wip', /Work in progress|Total/], ['mfg-var', /WO0001/], ['mfg-usage', /Orange concentrate/], ['mfg-yield', /Orange juice/], ['mfg-batch', /WO0001-/], ['mfg-cop', /Cost of goods manufactured/], ['stock-kind', /Raw material/]]) {
    await go('reports.' + r); if (r === 'mfg-var' || r === 'mfg-yield' || r === 'mfg-batch' || r === 'mfg-cop') { await p.fill('#rp-from', '2026-01-01'); await p.dispatchEvent('#rp-from', 'change'); await p.waitForTimeout(300); await p.fill('#rp-to', '2026-12-31'); await p.dispatchEvent('#rp-to', 'change'); await p.waitForTimeout(400); }
    ok(re.test(await p.textContent('#main')), 'report: ' + r); }
  const cop = await p.evaluate(() => { const o = REPORTS['mfg-cop'].build(); const g = t => (o.rows.find(r => r.c[0].trim() === t) || { c: [0, 0] }).c[1]; return { made: g('Cost of goods manufactured'), prod: g('Total production cost'), wo: g('Opening work in progress'), wc: g('Closing work in progress'), v: g('Production variances written off'), j: g('Work in progress journals (not on work orders)') }; });
  ok(near(cop.made, cop.prod + cop.wo + cop.wc + cop.v + cop.j, 0.05), 'cost of production statement adds up (production ' + cop.prod.toFixed(2) + ' → manufactured ' + cop.made.toFixed(2) + ')');
  // the statements follow the business: manufacturing inventory policy; services wording when services are added
  const pol = await p.evaluate(() => policiesHTML()); ok(/conversion|production overheads/i.test(pol) && /normal capacity/.test(pol), 'financial statements: manufacturing inventory policy (IAS 2 conversion costs)');
  await p.evaluate(() => { S.company.ops = ['mfg', 'trade', 'svc']; }); ok(/Revenue from services is recognised over time/.test(await p.evaluate(() => policiesHTML())), 'adding services changes the revenue policy');
  await p.evaluate(() => { S.company.ops = ['svc']; }); ok(await p.evaluate(() => !menuModel().some(g => g.id === 'mfg')), 'a services business has no Manufacturing menu');
  await p.evaluate(() => { S.company.ops = ['mfg', 'trade']; renderShell(); });
  await go('mfg'); ok(/Production dashboard/.test(await p.textContent('#main')) && /Yield this month/.test(await p.textContent('#main')), 'production dashboard');
  await go('shopfloor'); ok(/Shop floor/.test(await p.textContent('#main')), 'shop floor board'); await go('mcal'); ok(/Work-centre load/.test(await p.textContent('#main')), 'calendar and capacity');
  const fin = await L(); ok(!fin.issues.length, 'every integrity check passes at the end');
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
