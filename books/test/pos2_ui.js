// Point of sale stage 2 in the web app (preview backend): promotions, lay-bys (deposit, payment, collection,
// cancellation), live stock across tills, the stock rule, the new Shifts tabs, and the posting of all of it at cash-up.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const URL0 = process.env.POS_URL || 'http://localhost:8765/prev.html';
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1366, height: 860 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept(d.defaultValue()));
  await p.addInitScript(() => { window.print = () => {}; });
  await p.goto(URL0); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Lulu Layby'); await p.fill('input[name=email]', 'lulu@shop.test'); await p.fill('input[name=password]', 'point of sale 26'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  await p.evaluate(() => { S.books.lockDate = ''; dirty(); });
  await p.evaluate(() => { location.hash = 'pos-setup'; }); await p.waitForTimeout(500); await p.click('[data-act="pos-setup-go"]'); await p.waitForTimeout(800);
  ok(/Promotions/.test(await p.textContent('#main')) && /Lay-bys and stock/.test(await p.textContent('#main')), 'setup: Promotions and Lay-bys and stock');
  // two stock items in a till group, with prices that are easy to check
  const it = await p.evaluate(() => { const B = S.books; const st = B.items.filter(i => i.type === 'stock' && i.active !== false).slice(0, 2); st.forEach((i, k) => { i.posPrice = k ? 20 : 11.5; i.posQuick = true; i.posGroup = 'Juices'; }); dirty(); bkInvalidate(); const L = bkLedgerCached(S);
    return st.map(i => ({ id: i.id, code: i.code, desc: i.desc, qty: (L.stock[i.id] || {}).qty })); });
  ok(it.length === 2 && it.every(x => x.qty > 5), 'two stock items on hand: ' + it.map(x => x.code + ' ' + x.qty).join(', '));
  // a promotion through the form
  await p.click('[data-act="promo-add"]'); await p.waitForTimeout(300);
  await p.fill('#pr-name', 'Juice 3 for 2'); await p.selectOption('#pr-type', 'multibuy'); await p.fill('#pr-buy', '3'); await p.fill('#pr-pay', '2'); await p.fill('#pr-items', it[0].code);
  ok(await p.evaluate(() => document.querySelector('#pr-pct').closest('.field').hidden && !document.querySelector('#pr-pay').closest('.field').hidden), 'the form shows only the fields for the kind chosen');
  await p.click('[data-act="promo-save"]'); await p.waitForTimeout(400);
  ok(/Juice 3 for 2/.test(await p.textContent('#main')) && /On now/.test(await p.textContent('#main')), 'saved and on now');
  await p.click('[data-act="promo-add"]'); await p.waitForTimeout(300); await p.fill('#pr-name', 'Basket'); await p.selectOption('#pr-type', 'basket'); await p.fill('#pr-min', '100'); await p.fill('#pr-amount', '10'); await p.click('[data-act="promo-save"]'); await p.waitForTimeout(300);
  ok(!!(await p.$('#modal #pr-name')) && await p.evaluate(() => posCfgOf().promos.length) === 1, 'spend-and-save with both a percentage and an amount is not saved');
  await p.fill('#pr-pct', '0'); await p.click('[data-act="promo-save"]'); await p.waitForTimeout(300); const bk = await p.evaluate(() => { const c = posCfgOf(); const x = c.promos.pop(); dirty(); return x; }); ok(bk && bk.amount === 10 && !bk.pct, 'with the percentage cleared it saves as R10 off');
  await p.evaluate(() => { const cfg = posCfgOf(); cfg.layby = { on: true, minPct: 20, days: 90, feePct: 10 }; dirty(); });
  // open the till
  await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(600); await p.click('.pos-regbtn'); await p.waitForTimeout(400); await p.fill('#pos-float', '200'); await p.click('[data-act="pos-open"]'); await p.waitForTimeout(800);
  ok(!!(await p.$('.pos-groups')) && /Juices/.test(await p.textContent('.pos-groups')), 'till buttons grouped: Favourites, Juices');
  const oh0 = await p.evaluate(id => posOnHand(id), it[0].id); ok(oh0 === it[0].qty, 'stock at the till = the books (' + oh0 + ')');
  ok(/left/.test(await p.textContent('#pos-quick')), 'the quick keys show how many are left');
  // multibuy: 3 × 11.50 → pay for 2
  const r = await p.evaluate(async ({ a, bb }) => { const B = S.books; const out = {};
    POS.cart = posNewCart(); POS.cart.lines.push(Object.assign(posLine(B.items.find(i => i.id === a)), { qty: 3 })); posApplyPromos(POS.cart); out.mb = posTotals(POS.cart.lines).total; out.promo = POS.cart.lines[0].promo;
    posDrawCart(); out.shown = /Juice 3 for 2/.test(document.querySelector('#pos-cart, .pos-cart, #main').textContent);
    ACTS['pos-pay'](); out.due = PAY.due; PAY.tenders = [{ kind: 'cash', amount: 30 }]; const s = posBuildSale(); await posComplete(s); closeModal(); out.sale = POS.last;
    out.slip = posSlipHTML(POS.last);
    // percentage off a group, then spend-and-save on the basket
    posCfgOf().promos.push({ id: 'XP1', name: 'Juices 10% off', type: 'pct', pct: 10, items: 'juices', on: true });
    posCfgOf().promos.push({ id: 'XB1', name: 'Spend 50 save 5', type: 'basket', min: 50, amount: 5, on: true });
    POS.cart = posNewCart(); POS.cart.lines.push(Object.assign(posLine(B.items.find(i => i.id === bb)), { qty: 3 })); posApplyPromos(POS.cart); out.pb = posTotals(POS.cart.lines).total; out.pbl = POS.cart.lines.map(l => l.promo);
    // bundle: 2 for 30 on the second item (the percentage promotion is switched off)
    posCfgOf().promos.find(x => x.id === 'XP1').on = false; posCfgOf().promos.find(x => x.id === 'XB1').on = false; posCfgOf().promos.push({ id: 'XU1', name: '2 for 30', type: 'bundle', buy: 2, price: 30, items: B.items.find(i => i.id === bb).code, on: true });
    POS.cart = posNewCart(); POS.cart.lines.push(Object.assign(posLine(B.items.find(i => i.id === bb)), { qty: 5 })); posApplyPromos(POS.cart); out.bu = posTotals(POS.cart.lines).total;
    // out of hours
    posCfgOf().promos.find(x => x.id === 'XU1').timeFrom = '00:00'; posCfgOf().promos.find(x => x.id === 'XU1').timeTo = '00:00'; posApplyPromos(POS.cart); out.bu2 = posTotals(POS.cart.lines).total;
    posCfgOf().promos = posCfgOf().promos.filter(x => x.id !== 'XU1' && x.id !== 'XP1' && x.id !== 'XB1'); POS.cart = posNewCart(); dirty();
    return out; }, { a: it[0].id, bb: it[1].id });
  ok(Math.abs(r.mb - 23) < 0.005 && r.promo === 'Juice 3 for 2' && r.shown, 'multi-buy: 3 × R11.50 for R23.00, shown on the line');
  ok(Math.abs(r.due - 23) < 0.005 && Math.abs(r.sale.total - 23) < 0.005 && Math.abs(r.sale.change - 7) < 0.005, 'the till asks for R23.00 and gives R7.00 change');
  ok(Math.abs(r.sale.lines[0].promoAmt - 11.5) < 0.005 && Math.abs(r.sale.lines[0].vat - bkr(23 * 15 / 115)) < 0.02, 'the slip keeps the saving (R11.50) and VAT on what was paid');
  function bkr(x) { return Math.round(x * 100) / 100; }
  ok(/Juice 3 for 2/.test(r.slip), 'the saving is printed on the slip');
  ok(Math.abs(r.pb - (60 * 0.9 - 5)) < 0.01 && r.pbl.every(x => x), 'group 10% off then spend-and-save: 3 × R20 → R' + r.pb);
  ok(Math.abs(r.bu - 80) < 0.01, 'bundle: 5 × R20 at 2 for R30 = R80 (' + r.bu + ')');
  ok(Math.abs(r.bu2 - 100) < 0.01, 'a promotion outside its hours does not apply');
  // live stock: 3 sold on this till
  await p.evaluate(() => posLiveRefresh()); await p.waitForTimeout(300);
  ok(await p.evaluate(id => posOnHand(id), it[0].id) === it[0].qty - 3, 'after the sale the till shows 3 fewer on hand (the books are posted at cash-up)');
  // lay-by for a named customer: 4 of item 2 at R20 = R80, 20% minimum
  const cust = await p.evaluate(() => S.books.customers.find(x => !x.pos && x.active !== false).id);
  const bal0 = await p.evaluate(cu => { bkInvalidate(); return bkOpenItems(S, bkLedgerCached(S), 'c').filter(i => i.contact === cu).reduce((a, i) => a + i.open, 0); }, cust);
  await p.evaluate(({ bb, cu }) => { POS.cart = posNewCart(); POS.cart.lines.push(Object.assign(posLine(S.books.items.find(i => i.id === bb)), { qty: 4 })); POS.cart.cust = cu; posDrawCart(); }, { bb: it[1].id, cu: cust });
  await p.click('[data-act="pos-layby"]'); await p.waitForTimeout(300);
  ok(/At least 20%/.test(await p.textContent('#modal')) && (await p.inputValue('#pay-amt')) === '16.00', 'Lay-by: first payment at least 20% (R16.00)');
  await p.fill('#pay-amt', '10'); await p.click('.pos-tend [data-k="cash"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('#pay-done').disabled && document.querySelector('#pay-amt').value === '6.00'), 'less than the minimum cannot be completed (R6.00 more needed)');
  await p.click('#pay-list [data-act="pay-rm"]'); await p.fill('#pay-amt', '20'); await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1200);
  const lb = await p.evaluate(() => ({ lb: posP().laybys[0], last: POS.last, cart: POS.cart.lines.length }));
  ok(lb.lb && lb.lb.no === 'LB-T1-00001' && lb.lb.paid === 20 && lb.lb.total === 80 && lb.cart === 0, 'lay-by LB-T1-00001: R80, R20 paid, the cart is cleared');
  ok(lb.last.kind === 'deposit' && lb.last.total === 20 && lb.last.laybyBalance === 60 && true, 'the payment slip: a deposit (not a sale), R60 still to pay');
  ok(/LB-T1-00001/.test(await p.textContent('#modal')), 'the cashier sees the lay-by number to put the goods aside'); await p.click('[data-act="pos-next"]');
  ok(await p.evaluate(id => posOnHand(id), it[1].id) === it[1].qty - 4, 'the lay-by holds its 4 items out of the stock the tills can sell');
  // stock rule
  const blk = await p.evaluate(id => { posCfgOf().rules = Object.assign(posCfgOf().rules || {}, { stockBlock: true }); POS.cart = posNewCart(); const itm = S.books.items.find(i => i.id === id); posAddItem(itm, posOnHand(id) + 1); const n = POS.cart.lines.length; posCfgOf().rules.stockBlock = false; posAddItem(itm, posOnHand(id) + 1); const n2 = POS.cart.lines.length; POS.cart = posNewCart(); posDrawCart(); return [n, n2]; }, it[1].id);
  ok(blk[0] === 0 && blk[1] === 1, 'more than is in stock: refused when set up so, otherwise only a warning');
  // pay more on the lay-by, then collect
  await p.evaluate(() => ACTS['pos-laybys']()); await p.waitForTimeout(300); ok(/LB-T1-00001/.test(await p.textContent('#modal')), 'the open lay-bys');
  await p.click('#modal [data-act="lb-pay"]'); await p.waitForTimeout(300); await p.fill('#pay-amt', '100'); await p.click('.pos-tend [data-k="card"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => PAY.tenders[0].amount) === 60, 'a card payment above the R60 balance is capped at the balance');
  await p.click('#pay-list [data-act="pay-rm"]'); await p.fill('#pay-amt', '25'); await p.fill('#pay-ref', 'CARD9'); await p.click('.pos-tend [data-k="card"]'); await p.click('#pay-done'); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => posP().laybys[0].paid) === 45, 'a second payment by card: R45 paid');
  await p.evaluate(() => ACTS['pos-laybys']()); await p.waitForTimeout(300); await p.click('#modal [data-act="lb-collect"]'); await p.waitForTimeout(300);
  ok(/the balance/.test(await p.textContent('#modal')) && (await p.inputValue('#pay-amt')) === '35.00', 'collecting asks for the R35.00 still owed');
  await p.fill('#pay-amt', '50'); await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1500);
  const col = await p.evaluate(() => ({ last: POS.last, lb: posP().laybys[0] }));
  ok(col.last.kind === 'sale' && col.last.total === 80 && col.last.tenders.some(t => t.kind === 'layby' && t.amount === 45) && Math.abs(col.last.change - 15) < 0.005, 'collected: the sale of R80, paid R45 from the lay-by and R35 cash (R15 change)');
  ok(col.lb.status === 'collected' && col.lb.slip === col.last.no, 'the lay-by is marked collected');
  // another till with an out-of-date copy tries to collect it again
  const again = await p.evaluate(async () => { const lb = posP().laybys[0]; const keep = JSON.stringify(lb); Object.assign(lb, { status: 'open', paid: 45 }); closeModal(); const n0 = (await POS_STORE.list({ shift: posShift().id })).length;
    await ACTS['lb-collect']({ dataset: { id: lb.id } }); await new Promise(r => setTimeout(r, 300)); const n1 = (await POS_STORE.list({ shift: posShift().id })).length; const out = { st: lb.status, modal: !!document.querySelector('#modal #pay-amt'), n0, n1 }; closeModal(); return out; });
  ok(again.st === 'collected' && !again.modal && again.n1 === again.n0, 'collecting it again from an out-of-date copy is refused: the slips show it was collected');
  ok(await p.evaluate(id => posOnHand(id), it[1].id) === it[1].qty - 4, 'the 4 items are now sold, not held twice');
  if (await p.$('#modal')) await p.evaluate(() => closeModal());
  // a second lay-by, cancelled: 10% fee kept, the rest refunded
  await p.evaluate(({ a, cu }) => { POS.cart = posNewCart(); POS.cart.lines.push(Object.assign(posLine(S.books.items.find(i => i.id === a)), { qty: 2 })); POS.cart.cust = cu; posDrawCart(); }, { a: it[0].id, cu: cust });
  await p.click('[data-act="pos-layby"]'); await p.waitForTimeout(300); await p.fill('#pay-amt', '10'); await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1000); await p.click('[data-act="pos-next"]');
  await p.evaluate(() => ACTS['pos-laybys']()); await p.waitForTimeout(300); await p.click('#modal [data-act="lb-cancel"]'); await p.waitForTimeout(400);
  ok(/cancellation fee/.test(await p.textContent('#modal')), 'cancelling asks first, in the app\'s own dialog'); await p.click('#modal [data-act="uif-ok"]'); await p.waitForTimeout(400);
  ok(/Refund for LB-T1-00002/.test(await p.textContent('#modal')) && (await p.inputValue('#pay-amt')) === '7.70', 'cancelling LB-T1-00002 (R23 total, R10 paid): fee R2.30 kept, R7.70 to refund');
  await p.fill('#pay-amt', '20'); await p.click('.pos-tend [data-k="cash"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => PAY.tenders[0].amount) === 7.7, 'a refund never pays out more than is owed (R20 typed, R7.70 paid out)');
  await p.click('#pay-done'); await p.waitForTimeout(1800);
  const can = await p.evaluate(() => ({ lb: posP().laybys[1], last: POS.last }));
  ok(can.lb.status === 'cancelled' && can.lb.fee === 2.3 && can.lb.refunded === 7.7 && can.last.kind === 'depositRefund' && can.last.total === 7.7, 'cancelled: fee R2.30 as a sale, R7.70 refunded');
  if (await p.$('#modal')) await p.evaluate(() => closeModal());
  const slips = await p.evaluate(async () => (await POS_STORE.list({ shift: posShift().id })).map(x => x.kind + ':' + x.total + (x.tenders.some(t => t.kind === 'layby') ? ':lb' : '')));
  ok(slips.includes('sale:2.3:lb'), 'the cancellation fee is a sale paid from the lay-by (' + slips.join(', ') + ')');
  // Shifts tabs while the shift is open
  await p.evaluate(() => { POSR.tab = 'now'; location.hash = 'pos-shifts'; }); await p.waitForTimeout(1200);
  ok(/Till 1/.test(await p.textContent('#posr')) && /Lay-by payments/.test(await p.textContent('#posr')), 'Shifts → Now: each open till with its sales so far');
  await p.click('[data-k="laybys"]'); await p.waitForTimeout(500); ok(/LB-T1-00001/.test(await p.textContent('#posr')) && /Collected/.test(await p.textContent('#posr')) && /Cancelled/.test(await p.textContent('#posr')), 'Shifts → Lay-bys');
  await p.click('[data-k="promos"]'); await p.waitForTimeout(700); ok(/Juice 3 for 2/.test(await p.textContent('#posr')), 'Shifts → Promotions: what each promotion gave away');
  await p.click('[data-k="slips"]'); await p.waitForTimeout(700); ok(/Lay-by payment/.test(await p.textContent('#posr')) && /Lay-by refund/.test(await p.textContent('#posr')), 'Till slips: lay-by payments and refunds are labelled');
  // cash-up and the books
  await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(800);
  const exp = await p.evaluate(async () => { const sh = posShift(); const s = posSummary(sh, await POS_STORE.list({ shift: sh.id })); return s; });
  ok(Math.abs(exp.expected - (200 + 23 + 20 + 35 + 10 - 7.7)) < 0.005 && Math.abs(exp.deposits - (20 + 25 + 10 - 7.7)) < 0.005 && Math.abs(exp.gross - (23 + 80 + 2.3)) < 0.005, 'cash-up: sales R105.30, lay-by payments R47.30, cash expected R' + exp.expected);
  await p.click('[data-act="pos-close"]'); await p.waitForTimeout(800); await p.click('[data-act="pos-close-go"]'); await p.waitForTimeout(1500);
  const post = await p.evaluate(({ cu, a, bb }) => { bkInvalidate(); const L = bkLedgerCached(S); const B = S.books; const sh = posP().shifts[0];
    const oi = bkOpenItems(S, L, 'c').filter(i => i.contact === cu); const bal = oi.reduce((x, i) => x + i.open, 0);
    const rc = (B.docs.rcp || []).filter(d => d.layby); const inv = (B.docs.inv || []).filter(d => d.cust === cu && d.pos);
    return { status: sh.status, bal: Math.round(bal * 100) / 100, openInv: oi.filter(i => i.type === 'inv' && i.open > 0.004).map(i => i.doc.no + ':' + i.open), rc: rc.map(d => d.amount + ':' + (d.alloc || []).map(x => x.amount).join('+')), inv: inv.map(d => bkDocTotals(B, d).gross),
      issues: bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg), stA: (L.stock[a] || {}).qty, stB: (L.stock[bb] || {}).qty }; }, { cu: cust, a: it[0].id, bb: it[1].id });
  ok(post.status === 'closed', 'shift closed and posted');
  ok(post.inv.includes(80) && post.inv.includes(2.3), 'the customer gets the lay-by sale (R80) and the cancellation fee (R2.30) as invoices: ' + post.inv.join(', '));
  ok(Math.abs(post.bal - bal0) < 0.005 && !post.openInv.length, 'lay-by receipts settle those invoices: the customer owes nothing new (' + post.bal + ', open: ' + post.openInv.join(',') + ')');
  ok(post.rc.some(x => /^20:/.test(x) && /20/.test(x.split(':')[1])), 'the deposit receipts are allocated to the collection invoice (' + post.rc.join(' | ') + ')');
  ok(post.rc.includes('10:2.3+7.7'), 'the cancelled lay-by\'s payment settles the fee and the refund');
  ok(post.stA === it[0].qty - 3 && post.stB === it[1].qty - 4, 'stock in the books: 3 and 4 fewer (the cancelled lay-by goes back on the shelf)');
  ok(!post.issues.length, 'the books pass every integrity check ' + post.issues.join(' | '));
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
