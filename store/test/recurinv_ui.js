// Recurring invoices (23 Dec 2026): several per customer, made on their dates, posted or draft, lock date respected, import. Serve the built demos (python3 -m http.server 8801 in the folder store/build_tools.web wrote to), then run: node store/test/recurinv_ui.js [with DEMO=<url of a demo>].
const fs = require('fs');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const D = '/tmp/claude-0/imp'; fs.mkdirSync(D, { recursive: true });
fs.writeFileSync(D + '/rinv.csv', 'Customer,Recurring name,Description,Quantity,Price excl VAT,VAT code,Every (months),Next invoice date\nAcme Traders,Unit 4 rent,Rent Unit 4,1,10000,S,1,2026-11-01\nAcme Traders,Unit 4 rent,Levies,1,750,S,1,2026-11-01\nAcme Traders,Support,IT support,1,2500,S,3,2027-02-01\nNew Tenant CC,Rent,Rent Unit 9,1,8000,S,monthly,2026-12-01\n');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.DEMO||'http://localhost:8801/demo/erp/index.html')); await p.waitForTimeout(2500);
  // AccSoft's demos cannot add a company (that needs a licence key), so the demo company is emptied: no customers, suppliers, items or documents
  await p.evaluate(() => { const B = S.books; B.customers = []; B.suppliers = []; B.items = []; B.recurInv = []; Object.keys(B.docs).forEach(k => { B.docs[k] = []; }); B.lockDate = ''; B.startDate = '2026-01-01'; S.isSample = false; try { _M = null; } catch (e) {} dirty(); location.hash = '#home'; }); await p.waitForTimeout(800);
  await p.evaluate(() => { const B = S.books; const c = mNew('customers'); c.name = 'Acme Traders'; c.code = 'C100'; B.customers.push(c); dirty(); location.hash = '#rinv'; }); await p.waitForTimeout(900);
  ok(await p.evaluate(() => menuModel().find(g => g.id === 'sales').cols[0].items.some(i => i[0] === 'rinv')), 'Recurring invoices is on the Sales menu');
  ok(/No recurring invoices yet/.test(await p.textContent('#main')), 'the list page opens');
  // two by hand for the same customer
  const today = await p.evaluate(() => todayISO());
  await p.evaluate(today => { const c = S.books.customers[0]; const B = S.books; B.recurInv = [
    { id: 'RA', name: 'Office rent', cust: c.id, every: 1, next: isoAddMonths(today, -2), end: '', post: true, paused: false, ref: '', notes: '', lines: [{ item: '', desc: 'Rent', acc: B.controls.sales, qty: 1, price: 1000, disc: 0, tax: 'S' }], made: [] },
    { id: 'RB', name: 'Parking', cust: c.id, every: 1, next: today, end: '', post: false, paused: false, ref: '', notes: '', lines: [{ item: '', desc: 'Parking bay', acc: B.controls.sales, qty: 2, price: 150, disc: 0, tax: 'S' }], made: [] }]; dirty(); }, today);
  await p.evaluate(() => (S.isSample = false, riRun())); await p.waitForTimeout(500);
  let r = await p.evaluate(() => { const inv = S.books.docs.inv || []; return { n: inv.length, posted: inv.filter(d => d.status === 'posted').length, draft: inv.filter(d => d.status === 'draft').length, nums: inv.map(d => d.no), next: S.books.recurInv[0].next }; });
  ok(r.n === 4 && r.posted === 3 && r.draft === 1, 'office rent: 3 months posted (two missed months caught up); parking: 1 draft (' + JSON.stringify(r) + ')');
  ok(new Set(r.nums).size === 4, 'each invoice has its own number');
  await p.evaluate(() => (S.isSample = false, riRun())); ok(await p.evaluate(() => S.books.docs.inv.length) === 4, 'running again makes nothing twice');
  ok(await p.evaluate(() => { const L = L_(); return Math.abs(bkAccBalance(L, S.books.controls.debtors) - 3 * 1150) < 0.01; }), 'the posted invoices are in the debtors control (3 × 1,150 incl. VAT)');
  // lock date: a template due in a locked month is not billed
  await p.evaluate(today => { const B = S.books; B.lockDate = isoAddMonths(today, -1); B.recurInv.push({ id: 'RC', name: 'Old', cust: B.customers[0].id, every: 1, next: isoAddMonths(today, -2), end: isoAddMonths(today, -2), post: true, lines: [{ desc: 'x', acc: B.controls.sales, qty: 1, price: 10, tax: 'S' }], made: [] }); (S.isSample = false, riRun()); }, today);
  ok(await p.evaluate(() => !S.books.docs.inv.some(d => d.rinv && d.rinv.startsWith('RC@'))), 'a date on or before the lock date is skipped');
  await p.evaluate(() => { S.books.lockDate = ''; dirty(); });
  // form: save a new one
  await p.evaluate(() => { location.hash = '#rinv.new'; }); await p.waitForTimeout(800);
  ok(await p.locator('[data-act=ri-save]').count() === 1, 'the form opens');
  await p.click('[data-act=ri-save]'); await p.waitForTimeout(400); ok(/Choose the customer/.test(await p.textContent('#main')), 'saving without a customer is refused');
  // make recurring from an invoice
  await p.evaluate(() => { const d = S.books.docs.inv[0]; location.hash = '#inv.' + d.id; }); await p.waitForTimeout(1000);
  ok(await p.locator('[data-act=ri-from]').count() === 1, 'a saved invoice has Make recurring');
  await p.click('[data-act=ri-from]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => location.hash === '#rinv.new') && /Rent/.test(await p.evaluate(() => [...document.querySelectorAll('#main input')].map(i => i.value).join('|'))), 'it opens a new recurring invoice with the invoice lines');
  // import
  await p.evaluate(() => { location.hash = '#rinv'; }); await p.waitForTimeout(700);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => { const o = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { HTMLInputElement.prototype.click = o; document.body.appendChild(this); return o.apply(this, arguments); }; ACTS['ri-imp'](); })]);
  await fc.setFiles(D + '/rinv.csv'); await p.waitForTimeout(1200);
  const t = await p.textContent('#modal'); ok(/3<\/b> recurring|3 recurring/.test(t) || t.includes('3 recurring'), 'import preview: 3 recurring invoices (rent with 2 lines, support, new tenant)');
  await p.click('[data-act=ri-imp-go]'); await p.waitForTimeout(900);
  r = await p.evaluate(() => { const B = S.books; const rent = B.recurInv.find(t => t.name === 'Unit 4 rent'); const nt = B.customers.find(c => c.name === 'New Tenant CC'); return { rentLines: rent && rent.lines.length, acmeCount: B.recurInv.filter(t => t.cust === B.customers[0].id).length, nt: !!nt, made: (B.docs.inv || []).filter(d => d.rinv && /@2026-1[12]/.test(d.rinv)).length }; });
  ok(r.rentLines === 2 && r.nt, 'rent became one invoice with two lines; the new tenant was added as a customer');
  ok(r.acmeCount >= 4, 'one customer can have several recurring invoices (' + r.acmeCount + ')');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
