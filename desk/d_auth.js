// Desktop sign-in: set-up, sign-in online and offline, lock screen, people on this computer, forgotten passwords
// (code by email, recovery key offline, synced later), and nothing opening before sign-in. PHP test site on :8770.
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execSync } = require('child_process');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const SET = path.join(os.homedir(), '.config/BizManager/settings.json'); const KEEP = fs.readFileSync(SET, 'utf8');
const A = 'http://localhost:8770/api/'; const stamp = Date.now().toString(36);
const mails = () => fs.readFileSync('/tmp/claude-0/afs-mail.log', 'utf8').trim().split('\n').map(JSON.parse);
const stop = () => execSync("pkill -f 'php -S localhos[t]:8770' || true"); const start = () => { execSync("cd /home/claude/site/public_html && (AFS_CONFIG=/home/claude/server/test/config.php setsid nohup php -S localhost:8770 /home/claude/server/test/router.php > /tmp/claude-0/php8770.log 2>&1 < /dev/null &)"); execSync('sleep 1'); };
const api = async (m, p, b, t) => { const r = await fetch(A + p, { method: m, headers: Object.assign({ 'Content-Type': 'application/json', 'X-AFS': '1' }, t ? { Authorization: 'Bearer ' + t } : {}), body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json().catch(() => ({})) }; };
const S0 = JSON.parse(KEEP); delete S0.people; delete S0.authFails; delete S0.authLockMins; S0.cloudServer = 'http://localhost:8770'; delete S0.cloudToken; delete S0.cloudUser; delete S0.licence; fs.writeFileSync(SET, JSON.stringify(S0, null, 2));
const env = Object.assign({}, process.env, { AFS_NO_UPDATE_CHECK: '1' }); delete env.AFS_TEST_NOAUTH;
let app, w; const errs = [];
const launch = async () => { app = await pw._electron.launch({ executablePath: __dirname + '/elin/electron', args: ['--no-sandbox', __dirname + '/app'], env }); w = await app.firstWindow(); w.on('pageerror', e => errs.push(e.message)); await w.waitForTimeout(2200); };
const fill = async (sel, v) => { await w.fill('#da ' + sel, v); };
const go = async () => { await w.click('#da button[type=submit]'); await w.waitForTimeout(1800); };
const err = () => w.textContent('#da .ferr').catch(() => '');
const keyDone = async () => { const k = (await w.textContent('#da .da-key')).trim(); await w.check('#da [name=kept]'); await go(); return k; };
const signIn = async (login, pass) => { await fill('[name=login]', login); await fill('[name=password]', pass); await go(); };
const signOut = async () => { await w.evaluate(() => ACTS['da-out']()); await w.waitForTimeout(2500); };
(async () => {
  try {
    await launch();
    ok(!!(await w.$('#da')) && /Set up BizManager on this computer/.test(await w.textContent('#da')), 'first use: set up this computer (sign in, create an account, or no internet)');
    const blocked = await w.evaluate(() => window.desktop.listCompanies().then(() => 'opened', e => e.message));
    ok(/Sign in to BizManager first/.test(blocked), 'nothing on the computer opens before sign-in (checked in the app, not only on screen)');
    // create an account from the app: administrator of this computer, recovery key shown once
    const em = 'boss' + stamp + '@pc.test', P1 = 'first pass 2026!';
    await w.click('#da [data-da=register]'); await fill('[name=name]', 'Bongani Admin'); await fill('[name=email]', em); await fill('[name=password]', P1); await w.check('#da [name=terms]'); await go();
    await w.waitForSelector('#da .da-key', { timeout: 15000 }).catch(() => {});   // registering goes to the server: wait for the answer, not a fixed time
    ok(/Your recovery key/.test(await w.textContent('#da')), 'account created: the recovery key is shown once');
    const key1 = await keyDone(); ok(/^[A-Z0-9]{5}(-[A-Z0-9]{5}){4}$/.test(key1), 'recovery key: five groups (' + key1.slice(0, 5) + '-…)');
    ok(!(await w.$('#da')) && await w.evaluate(() => !!S && DA_ME && DA_ME.role === 'admin'), 'signed in: the companies open; administrator of this computer');
    ok(/Bongani/.test(await w.textContent('.co-mg[data-g="co"] .co-btn')) && /Bongani/.test(await w.textContent('.tb-strip')) && !!(await w.$('.co-mg .dd-col.acct [data-act="da-out"]')), 'the account menu shows who is signed in, with sign-out');
    require('child_process').execFileSync('php', ['-r', "$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec('UPDATE users SET email_verified_at=1');"]); await w.evaluate(() => ACTS['lic-check'] && ACTS['lic-check']({})); await w.waitForTimeout(2500); /* confirm the email, then ask for the licence again */
    let raw = fs.readFileSync(SET, 'utf8'); ok(!raw.includes(P1) && !raw.includes(key1.replace(/-/g, '')) && /"v":/.test(raw), 'settings keep no password and no key, only hashes');
    // lock screen
    await w.keyboard.press('Control+l'); await w.waitForTimeout(700);
    ok(/BizManager is locked/.test(await w.textContent('#da')), 'Ctrl+L locks the screen');
    ok(/Sign in to BizManager first/.test(await w.evaluate(() => window.desktop.listCompanies().then(() => 'opened', e => e.message))), 'locked: the companies are closed to the page too');
    ok(await w.evaluate(p => window.desktop.saveCompany(CO_PATH, JSON.stringify(S)).then(() => 'saved', e => e.message)) === 'saved', 'locked: saving still works, nothing is lost');
    await fill('[name=password]', 'wrong password x'); await go(); ok(/not right/.test(await err()), 'wrong password: stays locked');
    await fill('[name=password]', P1); await go(); ok(!(await w.$('#da')) && await w.evaluate(() => !!S), 'right password: back where it was');
    // people on this computer
    const em2 = 'clerk' + stamp + '@pc.test', P2 = 'clerk pass 2026!';
    ok((await api('POST', 'auth/register', { name: 'Chipo Clerk', email: em2, password: P2, kind: 'business' })).status === 200, '(a second BizManager account exists)');
    await w.evaluate(() => { location.hash = 'people-pc'; }); await w.waitForTimeout(1200);
    await w.check('#da-add [name=kind][value=online]'); await w.fill('#da-add [name=email]', em2); await w.fill('#da-add [name=name]', 'Chipo Clerk'); await w.click('#da-add button[type=submit]'); await w.waitForTimeout(1000);
    await w.check('#da-add [name=kind][value=local]'); await w.fill('#da-add [name=name]', 'Mary Local'); await w.fill('#da-add [name=password]', 'temporary pass 1'); await w.click('#da-add button[type=submit]'); await w.waitForTimeout(1000);
    const rows = await w.$$eval('#main table.list tbody tr', r => r.map(x => x.innerText));
    ok(rows.length === 3 && rows.some(r => /Chipo/.test(r) && /First sign-in needs internet/.test(r)) && rows.some(r => /Mary Local/.test(r) && /This computer only/.test(r)), 'administrator adds an BizManager account and a this-computer-only person');
    // someone not on the list cannot sign in, even with a valid account
    await signOut(); ok(/Sign in to BizManager/.test(await w.textContent('#da')), 'signed out: the sign-in screen');
    const em3 = 'stranger' + stamp + '@pc.test'; await api('POST', 'auth/register', { name: 'Stranger', email: em3, password: 'stranger pass 26', kind: 'business' });
    await signIn(em3, 'stranger pass 26'); ok(/not set up on this computer/.test(await err()), 'an BizManager account that was not added cannot sign in here');
    // a this-computer-only person: temporary password, then their own, then their recovery key
    await signIn('Mary Local', 'temporary pass 1'); ok(/Choose your own password/.test(await w.textContent('#da')), 'temporary password: must choose their own');
    await fill('[name=password]', 'mary own pass 26'); await fill('[name=password2]', 'mary own pass 26'); await go();
    const keyM = await keyDone(); ok(!!keyM && !(await w.$('#da')), 'then gets a recovery key, and is in');
    await w.evaluate(() => { location.hash = 'people-pc'; }); await w.waitForTimeout(900); ok(/Administrators only/.test(await w.textContent('#main')), 'a user is not an administrator: no people page');
    await signOut();
    // an BizManager account's first sign-in here, online; then offline
    await signIn(em2, P2); const key2 = await keyDone(); ok(!(await w.$('#da')) && await w.evaluate(() => DA_ME.email) === em2, 'BizManager account: first sign-in online, recovery key shown');
    await signOut(); stop(); await w.waitForTimeout(500);
    await signIn(em2, P2); ok(!(await w.$('#da')), 'no internet: signs in, checked on this computer');
    await signOut(); await signIn(em2, 'not the password'); ok(/not right/.test(await err()) && /offline/.test(await err()), 'no internet: a wrong password is refused');
    for (let i = 0; i < 5; i++) { await fill('[name=password]', 'wrong again ' + i); await go(); }
    ok(/Too many wrong tries/.test(await err()), 'repeated wrong passwords: a growing wait');
    await w.evaluate(() => {}); const S1 = JSON.parse(fs.readFileSync(SET, 'utf8')); S1.authFails = {}; fs.writeFileSync(SET, JSON.stringify(S1, null, 2));
    // forgot password, offline: the recovery key; synced to the account when online again
    await w.click('#da [data-da=forgot]'); await w.click('#da [data-da=recover]'); await fill('[name=login]', em2); await fill('[name=key]', key2.toLowerCase());
    await fill('[name=password]', 'offline new pass 1'); await fill('[name=password2]', 'offline new pass 1'); await go();
    ok(!(await w.$('#da')) && await w.evaluate(() => DA_ME.pending), 'no internet: recovery key accepted, new password works here (waiting to go online)');
    ok((await api('POST', 'auth/login', { email: em2, password: 'offline new pass 1' }).catch(() => ({ status: 0 }))).status === 0, '(the site is still down)');
    start(); await w.waitForTimeout(800); await signOut();
    await signIn(em2, 'offline new pass 1'); const key3 = await keyDone().catch(() => null);
    ok(!(await w.$('#da')), 'online again: signs in with the new password');
    ok((await api('POST', 'auth/login', { email: em2, password: 'offline new pass 1' })).status === 200 && (await api('POST', 'auth/login', { email: em2, password: P2 })).status === 401, 'the account itself now has the new password (the old one is gone)');
    ok((await api('POST', 'auth/recover', { email: em2, key: key2, password: 'another pass 2026' })).status === 400, 'a used recovery key does not work twice');
    // forgot password, online: a code by email
    await signOut(); await w.click('#da [data-da=forgot]'); await fill('[name=email]', em2); await go();
    const m = mails().filter(x => x.to === em2 && /reset code/.test(x.subject)).pop(); const code = m && (m.subject.match(/(\d{6})/) || [])[1];
    ok(!!code && /Enter the code/.test(await w.textContent('#da')), 'forgot password online: a 6-digit code by email');
    await fill('[name=code]', code === '111111' ? '222222' : '111111'); await fill('[name=password]', 'code new pass 2026'); await fill('[name=password2]', 'code new pass 2026'); await go();
    ok(/not right/.test(await err()), 'a wrong code is refused');
    await fill('[name=code]', code); await go(); await keyDone().catch(() => {});
    ok(!(await w.$('#da')) && (await api('POST', 'auth/login', { email: em2, password: 'code new pass 2026' })).status === 200, 'right code: new password, signed in');
    // a password changed on the website: this computer asks for the new one
    const t = (await api('POST', 'auth/login', { email: em2, password: 'code new pass 2026', client: 'desktop' })).json.token;
    ok((await api('POST', 'account/password', { current: 'code new pass 2026', password: 'web changed pass 26' }, t)).status === 200, '(password changed on the website)');
    await w.evaluate(() => window.desktop.auth.recheck()); await w.waitForTimeout(1200);
    ok(/changed/.test(await w.textContent('#da')), 'the app notices, locks, and asks for the current password');
    await fill('[name=password]', 'code new pass 2026'); await go(); ok(/not right/.test(await err()), 'the old password no longer opens it');
    await fill('[name=password]', 'web changed pass 26'); await go(); await keyDone().catch(() => {}); ok(!(await w.$('#da')), 'the new one does');
    // the administrator cannot remove the last administrator; the page shows the list tools
    await signOut(); await signIn(em, P1);
    ok(await w.evaluate(() => window.desktop.auth.remove({ id: 'x' }).then(r => r.error)) === 'Not found.', 'remove: unknown person refused');
    ok(/at least one administrator/.test(await w.evaluate(async () => { const r = await window.desktop.auth.people(); const me = r.people.find(p => p.me); return (await window.desktop.auth.role({ id: me.id, role: 'user' })).error; })), 'the only administrator cannot stop being one');
    // restart: the sign-in screen again, remembering who signed in last
    await w.evaluate(() => saveNow()); await app.close(); await launch();
    ok(/Sign in to BizManager/.test(await w.textContent('#da')) && (await w.inputValue('#da [name=login]')) === em, 'next start: sign in again (last email filled in)');
    await fill('[name=password]', P1); await go(); ok(!(await w.$('#da')) && await w.evaluate(() => !!S), 'and in');
    await w.screenshot({ path: '/tmp/claude-0/bill/da-in.png' });
  } catch (e) { console.error(e); fails++; }
  finally { try { await app.close(); } catch (e) {} fs.writeFileSync(SET, KEEP); start(); }
  console.log(errs.length ? 'PAGE ERRORS ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
