// Importing historical transactions as journals (29 Dec 2026). Serve the built demos (python3 -m http.server 8812 in the folder store/build_tools.web wrote to), then:
//   DEMO=http://localhost:8812/demo/erp/index.html node store/test/histimp_ui.js
const fs = require('fs');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const D = '/tmp/claude-0/hx'; fs.mkdirSync(D, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.DEMO || 'http://localhost:8812/demo/erp/index.html'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const B = S.books; B.customers = []; B.suppliers = []; Object.keys(B.docs).forEach(k => { B.docs[k] = []; }); B.lockDate = ''; B.startDate = '2026-03-01'; S.isSample = false; dirty(); location.hash = '#jnl'; });
  await p.waitForTimeout(900);
  ok(await p.locator('[data-act=hx-start]').count() === 1 && await p.locator('[data-act=hx-tpl]').count() === 1 && await p.locator('[data-act=hx-sample]').count() === 1, 'Journals has Import transactions, Template and Sample file');
  const A = await p.evaluate(() => { const C = BKS().controls; const inc = S.accounts.find(a => /sales|revenue|income/i.test(a.desc) && a.acc !== C.debtors); const exp = S.accounts.find(a => /^IS-03/.test(a.acc)); return { d: C.debtors, inc: inc.acc, exp: exp.acc, acc: S.accounts.find(a => a.acc !== inc.acc && a.acc !== exp.acc && a.acc !== C.debtors && a.acc !== C.creditors).acc }; });
  const rows = ['Date,Reference,Account,Account name,Description,Debit,Credit,Customer or supplier code,Customer or supplier name',
    `2026-03-31,JNL0001,${A.exp},,March accrual,1200.00,,,`, `2026-03-31,JNL0001,${A.acc},,March accrual,,1200.00,,`,
    `2026-04-05,IN000123,${A.d},,Invoice IN000123,5750.00,,ABC001,ABC Traders`, `2026-04-05,IN000123,${A.inc},,Invoice IN000123,,5750.00,,`,
    `2026-04-06,BAD1,${A.exp},,Does not balance,100.00,,,`, `2026-04-06,BAD1,${A.acc},,Does not balance,,90.00,,`,
    `2025-01-01,OLD1,${A.exp},,Before the books start,50.00,,,`, `2025-01-01,OLD1,${A.acc},,Before the books start,,50.00,,`];
  fs.writeFileSync(D + '/h.csv', rows.join('\n') + '\n');
  const load = async () => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=hx-start]')]); await fc.setFiles(D + '/h.csv'); await p.waitForTimeout(1200); return await p.textContent('#modal').catch(() => ''); };
  let t = await load();
  ok(/2\s*(journals|entries)/i.test(t) || /2 journal/i.test(t), 'preview counts 2 journals to import (' + t.slice(0, 160).replace(/\s+/g, ' ') + ')');
  ok(/balance/i.test(t) && /(before|start)/i.test(t), 'the unbalanced entry and the entry before the start date are listed as left out');
  await p.click('[data-act=hx-go]'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { const J = docsOf('jnl'); const c = BKS().customers; return { n: J.length, hist: J.every(j => j.hist), cust: c.map(x => x.name + '|' + x.code), party: J.some(j => (j.lines || []).some(l => /^c:/.test(l.party || ''))) }; });
  ok(r.n === 2 && r.hist, '2 journals posted and marked as history (' + JSON.stringify(r) + ')');
  ok(r.cust.some(x => /ABC/.test(x)) && r.party, 'the customer is created and the debtors line carries it');
  t = await load();
  ok(/already|imported|0 journal|nothing/i.test(t), 'importing the same file again finds nothing new (' + t.slice(0, 120).replace(/\s+/g, ' ') + ')');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? 'histimp_ui: ' + fails + ' failed' : 'histimp_ui: all passed'); process.exit(fails ? 1 : 0);
})();
