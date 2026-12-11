// Delivery notes and goods received notes: stock moves on delivery / receipt, invoices made from them do not move it again.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Dn'); await p.fill('input[name=email]', 'dn@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { WZ = { step: 3, name: 'Delivery Test (Pty) Ltd', regNo: '', country: 'ZA', etype: 'pty', vatReg: true, vatNo: '4000000000', currencyName: 'Rand', symbol: 'R', yeMonth: 12, yearEnd: '2026-12-31', start: '2026-01-01', mode: 'books' }; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const B = S.books; B.items.push({ id: 'IT1', code: 'WID', desc: 'Widget', type: 'stock', salePrice: 25, costPrice: 12, taxSale: 'S', taxPurch: 'S', openQty: 0, openCost: 0 });
    B.customers.push({ id: 'C1', code: 'CUS1', name: 'Customer One', terms: 30, address: '1 Main Road' }); B.suppliers.push({ id: 'V1', code: 'SUP1', name: 'Supplier One', terms: 30 });
    const po = { id: 'PO1', no: bkTakeNo('po'), date: '2026-03-01', expected: '2026-03-05', status: 'open', incl: false, cust: '', supp: 'V1', lines: [{ item: 'IT1', desc: 'Widget', qty: 20, price: 12, tax: 'S', disc: 0, acc: '' }], notes: '' }; docsOf('po').push(po);
    const so = { id: 'SO1', no: bkTakeNo('so'), date: '2026-03-10', reqd: '2026-03-20', status: 'open', incl: false, cust: 'C1', lines: [{ item: 'IT1', desc: 'Widget', qty: 10, price: 25, tax: 'S', disc: 0, acc: '' }], notes: '' }; docsOf('so').push(so); dirty(); });
  const q = () => p.evaluate(() => { bkInvalidate(); const L = L_(); const C = S.books.controls; const bal = a => Math.round(L.lines.filter(l => l.acc === a).reduce((s, l) => s + l.amt, 0) * 100) / 100;
    const stock = (L.stock.IT1 || { qty: 0, value: 0 }); return { qty: stock.qty, val: Math.round(stock.value * 100) / 100, inv: bal(C.inventory), cos: bal(C.cos), grni: C.grni ? bal(C.grni) : 0, sales: bal(C.sales), debt: bal(C.debtors), cred: bal(C.creditors), issues: L.issues.filter(i => i.lvl === 'err').map(i => i.msg) }; });
  const setDate = async v => { await p.fill('#df-date', v); await p.dispatchEvent('#df-date', 'change'); await p.waitForTimeout(200); };
  const post = async () => { await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(900); if (await p.isVisible('[data-act="doc-stock-ok"]')) { await p.click('[data-act="doc-stock-ok"]'); await p.waitForTimeout(900); } };
  // purchase order → goods received note
  await p.evaluate(() => location.hash = 'po.PO1'); await p.waitForTimeout(800);
  ok(await p.isVisible('[data-act="ord-note"]'), 'purchase order: "Receive goods" button');
  await p.click('[data-act="ord-note"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => FORM.type === 'grn' && FORM.doc.lines[0].qty === 20 && FORM.doc.lines[0].po === 'PO1' && FORM.doc.supp === 'V1'), 'goods received note made from the order for the 20 outstanding');
  await setDate('2026-03-05'); await post();
  let r = await q(); ok(r.qty === 20 && r.inv === 240 && r.grni === -240 && r.cred === 0, 'received: 20 in stock, inventory 240 against goods received not invoiced; nothing owed to the supplier yet ' + JSON.stringify(r));
  const grn = await p.evaluate(() => docsOf('grn')[0].id);
  ok(await p.evaluate(() => docStatusLabel('po', docBy('po', 'PO1'))[1] === 'Received'), 'the purchase order shows Received');
  // supplier invoice from the goods received note, at a higher price
  await p.evaluate(g => location.hash = 'grn.' + g, grn); await p.waitForTimeout(800);
  await p.click('[data-act="note-inv"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(g => FORM.type === 'sinv' && FORM.doc.lines[0].grn === g && FORM.doc.lines[0].qty === 20, grn), 'supplier invoice made from the goods received note');
  await p.evaluate(() => { FORM.doc.lines[0].price = 13; FORM.doc.ref = 'SUPINV-1'; FORM.doc.date = '2026-03-06'; drawDocForm(); }); await post();
  r = await q(); ok(r.grni === 0 && r.inv === 260 && r.val === 260 && r.cred === -299, 'supplier invoice: goods received not invoiced cleared, price difference 20 into stock (stock value 260 = inventory account), supplier owed 299 incl. VAT ' + JSON.stringify(r));
  ok(await p.evaluate(g => docStatusLabel('grn', docBy('grn', g))[1] === 'Invoiced', grn), 'the goods received note shows Invoiced');
  // sales order → partial delivery
  await p.evaluate(() => location.hash = 'so.SO1'); await p.waitForTimeout(800);
  await p.click('[data-act="ord-note"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => FORM.type === 'dn' && FORM.doc.lines[0].qty === 10 && FORM.doc.lines[0].so === 'SO1' && FORM.doc.addr === '1 Main Road'), 'delivery note made from the sales order, with the delivery address');
  await setDate('2026-03-12'); await p.fill('[data-dl="0.qty"]', '6'); await p.waitForTimeout(150); await p.fill('#df-driver', 'J. Banda, truck ND 123'); await post();
  r = await q(); ok(r.qty === 14 && r.cos === 78 && r.inv === 182 && r.sales === 0 && r.debt === 0, 'delivered 6: stock 14, cost of sales 78 (6 × 13), no sale and nothing owed yet ' + JSON.stringify(r));
  const dn1 = await p.evaluate(() => docsOf('dn')[0].id);
  ok(await p.evaluate(() => docStatusLabel('so', docBy('so', 'SO1'))[1] === 'Part delivered'), 'the sales order shows Part delivered');
  // printed note: no prices by default, a signature block
  const html = await p.evaluate(g => bkDocHTML('dn', docBy('dn', g)), dn1);
  ok(/Delivery note/.test(html) && !/Unit price/.test(html) && /Signature/.test(html) && /J\. Banda/.test(html) && /SO0001|SO000/.test(html), 'the printed delivery note: quantities without prices, the order number, the driver and a signature block');
  // invoice from the delivery note
  await p.evaluate(g => location.hash = 'dn.' + g, dn1); await p.waitForTimeout(800);
  await p.click('[data-act="note-inv"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(g => FORM.type === 'inv' && FORM.doc.lines[0].dn === g && FORM.doc.lines[0].qty === 6, dn1), 'invoice made from the delivery note');
  ok(await p.isVisible('.dn-links') && /move no stock/.test(await p.textContent('.dn-links')), 'the invoice says its lines move no stock');
  await setDate('2026-03-13'); await post();
  r = await q(); ok(r.qty === 14 && r.cos === 78 && r.sales === -150 && r.debt === 172.5, 'invoiced: revenue 150 and debtor 172.50; stock and cost of sales unchanged ' + JSON.stringify(r));
  // rest of the order, then "Convert to invoice" on the sales order invoices the second delivery
  await p.evaluate(() => location.hash = 'so.SO1'); await p.waitForTimeout(800); await p.click('[data-act="ord-note"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => FORM.doc.lines[0].qty === 4), 'the second delivery note offers the 4 still to deliver');
  await setDate('2026-03-15'); await post();
  const dni = await p.evaluate(() => REPORTS.dni.build().rows.filter(x => x.cls !== 'total').map(x => [x.c[0], x.c[5], x.c[6], x.c[7]]));
  ok(dni.length === 1 && dni[0][1] === 4 && dni[0][2] === 100 && dni[0][3] === 52, 'Delivered, not invoiced: the 4 delivered, sales value 100, cost 52 ' + JSON.stringify(dni));
  await p.evaluate(() => location.hash = 'so.SO1'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => docStatusLabel('so', docBy('so', 'SO1'))[1] === 'Delivered') && !(await p.isVisible('[data-act="ord-note"]')), 'the sales order shows Delivered and no longer offers a delivery note');
  await p.click('[data-act="doc-convert"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => FORM.type === 'inv' && FORM.doc.lines.length === 1 && FORM.doc.lines[0].qty === 4 && !!FORM.doc.lines[0].dn), 'Convert to invoice on the order invoices the delivery not yet invoiced (4)');
  await setDate('2026-03-16'); await post();
  r = await q(); ok(r.qty === 10 && r.cos === 130 && r.sales === -250 && r.val === r.inv && !r.issues.length, 'all invoiced: stock 10, cost of sales 130, revenue 250, stock value agrees to the inventory account, ledger balances ' + JSON.stringify(r));
  ok(await p.evaluate(() => REPORTS.dni.build().rows.length === 1 && docBy('so', 'SO1').status === 'converted'), 'nothing left delivered and not invoiced; the order is closed as invoiced');
  // voiding a delivery note puts the stock movement back on the invoice
  await p.evaluate(g => { docBy('dn', g).status = 'void'; }, dn1); r = await q();
  ok(r.qty === 10 && r.cos === 130, 'void the first delivery note: its invoice moves the stock instead, so the totals are unchanged ' + JSON.stringify(r));
  // a copy of an invoice made from a delivery note is an ordinary invoice
  ok(await p.evaluate(() => { location.hash = 'inv.' + docsOf('inv')[1].id; return true; }), 'open invoice'); await p.waitForTimeout(700);
  await p.click('[data-act="doc-copy"]'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => FORM.isNew && !FORM.doc.lines[0].dn), 'copying an invoice drops the delivery-note link');
  // menus and lists
  ok(await p.evaluate(() => { const M = menuModel(); const s = M.find(g => g.id === 'sales').cols[0].items.map(i => i[0]); const pu = M.find(g => g.id === 'purch').cols[0].items.map(i => i[0]); return s.includes('dn') && pu.includes('grn'); }), 'Sales menu has Delivery notes, Purchases has Goods received');
  await p.evaluate(() => location.hash = 'dn'); await p.waitForTimeout(700); ok(/Delivery notes/.test(await p.textContent('#main')) && /Invoiced/.test(await p.textContent('#main')), 'Delivery notes list with statuses');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
