// Warehouses, bins and transfers; approval workflows — in the preview (:8765), on the manufacturing sample.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= (t || 0.02);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(700); };
  const act = async (a, extra) => { await p.click(`[data-act="${a}"]${extra || ''}`); await p.waitForTimeout(500); };
  const pick = (name, id) => p.evaluate(([n, v]) => cbxPick(document.querySelector(`.cbx[data-name="${n}"]`), v), [name, id]);
  const txt = () => p.textContent('#main');
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.AFS_ASSETS = 'assets/'; });
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Stores'); await p.fill('input[name=email]', 'stores@x.test'); await p.fill('input[name=password]', 'stores pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  const ids = await p.evaluate(() => ({ orc: (() => { bkInvalidate(); const L = L_(); return S.books.items.filter(i => i.type === 'stock' && L.stock[i.id] && L.stock[i.id].qty >= 1000).sort((a, b) => L.stock[b.id].qty - L.stock[a.id].qty)[0].id; })(), oj: S.books.items.find(i => i.code === 'OJ1').id }));
  const tb = () => p.evaluate(() => { bkInvalidate(); const L = L_(); return { stock: JSON.parse(JSON.stringify(L.stock)), issues: bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg) }; });

  /* ---------------- warehouses and bins ---------------- */
  ok(await p.evaluate(() => menuModel().find(g => g.id === 'inv').cols[0].items.some(i => i[0] === 'whs')), 'Inventory menu has Warehouses and bins, and Stock transfers');
  await p.evaluate(() => { S.books.whs = []; delete S.books.whDefault; dirty(); });   // the demo has two warehouses; this test starts from a company that has none
  await go('whs'); ok(/Main warehouse/.test(await txt()), 'one (virtual) main warehouse to begin with');
  const before = await tb();
  // edit the main one, add raw stores with bins and a finished-goods store
  await act('wh-edit', '[data-id="MAIN"]'); await p.fill('#wh-name', 'Head office store'); await act('wh-save');
  await act('wh-edit', ':not([data-id])'); await p.fill('#wh-code', 'raw'); await p.fill('#wh-name', 'Raw materials store'); await p.selectOption('#wh-type', 'raw'); await p.fill('#wh-bins', 'A-01 Rack A shelf 1\nA-02 Rack A shelf 2\nCOLD Cold room'); await act('wh-save');
  await act('wh-edit', ':not([data-id])'); await p.fill('#wh-code', 'FG'); await p.fill('#wh-name', 'Finished goods'); await p.selectOption('#wh-type', 'fg'); await act('wh-save');
  const W = await p.evaluate(() => bkWhs(S).map(w => ({ id: w.id, code: w.code, bins: w.bins.map(b => b.code) })));
  ok(W.length === 3 && W[1].code === 'RAW' && W[1].bins.join() === 'A-01,A-02,COLD', 'three warehouses; codes upper-cased; bins saved (' + W.map(w => w.code + ':' + w.bins.length).join(', ') + ')');
  await act('wh-edit', ':not([data-id])'); await p.fill('#wh-code', 'raw'); await p.fill('#wh-name', 'Dup'); await act('wh-save'); ok(/Another warehouse has that code/.test(await p.textContent('#modal')), 'duplicate warehouse code refused'); await act('close-modal');
  const raw = W[1].id, fg = W[2].id, main = W[0].id, binCold = await p.evaluate(r => bkWhs(S).find(w => w.id === r).bins.find(b => b.code === 'COLD').id, raw);
  const qMain = await p.evaluate(([id, m]) => locQty(bkLocStock(S), id, m), [ids.orc, main]); const qAll = before.stock[ids.orc].qty;
  ok(near(qMain, qAll, 0.001), 'existing stock sits in the default warehouse (' + qMain + ')');

  /* ---------------- transfer ---------------- */
  await go('stt.new'); ok(/From warehouse/.test(await txt()) && /To warehouse/.test(await txt()), 'transfer form: from and to');
  await p.selectOption('#tf-toWh', raw); await p.waitForTimeout(300); ok(await p.$('#tf-toBin'), 'bins appear for a warehouse that has them'); await p.selectOption('#tf-toBin', binCold);
  await pick('tl.0', ids.orc); await p.waitForTimeout(300); await p.fill('#main [data-tl="0"]', '400'); await act('tf-post');
  const L1 = await p.evaluate(([id, r, c, m]) => { const M = bkLocStock(S); return { cold: locQty(M, id, r, c), raw: locQty(M, id, r), main: locQty(M, id, m) }; }, [ids.orc, raw, binCold, main]);
  ok(L1.cold === 400 && L1.raw === 400 && near(L1.main, qMain - 400, 0.001), 'transfer moved 400 into RAW · COLD (main now ' + L1.main + ')');
  const after = await tb(); ok(near(after.stock[ids.orc].qty, qAll, 0.001) && near(after.stock[ids.orc].value, before.stock[ids.orc].value, 0.01), 'transfers change where stock is, not its quantity or value');
  ok(!after.issues.length, 'the books still check out');
  await go('stt'); await go('stt.new'); await p.selectOption('#tf-fromWh', fg); await p.waitForTimeout(200); await p.selectOption('#tf-toWh', main); await p.waitForTimeout(200); await pick('tl.0', ids.orc); await p.waitForTimeout(300); await p.fill('#main [data-tl="0"]', '5'); await act('tf-post');
  ok(/Less than that is recorded/.test(await p.textContent('body')), 'moving more than is at the source warns first');
  await go('stt.new'); await go('stt'); ok(/ST|Head office store/.test(await txt()) && (await p.$$('#main table tbody tr')).length === 1, 'transfers list');

  /* ---------------- documents carry a warehouse ---------------- */
  await p.evaluate(([id]) => { const it = S.books.items.find(i => i.id === id); PREFILL = { supp: S.books.suppliers[0].id, ref: 'WH-TEST', lines: [{ item: id, desc: it.desc, qty: 100, price: bkNum(it.costPrice) || 10, disc: 0, tax: 'S' }] }; FORM = null; go('sinv.new'); }, [ids.orc]);
  await p.waitForTimeout(800); ok(await p.$('#df-wh'), 'supplier invoice asks which warehouse to receive into');
  await p.selectOption('#df-wh', raw); await p.waitForTimeout(300); ok(await p.$('#df-bin'), 'and the bin'); await p.selectOption('#df-bin', binCold);
  await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(1500);
  const cold2 = await p.evaluate(([id, r, c]) => locQty(bkLocStock(S), id, r, c), [ids.orc, raw, binCold]); ok(cold2 === 500, 'received into RAW · COLD (now ' + cold2 + ')');
  // item default warehouse
  await go('items.' + ids.oj); ok(await p.$('#mf-wh'), 'item form: default warehouse'); ok(/Where/.test(await txt()), 'item shows its quantity per place');
  await go('reports.stock-loc'); await p.waitForTimeout(500); const rep = await txt(); ok(/Raw materials store/.test(rep) && /COLD/.test(rep) && /Total stock/.test(rep), 'Stock by location report');
  const repTot = await p.evaluate(() => { const r = REPORTS['stock-loc'].build(); return r.rows.find(x => x.cls === 'grand').c[4]; });
  const ledTot = await p.evaluate(() => { bkInvalidate(); const L = L_(); return Object.values(L.stock).reduce((s, x) => s + x.value, 0); });
  ok(near(repTot, ledTot, 1), 'its total agrees to the stock ledger (' + repTot + ' vs ' + ledTot.toFixed(2) + ')');
  await go('wo.new'); ok(/From warehouse|Materials from|warehouse/i.test(await txt()), 'work order has warehouse fields');

  /* ---------------- approvals ---------------- */
  ok(await p.evaluate(() => menuModel().find(g => g.id === 'acct').cols[0].items.some(i => i[0] === 'approvals')), 'Accounting menu has Approvals');
  await go('approvals'); ok(/Nothing is waiting/.test(await txt()), 'nothing waiting to begin with');
  await act('appr-tab', '[data-v="rules"]'); ok(await p.$('.appr-rules'), 'owner sees the rules');
  await p.check('[data-ar="inv.on"]'); await p.waitForTimeout(400); await p.fill('[data-ar="inv.over"]', '1000'); await p.dispatchEvent('[data-ar="inv.over"]', 'change');
  await p.uncheck('[data-ar="inv.role.owner"]'); await p.uncheck('[data-ar="inv.role.admin"]'); await p.check('[data-ar="inv.role.accountant"]'); await p.waitForTimeout(300);
  const rule = await p.evaluate(() => bkAppr(S).rules.inv); ok(rule.on && rule.over === 1000 && rule.roles.join() === 'accountant', 'rule: invoices from 1,000 need an accountant (' + JSON.stringify(rule) + ')');
  const inv = n => p.evaluate(q => { const it = S.books.items.find(i => i.type === 'stock' && bkNum(i.salePrice) > 0); PREFILL = { cust: S.books.customers[0].id, lines: [{ item: it.id, desc: it.desc, qty: q, price: bkNum(it.salePrice), disc: 0, tax: 'S' }] }; FORM = null; go('inv.new'); }, n);
  const ledgerHas = id => p.evaluate(id => { bkInvalidate(); const L = L_(); return (L.lines || L.gl || []).some ? JSON.stringify(L).includes(id) : null; }, id);
  const docCnt = () => p.evaluate(() => { bkInvalidate(); return bkTBAt(S, L_(), '2026-12-31').reduce ? 0 : 0; });
  // small invoice: below the limit, posts
  await inv(1); await p.waitForTimeout(700); await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(1200);
  const small = await p.evaluate(() => S.books.docs.inv.slice(-1)[0]); ok(small.status === 'posted' && !small.appr, 'invoice under the limit posts as usual (' + small.no + ')');
  // big invoice: waits
  const salesBefore = await p.evaluate(() => { bkInvalidate(); const tb = bkTBAt(S, L_(), '2026-12-31'); return JSON.stringify(tb); });
  await inv(5000); await p.waitForTimeout(700); await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(1500);
  const big = await p.evaluate(() => S.books.docs.inv.slice(-1)[0]);
  ok(big.status === 'draft' && big.appr && big.appr.state === 'pending' && big.appr.target === 'posted', 'invoice over the limit is saved as waiting (' + big.no + ', ' + (big.appr && big.appr.amount) + ')');
  ok(/sent for approval/.test(await p.textContent('body')), 'the user is told it went for approval');
  const salesNow = await p.evaluate(() => { bkInvalidate(); return JSON.stringify(bkTBAt(S, L_(), '2026-12-31')); });
  ok(salesNow === salesBefore, 'a waiting invoice is not in the books (trial balance unchanged)');
  ok(await p.evaluate(id => docStatusLabel('inv', S.books.docs.inv.find(x => x.id === id))[1], big.id) === 'Awaiting approval', 'status: Awaiting approval');
  await go('inv.' + big.id); await p.waitForTimeout(400); ok(await p.$('.appr-bar'), 'banner on the invoice'); ok(!(await p.$('.appr-bar [data-act="appr-ok"]')), 'owner is not an approver under this rule: no Approve button');
  await go('approvals'); ok((await txt()).includes(big.no) && /Not yours to approve/.test(await txt()), 'Waiting tab lists it (not yours to approve)');
  ok(!(await p.$('.appr-pill')), 'no top-bar count for someone who cannot approve');
  // owner becomes an approver: count, approve
  await p.evaluate(() => { bkAppr(S).rules.inv.roles = ['owner', 'accountant']; rerender(); apprPill(); }); await p.waitForTimeout(400);
  ok(/1 to approve/.test(await p.textContent('.appr-pill') || ''), 'top bar: 1 to approve');
  await p.click(`#main [data-act="appr-ok"][data-id="${big.id}"]`); await p.waitForTimeout(800);
  const big2 = await p.evaluate(id => S.books.docs.inv.find(x => x.id === id), big.id);
  ok(big2.status === 'posted' && big2.appr.state === 'approved' && big2.appr.hist.length === 1, 'approved: it posts');
  ok(!(await p.$('.appr-pill')), 'count gone');
  const audit = await p.evaluate(() => BKS().audit.filter(a => /approv/.test(a.act)).map(a => a.act)); ok(audit.includes('submit for approval') && audit.includes('approve'), 'audit trail records submit and approve');
  // approver's own document: approved on saving
  await inv(4000); await p.waitForTimeout(700); await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(1200);
  const own = await p.evaluate(() => S.books.docs.inv.slice(-1)[0]); ok(own.status === 'posted' && own.appr && own.appr.self, 'an approver\'s own invoice is approved on saving (own authority)');
  // someone else must approve: send back with a reason
  await p.evaluate(() => { bkAppr(S).rules.inv.noSelf = true; }); await inv(3000); await p.waitForTimeout(700); await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(1200);
  const ns = await p.evaluate(() => S.books.docs.inv.slice(-1)[0]); ok(ns.status === 'draft' && ns.appr.state === 'pending', '"someone else approves": own invoice waits');
  await go('approvals'); ok(/Needs someone else/.test(await txt()), 'and the preparer cannot approve it');
  await p.evaluate(id => { ME = Object.assign({}, ME || {}, { id: 'u-other', name: 'Thandi' }); }, ns.id);
  const other = await p.evaluate(id => apprCan('inv', S.books.docs.inv.find(x => x.id === id)), ns.id); ok(other, 'another owner-role person can');
  await go('dash'); await go('approvals'); await p.click(`#main [data-act="appr-no"][data-id="${ns.id}"]`); await p.waitForTimeout(400); await act('appr-no-go'); ok(/Say why/.test(await p.textContent('body')), 'sending back needs a reason');
  await p.fill('#appr-why', 'Use the contract price'); await act('appr-no-go');
  const rj = await p.evaluate(id => S.books.docs.inv.find(x => x.id === id), ns.id); ok(rj.status === 'draft' && rj.appr.state === 'rejected' && rj.appr.reason === 'Use the contract price', 'sent back with the reason; stays a draft');
  await go('inv.' + ns.id); await p.waitForTimeout(400); ok(/Sent back/.test(await p.textContent('.appr-bar') || ''), 'the invoice shows why it was sent back');
  await go('approvals'); await act('appr-tab', '[data-v="hist"]'); ok(/Approved/.test(await txt()) && /Sent back/.test(await txt()), 'Decisions tab: approved and sent back');
  // work orders: releasing waits for approval
  await p.evaluate(() => { const r = bkAppr(S).rules; r.wo = { on: true, over: 0, roles: ['accountant'], names: '', noSelf: false }; });
  const wo2 = await p.evaluate(() => docsOf('wo').find(w => w.status === 'draft').id); await go('wo.' + wo2); await act('wo-release');
  const w2 = await p.evaluate(id => docBy('wo', id), wo2); ok(w2.status === 'draft' && w2.appr && w2.appr.state === 'pending' && w2.appr.target === 'released', 'releasing a work order sends it for approval');
  await p.evaluate(() => { bkAppr(S).rules.wo.roles = ['owner']; }); await p.evaluate(id => apprDecide('wo', id, true), wo2);
  const w3 = await p.evaluate(id => docBy('wo', id), wo2); ok(w3.status === 'released' && w3.snap && w3.released, 'approved: released, costs frozen');
  const fin = await tb(); ok(!fin.issues.length, 'the books check out at the end' + (fin.issues.length ? ': ' + fin.issues.join('; ') : ''));
  // page smoke: each new page renders on a phone too
  if (process.env.SHOTS) for (const h of ['whs', 'stt.new', 'approvals', 'inv.' + ns.id]) { await go('dash'); await go(h); await p.screenshot({ path: '/tmp/claude-0/s-' + h.replace(/\W/g, '_') + '.png' }); }
  await p.setViewportSize({ width: 390, height: 844 }); for (const h of ['dash', 'inv', 'whs', 'stt', 'stt.new', 'approvals', 'reports.stock-loc']) { await go(h); const w = await p.evaluate(() => { const o = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('.tblwrap,.linewrap,.menu,.mega,[hidden]') && getComputedStyle(e).display!=='none').slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)); return { sw: document.documentElement.scrollWidth, o }; }); ok(w.sw <= 391, h + ' fits a phone ' + JSON.stringify(w)); }
  console.log(await p.evaluate(() => [...document.querySelectorAll('.topbar > *, .tb-right > *')].map(e => e.className + ':' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)).join(' | '))); await p.screenshot({ path: '/tmp/claude-0/phone.png' });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
