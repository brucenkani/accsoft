// BizManager Company Server (desk/app/server/core.js): API rules, merge conflicts, seats, licence, backups, static files.
const fs = require('fs'), path = require('path'), os = require('os');
const { createServer } = require('../app/server/core.js');
const sample = JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json', 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afssrv-')); const web = fs.mkdtempSync(path.join(os.tmpdir(), 'afsweb-'));
fs.writeFileSync(path.join(web, 'index.html'), '<!doctype html><title>BizManager</title><script>window.AFS_SELFHOST=true</script>');
let LIC = { ok: true, planName: 'Business', until: Math.floor(Date.now() / 1000) + 86400 * 200, daysLeft: 200, limits: { users: 3, companies: 2, employees: 25, tbClients: false } };
const srv = createServer({ dataDir: dir, version: '9.9.9', webDir: web, licence: () => LIC });
let B;
function client() { let cookie = '';
  const req = async (method, p, body, noCsrf) => { const h = { 'Content-Type': 'application/json' }; if (!noCsrf) h['X-AFS'] = '1'; if (cookie) h.Cookie = cookie;
    const r = await fetch(B + 'api/' + p, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) { const m = /afs_sess=([^;]*)/.exec(sc); if (m) cookie = m[1] ? 'afs_sess=' + m[1] : ''; }
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
  return { req }; }
const tokenOf = url => url.split('#reset/')[1] || url.split('#invite/')[1];
(async () => {
  const port = await srv.start(0, '127.0.0.1'); B = 'http://127.0.0.1:' + port + '/';
  const A = client(), Bk = client(), V = client(), E = client(), X = client();
  const pw = 'correct horse battery';
  let r = await (await fetch(B + 'api/health')).json(); ok(r.ok && r.selfhost && r.version === '9.9.9', 'health: a self-hosted server');
  let t = await (await fetch(B)).text(); ok(/AFS_SELFHOST/.test(t), 'the app itself is served from the server');
  ok((await fetch(B + '../../etc/passwd')).status === 404 && (await fetch(B + '%2e%2e/%2e%2e/etc/passwd')).status === 404, 'no files outside the app folder');
  r = await A.req('GET', 'me'); ok(r.j.user === null && r.j.selfhost.open === true, 'a new server is waiting for its administrator');
  ok(srv.createAdmin('Anna Admin', 'anna@office.test', 'short').error, 'administrator password rules');
  ok(srv.createAdmin('Anna Admin', 'anna@office.test', pw).ok, 'administrator created on the server computer');
  ok(srv.createAdmin('Other', 'o@office.test', pw).error, 'only one first administrator');
  r = await X.req('POST', 'auth/register', { name: 'Stranger', email: 'x@else.test', password: pw }); ok(r.s === 403 && /invitation/.test(r.j.error), 'no open sign-up: accounts come by invitation');
  r = await A.req('POST', 'auth/login', { email: 'anna@office.test', password: 'wrong password!' }); ok(r.s === 401, 'wrong password refused');
  r = await A.req('POST', 'auth/login', { email: 'ANNA@office.test', password: pw }); ok(r.s === 200 && r.j.user.admin, 'administrator signs in');
  r = await A.req('GET', 'me'); ok(r.j.plan.billing === false && r.j.plan.state === 'active' && r.j.selfhost.name, 'no billing on a company server');
  r = await A.req('POST', 'companies', { data: sample }); const cid = r.j.id; ok(r.s === 200 && cid, 'company created on the server');
  ok(fs.existsSync(path.join(dir, 'companies', cid + '.json')), 'company kept in the data folder');
  r = await A.req('POST', 'companies/' + cid + '/invite', { email: 'ben@office.test', role: 'bookkeeper' }); ok(r.s === 200 && /#invite\/[a-f0-9]{48}$/.test(r.j.url) && r.j.url.startsWith(B.slice(0, -1)) && r.j.emailed === false, 'invitation gives a link on this server (no email)');
  const tBen = tokenOf(r.j.url);
  r = await Bk.req('POST', 'auth/register', { name: 'Ben Books', email: 'ben@office.test', password: pw, invite: tBen }); ok(r.s === 200 && !r.j.user.admin, 'invited person creates an account');
  r = await Bk.req('POST', 'invites/' + tBen + '/accept', {}); ok(r.s === 200 && r.j.companyId === cid, 'Ben accepts');
  r = await Bk.req('GET', 'companies'); ok(r.j.companies.length === 1 && r.j.companies[0].role === 'bookkeeper', 'Ben sees the company as bookkeeper');
  r = await E.req('GET', 'companies/' + cid); ok(r.s === 401, 'signed out: no access');
  r = await A.req('POST', 'companies/' + cid + '/invite', { email: 'ben@office.test', role: 'viewer' }, true); ok(r.s === 403, 'request without the CSRF header refused');
  // simultaneous work: both save from version 1
  const a1 = (await A.req('GET', 'companies/' + cid)).j, b1 = (await Bk.req('GET', 'companies/' + cid)).j;
  const aData = JSON.parse(JSON.stringify(a1.data)); aData.books.customers.push({ id: 'CA', code: 'CA1', name: 'Anna customer' });
  r = await A.req('PUT', 'companies/' + cid, { data: aData, baseVersion: a1.version }); ok(r.s === 200 && r.j.version === 2, 'Anna saves (version 2)');
  const bData = JSON.parse(JSON.stringify(b1.data)); bData.books.suppliers.push({ id: 'SB', code: 'SB1', name: 'Ben supplier' });
  r = await Bk.req('PUT', 'companies/' + cid, { data: bData, baseVersion: b1.version }); ok(r.s === 409 && r.j.conflict && r.j.version === 2 && r.j.data.books.customers.some(c => c.id === 'CA') && r.j.updatedBy === 'Anna Admin', 'Ben saving the same moment gets the newer copy to combine with (409)');
  r = await Bk.req('GET', 'companies/' + cid + '/ping'); ok(r.j.version === 2 && r.j.active.some(u => u.name === 'Anna Admin') && r.j.licence.ok, 'ping: newer version, who else is working, licence');
  const bad = JSON.parse(JSON.stringify(r.j && (await Bk.req('GET', 'companies/' + cid)).j.data)); bad.company.name = 'Renamed by bookkeeper';
  r = await Bk.req('PUT', 'companies/' + cid, { data: bad, baseVersion: 2 }); ok(r.s === 403 && /Bookkeepers|company settings/.test(r.j.error), 'bookkeeper cannot change company settings');
  const au = JSON.parse(JSON.stringify((await Bk.req('GET', 'companies/' + cid)).j.data)); au.books.audit = [];
  if ((sample.books.audit || []).length) { r = await Bk.req('PUT', 'companies/' + cid, { data: au, baseVersion: 2 }); ok(r.s === 403 && /audit/.test(r.j.error), 'bookkeeper cannot rewrite the audit trail'); }
  r = await A.req('GET', 'companies/' + cid + '/activity'); ok(r.j.items.some(i => i.action === 'company.saved' && /customers updated/.test(i.detail)), 'activity log');
  r = await A.req('GET', 'companies/' + cid + '/versions'); ok(r.j.versions.length === 1 && r.j.versions[0].version === 1, 'earlier version kept');
  r = await A.req('POST', 'companies/' + cid + '/versions/restore', { version: 1 }); ok(r.s === 200 && r.j.version === 3, 'administrator restores version 1');
  r = await A.req('GET', 'companies/' + cid); ok(!r.j.data.books.customers.some(c => c.id === 'CA'), 'restored data');
  // seats: 3 users on this licence
  r = await A.req('POST', 'admin/server/users', { name: 'Vera Viewer', email: 'vera@office.test' }); ok(r.s === 200 && /#reset\//.test(r.j.url), 'administrator adds an account and gets a set-password link');
  r = await V.req('POST', 'auth/reset', { token: tokenOf(r.j.url), password: pw }); ok(r.s === 200 && r.j.user.email === 'vera@office.test', 'the person sets a password with the link');
  r = await A.req('POST', 'admin/server/users', { name: 'Fourth', email: 'four@office.test' }); ok(r.s === 402 && /3 users/.test(r.j.error), 'fourth account refused: 3 seats');
  r = await A.req('POST', 'companies/' + cid + '/invite', { email: 'new@office.test', role: 'viewer' }); ok(r.s === 402, 'inviting someone new when all seats are used is refused');
  r = await A.req('GET', 'admin/server'); ok(r.j.seats.used === 3 && r.j.seats.limit === 3 && r.j.users.length === 3, 'administrator sees the seats');
  const vid = r.j.users.find(u => u.email === 'vera@office.test').id;
  r = await Bk.req('GET', 'admin/server'); ok(r.s === 403, 'only administrators see the server page');
  r = await A.req('POST', 'admin/server/users/' + vid, { disabled: true }); ok(r.s === 200, 'administrator disables an account');
  r = await V.req('GET', 'me'); ok(r.j.user === null, 'the disabled person is signed out');
  r = await A.req('POST', 'admin/server/users/' + vid + '/reset', {}); ok(r.s === 400, 'no reset link for a disabled account');
  r = await A.req('POST', 'admin/server/users/' + vid, { disabled: false }); r = await A.req('POST', 'admin/server/users/' + vid + '/reset', {}); ok(r.s === 200 && /#reset\//.test(r.j.url), 'password reset link for a person who forgot it');
  // company limit: 2 on this licence
  r = await A.req('POST', 'companies', { data: sample }); ok(r.s === 200, 'second company');
  r = await A.req('POST', 'companies', { data: sample }); ok(r.s === 402 && /2 companies/.test(r.j.error), 'third company refused by the licence');
  // employees limit
  const g = (await A.req('GET', 'companies/' + cid)).j; LIC.limits.employees = (g.data.books.employees || []).length;
  const more = JSON.parse(JSON.stringify(g.data)); more.books.employees.push(Object.assign({}, more.books.employees[0], { id: 'E99', code: 'EMP99' }));
  r = await A.req('PUT', 'companies/' + cid, { data: more, baseVersion: g.version }); ok(r.s === 402 && /employees/.test(r.j.error), 'employee limit of the licence'); LIC.limits.employees = 25;
  // licence ends: view only
  LIC = Object.assign({}, LIC, { ok: false, reason: 'Your subscription has ended.' });
  r = await A.req('GET', 'companies/' + cid); ok(r.j.licence.ok === false && r.j.licence.reason === 'expired', 'expired server licence: companies are view only');
  r = await A.req('PUT', 'companies/' + cid, { data: g.data, baseVersion: g.version }); ok(r.s === 402, 'saving refused after the licence ends');
  LIC = Object.assign({}, LIC, { ok: true });
  r = await A.req('GET', 'billing'); ok(r.s === 404 && /desktop app/.test(r.j.error), 'no billing routes on the server');
  // backups
  r = await A.req('POST', 'admin/server/backup', {}); ok(r.ok !== false && r.j.name && fs.existsSync(path.join(dir, 'backups', r.j.name, 'companies', cid + '.json')), 'backup now copies every company');
  // restart keeps everything
  await srv.stop(); const srv2 = createServer({ dataDir: dir, version: '9.9.9', webDir: web, licence: () => LIC }); const p2 = await srv2.start(0, '127.0.0.1'); B = 'http://127.0.0.1:' + p2 + '/';
  r = await A.req('GET', 'companies'); ok(r.s === 200 && r.j.companies.length === 2, 'after a restart: still signed in, companies still there');
  const link = srv2.adminResetLink('http://server:8780'); ok(link && link.email === 'anna@office.test' && /#reset\//.test(link.url), 'administrator sign-in link from the server computer');
  // point of sale on the company server
  { LIC.limits.tills = 1; const g2 = (await A.req('GET', 'companies/' + cid)).j; const d2 = JSON.parse(JSON.stringify(g2.data)); d2.books.pos = { cfg: { registers: [{ id: 'R1', name: 'Till 1', prefix: 'T1', cashBank: 'B2', active: true }], cust: 'C1', tenders: {} }, shifts: [] };
    r = await A.req('PUT', 'companies/' + cid, { data: d2, baseVersion: g2.version }); ok(r.s === 200, 'POS: one till on a licence with one till'); const v3 = r.j.version;
    const d3 = JSON.parse(JSON.stringify(d2)); d3.books.pos.cfg.registers.push({ id: 'R2', name: 'Till 2', prefix: 'T2', cashBank: 'B2', active: true });
    r = await A.req('PUT', 'companies/' + cid, { data: d3, baseVersion: v3 }); ok(r.s === 402 && /till/.test(r.j.error), 'POS: a second till needs another till on the licence');
    const sl = { id: require('crypto').randomBytes(12).toString('hex'), no: 'T1-000001', reg: 'R1', shift: 'S1', at: '2026-09-29T10:00:00', date: '2026-09-29', kind: 'sale', lines: [{ desc: 'x', qty: 1, price: 10, tax: 'S' }], total: 10, tax: 1.3, tenders: [{ kind: 'cash', amount: 10 }], change: 0 };
    r = await A.req('POST', 'companies/' + cid + '/pos/sales', { sale: sl }); ok(r.s === 200, 'POS: till slip stored on the server');
    r = await A.req('POST', 'companies/' + cid + '/pos/sales', { sale: sl }); ok(r.j.already, 'POS: sent twice, stored once');
    r = await A.req('POST', 'companies/' + cid + '/pos/sales/' + sl.id + '/fiscal', { fiscal: { status: 'ok', rcptNo: 3 } }); r = await A.req('GET', 'companies/' + cid + '/pos/sales?shift=S1'); ok(r.j.sales.length === 1 && r.j.sales[0].fiscal.rcptNo === 3, 'POS: listed by shift, with its fiscal details');
    ok(fs.existsSync(path.join(dir, 'pos', cid, '2026-09.jsonl')), 'POS: slips kept in the data folder, one file per month');
    r = await Bk.req('POST', 'companies/' + cid + '/pos/sales', { sale: Object.assign({}, sl, { id: require('crypto').randomBytes(12).toString('hex'), no: 'T1-000002' }) }); ok(r.s === 200, 'POS: a bookkeeper can sell'); }
  // practice on the server
  r = await A.req('POST', 'firms', { name: 'Office Accounting' }); ok(r.s === 200, 'a practice on the server');
  await srv2.stop();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
