// Trial balance import without account numbers: every unmatched line becomes its own new account (no two share a number and get merged).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html#signup'); await p.waitForTimeout(1500);
  await p.fill('input[name=name]', 'Tb'); await p.fill('input[name=email]', 'tbn@x.test'); await p.fill('input[name=password]', 'funds pass 2026'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { WZ = { step: 3, name: 'No Numbers Ltd', regNo: '', country: 'ZM', etype: 'ltd', vatReg: false, vatNo: '', currencyName: 'Zambian Kwacha', symbol: 'K', yeMonth: 12, yearEnd: '2025-12-31', start: '2025-01-01', mode: 'tb' }; await ACTS['wz-create'](); }); await p.waitForTimeout(1200);
  // a file with descriptions only; four lines nothing in the chart resembles
  const file = '/tmp/claude-0/scratch/tb_noacc.csv';
  fs.writeFileSync(file, ['Description,2025',
    'Zorblax consulting fees,-5000', 'Quuxing levy charges,1200', 'Frobnication allowance,800', 'Wibble reserve,-2000', 'Bank,5000'].join('\n'));
  await p.evaluate(() => location.hash = 'tb'); await p.waitForTimeout(600);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-act=upload-tb]')]); await fc.setFiles(file); await p.waitForTimeout(1500);
  const nw = await p.evaluate(() => TBI.lines.filter(l => l.acc === '__new').map(l => [l.desc, l.nw.acc]));
  const codes = nw.map(x => x[1]);
  ok(nw.length >= 4 && new Set(codes).size === codes.length, 'each new account gets its own number: ' + JSON.stringify(nw));
  // give any line without a class one, then import
  const nc = await p.evaluate(() => TBI.lines.filter(l => l.acc === '__new' && !(l.nw && l.nw.cls)).map(l => l.key));
  for (const k of nc) { const cls = await p.evaluate(k => { const L = TBI.lines.find(x => x.key === k); const v = Object.values(L.vals).reduce((a, b) => a + b, 0); return S.classes.find(c => c.role === (v < 0 ? 'revenue' : 'opex')).code; }, k); await p.selectOption(`select[data-tbn=cls][data-k="${k}"]`, cls); await p.waitForTimeout(150); }
  // a second new line given the same number as another is blocked, not merged
  const blocked = await p.evaluate(() => { const ls = TBI.lines.filter(l => l.acc === '__new'); const keep = ls[1].nw.acc; ls[1].nw.acc = ls[0].nw.acc; const P = tbiPlan(); ls[1].nw.acc = keep; return { ready: P.ready, msg: P.blocking.join(' ') }; });
  ok(!blocked.ready && /given to 2 different accounts/.test(blocked.msg), 'two different new accounts with one number: import is blocked with a clear message (' + blocked.msg.slice(0, 120) + ')');
  const nw2 = await p.evaluate(() => TBI.lines.filter(l => l.acc === '__new').map(l => [l.desc, l.nw.acc]));
  ok(new Set(nw2.map(x => x[1])).size === nw2.length && nw2.filter(x => /^IS-M/.test(x[1])).length >= 2, 'after choosing classes the numbers are still all different: ' + JSON.stringify(nw2));
  ok(!(await p.locator('[data-act=tbi-go]').isDisabled()), 'ready to import');
  await p.click('[data-act=tbi-go]'); await p.waitForTimeout(600);
  if (await p.$('#imf-ack')) { await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1200); }   // imports are permanent: confirm
  const r = await p.evaluate(names => names.map(([d, c]) => { const a = accByNo(c); return [d, c, a && a.desc, S.tb[c] && S.tb[c].cy]; }), nw2);
  ok(r.every(x => x[2] === x[0] && x[3]), 'after import each line is its own account with its own amount: ' + JSON.stringify(r));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
