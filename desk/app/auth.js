// BizManager desktop – sign-in for the people who use this computer.
//
// Everyone signs in when BizManager opens. There are two kinds of people:
//  - online: an BizManager account (email). The first sign-in on a computer needs the internet, so bizmanager.co.za confirms
//    who it is; after that BizManager can also check the password on the computer, so work goes on without internet.
//    Each time the internet is there the password is checked with bizmanager.co.za again, so a password changed or reset
//    elsewhere takes over here too. Forgotten password: a 6-digit code by email (internet), or the person's recovery
//    key (works without internet; the new password goes to the account the next time the computer is online).
//  - local: a person who exists only on this computer (for computers that never go online). Forgotten password: their
//    recovery key, or an administrator of this computer sets a temporary one.
// One account: the computer's licence is its administrator's BizManager account, so the person who owns the plan signs in
// here with the same email and password as on bizmanager.co.za, and their name comes from bizmanager.co.za. Signing in online as
// that person also renews the licence's sign-in. Computers set up before this (a licence on one account, an administrator
// who is someone else or exists only here) are linked once: the administrator signs in as that account, adds its owner as
// an administrator, or moves the licence to their own account. Extra staff can still exist only on this computer.
// Passwords are never stored: only a scrypt hash, and the account's sign-in token encrypted with Windows' own
// protection (DPAPI via safeStorage). Repeated wrong passwords make the next try wait longer and longer.
// The companies, files and reports on this computer only open for a signed-in, unlocked person: the checks run in
// this process, not only on the screen.
const crypto = require('crypto');
const { ipcMain, safeStorage, powerMonitor } = require('electron');

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const RK_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const now = () => Math.floor(Date.now() / 1000);

module.exports = function ({ app, settings, saveSettings, cloudFetch, cleanServer, defaultServer, getWin, licence, setLicenceToken, hasLicenceToken, getLicenceToken, deviceId, testMode }) {
  let CUR = null;            // id of the person signed in
  let LOCKED = false;
  const people = () => settings().people || [];
  const save = list => { const s = settings(); s.people = list; saveSettings(s); };
  const server = () => { const s = settings(); try { return cleanServer(s.cloudServer || defaultServer); } catch (e) { return defaultServer; } };

  const hashPw = (pw, salt) => crypto.scryptSync(String(pw), Buffer.from(salt, 'base64'), 32, SCRYPT).toString('base64');
  const verifier = pw => { const salt = crypto.randomBytes(16).toString('base64'); return { s: salt, h: hashPw(pw, salt) }; };
  const checkPw = (p, pw) => { if (!p || !p.v) return false; try { return crypto.timingSafeEqual(Buffer.from(hashPw(pw, p.v.s), 'base64'), Buffer.from(p.v.h, 'base64')); } catch (e) { return false; } };
  const rkNorm = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const rkHash = k => crypto.createHash('sha256').update('rk:' + rkNorm(k)).digest('base64');
  const newKey = () => { let k = ''; const b = crypto.randomBytes(25); for (let i = 0; i < 25; i++) k += RK_ABC[b[i] % RK_ABC.length]; return k.match(/.{5}/g).join('-'); };
  const enc = str => { const e = safeStorage.isEncryptionAvailable(); return { d: (e ? safeStorage.encryptString(str) : Buffer.from(str, 'utf8')).toString('base64'), e }; };
  const dec = o => { if (!o || !o.d) return null; try { const b = Buffer.from(o.d, 'base64'); return o.e ? safeStorage.decryptString(b) : b.toString('utf8'); } catch (e) { return null; } };
  const pwProblem = pw => { pw = String(pw || ''); if (pw.length < 10) return 'Use at least 10 characters for the password.'; if (pw.length > 200) return 'That password is too long.'; if (/^(.)\1+$/.test(pw) || ['password123', '1234567890', 'qwertyuiop', 'bizmanager123'].includes(pw.toLowerCase())) return 'Choose a less predictable password.'; return null; };
  const pub = p => p && { id: p.id, kind: p.kind, email: p.email || null, name: p.name, role: p.role, lastIn: p.lastIn || null, needOnline: !!p.needOnline, mustChange: !!p.mustChange, hasKey: !!p.rk, pending: !!p.pend, me: p.id === CUR };
  const find = login => { const l = String(login || '').trim().toLowerCase(); return people().find(p => (p.email && p.email.toLowerCase() === l) || (p.kind === 'local' && p.name.toLowerCase() === l)); };
  const me = () => people().find(p => p.id === CUR) || null;
  const update = (id, fn) => { const list = people(); const p = list.find(x => x.id === id); if (p) { fn(p); save(list); } return p; };
  const admins = () => people().filter(p => p.role === 'admin');
  const isAdmin = () => { const p = me(); return !!(p && p.role === 'admin'); };
  const fail = error => ({ ok: false, error });

  // wrong passwords: 5 free tries, then 30 s, 60 s, 2 min … up to 15 min between tries (kept in the settings, so restarting does not help)
  function throttle(key) { const s = settings(); const f = (s.authFails || {})[key]; if (f && f.until && f.until > now()) { const w = f.until - now(); return 'Too many wrong tries. Try again in ' + (w < 90 ? w + ' seconds' : Math.ceil(w / 60) + ' minutes') + '.'; } return null; }
  function wrong(key) { const s = settings(); s.authFails = s.authFails || {}; const f = s.authFails[key] || { n: 0 }; f.n++; if (f.n >= 5) f.until = now() + Math.min(900, 30 * Math.pow(2, f.n - 5)); s.authFails[key] = f; saveSettings(s); }
  function right(key) { const s = settings(); if (s.authFails && s.authFails[key]) { delete s.authFails[key]; saveSettings(s); } }
  const tkey = login => 'k:' + String(login || '').trim().toLowerCase();

  function begin(p, extra) { CUR = p.id; LOCKED = false; update(p.id, x => { x.lastIn = now(); }); return Object.assign({ ok: true, me: pub(me()) }, extra || {}); }
  // an online sign-in (password checked by bizmanager.co.za): keep what is needed to check it here next time
  function remember(p, pw, token, user) { return update(p.id, x => { x.v = verifier(pw); x.tok = token ? enc(token) : x.tok; x.email = user && user.email || x.email; x.name = user && user.name || x.name; x.needOnline = false; delete x.needCheck; x.checked = now(); }); }
  async function onlineKey(p, pw, token) {   // a recovery key for a person who has none yet (shown once)
    if (p.rk || !token) return null;
    const r = await cloudFetch(server(), 'POST', 'auth/recovery-key', { password: pw }, token);
    if (r.status === 200 && r.json.key) { update(p.id, x => { x.rk = rkHash(r.json.key); }); return r.json.key; }
    return null;
  }
  async function syncPending(p) {   // a password reset with the recovery key while offline: now tell bizmanager.co.za
    const d = dec(p.pend); if (!d) return null; let o; try { o = JSON.parse(d); } catch (e) { return null; }
    const r = await cloudFetch(server(), 'POST', 'auth/recover', { email: p.email, key: o.key, password: o.password, client: 'desktop' });
    if (r.status === 200 && r.json.token) { update(p.id, x => { delete x.pend; x.tok = enc(r.json.token); x.rk = rkHash(r.json.key); x.checked = now(); }); return { key: r.json.key }; }
    if (r.status >= 400 && r.status < 500) update(p.id, x => { delete x.pend; });   // the key was not accepted online: the account keeps its own password
    return null;
  }
  function newPerson(o) { return Object.assign({ id: crypto.randomBytes(8).toString('hex'), created: now() }, o); }
  async function linkLicence(token, user) { if (!hasLicenceToken() && token) { setLicenceToken(token, user); try { await licence.refresh(); } catch (e) {} } }

  /* ---------- one account: the licence is the administrator's bizmanager.co.za account ---------- */
  const lstat = () => { try { return licence.status() || {}; } catch (e) { return {}; } };
  /* the account that holds this computer's licence (from the signed licence, or the account signed in for it) */
  const licEmail = () => { const st = lstat(); const s = settings(); return String(st.email || (s.cloudUser && s.cloudUser.email) || '').trim().toLowerCase() || null; };
  const ownerOf = L => L ? people().find(x => x.kind === 'online' && String(x.email || '').toLowerCase() === L) || null : null;
  function linkInfo() {
    const p = me(); const st = lstat(); const L = licEmail(); const owner = ownerOf(L); const s = settings();
    const later = ((s.linkLater || {})[p ? p.id : ''] || 0) > now();
    let need = null;
    if (p && p.role === 'admin') { if (!L) need = 'none'; else if (!owner && !st.offline) need = 'mismatch'; }
    return { licEmail: L, licName: st.name || (s.cloudUser && s.cloudUser.name) || null, owner: owner ? pub(owner) : null, mine: !!(owner && p && owner.id === p.id), need, later, offline: !!st.offline, meOnline: !!(p && p.kind === 'online') };
  }
  /* the licence moves to another account: the old account lets this computer go (its companies stop counting there) */
  async function moveLicence(token, user) {
    const old = getLicenceToken ? getLicenceToken() : null; const oldEmail = licEmail();
    setLicenceToken(token, user);
    if (old && old !== token && oldEmail && oldEmail !== String(user.email || '').toLowerCase()) {
      try { await cloudFetch(server(), 'POST', 'licence/leave', { deviceId: deviceId ? deviceId() : '' }, old); } catch (e) {}
      cloudFetch(server(), 'POST', 'auth/logout', {}, old).catch(() => {});
    }
    try { return await licence.refresh(); } catch (e) { return null; }
  }
  /* the signed-in administrator becomes the account they sign in with (a person only on this computer gets the account;
     the password from now on is the bizmanager.co.za one) */
  async function becomeAccount(r, password) {
    const p = me(); const user = r.json.user; const em = String(user.email || '').toLowerCase();
    const other = people().find(x => x.id !== (p && p.id) && String(x.email || '').toLowerCase() === em);
    if (other) return fail('Someone set up on this computer already uses ' + user.email + ' (' + other.name + '). Sign out, and sign in as them instead.');
    if (p) update(p.id, x => { x.kind = 'online'; x.email = user.email; x.name = user.name || x.name; delete x.rk; delete x.mustChange; delete x.pend; delete x.needOnline; });
    if (p) remember(people().find(x => x.id === p.id), password, r.json.token, user);
    const lic = await moveLicence(r.json.token, user);
    const key = p ? await onlineKey(people().find(x => x.id === p.id), password, r.json.token) : null;
    clearLater();
    return { ok: true, me: pub(me()), licence: lic, key: key || undefined };
  }
  function clearLater() { const s = settings(); if (s.linkLater) { delete s.linkLater[CUR]; saveSettings(s); } }
  async function link(o) {
    o = o || {};
    if (!testMode && !(CUR && !LOCKED)) return fail('Sign in first.');
    if (!testMode && !isAdmin()) return fail('Only an administrator of this computer can choose the account that holds its licence.');
    const mode = String(o.mode || 'me');
    if (mode === 'later') { const s = settings(); s.linkLater = s.linkLater || {}; s.linkLater[CUR] = now() + 7 * 86400; saveSettings(s); return { ok: true }; }
    if (mode === 'add') {   // the licence's account is someone else: add them as an administrator of this computer
      const L = licEmail(); if (!L) return fail('This computer has no licence account yet.'); if (ownerOf(L)) return { ok: true };
      const list = people().filter(x => String(x.email || '').toLowerCase() !== L);
      const nm = String(lstat().name || (settings().cloudUser && settings().cloudUser.name) || L).slice(0, 80);
      save(list.concat([newPerson({ kind: 'online', email: L, name: nm, role: 'admin', needOnline: true, addedBy: CUR })])); clearLater(); return { ok: true };
    }
    if (mode === 'mine') {   // move the licence to the signed-in administrator's own account
      const p = me(); if (!p || p.kind !== 'online') return fail('Your sign-in on this computer is not an BizManager account yet. Sign in with your bizmanager.co.za account instead.');
      const t = dec(p.tok); if (!t) return fail('Sign in again with the internet on first, so bizmanager.co.za can confirm your account.');
      const r = await cloudFetch(server(), 'GET', 'me', undefined, t);
      if (r.status === 0) return fail(r.json.error); if (r.status !== 200 || !r.json.user) return fail('Your sign-in has ended. Sign out and sign in again, then try again.');
      const lic = await moveLicence(t, { email: r.json.user.email, name: r.json.user.name }); clearLater(); return { ok: true, licence: lic };
    }
    let r;
    if (mode === 'register') {
      if (!o.terms) return fail('Please read and accept the Terms and Conditions and the Privacy Policy.');
      r = await cloudFetch(server(), 'POST', 'auth/register', { name: o.name, email: o.email, password: o.password, kind: o.kind === 'accountant' ? 'accountant' : 'business', firmName: o.firmName, client: 'desktop', terms: true });
      if (r.status === 0) return fail(r.json.error);
      if (r.status !== 200 || !r.json.token) return fail((r.json && r.json.error) || 'The account could not be created.');
    } else {
      if (!o.email || !o.password) return fail('Enter the email and password you use on bizmanager.co.za.');
      r = await cloudFetch(server(), 'POST', 'auth/login', { email: o.email, password: o.password, client: 'desktop' });
      if (r.status === 0) return fail(r.json.error);
      if (r.status === 401) return { ok: false, status: 401, error: 'That email and password do not match an BizManager online account. Use the email and password you use on bizmanager.co.za — not a password set up only for this computer.' };
      if (r.status !== 200 || !r.json.token) return fail((r.json && r.json.error) || 'Sign-in failed.');
    }
    return becomeAccount(r, o.password);
  }
  /* bizmanager.co.za holds the name and email: picked up at each licence check and sign-in */
  function syncAccount(u) {
    if (!u || !u.email) return; const em = String(u.email).toLowerCase(); const old = String(u.old || '').toLowerCase();
    const list = people(); let ch = false;
    list.forEach(x => { if (x.kind !== 'online') return; const xe = String(x.email || '').toLowerCase();
      if (xe === em || (old && xe === old && !list.some(y => String(y.email || '').toLowerCase() === em))) { if (u.name && x.name !== u.name) { x.name = u.name; ch = true; } if (x.email !== u.email) { x.email = u.email; ch = true; } } });
    if (ch) save(list);
  }

  /* first use of BizManager on this computer: whoever sets it up is its administrator */
  async function setupOnline({ email, password }) {
    if (people().length) return fail('This computer is already set up. Sign in instead.');
    const r = await cloudFetch(server(), 'POST', 'auth/login', { email, password, client: 'desktop' });
    if (r.status === 0) return fail(r.json.error + ' Or set this computer up without internet.');
    if (r.status !== 200 || !r.json.token) return fail((r.json && r.json.error) || 'Sign-in failed.');
    const p = newPerson({ kind: 'online', email: r.json.user.email, name: r.json.user.name, role: 'admin' }); save([p]); remember(p, password, r.json.token, r.json.user);
    await linkLicence(r.json.token, r.json.user);
    return begin(p, { key: await onlineKey(me() || p, password, r.json.token) || undefined });
  }
  async function register({ name, email, password, kind, firmName, terms }) {
    if (people().length) return fail('This computer is already set up.');
    const r = await cloudFetch(server(), 'POST', 'auth/register', { name, email, password, kind: kind === 'accountant' ? 'accountant' : 'business', firmName, client: 'desktop', terms: !!terms });
    if (r.status !== 200 || !r.json.token) return fail((r.json && r.json.error) || 'The account could not be created.');
    const p = newPerson({ kind: 'online', email: r.json.user.email, name: r.json.user.name, role: 'admin' }); save([p]); remember(p, password, r.json.token, r.json.user);
    await linkLicence(r.json.token, r.json.user);
    return begin(p, { key: await onlineKey(p, password, r.json.token) || undefined });
  }
  function setupLocal({ name, password }) {
    if (people().length) return fail('This computer is already set up.');
    name = String(name || '').trim().slice(0, 80); if (!name) return fail('Enter your name.'); const e = pwProblem(password); if (e) return fail(e);
    const key = newKey(); const p = newPerson({ kind: 'local', name, role: 'admin', v: verifier(password), rk: rkHash(key) }); save([p]);
    return begin(p, { key });
  }

  async function signIn({ login, password }) {
    const k = tkey(login); const t = throttle(k); if (t) return fail(t);
    const p = find(login);
    if (!p) {
      // not on this computer: an BizManager account may still prove who it is, but only an administrator can let it in
      wrong(k); return fail(/@/.test(login || '') ? 'That email is not set up on this computer. An administrator of this computer can add you under People on this computer.' : 'No one with that name is set up on this computer.');
    }
    if (p.kind === 'local') { if (!checkPw(p, password)) { wrong(k); return fail('That password is not right.'); } right(k); return begin(p); }
    // online person: ask bizmanager.co.za first; without internet, check here. A password reset offline with the recovery
    // key goes to the account first, so the new password is the one bizmanager.co.za checks.
    if (p.pend && checkPw(p, password)) await syncPending(p);
    const r = await cloudFetch(server(), 'POST', 'auth/login', { email: p.email, password, client: 'desktop' });
    if (r.status === 200 && r.json.token) {
      right(k); const old = dec(p.tok); remember(p, password, r.json.token, r.json.user);
      { const em = String(r.json.user && r.json.user.email || p.email).toLowerCase(), L = licEmail();
        if (L === em) { setLicenceToken(r.json.token, r.json.user); licence.refresh().catch(() => {}); }   // the owner signing in renews the licence's own sign-in too
        else if (!L && p.role === 'admin') linkLicence(r.json.token, r.json.user).catch(() => {}); }   // no licence yet: it is this administrator's account
      if (old && old !== r.json.token) cloudFetch(server(), 'POST', 'auth/logout', {}, old).catch(() => {});
      const key = await onlineKey(people().find(x => x.id === p.id), password, r.json.token);
      return begin(p, { key: key || undefined, online: true });
    }
    if (r.status === 0 || r.status >= 500) {
      if (p.needCheck) return fail('Your password was changed or reset online, so BizManager needs the internet to check the new one. ' + (r.json.error || ''));
      if (p.needOnline || !p.v) return fail('The first time you sign in on this computer BizManager needs the internet, to confirm your account. ' + (r.json.error || ''));
      if (!checkPw(p, password)) { wrong(k); return fail('That password is not right. (You are offline, so this is checked on this computer.)'); }
      right(k); return begin(p, { online: false });
    }
    if (r.status === 401) { wrong(k); return fail('That password is not right. If you changed it recently, use the new one.'); }
    return fail(r.json.error || ('Sign-in failed (' + r.status + ').'));
  }

  /* the session when the internet comes back: is the account still good, and the password unchanged? */
  async function recheck() {
    const p = me(); if (!p || p.kind !== 'online') return;
    if (p.pend) { await syncPending(p); return; }
    const t = dec(p.tok); if (!t) return;
    const r = await cloudFetch(server(), 'GET', 'me', undefined, t);
    if (r.status === 401 || r.status === 403 || (r.status === 200 && !r.json.user)) {   // password changed or reset elsewhere, or the account was disabled: sign in again
      // keep the person's session (so nothing unsaved is lost) but lock the screen until they sign in again online
      update(p.id, x => { delete x.tok; x.needCheck = true; }); LOCKED = true; const w = getWin(); if (w) w.webContents.send('auth:ended', 'Your password was changed, or your BizManager account was signed out elsewhere. Sign in again with your current password.');
    } else if (r.status === 200) { update(p.id, x => { x.checked = now(); }); if (r.json.user) syncAccount({ email: r.json.user.email, name: r.json.user.name }); }
  }

  async function forgotCode({ email }) { const r = await cloudFetch(server(), 'POST', 'auth/forgot-code', { email }); if (r.status === 0) return fail(r.json.error + ' Without internet, use your recovery key.'); if (r.status !== 200) return fail(r.json.error || 'The code could not be sent.'); return { ok: true }; }
  async function resetCode({ email, code, password }) {
    const e = pwProblem(password); if (e) return fail(e);
    const r = await cloudFetch(server(), 'POST', 'auth/reset-code', { email, code, password, client: 'desktop' });
    if (r.status !== 200 || !r.json.token) return fail(r.json.error || 'The password could not be reset.');
    const p = find(email);
    if (!p) return { ok: true, notHere: true };   // the account's password is reset; this computer does not know the person
    right(tkey(email)); remember(p, password, r.json.token, r.json.user); update(p.id, x => { delete x.pend; delete x.rk; });   // a reset cancels the old recovery key online
    return begin(p, { key: await onlineKey(people().find(x => x.id === p.id), password, r.json.token) || undefined });
  }
  async function recover({ login, key, password }) {
    const k = tkey(login) + ':rk'; const t = throttle(k); if (t) return fail(t);
    const e = pwProblem(password); if (e) return fail(e);
    const p = find(login); if (!p) { wrong(k); return fail('No one with that email or name is set up on this computer.'); }
    if (p.kind === 'online') {
      const r = await cloudFetch(server(), 'POST', 'auth/recover', { email: p.email, key, password, client: 'desktop' });
      if (r.status === 200 && r.json.token) { right(k); remember(p, password, r.json.token, r.json.user); update(p.id, x => { x.rk = rkHash(r.json.key); delete x.pend; }); return begin(p, { key: r.json.key, online: true }); }
      if (r.status !== 0 && r.status < 500) { wrong(k); return fail(r.json.error || 'That recovery key is not right.'); }
      // offline: the key is checked here; the new password goes to the account when the computer is next online
      if (!p.rk || p.rk !== rkHash(key)) { wrong(k); return fail('That recovery key is not right.'); }
      right(k); update(p.id, x => { x.v = verifier(password); x.pend = enc(JSON.stringify({ key: rkNorm(key), password })); x.needOnline = false; });
      return begin(p, { online: false, pendingSync: true });
    }
    if (!p.rk || p.rk !== rkHash(key)) { wrong(k); return fail('That recovery key is not right.'); }
    right(k); const nk = newKey(); update(p.id, x => { x.v = verifier(password); x.rk = rkHash(nk); delete x.mustChange; });
    return begin(p, { key: nk });
  }

  async function changePassword({ current, password }) {
    const p = me(); if (!p) return fail('Sign in first.'); const e = pwProblem(password); if (e) return fail(e);
    if (p.kind === 'local') { if (!p.mustChange && !checkPw(p, current)) return fail('Your current password is not correct.');
      const key = p.rk ? null : newKey(); update(p.id, x => { x.v = verifier(password); delete x.mustChange; if (key) x.rk = rkHash(key); }); return { ok: true, key: key || undefined }; }
    const t = dec(p.tok); if (!t) return fail('Sign in again with the internet on, then change the password.');
    const r = await cloudFetch(server(), 'POST', 'account/password', { current, password }, t);
    if (r.status === 0) return fail('Changing the password of an BizManager account needs the internet. ' + r.json.error);
    if (r.status !== 200) return fail(r.json.error || 'The password could not be changed.');
    // a new password cancels the account's recovery key online, so a new one is made and shown now
    update(p.id, x => { x.v = verifier(password); delete x.rk; });
    const key = await onlineKey(people().find(x => x.id === p.id), password, t);
    return { ok: true, key: key || undefined };
  }
  async function newRecoveryKey({ password }) {
    const p = me(); if (!p) return fail('Sign in first.');
    if (p.kind === 'local') { if (!checkPw(p, password)) return fail('Your password is not correct.'); const key = newKey(); update(p.id, x => { x.rk = rkHash(key); }); return { ok: true, key }; }
    const t = dec(p.tok); if (!t) return fail('Sign in again with the internet on first.');
    const r = await cloudFetch(server(), 'POST', 'auth/recovery-key', { password }, t);
    if (r.status === 0) return fail('A new recovery key for an BizManager account needs the internet. ' + r.json.error);
    if (r.status !== 200) return fail(r.json.error || 'The key could not be made.');
    update(p.id, x => { x.rk = rkHash(r.json.key); }); return { ok: true, key: r.json.key };
  }

  /* administrators: who may use this computer */
  function addPerson(o) {
    if (!isAdmin()) return fail('Only an administrator of this computer can add people.');
    const role = o.role === 'admin' ? 'admin' : 'user';
    if (o.kind === 'local') {
      const name = String(o.name || '').trim().slice(0, 80); if (!name) return fail('Enter the person\'s name.');
      if (find(name)) return fail('Someone with that name is already set up.'); const e = pwProblem(o.password); if (e) return fail(e);
      const p = newPerson({ kind: 'local', name, role, v: verifier(o.password), mustChange: true, addedBy: CUR }); save(people().concat([p])); return { ok: true, person: pub(p) };
    }
    const email = String(o.email || '').trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter the person\'s email address (their BizManager account).');
    if (find(email)) return fail('That email is already set up on this computer.');
    const p = newPerson({ kind: 'online', email, name: String(o.name || '').trim().slice(0, 80) || email, role, needOnline: true, addedBy: CUR }); save(people().concat([p])); return { ok: true, person: pub(p) };
  }
  function setRole({ id, role }) {
    if (!isAdmin()) return fail('Only an administrator can change roles.');
    const list = people(); const p = list.find(x => x.id === id); if (!p) return fail('Not found.');
    if (role !== 'admin' && p.role === 'admin' && list.filter(x => x.role === 'admin').length < 2) return fail('This computer needs at least one administrator.');
    p.role = role === 'admin' ? 'admin' : 'user'; save(list); return { ok: true };
  }
  function removePerson({ id }) {
    if (!isAdmin()) return fail('Only an administrator can remove people.'); if (id === CUR) return fail('You cannot remove yourself.');
    const list = people(); const p = list.find(x => x.id === id); if (!p) return fail('Not found.');
    if (p.role === 'admin' && list.filter(x => x.role === 'admin').length < 2) return fail('This computer needs at least one administrator.');
    const t = dec(p.tok); if (t) cloudFetch(server(), 'POST', 'auth/logout', {}, t).catch(() => {});
    save(list.filter(x => x.id !== id)); return { ok: true };
  }
  function resetLocal({ id, password }) {
    if (!isAdmin()) return fail('Only an administrator can set a password for someone.'); const e = pwProblem(password); if (e) return fail(e);
    const p = people().find(x => x.id === id); if (!p) return fail('Not found.');
    if (p.kind !== 'local') return fail('People with an BizManager account reset their own password (Forgot password on the sign-in screen).');
    update(id, x => { x.v = verifier(password); x.mustChange = true; }); right(tkey(p.name)); return { ok: true };
  }
  function config(o) { if (!isAdmin()) return fail('Only an administrator can change this.'); const s = settings(); if (o.lockMins !== undefined) s.authLockMins = Math.max(0, Math.min(240, parseInt(o.lockMins, 10) || 0)); saveSettings(s); return { ok: true }; }

  function state() {
    const s = settings(); const list = people();
    if (testMode) return { signedIn: true, test: true, me: { id: 'test', kind: 'local', name: 'Test', role: 'admin', me: true }, lockMins: 0, people: 1 };
    return { setup: !list.length, signedIn: !!CUR && !LOCKED, locked: !!CUR && LOCKED, me: pub(me()), people: list.length, lockMins: s.authLockMins === undefined ? 30 : s.authLockMins,
      suggest: (s.cloudUser && s.cloudUser.email) || null, admin: isAdmin(), link: CUR ? linkInfo() : null, offlineLicence: !!s.licence && /"offline":true/.test(Buffer.from(String(s.licence).split('.')[0] || '', 'base64url').toString('utf8')) };
  }
  const ok = () => testMode || (!!CUR && !LOCKED);
  const okForSave = () => testMode || !!CUR;

  const H = (ch, fn) => ipcMain.handle(ch, (e, a) => fn(a || {}));
  H('auth:state', () => state());
  H('auth:setupOnline', setupOnline); H('auth:register', register); H('auth:setupLocal', setupLocal);
  H('auth:signIn', signIn); H('auth:forgotCode', forgotCode); H('auth:resetCode', resetCode); H('auth:recover', recover);
  H('auth:lock', () => { if (CUR) LOCKED = true; return state(); });
  H('auth:unlock', ({ password }) => { const p = me(); if (!p) return fail('Sign in again.'); if (p.needCheck) return signIn({ login: p.email, password }); const k = tkey(p.email || p.name); const t = throttle(k); if (t) return fail(t); if (!checkPw(p, password)) { wrong(k); return fail('That password is not right.'); } right(k); LOCKED = false; return { ok: true, me: pub(p) }; });
  H('auth:signOut', () => { CUR = null; LOCKED = false; return { ok: true }; });
  H('auth:changePassword', changePassword); H('auth:newKey', newRecoveryKey);
  H('auth:people', () => isAdmin() ? { ok: true, people: people().map(pub), lockMins: state().lockMins } : fail('Only an administrator can see this.'));
  H('auth:names', () => ({ ok: true, me: CUR || null, people: people().filter(p => !p.pend).map(p => ({ id: p.id, name: p.name, email: p.email || null, role: p.role })) }));
  H('auth:add', addPerson); H('auth:role', setRole); H('auth:remove', removePerson); H('auth:resetLocal', resetLocal); H('auth:config', config);
  H('auth:recheck', () => recheck().then(() => state()));
  H('auth:link', link);

  app.whenReady().then(() => { try {
    const lockAll = () => { if (CUR && !LOCKED) { LOCKED = true; const w = getWin(); if (w) w.webContents.send('auth:locked'); } };
    powerMonitor.on('lock-screen', lockAll); powerMonitor.on('suspend', lockAll);
  } catch (e) {} });
  setInterval(() => { recheck().catch(() => {}); }, 20 * 60 * 1000).unref();

  return { ok, okForSave, isAdmin: () => (testMode ? true : isAdmin()), signedInName: () => { const p = me(); return p ? p.name : null; }, syncAccount };
};
