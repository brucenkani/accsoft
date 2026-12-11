// Every list: search bar, click-to-sort headings, filters, pages, and the choices remembered (preview on :8765).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const U = 'http://localhost:8765/prev.html';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const sorted = (a, d) => a.every((x, i) => !i || (d < 0 ? a[i - 1] >= x : a[i - 1] <= x));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(700); };
  const vis = () => p.evaluate(() => [...document.querySelectorAll('#main table.list tbody tr:not(.sl-hide)')].map(r => [...r.cells].map(c => c.innerText.trim())));
  const num = s => { s = String(s).replace(/[^\d.\-]/g, ''); return s === '' ? null : +s; };
  const dt = s => Date.parse(s.replace(/^(\d{2}) (\w{3}) (\d{4})$/, '$2 $1, $3 UTC'));
  await p.goto(U); await p.waitForTimeout(1200);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Lists'); await p.fill('input[name=email]', 'lists@x.test'); await p.fill('input[name=password]', 'lists pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);

  // invoices: 217 in the sample
  await go('inv');
  const n = await p.evaluate(() => S.books.docs.inv.filter(d => d.status !== 'void').length);
  ok(/^\d+ records · total R/.test(await p.textContent('.sl-count')) && !!(await p.$('.sl-bar .sl-q input')) && !!(await p.$('.sl-bar .seg')), 'invoices: search bar, the status buttons, count and total in one bar');
  ok((await p.textContent('.sl-pager')).includes('Showing 1–25 of'), 'pages of 25: ' + (await p.textContent('.sl-pager span')));
  ok((await vis()).length === 25, '25 rows shown');
  await p.click('.sl-pager [data-pg="2"]'); await p.waitForTimeout(100);
  ok((await p.textContent('.sl-pager span')).startsWith('Showing 26–50'), 'page 2: rows 26–50');
  await p.selectOption('.sl-pager [data-sz]', '10'); await p.waitForTimeout(100);
  ok((await vis()).length === 10 && (await p.textContent('.sl-pager span')).startsWith('Showing 1–10'), 'ten per page, back to page 1');
  await p.selectOption('.sl-pager [data-sz]', '100'); await p.waitForTimeout(100);
  // sort: Total (amounts), highest first on the first click, then lowest first
  await p.click('#main table.list th:has-text("Total")'); await p.waitForTimeout(100);
  let t = (await vis()).map(r => num(r[6])); ok(t.length === 100 && sorted(t, -1), 'Total: highest first (' + t.slice(0, 3).join(', ') + ' …)');
  await p.click('#main table.list th:has-text("Total")'); await p.waitForTimeout(100);
  t = (await vis()).map(r => num(r[6])); ok(sorted(t, 1) && (await p.getAttribute('#main table.list th:has-text("Total")', 'aria-sort')) === 'ascending', 'Total again: lowest first');
  await p.click('#main table.list th:has-text("Date")'); await p.waitForTimeout(100); await p.click('#main table.list th:has-text("Date")'); await p.waitForTimeout(100);
  let d = (await vis()).map(r => dt(r[1])); ok(d.every(x => !isNaN(x)) && sorted(d, 1), 'Date: oldest first (dates read as dates, not text)');
  await p.click('#main table.list th:has-text("Customer")'); await p.waitForTimeout(100);
  const cu = (await vis()).map(r => r[2]); ok(sorted(cu.map(x => x.toLowerCase()), 1), 'Customer: A to Z');
  await p.click('#main table.list th:has-text("Number")'); await p.waitForTimeout(100);
  const nos = (await vis()).map(r => r[0]); ok(nos[0] < nos[1] && sorted(nos, 1), 'Number: in order (' + nos.slice(0, 2).join(', ') + ')');
  // search
  await p.fill('.sl-q input', 'kalahari'); await p.waitForTimeout(100);
  let v = await vis(); const kn = await p.evaluate(() => S.books.docs.inv.filter(d => d.status !== 'void' && (S.books.customers.find(c => c.id === d.cust) || {}).name === 'Kalahari Corner Store').length);
  ok(v.length === Math.min(kn, 100) && v.every(r => r.join(' ').toLowerCase().includes('kalahari')) && (await p.textContent('.sl-count')).startsWith(kn + ' of '), 'search: ' + kn + ' Kalahari Corner Store invoices');
  const w2 = await p.evaluate(() => { const c = S.books.customers.find(c => c.name === 'Kalahari Corner Store'); return S.books.docs.inv.find(d => d.cust === c.id && d.status !== 'void').no.slice(-3); });   // the end of one of its invoice numbers
  await p.fill('.sl-q input', 'kalahari ' + w2); await p.waitForTimeout(100); v = await vis();
  ok(v.length >= 1 && v.every(r => /kalahari/i.test(r.join(' ')) && r.join(' ').includes(w2)), 'search with two words: both must match');
  await p.fill('.sl-q input', ''); await p.waitForTimeout(100);
  // filters
  await p.click('.sl-fbtn'); await p.waitForTimeout(100); ok(await p.isVisible('.sl-filters'), 'Filters opens the filter panel');
  const fl = await p.evaluate(() => [...document.querySelectorAll('.sl-filters .sl-f > span')].map(x => x.textContent)); ok(['Customer', 'Status', 'Date from'].every(x => fl.includes(x)) && fl.some(x => /^Amount/.test(x)), 'filters: ' + fl.join(', '));
  await p.selectOption('.sl-filters select[data-fc="2"]', 'Coastal Cafés'); await p.waitForTimeout(100);
  v = await vis(); ok(v.length > 0 && v.every(r => r[2] === 'Coastal Cafés') && (await p.textContent('.sl-fbtn')).includes('1'), 'customer filter (the Filters button shows 1)');
  await p.selectOption('.sl-filters select[data-fc="8"]', 'Paid'); await p.waitForTimeout(100);
  v = await vis(); ok(v.length > 0 && v.every(r => r[2] === 'Coastal Cafés' && r[8] === 'Paid'), 'and status Paid: ' + v.length);
  await p.fill('.sl-filters [data-df]', '2026-06-01'); await p.fill('.sl-filters [data-dt]', '2026-06-30'); await p.waitForTimeout(100);
  v = await vis(); ok(v.every(r => { const x = dt(r[1]); return x >= Date.UTC(2026, 5, 1) && x <= Date.UTC(2026, 5, 30); }), 'date range: June 2026 only (' + v.length + ')');
  await p.click('.sl-filters [data-sl-clear]'); await p.waitForTimeout(100);
  await p.fill('.sl-filters [data-amin]', '150000'); await p.waitForTimeout(100);
  v = await vis(); ok(v.length > 0 && v.every(r => num(r[6]) >= 150000), 'amount from R150,000: ' + v.length);
  await p.fill('.sl-filters [data-amax]', '160000'); await p.waitForTimeout(100);
  v = await vis(); ok(v.every(r => num(r[6]) >= 150000 && num(r[6]) <= 160000), 'amount between R150,000 and R160,000: ' + v.length);
  const tot = await p.evaluate(() => [...document.querySelectorAll('#main table.list tbody tr:not(.sl-hide)')].reduce((s, r) => s + (+r.dataset.amt || 0), 0));
  ok((await p.textContent('.sl-count')).replace(/[^\d.]/g, '').endsWith(tot.toFixed(2).replace('.', '.')) , 'the total follows the filters');
  await p.fill('.sl-filters [data-amin]', '99999999'); await p.waitForTimeout(100);
  ok((await p.textContent('#main table.list tbody')).includes('Nothing matches'), 'nothing matches: says so, with a way to clear');
  await p.click('#main table.list [data-sl-clear]'); await p.waitForTimeout(100);
  ok((await vis()).length === 100 && !(await p.textContent('.sl-fbtn')).match(/\d/), 'cleared: everything back');
  // status buttons still work, and keep the search
  await p.fill('.sl-q input', 'coastal'); await p.click('.sl-bar [data-act="list-f"][data-v="unpaid"]'); await p.waitForTimeout(500);
  v = await vis(); ok(v.length > 0 && v.every(r => /Coastal/.test(r[2]) && /Unpaid|Part paid|Overdue/.test(r[8])) && (await p.inputValue('.sl-q input')) === 'coastal', 'status "Unpaid" with the search kept');
  await p.click('.sl-bar [data-act="list-f"][data-v="all"]'); await p.waitForTimeout(500);
  // remembered: leave and come back, then reload
  await go('customers'); ok(!!(await p.$('#main .sl-bar')), 'customers: search bar'); await go('inv');
  ok((await p.getAttribute('#main table.list th:has-text("Number")', 'aria-sort')) === 'ascending' && (await p.inputValue('.sl-pager [data-sz]')) === '100', 'back on invoices: the sort and page size are remembered');
  await p.reload(); await p.waitForTimeout(3000); await go('inv');
  ok((await p.getAttribute('#main table.list th:has-text("Number")', 'aria-sort')) === 'ascending' && (await p.inputValue('.sl-pager [data-sz]')) === '100' && (await p.inputValue('.sl-q input')) === '', 'after a reload too (the search starts empty)');
  // sorting then opening a row still opens that document
  const first = (await vis())[0][0]; await p.click('#main table.list tbody tr:not(.sl-hide) >> nth=0'); await p.waitForTimeout(700);
  ok((await p.textContent('#main')).includes(first), 'a sorted row opens its own document (' + first + ')');
  // the keyboard: Enter on a heading sorts
  await go('bank'); await p.focus('#main table.list th:has-text("Money in")'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  const mi = (await vis()).map(r => num(r[5])).filter(x => x !== null); ok(mi.length > 5 && sorted(mi, -1), 'bank: Enter on "Money in" sorts it, highest first');
  // other lists in the app
  for (const [h, what] of [['quote', 'quotes'], ['sinv', 'supplier invoices'], ['rcp', 'receipts'], ['spay', 'supplier payments'], ['suppliers', 'suppliers'], ['items', 'items'], ['banks', 'bank accounts'], ['jnl', 'journals'], ['employees', 'employees'], ['payrun', 'pay runs'], ['accounts', 'chart of accounts'], ['feed', 'bank feed'], ['recon', 'reconciliation'], ['leave', 'leave balances']]) {
    await go(h); ok(await p.evaluate(() => { const b = document.querySelector('#main .sl-bar'); return !!b && !!b.querySelector('.sl-q input') && document.querySelectorAll('#main th.sl-th').length > 1; }), what + ': search and sortable headings'); }
  // lists that are not tables: POS cashiers
  await p.evaluate(() => { posSetup(); const c = posCfgOf(); c.cashiers = [{ id: 'c1', name: 'Zola', pin: 'x' }, { id: 'c2', name: 'Abel', manager: true, pin: 'x' }, { id: 'c3', name: 'Mary', pin: 'x' }]; dirty(); });
  await go('pos-setup');
  const cb = await p.evaluate(() => { const t = document.querySelector('[data-list="cashiers"]'); const card = t.closest('.card'); return { bar: !!card.querySelector('.sl-bar'), sort: !!card.querySelector('.sl-sort'), roles: [...card.querySelectorAll('.sl-filters select[data-fc] option')].map(o => o.textContent) }; });
  ok(cb.bar && cb.sort && cb.roles.join(',') === 'All,Cashier,Manager', 'cashiers: search, sort and a role filter');
  const cc = p.locator('[data-list="cashiers"]').locator('xpath=ancestor::div[contains(@class,"card")]');
  await cc.locator('.sl-sort').selectOption('0:1'); await p.waitForTimeout(100);
  ok((await p.evaluate(() => [...document.querySelectorAll('[data-list="cashiers"] tr')].map(r => r.dataset.sN).join(','))) === 'Abel,Mary,Zola', 'sorted by name');
  await cc.locator('.sl-fbtn').click(); await cc.locator('.sl-filters select[data-fc]').selectOption('Manager'); await p.waitForTimeout(100);
  ok((await p.evaluate(() => [...document.querySelectorAll('[data-list="cashiers"] tr:not(.sl-hide)')].map(r => r.dataset.sN).join(','))) === 'Abel', 'managers only');
  // phones: the bar wraps, nothing sticks out
  await p.setViewportSize({ width: 390, height: 800 }); await go('inv'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => [...document.querySelectorAll('.sl-bar, .sl-pager')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)), 'fits a phone');
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
