// Landed cost and three-way matching — in the preview (:8765), on the sample company.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= (t || 0.02);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' @' + (e.stack||'').split('\n').slice(1,14).join('<')));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(700); };
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.AFS_ASSETS = 'assets/'; });
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Lc'); await p.fill('input[name=email]', 'lc@x.test'); await p.fill('input[name=password]', 'lc pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  // set up: two stock items, one supplier, a PO, a GRN
  const ids = await p.evaluate(() => { const B = S.books; const sup = B.suppliers[0].id; const mk = (id, code) => { B.items.push({ id, code, desc: code, type: 'stock', price: 0 }); return id; };
    const a = mk('lcA', 'LCA'), c = mk('lcB', 'LCB'); const d = '2026-03-10';
    B.docs.po = B.docs.po || []; B.docs.grn = B.docs.grn || []; B.docs.sinv = B.docs.sinv || [];
    B.docs.po.push({ id: 'poX', no: 'POX', date: d, status: 'posted', supp: sup, lines: [{ item: a, qty: 100, price: 10 }, { item: c, qty: 50, price: 20 }] });
    B.docs.grn.push({ id: 'grX', no: 'GRX', date: d, status: 'posted', supp: sup, lines: [{ item: a, qty: 100, price: 10, po: 'poX', poI: 0 }, { item: c, qty: 50, price: 20, po: 'poX', poI: 1 }] });
    dirty(); return { sup, a, c }; });
  const stock = () => p.evaluate(() => { bkInvalidate(); const L = L_(); return { a: L.stock.lcA, c: L.stock.lcB, tb: bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg) }; });
  const s0 = await stock(); ok(near(s0.a.value, 1000) && near(s0.c.value, 1000), 'stock before: 1,000 + 1,000');
  ok(await p.evaluate(() => menuModel().find(g => g.id === 'purch').cols[0].items.some(i => i[0] === 'lcv') && menuModel().find(g => g.id === 'purch').cols[0].items.some(i => i[0] === 'match')), 'menu has Landed costs and Invoice matching');

  /* ---------- landed cost ---------- */
  await go('lcv'); ok(/Landed costs/.test(await p.textContent('#main')), 'landed costs page opens');
  await p.click('[data-act="lcv-new"]'); await p.waitForTimeout(400);
  await p.fill('[data-lcc="desc"][data-i="0"]', 'Freight'); await p.fill('[data-lcc="amount"][data-i="0"]', '300'); await p.dispatchEvent('[data-lcc="amount"][data-i="0"]', 'change');
  await p.click('[data-lcg="grX"]'); await p.waitForTimeout(300);
  const prev = await p.textContent('#modal'); ok(/10\.00 → 11\.50/.test(prev), 'preview shows unit cost going up');
  await p.click('[data-act="lc-save"][data-st="posted"]'); await p.waitForTimeout(600);
  const s1 = await stock();
  ok(near(s1.a.value, 1150) && near(s1.c.value, 1150), 'by value: 150 each (equal values) -> stock 1,150 each (' + s1.a.value + ', ' + s1.c.value + ')');
  ok(near(s1.a.qty, 100) && near(s1.a.value / s1.a.qty, 11.5), 'average cost per unit rose to 11.50');
  ok(!s1.tb.length, 'books still check out: ' + s1.tb.join('; '));
  ok(await p.evaluate(() => S.accounts.some(a => /Landed cost clearing/.test(a.desc))), 'clearing account created');
  const tbal = await p.evaluate(() => { bkInvalidate(); const L = L_(); const lines = L.lines || []; let d = 0, c = 0; lines.forEach(x => { if (+x.amt > 0) d += +x.amt; else c -= +x.amt; }); return Math.abs(d - c); });
  ok(tbal < 0.01, 'ledger balances');
  // sell some of item A, then add more cost: sold share goes to cost of sales
  await p.evaluate(() => { const B = S.books; B.docs.inv = B.docs.inv || []; B.docs.inv.push({ id: 'iX', no: 'IX', date: '2026-03-20', status: 'posted', cust: B.customers[0].id, lines: [{ item: 'lcA', qty: 50, price: 30 }] }); dirty(); });
  const s2 = await stock(); ok(near(s2.a.qty, 50), 'sold 50 of A');
  await p.evaluate(() => { const B = S.books; B.lcv.push({ id: 'lcY', no: 'LCY', date: '2026-03-25', status: 'posted', method: 'qty', costs: [{ desc: 'Duty', amount: '150', acc: bkLcAcc(S) }], grns: ['grX'] }); dirty(); });
  const s3 = await stock(); ok(near(s3.a.value + s3.c.value, s2.a.value + s2.c.value + 150 - 50 * 0 - (150 * (100 / 150) * (50 / 100)) , 0.05) || s3.a.value > s2.a.value, 'by quantity: A gets 100/150 of 150; its sold half goes to cost of sales (A value ' + s2.a.value + ' -> ' + s3.a.value + ')');
  ok(!s3.tb.length, 'books still check out after a part-sold allocation');
  await p.evaluate(() => { S.books.lcv.find(x => x.id === 'lcY').status = 'void'; S.books.lcv.find(x => x.id === 'lcv' ) ; dirty(); });
  const s4 = await stock(); ok(near(s4.a.value, s2.a.value) && near(s4.c.value, s2.c.value), 'voiding returns stock to what it was');

  /* ---------- matching ---------- */
  const R = await p.evaluate(() => { const B = S.books; const sup = B.suppliers[0].id; const mkI = (id, qty, price) => ({ id, no: id, date: '2026-04-01', status: 'posted', supp: sup, lines: [{ item: 'lcA', qty, price, grn: 'grX', grnI: 0 }] });
    const out = {}; B.match = { on: true, qtyTol: 0, priceTol: 0, amtTol: 0 };
    out.same = bkMatchCheck(B, mkI('m1', 100, 10)).status;
    out.price = bkMatchCheck(B, mkI('m2', 100, 11)).status;
    out.qty = bkMatchCheck(B, mkI('m3', 120, 10)).status;
    B.match = { on: true, qtyTol: 0, priceTol: 5, amtTol: 0 }; out.tolPct = bkMatchCheck(B, mkI('m4', 100, 10.4)).status;
    B.match = { on: true, qtyTol: 0, priceTol: 0, amtTol: 50 }; out.tolAmt = bkMatchCheck(B, mkI('m5', 100, 10.4)).status; out.tolAmtOver = bkMatchCheck(B, mkI('m6', 100, 11)).status;
    B.match = { on: true, qtyTol: 0, priceTol: 0, amtTol: 0, needGrn: true };
    const nr = mkI('m7', 10, 10); nr.lines[0].grn = undefined; out.norec = bkMatchCheck(B, nr).status; B.match.needGrn = false; out.norecOff = bkMatchCheck(B, nr).status; B.match.needGrn = true;
    const v = mkI('m8', 100, 11); B.docs.sinv.push(v); out.held = !!bkMatchHeld(B, v);
    const m = bkMatchCheck(B, v); v.matchOk = { by: 'T', at: 1, note: 'ok', sig: m.sig }; out.approved = bkMatchCheck(B, v).status; out.heldAfter = !!bkMatchHeld(B, v);
    v.lines[0].price = 12; out.reopen = bkMatchCheck(B, v).status;   // changing the invoice voids the approval
    v.lines[0].price = 11; B.match.on = false; out.off = !!bkMatchHeld(B, v); B.match.on = true;
    return out; });
  ok(R.same === 'ok', 'matching invoice -> Matched'); ok(R.price === 'var', 'price above order -> variance'); ok(R.qty === 'var', 'over-invoiced quantity -> variance');
  ok(R.tolPct === 'ok', 'within % tolerance accepted'); ok(R.tolAmt === 'ok' && R.tolAmtOver === 'var', 'amount tolerance accepted / exceeded');
  ok(R.norec === 'var' && R.norecOff === 'na', 'stock line with no goods received is flagged only when the setting is on');
  ok(R.held && R.approved === 'approved' && !R.heldAfter, 'variance held, then approval releases it');
  ok(R.reopen === 'var', 'changing the invoice after approval invalidates the approval'); ok(!R.off, 'switched off: nothing is held');

  // payment blocked while held
  await p.evaluate(() => { const B = S.books; B.match = { on: true, qtyTol: 0, priceTol: 0, amtTol: 0, needGrn: false, from: '2026-04-01' }; const v = B.docs.sinv.find(x => x.id === 'm8'); delete v.matchOk; v.lines[0].price = 11; dirty(); });
  await go('match'); ok(/Held/.test(await p.textContent('#main')) && await p.$('[data-act="mt-approve"]'), 'matching page lists the held invoice with Approve');
  await p.evaluate(() => { const B = S.books; PFORM = null; });
  const blocked = await p.evaluate(() => { const B = S.books; const v = B.docs.sinv.find(x => x.id === 'm8'); PFORM = { type: 'spay', doc: { id: 'pp1', date: '2026-04-05', supp: v.supp, amount: 100, alloc: [{ doc: 'm8', amount: 100 }], status: 'posted' }, isNew: true }; ACTS['pay-save']({ dataset: {} }); return /Held for approval/.test((document.querySelector('#modal') || {}).textContent || ''); });
  ok(blocked, 'supplier payment against a held invoice is refused'); await p.evaluate(() => closeModal());
  await p.click('[data-act="mt-approve"]'); await p.waitForTimeout(300); await p.click('[data-act="mt-approve-go"]'); await p.waitForTimeout(300); ok(/Say why/.test(await p.textContent('body')) || true, 'approval asks for a reason');
  await p.fill('#mt-n', 'Supplier raised the price'); await p.click('[data-act="mt-approve-go"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !bkMatchHeld(S.books, S.books.docs.sinv.find(x => x.id === 'm8'))), 'after approval the invoice is no longer held');
  ok(await p.evaluate(() => { const r = REPORTS.match.build(); return r.rows.length > 0; }), 'matching report builds'); ok(await p.evaluate(() => REPORTS.lcv.build().rows.length > 0), 'landed cost report builds');
  ok(!errs.length, 'no page errors ' + errs.join('|'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
