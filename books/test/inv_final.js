// Posted invoices and credit notes are final (no edit, void or delete; corrected with a credit note); reprints are marked COPY.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Fi'); await p.fill('input[name=email]', 'fi@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { WZ = { step: 3, name: 'Final Invoices Ltd', regNo: '', country: 'ZA', etype: 'pty', vatReg: true, vatNo: '4000000001', currencyName: 'Rand', symbol: 'R', yeMonth: 12, yearEnd: '2026-12-31', start: '2026-01-01', mode: 'books' }; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
  await p.evaluate(() => { S.books.customers.push({ id: 'C1', code: 'C1', name: 'Customer One', terms: 30 }); dirty(); });
  const newInv = async (st) => { await p.evaluate(() => { PREFILL = { cust: 'C1', date: '2026-04-01', lines: [{ item: '', desc: 'Consulting', acc: S.books.controls.sales, qty: 1, price: 1000, disc: 0, tax: 'S' }] }; FORM = null; location.hash = 'inv.new'; }); await p.waitForTimeout(800);
    await p.click(`[data-act="doc-save"][data-st="${st}"]`); await p.waitForTimeout(900); return p.evaluate(() => FORM.doc.id); };
  // a draft stays editable
  const dr = await newInv('draft');
  ok(await p.isVisible('[data-act="doc-save"][data-st="posted"]') && await p.isVisible('[data-act="doc-del"]') && !(await p.isDisabled('#df-ref')), 'a draft invoice can still be edited, posted or deleted');
  // a posted invoice is final
  const id = await newInv('posted');
  ok(await p.isDisabled('#df-ref') && await p.isDisabled('[data-dl="0.price"]') && !(await p.isVisible('[data-act="doc-save"]')), 'posted invoice: fields are read-only and there is no Save');
  ok(!(await p.isVisible('[data-act="doc-void"]')) && !(await p.isVisible('[data-act="doc-del"]')), 'posted invoice: no Void and no Delete');
  ok(/final \(correct it with a credit note\)/.test(await p.textContent('.dhead')), 'the invoice says it is final and is corrected with a credit note');
  const before = await p.evaluate(i => JSON.stringify(docBy('inv', i)), id);
  await p.evaluate(() => { FORM.doc.lines[0].price = 5; ACTS['doc-save']({ dataset: { st: 'posted' } }); FORM.doc.status = 'void'; ACTS['doc-void-go'](); }); await p.waitForTimeout(400);
  ok(await p.evaluate(i => { const d = docBy('inv', i); return d.status === 'posted' && d.lines[0].price === 1000; }, id), 'saving or voiding a posted invoice is refused, even when called directly');
  // printing: original first, then COPY
  await p.evaluate(i => { FORM = null; location.hash = 'inv.' + i; route(); }, id); await p.waitForTimeout(700);
  await p.click('[data-act="doc-pdf"]'); await p.waitForTimeout(800);
  const first = await p.evaluate(() => document.querySelector('.pv-page').innerHTML);
  ok(!/COPY/.test(first) && /Tax invoice/i.test(first), 'first PDF is the original (no COPY)');
  await p.click('[data-act="close-modal"]'); await p.waitForTimeout(300);
  await p.click('[data-act="doc-print"]').catch(() => {}); await p.waitForTimeout(800);
  const second = await p.evaluate(() => (document.querySelector('.pv-page') || {}).innerHTML || '');
  if (process.env.SHOTS) await p.screenshot({ path: '/tmp/claude-0/scratch/copy.png' });
  ok(/>COPY</.test(second) && /Original issued/.test(second), 'the reprint is marked COPY (heading and watermark) with the date of the original');
  await p.evaluate(() => { const m = document.querySelector('[data-act="close-modal"]'); if (m) m.click(); });
  ok(await p.evaluate(i => docBy('inv', i).printed === 2 && S.books.audit.some(a => a.act === 'print' && a.id === i) && S.books.audit.some(a => a.act === 'reprint' && a.id === i), id), 'prints are counted and logged (print, reprint)');
  ok(await p.evaluate(i => { const h = bkDocHTML('inv', docBy('inv', i)); return !/COPY/.test(h); }, dr), 'a draft prints as a draft, never as a copy');
  // the only correction: a credit note
  ok(await p.isVisible('[data-act="inv-credit"]'), 'posted invoice has a Credit note button');
  await p.click('[data-act="inv-credit"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(i => FORM.type === 'crn' && FORM.doc.orig === i && FORM.doc.cust === 'C1' && FORM.doc.lines[0].price === 1000, id), 'the credit note opens with the invoice lines, linked to the original invoice');
  await p.evaluate(() => { FORM.doc.date = '2026-04-05'; FORM.doc.lines[0].price = 200; FORM.doc.alloc = []; drawDocForm(); }); await p.click('[data-act="doc-save"][data-st="posted"]'); await p.waitForTimeout(900);
  const cid = await p.evaluate(() => FORM.doc.id);
  ok(await p.isDisabled('[data-dl="0.price"]') && !(await p.isVisible('[data-act="doc-void"]')), 'a posted credit note is final too');
  // applying the posted credit note to the invoice is still possible
  ok(!(await p.isDisabled(`[data-alloc="${id}"]`)) && await p.isVisible('[data-act="alloc-save"]'), 'a posted credit note can still be applied to invoices');
  await p.fill(`[data-alloc="${id}"]`, '230'); await p.click('[data-act="alloc-save"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(([c, i]) => { const d = docBy('crn', c); return d.alloc.length === 1 && d.alloc[0].doc === i && +d.alloc[0].amount === 230 && d.lines[0].price === 200; }, [cid, id]), 'applied 230 to the invoice; the credit note figures are unchanged');
  await p.fill(`[data-alloc="${id}"]`, '999'); await p.click('[data-act="alloc-save"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(c => +docBy('crn', c).alloc[0].amount === 230, cid), 'applying more than the credit note total is refused');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
