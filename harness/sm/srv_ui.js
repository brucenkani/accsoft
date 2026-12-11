// End to end: the AFSDraft Company Server (Node, as run by the desktop app) with two people in two browsers,
// plus e-invoicing through the server (mock ZRA).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
process.env.AFS_ZIMRA_URL = 'http://localhost:8790';
const { createServer } = require('/home/claude/desk/app/server/core.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
(async () => {
  const mock = spawn('node', ['/home/claude/books/test/mock_authorities.js', '8791', '8790'], { stdio: 'inherit' }); await sleep(2000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afssrvui-'));
  const LIC = { ok: true, planName: 'Business', until: Math.floor(Date.now() / 1000) + 86400 * 300, daysLeft: 300, limits: { users: 5, companies: 3, employees: 25, tbClients: false } };
  const srv = createServer({ dataDir: dir, version: '1.16.0', webDir: '/home/claude/desk/app/server/web', licence: () => LIC });
  await srv.start(8796, '127.0.0.1'); const U = 'http://127.0.0.1:8796/';
  const b = await chromium.launch(); const errs = [];
  const ctxA = await b.newContext({ viewport: { width: 1400, height: 900 } }), ctxB = await b.newContext({ viewport: { width: 1400, height: 900 } });
  const A = await ctxA.newPage(), Bp = await ctxB.newPage(); [A, Bp].forEach(p => { p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); });
  await A.goto(U); await A.waitForTimeout(1500);
  ok(/Sign in|Welcome back/.test(await A.textContent('#main')) && /no administrator yet/.test(await A.textContent('.auth-foot')), 'new server: sign-in page says the administrator is created on the server computer');
  ok(!(await A.$('a[href="#pricing"]')) && !(await A.$('a[href="#signup"].btn')), 'no pricing and no open sign-up');
  srv.createAdmin('Anna Admin', 'anna@office.test', 'correct horse battery');
  await A.reload(); await A.waitForTimeout(1200);
  await A.fill('input[name=email]', 'anna@office.test'); await A.fill('input[name=password]', 'correct horse battery'); await A.click('button[type=submit]'); await A.waitForTimeout(1500);
  ok(/My companies/.test(await A.textContent('#main')), 'administrator signed in: My companies');
  ok(!(await A.$('a[href="#billing"]')) && !(await A.$('.dl-btn')) && !!(await A.$('.topbar a[href="#server"]')), 'no billing or download links; a Server link for the administrator');
  await A.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await A.waitForTimeout(3000);
  ok(await A.evaluate(() => !!CO && CO.role === 'owner' && S.books.enabled), 'company created on the server and opened');
  // add Ben on the server page
  await A.evaluate(() => { location.hash = 'server'; }); await A.waitForTimeout(1500);
  ok(/1 of 5 user seats/.test(await A.textContent('#main')), 'server page: seats');
  await A.fill('#sv-n', 'Ben Books'); await A.fill('#sv-e', 'ben@office.test'); await A.click('#sv-add button[type=submit]'); await A.waitForTimeout(1200);
  const setUrl = await A.inputValue('#inv-url'); ok(/#reset\/[a-f0-9]{48}$/.test(setUrl), 'administrator gets Ben\'s set-password link');
  await A.click('[data-act="close-modal"]');
  await Bp.goto(setUrl); await Bp.waitForTimeout(1500); await Bp.fill('input[name=password]', 'ben books password'); await Bp.click('button[type=submit]'); await Bp.waitForTimeout(1800);
  console.log('BEN', (await Bp.textContent('#main')).slice(0,200), await Bp.evaluate(()=>location.hash+' '+VIEW+' '+(ME&&ME.email)));
  ok(/My companies/.test(await Bp.textContent('#main')), 'Ben chose his password and is signed in');
  // invite Ben to the company as bookkeeper
  await A.evaluate(() => { location.hash = 'companies'; }); await A.waitForTimeout(1200); await A.click('.cocard'); await A.waitForTimeout(2500);
  const r = await A.evaluate(async () => { const x = await api('POST', 'companies/' + CO.id + '/invite', { email: 'ben@office.test', role: 'accountant' }); inviteSent(x); return x; });
  await A.waitForTimeout(400); ok(/Send this link/.test(await A.textContent('.modal')) && r.url.startsWith('http://127.0.0.1:8796/#invite/'), 'invitation link to pass on (no email)');
  await A.click('[data-act="close-modal"]');
  await Bp.goto(r.url); await Bp.waitForTimeout(1500); await Bp.click('[data-act="inv-accept"]'); await Bp.waitForTimeout(3000);
  ok(await Bp.evaluate(() => !!CO && CO.role === 'accountant'), 'Ben accepted and opened the company');
  // both work at the same time
  await A.evaluate(() => { S.books.customers.push({ id: 'CA1', code: 'CA1', name: 'Anna Customer', terms: 30 }); dirty(); });
  await Bp.evaluate(() => { S.books.suppliers.push({ id: 'SB1', code: 'SB1', name: 'Ben Supplier', terms: 30 }); dirty(); });
  await sleep(4000); await A.evaluate(() => cloudPing()); await Bp.evaluate(() => cloudPing()); await sleep(2500); await A.evaluate(() => cloudPing()); await Bp.evaluate(() => cloudPing()); await sleep(2000);
  const both = async p => p.evaluate(() => S.books.customers.some(c => c.id === 'CA1') && S.books.suppliers.some(c => c.id === 'SB1'));
  ok(await both(A) && await both(Bp), 'changes made at the same time by both are combined on both screens');
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'companies', await A.evaluate(() => CO.id) + '.json'), 'utf8'));
  ok(saved.books.customers.some(c => c.id === 'CA1') && saved.books.suppliers.some(c => c.id === 'SB1'), 'the company file on the server has both changes');
  ok(await Bp.evaluate(() => !!document.querySelector('#presence .pav')), 'Ben sees that Anna is working on the company');
  // licence ends on the server computer
  LIC.ok = false; LIC.reason = 'Your yearly licence ended on its anniversary.';
  await A.evaluate(() => cloudPing()); await A.waitForTimeout(1500);
  ok(await A.evaluate(() => !licEditable()) && /View only/.test(await A.textContent('.lic-bar')), 'expired server licence: view only with an explanation');
  LIC.ok = true; await A.evaluate(() => cloudPing()); await A.waitForTimeout(1500); ok(await A.evaluate(() => licEditable()), 'renewed: editable again');
  // e-invoicing (ZRA Smart Invoice) through the company server
  await A.evaluate(async () => { await coCreate(bkNewCompanyState({ name: 'Kabwe Hardware Limited', regNo: '', country:'ZM', vatReg: true, vatNo: '220077788', currencyName:'Zambian Kwacha', symbol:'K', yeMonth: 12, yearEnd: '2026-12-31', start: '2026-01-01', mode: 'books' })); });
  await A.waitForTimeout(2500);
  await A.evaluate(() => { const B = S.books; B.customers.push({ id: 'C1', code: 'C001', name: 'Manica Builders', tin: '2000555444', vatNo: '220099911', address: '5 Main Street\nMutare', terms: 30 }); dirty(); go('fiscal'); });
  await A.waitForTimeout(800); await A.check('[data-fx="enabled"]'); await A.waitForTimeout(300); await A.selectOption('#fx-env', 'sandbox'); await A.waitForTimeout(300);
  const zra = await A.evaluate(async () => { try { return await api('POST', 'companies/' + CO.id + '/fiscal/zra/init', { cfg: { vsdcUrl: 'http://127.0.0.1:8791/zrasandboxvsdc', tpin: '1004445556', bhfId: '000' }, payload: { dvcSrlNo: 'VSDC-LAN' } }); } catch (e) { return { err: e.message }; } });
  ok(zra && zra.resultCd === '000', 'a ZRA VSDC on the office network is reachable through the server (' + JSON.stringify(zra).slice(0, 80) + ')');
  // sign-out, forgot page
  await Bp.evaluate(() => ACTS['sign-out']()); await Bp.waitForTimeout(1200); await Bp.evaluate(() => { location.hash = 'forgot'; }); await Bp.waitForTimeout(800);
  ok(/administrator/.test(await Bp.textContent('#main')), 'forgot password: ask the administrator');
  await A.screenshot({ path: '/tmp/claude-0/cl/srv-web.png' });
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close(); await srv.stop(); mock.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
