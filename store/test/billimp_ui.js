// Importing supplier invoices into Batch supplier bills (24 Dec 2026): matching, suspense supplier and account, multi-line invoices,
// VAT checks, creating suppliers from the grid, posting, learning, moving suspense invoices, and duplicates on a second import.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const CSV = '/tmp/claude-0/bimp-test.csv';
fs.writeFileSync(CSV, ['Supplier code,Supplier name,Supplier VAT number,Invoice number,Invoice date,Due date,Description,Account,VAT code,Amount excl VAT,VAT amount,Amount incl VAT',
  'TEL001,Telkom SA SOC Ltd,4010101010,INV-883201,2027-01-05,2027-02-05,Fibre line January,IS-0375,S,869.57,130.43,1000.00',
  ',Office Mart Ltd,4123456789,OM-5521,2027-01-06,,Printer paper,Stationery,S,434.78,65.22,500.00',
  ',Office Mart Ltd,4123456789,OM-5521,2027-01-06,,Delivery,Stationery,S,86.96,13.04,100.00',
  ',New Supplier Plumbing,,PL-0042,2027-01-07,,Geyser repair,7100/000 Repairs,N,2300.00,0.00,2300.00',
  ',Cheap Hardware,12345,HW-9,2027-01-08,,Bolts,Repairs,S,100.00,20.00,115.00'].join('\n') + '\n');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.DEMO || 'http://localhost:8801/demo/erp/index.html'); await p.waitForTimeout(2500);
  // AccSoft's demos cannot add a company, so the demo company is emptied and set up as a VAT vendor
  await p.evaluate(() => { const B = S.books; B.customers = []; B.suppliers = []; B.items = []; Object.keys(B.docs).forEach(k => { B.docs[k] = []; }); B.lockDate = ''; B.startDate = '2026-03-01'; B.vatRegistered = true; S.isSample = false; B.impMap = undefined; dirty(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const B = S.books; const s = mNew('suppliers'); Object.assign(s, { code: 'TEL001', name: 'Telkom', vatNo: '4010101010' }); B.suppliers.push(s); B.vatNo = '4999999999'; dirty(); location.hash = '#batchbill'; }); await p.waitForTimeout(900);
  ok(await p.locator('[data-act=bimp-start]').count() === 1 && await p.locator('[data-act=bimp-sample]').count() === 1, 'Batch supplier bills has Import, Template and Sample file');
  const imp = async () => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=bimp-start]')]); await fc.setFiles(CSV); await p.waitForTimeout(900); };
  await imp();
  const mt = await p.textContent('#modal');
  ok(/4\s*invoices/.test(mt) && /5 lines/.test(mt), 'the preview counts 4 invoices in 5 lines');
  ok(/Suspense supplier \(9999\)/.test(mt) && /accounts not found/.test(mt), 'the preview says which lines go to the Suspense supplier and account');
  await p.click('[data-act=bimp-go]'); await p.waitForTimeout(900);
  let r = await p.evaluate(() => { const st = BT.bill; const sp = S.books.suppliers.find(x => x.suspense); return { n: st.rows.length, sp: sp && sp.code, tel: st.rows[0].supp === S.books.suppliers.find(x => x.code === 'TEL001').id, onS: st.rows.filter(x => sp && x.supp === sp.id).length, acc: st.rows.map(x => x.acc), warn: st.rows.map(x => (x.warn || []).join('|')), tax: st.rows.map(x => x.tax) }; });
  ok(r.n === 5 && r.sp === '9999' && r.tel && r.onS === 4, 'Telkom matched by code; the 4 lines from unknown suppliers sit on Suspense supplier 9999 (' + JSON.stringify([r.n, r.sp, r.onS]) + ')');
  ok(r.acc[0] === 'IS-0375' && r.acc[3] === S_susp(r), 'account matched by code; "7100/000 Repairs" not found goes to Suspense (' + r.acc.join(',') + ')');
  // AccSoft is country-neutral (the tax country is always 'Other'), so the South African VAT-number and R5,000 checks do not apply here
  ok(/VAT on the file/.test(r.warn[4]) && !/does not look valid|s20|R5,000/.test(r.warn.join(' ')) && !r.warn[0], 'the wrong VAT amount is flagged on the Cheap Hardware line only, and no country-specific rule shows');
  ok(r.tax[3] === 'N' && r.tax[0] === 'S', 'VAT codes read from the file');
  ok(/From file: Office Mart/.test(await p.textContent('#bt-grid')), 'the grid shows the name from the file under the supplier');
  await p.click('#bt-grid [data-act=bimp-mksup][data-i="1"]'); await p.waitForTimeout(700);
  r = await p.evaluate(() => { const st = BT.bill; const om = S.books.suppliers.find(x => x.name === 'Office Mart Ltd'); return { om: !!om, vat: om && om.vatNo, both: st.rows[1].supp === om.id && st.rows[2].supp === om.id }; });
  ok(r.om && r.vat === '4123456789' && r.both, 'Create supplier makes Office Mart with its VAT number and sets both of its lines');
  // fix the Repairs account on the plumbing line, leave Cheap Hardware and Plumbing on suspense, then post
  await p.evaluate(() => { const st = BT.bill; const a = S.accounts.find(x => /repair/i.test(x.desc)) || S.accounts.find(x => /^IS-03/.test(x.acc)); st.rows[3].acc = a.acc; window.__rep = a.acc; rerender(); });
  await p.click('[data-act=bt-review][data-k=bill]'); await p.waitForTimeout(700);
  const rv = await p.textContent('#modal'); ok(/4<\/b>|4 supplier bills/.test(await p.innerHTML('#modal')) && /5 lines/.test(rv), 'the review says 4 supplier bills (5 lines)');
  await p.click('[data-act=bt-go]'); await p.waitForTimeout(900);
  r = await p.evaluate(() => { const ds = docsOf('sinv'); const om = ds.find(d => d.ref === 'OM-5521'); return { n: ds.length, lines: om && om.lines.length, gross: om && bkDocTotals(S.books, om).gross, map: Object.keys(S.books.impMap.s), amap: S.books.impMap.a }; });
  ok(r.n === 4 && r.lines === 2 && Math.abs(r.gross - 600) < 0.01, 'posted 4 invoices; Office Mart is one invoice of 2 lines for R600');
  ok(r.map.includes('officemart') && r.map.includes('telkomsa'), 'the supplier names from the file are remembered for the next import');
  ok(Object.values(r.amap).length >= 1, 'the account chosen for "7100/000 Repairs" is remembered');
  ok(await p.locator('#bimp-susp').count() === 1 && /New Supplier Plumbing/.test(await p.textContent('#bimp-susp')), 'the posted invoices on the Suspense supplier are listed with the name from the file');
  await p.click('#bimp-susp [data-act=bimp-move] >> nth=0'); await p.waitForTimeout(600);
  const firstName = await p.evaluate(() => (document.querySelector('#modal').textContent.match(/from (.+?) on the file/) || [])[1]);
  await p.selectOption('#mv-s', '__new'); await p.click('[data-act=bimp-move-go]'); await p.waitForTimeout(800);
  r = await p.evaluate(nm => { const L = L_(); const s = S.books.suppliers.find(x => x.name === nm); const sp = S.books.suppliers.find(x => x.suspense); const items = bkOpenItems(S, L, 's');
    return { s: !!s, owe: r2(items.filter(i => s && i.contact === s.id).reduce((t, i) => t + i.open, 0)), spOpen: r2(items.filter(i => i.contact === sp.id).reduce((t, i) => t + i.open, 0)), ret: docsOf('sret').length }; }, firstName);
  ok(r.s && r.owe > 0 && r.ret === 1, 'Move posts a return on Suspense and the invoice on the new supplier (' + JSON.stringify(r) + ')');
  // second import of the same file: Telkom's invoice is already recorded, and Office Mart is now matched
  await imp(); await p.click('[data-act=bimp-go]'); await p.waitForTimeout(800);
  r = await p.evaluate(() => { const st = BT.bill; const om = S.books.suppliers.find(x => x.name === 'Office Mart Ltd'); return { om: st.rows.filter(x => x.supp === om.id).length, paste: st.rows.filter(x => x.paste).length }; });
  ok(r.om === 2, 'Office Mart is matched straight away on the next import');
  await p.click('[data-act=bt-review][data-k=bill]'); await p.waitForTimeout(700);
  ok(/already recorded/.test(await p.textContent('#main')) && docsOf_n(await p.evaluate(() => docsOf('sinv').length)) === 5, 'posting again is refused: the invoices are already recorded');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? 'billimp_ui: ' + fails + ' failed' : 'billimp_ui: all passed'); process.exit(fails ? 1 : 0);
})();
function S_susp() { return 'BS-9999'; }
function docsOf_n(n) { return n; }
