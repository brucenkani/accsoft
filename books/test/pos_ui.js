// Point of sale, end to end in the web app (preview backend): set up, sell, split payment, account customer, return,
// cash-up and the posting to the books (stock, cost of sales, VAT, bank, cash over/short), and slip printing.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const URL0 = process.env.POS_URL || 'http://localhost:8765/prev.html';
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1366, height: 860 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept(d.defaultValue()));
  await p.addInitScript(() => { window.__printed = []; window.print = () => {}; });
  await p.goto(URL0); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Sally Shop'); await p.fill('input[name=email]', 'sally@shop.test'); await p.fill('input[name=password]', 'point of sale 26'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  await p.evaluate(() => { S.books.lockDate = ''; dirty(); });
  // the menu
  const menu = await p.evaluate(() => { const o = []; NAV.forEach(([g, it]) => it.forEach(([k]) => o.push(k))); return o; });
  ok(menu.includes('pos') && menu.includes('pos-shifts') && menu.includes('pos-setup'), 'Sales menu: Till, Shifts and till slips, Point-of-sale setup');
  await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(600);
  ok(/Set up your till/.test(await p.textContent('#main')), 'before setup: a clear start');
  await p.evaluate(() => { location.hash = 'pos-setup'; }); await p.waitForTimeout(500); await p.click('[data-act="pos-setup-go"]'); await p.waitForTimeout(800);
  const setup = await p.evaluate(() => { const B = S.books, cfg = B.pos.cfg; return { regs: cfg.registers.length, cash: B.banks.some(x => x.id === cfg.registers[0].cashBank), cust: B.customers.some(x => x.id === cfg.cust && x.pos), acc: S.accounts.some(a => a.acc === 'IS-0292' && a.cls) }; });
  ok(setup.regs === 1 && setup.cash && setup.cust && setup.acc, 'setup adds Till 1 with its cash account, card and mobile money accounts, the walk-in customer and cash over/short');
  // an item with a barcode and a till price
  const item = await p.evaluate(() => { const it = S.books.items.find(i => i.type === 'stock' && i.active !== false); it.barcode = '6001234567890'; it.posQuick = true; dirty(); const L = bkLedgerCached(S); bkInvalidate(); return { id: it.id, desc: it.desc, qty: (bkLedgerCached(S).stock[it.id] || {}).qty, price: posItemPrice(it) }; });
  const svc = await p.evaluate(() => { const it = S.books.items.find(i => i.type !== 'stock' && i.active !== false) || S.books.items.filter(i => i.active !== false)[1]; return { id: it.id, code: it.code, price: posItemPrice(it) }; });
  await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(600);
  await p.click('.pos-regbtn'); await p.waitForTimeout(500);
  ok(/Open a shift/.test(await p.textContent('#main')), 'choosing Till 1 on this device, then opening a shift');
  await p.fill('#pos-float', '500'); await p.click('[data-act="pos-open"]'); await p.waitForTimeout(800); if (await p.$('[data-act="pfd-go"]')) { await p.check('input[name=pfd][value=none]'); await p.click('[data-act="pfd-go"]'); await p.waitForTimeout(300); } /* float differs from the till's cash account: record nothing */
  ok(await p.evaluate(() => document.body.classList.contains('pos-mode')) && !!(await p.$('#pos-q')), 'the till opens full screen');
  // scan (keyboard wedge) twice, and search by code
  await p.fill('#pos-q', '6001234567890'); await p.press('#pos-q', 'Enter'); await p.fill('#pos-q', '6001234567890'); await p.press('#pos-q', 'Enter');
  await p.fill('#pos-q', svc.code); await p.press('#pos-q', 'Enter'); await p.waitForTimeout(300);
  let cart = await p.evaluate(() => POS.cart.lines.map(l => [l.item, l.qty]));
  ok(cart.length === 2 && cart[0][1] === 2 && cart[1][0] === svc.id, 'a scanned barcode adds the item; scanning again adds one more; a code finds the item');
  const total1 = await p.evaluate(() => posTotals(POS.cart.lines).total); ok(Math.abs(total1 - (2 * item.price + svc.price)) < 0.01, 'total at till prices including VAT (' + total1 + ')');
  // pay cash with change
  await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300); const give = Math.ceil(total1 / 100) * 100 + 100; await p.fill('#pay-amt', String(give)); await p.click('.pos-tend [data-k="cash"]'); await p.waitForTimeout(200);
  ok(/Change/.test(await p.textContent('#pay-list')), 'change is shown before completing');
  await p.click('#pay-done'); await p.waitForTimeout(1500);
  const s1 = await p.evaluate(() => POS.last); ok(s1 && s1.no === 'T1-000001' && Math.abs(s1.change - (give - total1)) < 0.01, 'sale complete: slip T1-000001, change ' + (s1 && s1.change));
  ok(/Change/.test(await p.textContent('#modal')), 'big change amount for the cashier');
  await p.click('[data-act="pos-next"]');
  const stored = await p.evaluate(async () => (await POS_STORE.list({ shift: posShift().id })).length); ok(stored === 1 && (await p.evaluate(() => posQueue().length)) === 0, 'the slip is stored on the server, not in the company file');
  ok(await p.evaluate(() => !JSON.stringify(S).includes('T1-000001')), 'the company file does not grow with every slip');
  const slip = await p.evaluate(() => posSlipHTML(POS.last)); ok(/TAX INVOICE/.test(slip) && /T1-000001/.test(slip) && /Change/.test(slip) && /@page\{size:80mm/.test(slip), 'the slip: 80 mm, tax invoice, lines, VAT, payment and change');
  // split payment: card + cash
  await p.evaluate(id => ACTS['pos-add']({ dataset: { i: id } }), item.id); await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300);
  await p.fill('#pay-amt', '10'); await p.fill('#pay-ref', 'AUTH123'); await p.click('.pos-tend [data-k="card"]'); await p.waitForTimeout(100); await p.click('.pos-tend [data-k="cash"]'); await p.waitForTimeout(100); await p.click('#pay-done'); await p.waitForTimeout(1200); await p.click('[data-act="pos-next"]');
  const s2 = await p.evaluate(() => POS.last); ok(s2.no === 'T1-000002' && s2.tenders.length === 2 && s2.tenders[0].kind === 'card' && s2.tenders[0].ref === 'AUTH123', 'split payment: card with its reference, and cash');
  // account customer
  const cust = await p.evaluate(() => S.books.customers.find(x => !x.pos).id);
  await p.evaluate(({ id, cu }) => { ACTS['pos-add']({ dataset: { i: id } }); POS.cart.cust = cu; posDrawCart(); }, { id: svc.id, cu: cust });
  await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300); ok(!!(await p.$('.pos-tend [data-k="account"]')), 'On account is offered for an account customer'); await p.click('.pos-tend [data-k="account"]'); await p.click('#pay-done'); await p.waitForTimeout(1200); await p.click('[data-act="pos-next"]');
  // return part of the first sale
  await p.evaluate(() => { window.prompt = () => { window.__usedPrompt = true; return null; }; }); await p.click('[data-act="pos-return"]'); await p.waitForTimeout(400);
  ok(/Return goods/.test(await p.textContent('#modal')) && !!(await p.$('#uif-0')), 'Return asks for the slip number in the app\'s own dialog (the browser\'s prompt does not exist in the desktop app)');
  await p.fill('#uif-0', 't1-000001'); await p.fill('#uif-1', 'Damaged'); await p.press('#uif-1', 'Enter'); await p.waitForTimeout(800);
  ok(!(await p.evaluate(() => window.__usedPrompt)), 'the browser\'s prompt is never used');
  cart = await p.evaluate(() => ({ kind: POS.cart.kind, lines: POS.cart.lines.map(l => [l.item, l.qty, l.max]) }));
  ok(cart.kind === 'return' && cart.lines.length === 2 && cart.lines[0][2] === 2, 'return: the original slip is found, with what can be returned');
  await p.evaluate(() => { POS.cart.lines = POS.cart.lines.slice(0, 1); POS.cart.lines[0].qty = 1; posDrawCart(); });
  await p.click('[data-act="pos-pay"]'); await p.waitForTimeout(300); await p.click('.pos-tend [data-k="cash"]'); await p.click('#pay-done'); await p.waitForTimeout(1200); await p.click('[data-act="pos-next"]');
  const r1 = await p.evaluate(() => POS.last); ok(r1.kind === 'return' && r1.orig.no === 'T1-000001' && Math.abs(r1.total - item.price) < 0.01, 'refund slip ' + r1.no + ' for one item');
  await p.click('[data-act="pos-return"]'); await p.waitForTimeout(300); await p.fill('#uif-0', 'T1-000001'); await p.click('#modal [data-act="uif-ok"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => POS.cart.kind === 'return' && POS.cart.lines.find(l => l.max === 1)), 'a second return only offers what was not returned yet'); await p.evaluate(() => { POS.cart = posNewCart(); posDrawCart(); });
  // X report and close
  await p.click('[data-act="pos-x"]'); await p.waitForTimeout(800); ok(/X report/.test(await p.textContent('#modal')), 'X report during the shift'); await p.click('#modal [data-act="close-modal"]');
  const before = await p.evaluate(() => { bkInvalidate(); const L = bkLedgerCached(S); return { stock: (L.stock[POS_ITEM = POS.cart && S.books.items[0].id] || {}).qty, docs: Object.values(S.books.docs).reduce((a, x) => a + x.length, 0) }; });
  const bstock = await p.evaluate(id => { bkInvalidate(); return (bkLedgerCached(S).stock[id] || {}).qty; }, item.id);
  await p.click('[data-act="pos-close"]'); await p.waitForTimeout(1000);
  const exp = await p.evaluate(() => POS.closing.s.expected); await p.fill('#pc-count', String(exp - 5)); await p.fill('#pc-bank', '300'); await p.waitForTimeout(100);
  ok(/Short/.test(await p.textContent('#pc-var')), 'cash-up shows the difference (short by 5)');
  await p.click('[data-act="pos-close-go"]'); await p.waitForTimeout(1500);
  ok(/Shift closed/.test(await p.textContent('#modal')) && /Z report/.test(await p.evaluate(() => POS.rep)), 'shift closed, with the Z report to print'); await p.click('#modal [data-act="close-modal"]');
  const post = await p.evaluate(({ id }) => { bkInvalidate(); const B = S.books, L = bkLedgerCached(S); const sh = B.pos.shifts[0]; const d = sh.docs;
    const walk = B.pos.cfg.cust; const bal = L.lines.filter(l => l.contact === walk && l.cside === 'c').reduce((s, l) => s + l.amt, 0);
    const cashBank = B.pos.cfg.registers[0].cashBank; const cashAcc = B.banks.find(x => x.id === cashBank).acc; const cashBal = L.lines.filter(l => l.acc === cashAcc).reduce((s, l) => s + l.amt, 0);
    return { status: sh.status, docs: d, variance: sh.variance, stock: (L.stock[id] || {}).qty, walkBal: Math.round(bal * 100) / 100, cashBal: Math.round(cashBal * 100) / 100, issues: bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg), expected: sh.summary.expected, over: L.lines.filter(l => l.acc === 'IS-0292').reduce((s, l) => s + l.amt, 0) }; }, { id: item.id });
  ok(post.status === 'closed' && post.docs.some(x => /^INV/.test(x)) && post.docs.some(x => /^CRN/.test(x)) && post.docs.filter(x => /^RCP/.test(x)).length >= 2 && post.docs.some(x => /^BNK/.test(x)) && post.docs.some(x => /^TRF/.test(x)), 'closing posts: cash-sale invoice, refund credit note, receipts per way of paying, cash short, cash banked (' + post.docs.join(', ') + ')');
  ok(Math.abs(post.stock - (bstock - 2)) < 0.001, 'stock went down by what was sold less what came back (' + bstock + ' → ' + post.stock + ')');
  ok(Math.abs(post.walkBal) < 0.02, 'the walk-in customer nets to zero (' + post.walkBal + ')');
  ok(Math.abs(post.over - 5) < 0.01, 'cash short of 5 posted to cash over and short');
  ok(Math.abs(post.cashBal - (post.expected - 500 - 5 - 300)) < 0.02, 'till cash account = cash taken − short − banked (' + post.cashBal + ')');
  ok(!post.issues.length, 'the books still pass every integrity check ' + post.issues.join(' | '));
  const acct = await p.evaluate(cu => { const L = bkLedgerCached(S); return Math.round(L.lines.filter(l => l.contact === cu && l.cside === 'c' && /^INV|^RCP/.test(l.no) && /Till/.test(l.desc + (S.books.docs.inv.find(d => d.no === l.no) || {}).ref)).reduce((s, l) => s + l.amt, 0) * 100) / 100; }, cust);
  ok(await p.evaluate(cu => S.books.docs.inv.some(d => d.cust === cu && d.pos), cust), 'the account customer gets their own invoice from the till (on their statement)');
  // shifts page
  await p.evaluate(() => { location.hash = 'pos-shifts'; }); await p.waitForTimeout(800); ok(/T1-Z0001/.test(await p.textContent('#main')) && !(await p.evaluate(() => document.body.classList.contains('pos-mode'))), 'Shifts: the closed shift with its postings');
  await p.click('[data-act="posr-tab"][data-k="slips"]'); await p.waitForTimeout(800); ok((await p.$$('#posr tbody tr')).length === 4, 'Till slips: every slip of the day');
  await p.click('[data-act="posr-tab"][data-k="items"]'); await p.waitForTimeout(800); ok(/Sales by item/.test(await p.textContent('.seg')) && (await p.$$('#posr tbody tr')).length >= 2, 'Sales by item from the slips');
  // a second shift: overpaid cash then card, weighed item, account sale returned to account, refunds bigger than sales, exact VAT
  const sh2 = await p.evaluate(async ({ id, cu }) => { const B = S.books; const out = {};
    B.pos.shifts.push({ id: posHex(12), reg: POS.reg, no: 'T1-Z0002', status: 'open', openedAt: posStamp(), openedBy: 'Test', float: 0 });
    // cash more than due, then card: refused
    POS.cart = posNewCart(); POS.cart.lines.push(posLine(B.items.find(i => i.id === id))); ACTS['pos-pay'](); document.querySelector('#pay-amt').value = '1000'; ACTS['pay-k']({ dataset: { k: 'cash' } }); ACTS['pay-k']({ dataset: { k: 'card' } }); out.tenders = PAY.tenders.map(t => t.kind + ':' + t.amount); closeModal(); POS.cart = posNewCart();
    // weighed item from a scale label: 2 + 00042 + 00125 (0.125 kg)
    const it = B.items.find(i => i.id === id); it.barcode = '42'; B.pos.cfg.hw.scale = { on: true, prefix: '2', kind: 'weight', codeLen: 5 }; const f = posFind('2000420001255'); out.weight = f && f.qty;
    POS.cart.lines.push(posLine(f.item, f.qty)); let t = posTotals(POS.cart.lines); PAY = { due: t.total, tenders: [{ kind: 'cash', amount: t.total }], kind: 'sale' }; await posComplete(posBuildSale()); closeModal();
    // account customer: 3 units on account, then 2 returned to the account
    POS.cart = posNewCart(); POS.cart.cust = cu; POS.cart.lines.push(Object.assign(posLine(it), { qty: 3, disc: 7 })); t = posTotals(POS.cart.lines); PAY = { due: t.total, tenders: [{ kind: 'account', amount: t.total }], kind: 'sale' }; await posComplete(posBuildSale()); closeModal(); const acc = POS.last;
    const ret = async no => { const pr = ACTS['pos-return'](); await new Promise(r => setTimeout(r, 60)); document.querySelector('#uif-0').value = no; ACTS['uif-ok'](); await pr; };
    await ret(acc.no); out.acctOffered = POS.cart.orig.acct;
    POS.cart.lines[0].qty = 2; t = posTotals(POS.cart.lines); ACTS['pos-pay'](); out.acctKind = !!document.querySelector('.pos-tend [data-k="account"]'); document.querySelector('#pay-amt').value = String(t.total); ACTS['pay-k']({ dataset: { k: 'account' } }); await ACTS['pay-done'](document.querySelector('#pay-done')); closeModal();
    // then the last unit, for cash: exactly what is left of the discounted line
    await ret(acc.no); out.lastMax = POS.cart.lines[0].max; t = posTotals(POS.cart.lines); PAY = { due: t.total, tenders: [{ kind: 'cash', amount: t.total }], kind: 'return' }; await posComplete(posBuildSale()); closeModal();
    const sales = (await POS_STORE.list({ shift: B.pos.shifts[B.pos.shifts.length - 1].id })); out.refundTotal = r2(sales.filter(x => x.kind === 'return' && x.orig && x.orig.id === acc.id).reduce((s2, x) => s2 + x.total, 0)); out.accTotal = acc.total;
    out.slipVat = r2(sales.reduce((s2, x) => s2 + (x.kind === 'return' ? -1 : 1) * x.tax, 0));
    const sh = B.pos.shifts[B.pos.shifts.length - 1]; posPostShift(sh, sales, posSummary(sh, sales).expected, 0, ''); bkInvalidate(); const L = bkLedgerCached(S);
    out.bookVat = -r2(L.lines.filter(l => l.acc === B.controls.vat && (sh.docs || []).includes(l.no)).reduce((s2, l) => s2 + l.amt, 0));
    out.issues = bkIntegrity(S).filter(i => i.lvl === 'err').map(i => i.msg); out.cust = r2(bkOpenItems(S, L, 'c').filter(i => i.contact === cu && /Till/.test(i.doc.ref || '')).reduce((s2, i) => s2 + i.open, 0));
    return out; }, { id: item.id, cu: cust });
  ok(sh2.tenders.length === 1 && sh2.tenders[0].startsWith('cash'), 'after cash covers the sale, no negative card payment can be added (' + sh2.tenders.join(', ') + ')');
  ok(sh2.weight === 0.125, 'scale label: 0.125 kg read from the barcode (kept to 3 decimals, not rounded)');
  ok(sh2.acctOffered > 0 && sh2.acctKind, 'returning an account sale can go back to the account');
  ok(sh2.lastMax === 1 && Math.abs(sh2.refundTotal - sh2.accTotal) < 0.001, 'returns never refund more than was paid: the last unit refunds exactly what is left (' + sh2.refundTotal + ' of ' + sh2.accTotal + ')');
  ok(Math.abs(sh2.slipVat - sh2.bookVat) < 0.001, 'the VAT posted to the books equals the VAT on the slips to the cent (' + sh2.slipVat + ' / ' + sh2.bookVat + ')');
  ok(!sh2.issues.length, 'refunds and account returns keep the customer ledger in agreement with the control account ' + sh2.issues.join(' | '));
  // cashiers with PINs and a manager override
  await p.evaluate(async () => { const cfg = S.books.pos.cfg; cfg.cashiers = [{ id: 'P1', name: 'Tino', salt: 'a1', pin: await posHash('1234', 'a1'), manager: false }, { id: 'P2', name: 'Mary', salt: 'b2', pin: await posHash('9999', 'b2'), manager: true }]; dirty(); POS.cashier = null; location.hash = 'dash'; });
  await p.waitForTimeout(300); await p.evaluate(() => { location.hash = 'pos'; }); await p.waitForTimeout(600);
  ok(/Choose your name/.test(await p.textContent('#main')), 'with cashiers: sign in with a PIN');
  await p.click('[data-act="pos-signin"][data-c="P1"]'); await p.fill('#pos-pin', '1234'); await p.click('#modal [data-act="pos-pin-ok"]'); await p.waitForTimeout(500);
  ok(/Open a shift/.test(await p.textContent('#main')), 'Tino signed in; the new shift starts'); await p.click('[data-act="pos-open"]'); await p.waitForTimeout(500); if (await p.$('[data-act="pfd-go"]')) { await p.check('input[name=pfd][value=none]'); await p.click('[data-act="pfd-go"]'); await p.waitForTimeout(300); }
  await p.evaluate(id => ACTS['pos-add']({ dataset: { i: id } }), item.id); await p.click('[data-act="pos-del"]'); await p.waitForTimeout(300);
  ok(/manager/.test(await p.textContent('#modal')), 'removing a line needs a manager\'s PIN'); await p.fill('#pos-pin', '1234'); await p.click('#modal [data-act="pos-pin-ok"]'); await p.waitForTimeout(300);
  ok(/not right/.test(await p.textContent('#modal')), 'the cashier\'s own PIN is not enough'); await p.fill('#pos-pin', '9999'); await p.click('#modal [data-act="pos-pin-ok"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => POS.cart.lines.length === 0), 'the manager\'s PIN allows it');
  const n3 = await p.evaluate(() => posNextNo()); ok(/^T1-\d{6}$/.test(n3) && +n3.slice(3) > 8, 'slip numbers continue across shifts (' + n3 + ')');
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
