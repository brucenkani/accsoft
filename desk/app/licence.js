// BizManager desktop – licence (signed by bizmanager.co.za, checked offline) and one-click updates.
const { app, ipcMain, shell, dialog } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

/* An Accounting Software tool (edition.json): the licence is a once-off one in the buyer's name, made for this computer when
   the buyer enters the key from the purchase. It never expires and is never checked again, so the tool works offline for good. */
const __SEALKEY__ = '';   // the public half of the sealing key, set when a store tool is built
const ED = (() => { try { const e = JSON.parse(fs.readFileSync(path.join(__dirname, 'edition.json'), 'utf8')); return e && e.id ? e : null; } catch (e) { return null; } })();
// Public half of the key that signs licences and update manifests. The private half never leaves the server.
// The test suites run the app unpackaged with a throwaway key (harness/testkeys.js); the installed app always uses the real one.
const PUBLIC_KEY = (!app.isPackaged && process.env.AFS_TEST_LICENCE_PK) || (ED && ED.licenceKey) || 'em0Oq5wrGt65CAKieRjpOpddfSzsUbu2me1CpiaAcU4=';
const pub = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(PUBLIC_KEY, 'base64')]), format: 'der', type: 'spki' });
// Updates are signed with a separate key that is kept offline (it never goes to bizmanager.co.za), so a compromise of the
// website cannot push an installer to this app. Manifests carry sig2 (update key); sig (licence key) is only for older apps.
const UPDATE_PUBLIC_KEY = (!app.isPackaged && (process.env.AFS_TEST_UPDATE_PK || process.env.AFS_TEST_LICENCE_PK)) || (ED && ED.updateKey) || 'bbn5TRCK9ulJe/4oazaVo0sfuLMcDjkZ2ilM2jiJU14=';
const upub = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(UPDATE_PUBLIC_KEY, 'base64')]), format: 'der', type: 'spki' });
const UPDATE_SERVER = (!app.isPackaged && process.env.AFS_UPDATE_SERVER) || (ED ? String(ED.store.url).replace(/\/+$/, '') : 'https://bizmanager.co.za');
const UPDATE_PATH = ED ? '/download/' + ED.id + '/update.json' : '/download/update.json';
const STORE_API = () => (!app.isPackaged && process.env.AFS_STORE_API) || (ED && ED.store.api) || '';
const DAY = 86400;

/* The files of the program are listed, with their fingerprints, in seal.json when it is built (and the list is signed when the
   build has the sealing key). A copy whose files no longer match is not licensed. */
let SEAL = null;
function sealOk() {
  if (SEAL !== null) return SEAL; SEAL = true;
  try { const p = path.join(__dirname, 'seal.json'); if (!fs.existsSync(p)) { SEAL = !app.isPackaged; return SEAL; }
    const seal = JSON.parse(fs.readFileSync(p, 'utf8')); const body = JSON.stringify(seal.files);
    const spk = __SEALKEY__; if (spk) { const k = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(spk, 'base64')]), format: 'der', type: 'spki' }); if (!seal.sig || !crypto.verify(null, Buffer.from(body), k, Buffer.from(String(seal.sig), 'base64url'))) { SEAL = false; return SEAL; } }
    for (const f of Object.keys(seal.files)) { const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, f))).digest('hex'); if (h !== seal.files[f]) { SEAL = false; break; } }
  } catch (e) { SEAL = false; }
  return SEAL; }
function verifySigned(json, sigB64u) { try { return crypto.verify(null, Buffer.from(json), pub, Buffer.from(sigB64u, 'base64url')); } catch (e) { return false; } }
function readLicence(token) {
  if (typeof token !== 'string' || token.indexOf('.') < 0) return null;
  const [p, s] = token.split('.');
  const json = Buffer.from(p, 'base64url').toString('utf8');
  if (!verifySigned(json, s)) return null;
  try { return JSON.parse(json); } catch (e) { return null; }
}
/* the signed description of a release (download/update.json): checked the same way whether it came over the internet or in a licence file */
function verifyManifest(m) { if (!m || typeof m !== 'object') return null; const { sig, sig2, ...body } = m; const canon = JSON.stringify({ version: body.version, file: body.file, size: body.size, sha256: body.sha256, released: body.released, notes: body.notes || '' });
  if (!sig2 || !(() => { try { return crypto.verify(null, Buffer.from(canon), upub, Buffer.from(String(sig2), 'base64url')); } catch (e) { return false; } })() || !/^\d+\.\d+\.\d+$/.test(String(body.version)) || !/^[A-Za-z0-9._-]+\.exe$/.test(String(body.file)) || !/^[a-f0-9]{64}$/i.test(String(body.sha256))) return null; return body; }
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

/* this computer's own identity (Windows keeps one per installation): settings copied to another computer do not carry its licence */
let MACHINE = null;
function machineKey() {
  if (MACHINE !== null) return MACHINE; MACHINE = '';
  try { if (process.platform === 'win32') { const out = require('child_process').execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }); const m = /MachineGuid\s+REG_SZ\s+([0-9a-f-]{36})/i.exec(out); if (m) MACHINE = m[1].toLowerCase(); }
    else if (fs.existsSync('/etc/machine-id')) MACHINE = fs.readFileSync('/etc/machine-id', 'utf8').trim(); } catch (e) {}
  if (MACHINE) MACHINE = crypto.createHash('sha256').update('bizmanager|' + MACHINE).digest('hex').slice(0, 32);
  return MACHINE; }

module.exports = function ({ settings, saveSettings, cloudFetch, getToken, getWin, defaultServer, companyDirs, serverInfo, deskCos, healthNote }) {
  const deviceId = () => { const s = settings(); const mk = machineKey();
    if (s.deviceId && s.deviceBind && mk && s.deviceBind !== mk) { s.deviceId = crypto.randomBytes(16).toString('hex'); s.deviceBind = mk; delete s.licence; saveSettings(s); }   // copied from another computer
    if (!s.deviceId) { s.deviceId = crypto.randomBytes(16).toString('hex'); s.deviceBind = mk || undefined; saveSettings(s); }
    else if (!s.deviceBind && mk) { s.deviceBind = mk; saveSettings(s); }
    return s.deviceId; };
  const deviceName = () => String(os.hostname() || 'Computer').slice(0, 60);
  /* what goes with a licence check: this computer, the app and Windows versions, and on a computer running the Company
     Server how many people and companies it has (numbers only: no names, no company data) */
  const osName = () => { try { return String((process.platform === 'win32' && os.version ? os.version() + ' (' + os.release() + ')' : '') || (os.type() + ' ' + os.release())).slice(0, 80); } catch (e) { return ''; } };
  const checkBody = () => { const b = { deviceId: deviceId(), deviceName: deviceName(), appVersion: app.getVersion(), os: osName() }; try { const s = serverInfo && serverInfo(); if (s) b.server = s; } catch (e) {}
    /* the companies on this computer count against the plan; their names go only when the person has switched that on */
    try { if (deskCos) { const share = !!settings().shareCoNames; b.shareNames = share; b.cos = deskCos().map(c => share ? c : { k: c.k, books: c.books }); } } catch (e) {}
    return b; };
  // A clock wound backwards must not extend a licence: the latest time already seen (saved, signed into the licence, or the
  // newest company file) is a floor. A clock more than a day behind it stops the licence until the clock is right.
  function newestCompany() { let t = 0; try { for (const d of (companyDirs ? companyDirs() : [])) for (const f of fs.readdirSync(d)) if (/\.bizmanager$/i.test(f)) { const m = fs.statSync(path.join(d, f)).mtimeMs / 1000; if (m > t) t = m; } } catch (e) {} return Math.floor(t); }
  function clockNow(L) {
    const s = settings(); const real = Math.floor(Date.now() / 1000);
    const seen = Math.max(Number(s.licSeen || 0), Number((L && L.iat) || 0), s.licSeen ? 0 : newestCompany());   // the files count only when the saved time was removed
    if (real >= seen) { if (real - Number(s.licSeen || 0) > 3600) { s.licSeen = real; saveSettings(s); } return { now: real, back: false }; }
    return { now: seen, back: seen - real >= DAY };
  }
  let checking = null;
  /* store tool: licensed once, for this computer, for this product (an All-in-One licence opens every tool) */
  function storeStatus(extra) {
    const s = settings(); const L = readLicence(s.licence);
    const base = Object.assign({ store: true, product: ED.id, productName: ED.name, signedIn: true, device: deviceName(), version: app.getVersion(), server: UPDATE_SERVER, error: s.licError || null, checking: false }, extra || {});
    if (!L) return Object.assign(base, { ok: false, state: 'none', reason: s.licError || 'Enter the licence key from your purchase to start working. Until then companies open view only.' });
    const r = Object.assign(base, { plan: L.product, planName: L.planName || ED.name, name: L.name, email: L.email, order: L.order || '', iat: L.iat, until: 0, offline: true, limits: { users: 100000, companies: 100000, employees: 100000, tbClients: true, tills: 1000 } });   // a once-off licence has no caps: the buyer's own people and companies
    if (L.product !== ED.id && L.product !== 'erp') return Object.assign(r, { ok: false, state: 'product', reason: 'This licence is for ' + (L.planName || 'another tool') + ', not for ' + ED.name + '.' });
    if (L.device !== deviceId()) return Object.assign(r, { ok: false, state: 'device', reason: 'This licence was activated on another computer. Enter your licence key again to activate this one.' });
    if (!sealOk()) return Object.assign(r, { ok: false, state: 'changed', reason: 'This copy of the program has been changed, so companies open view only. Install it again from your download link: your companies are not touched.' });
    /* a monthly rental: the licence runs to the date the latest payment covers (and a few days more); after it the companies open view only */
    if (L.until) { const clk = clockNow(L); r.until = L.until; r.rental = true;
      if (clk.back) return Object.assign(r, { ok: false, state: 'clock', reason: 'This computer\'s clock is behind the last time the program was used. Set the date and time correctly to carry on.' });
      if (clk.now >= L.until) return Object.assign(r, { ok: false, state: 'expired', reason: 'Your monthly rental has ended, so your companies open view only. Nothing is lost: every record is still here. Rent it again on ' + ((ED.store && ED.store.domain) || 'the store') + ' to switch it back on: the program picks that up the next time it is online, or enter your key again under Licence.' });
      r.daysLeft = Math.max(0, Math.ceil((L.until - clk.now) / DAY)); }
    return Object.assign(r, { ok: true, state: 'active', daysLeft: null, checkDays: null, addons: (ED.id === 'suite' || ED.system) ? modulesOf(L) : addonsOn(s), tok: s.licence, atok: s.addons || {}, dev: deviceId() });
  }
  /* the Suite: the modules are listed in the licence itself (an All-in-One licence has them all) */
  function modulesOf(L) { const all = ED.addons || []; return L.product === 'erp' ? all.slice() : (Array.isArray(L.modules) ? L.modules : []).filter(id => all.includes(id)); }
  /* add-ons: extra licences for this computer that switch on more pages inside this tool */
  function addonsOn(s) { const out = []; const A = (s && s.addons) || {}; (ED.addons || []).forEach(id => { const L = readLicence(A[id]); if (L && L.product === id && L.device === deviceId()) out.push(id); }); return out; }
  async function activate(key) {
    key = String(key || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (key.length < 16) return { ok: false, error: 'That does not look like a licence key. It is in your purchase email, in the form AS-XXXXX-XXXXX-XXXXX-XXXXX.' };
    const api = STORE_API(); if (!api) return { ok: false, error: 'This copy has no store address.' };
    let r, j = null; try { r = await fetch(api.replace(/\/+$/, '') + '/activate.php', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, device: deviceId(), deviceName: deviceName(), product: ED.id, version: app.getVersion() }) }); j = await r.json(); }
    catch (e) { return { ok: false, offline: true, error: 'The store could not be reached. Check the internet connection, or activate without internet using the code below.' }; }
    if (!r.ok || !j || !j.licence) return { ok: false, error: (j && j.error) || 'The key could not be activated (' + r.status + ').' };
    const L = readLicence(j.licence); if (!L || L.device !== deviceId()) return { ok: false, error: 'The licence from the store could not be verified.' };
    if (L.product !== ED.id && L.product !== 'erp') {   // an add-on key
      if (!(ED.addons || []).includes(L.product)) return { ok: false, error: 'This key is for ' + (L.planName || 'another tool') + ', which does not work inside ' + ED.name + '.' };
      if (!status().ok) return { ok: false, error: 'Activate ' + ED.name + ' first, then add ' + (L.planName || 'the add-on') + '.' };
      const s0 = settings(); s0.addons = Object.assign({}, s0.addons || {}); s0.addons[L.product] = j.licence; saveSettings(s0);
      const st0 = status(); const w0 = getWin(); if (w0) w0.webContents.send('lic:changed', st0); return Object.assign({ activated: true, added: L.planName || 'The add-on' }, st0); }
    const s = settings(); s.licence = j.licence; s.licKey = key; s.licChecked = Math.floor(Date.now() / 1000); delete s.licError; saveSettings(s);
    const st = status(); const w = getWin(); if (w) w.webContents.send('lic:changed', st); return Object.assign({ activated: true }, st);
  }
  ipcMain.handle('lic:activate', (e, key) => ED ? activate(key) : { ok: false, error: 'Not available.' });
  function status(extra) {
    if (ED) return storeStatus(extra);
    const s = settings(); extra = Object.assign({ checking: !!checking }, extra || {});
    const signedIn = !!getToken();
    const L = readLicence(s.licence); const clk = clockNow(L); const now = clk.now;
    const base = { signedIn, verify: s.licVerify || null, user: s.cloudUser || null, device: deviceName(), version: app.getVersion(), server: s.cloudServer || defaultServer, lastCheck: s.licChecked || null, error: s.licError || null, desk: s.licDesk || null, shareNames: !!s.shareCoNames };
    if (!L) return Object.assign(base, { ok: false, state: 'none', reason: signedIn ? (checking ? 'Checking your licence…' : s.licError ? s.licError : s.licReach ? 'BizManager could not reach ' + (s.cloudServer || defaultServer).replace(/^https?:\/\//, '') + ' to check your licence. Check the internet connection, then click Check now. You can also use a licence file.' : 'Your licence has not been checked yet. Click Check now.') : 'Sign in with your BizManager account to use your desktop licence on this computer.' }, extra || {});
    const r = Object.assign(base, { plan: L.plan, planName: L.planName, state: L.status, until: L.until || 0, updatesUntil: L.updatesUntil || null, limits: L.limits || {}, support: !!L.support, email: L.email, name: L.name, checkBy: L.checkBy, iat: L.iat, site: L.site });
    if (L.device !== deviceId()) return Object.assign(r, { ok: false, state: 'device', reason: 'This licence belongs to another computer. Sign in again to activate this one.' }, extra || {});
    if (L.status === 'expired' || !L.plan) return Object.assign(r, { ok: false, reason: L.why === 'none' ? 'There is no desktop licence on this account yet. Buy one on bizmanager.co.za (Desktop app), then click Check now. Until then companies open view only.' : 'Your desktop licence has ended. Your companies are view only until it is renewed on bizmanager.co.za (Desktop app).' }, extra || {});
    if (L.until && now >= L.until) return Object.assign(r, { ok: false, state: 'expired', reason: 'Your yearly licence ended on its anniversary.' + ' Your companies are view only until the licence is renewed' + (L.offline ? ': download a new licence file after renewing.' : '.') }, extra || {});
    if (clk.back) return Object.assign(r, { ok: false, state: 'clock', reason: 'The date on this computer is earlier than BizManager has already seen. Set the correct date and time in Windows, then click Check now. Until then your companies are view only.' }, extra || {});
    r.offline = !!L.offline;
    if (!L.offline && now >= L.checkBy) return Object.assign(r, { ok: false, state: 'offline', reason: 'BizManager has not been able to check your licence for 30 days. Connect to the internet and click Check now, or use a licence file (Licence and plan).' }, extra || {});
    r.ok = true; r.daysLeft = L.until ? Math.max(0, Math.ceil((L.until - now) / DAY)) : null; r.checkDays = L.offline ? null : Math.max(0, Math.ceil((L.checkBy - now) / DAY));
    return Object.assign(r, extra || {});
  }
  /* a rental: when the paid date is near or past, quietly ask the store for the licence again (it holds the newest payment). Offline: nothing changes. */
  let renewing = null;
  function renewRental() {
    const s = settings(); const L = readLicence(s.licence);
    if (!L || !L.until || !s.licKey || renewing) return Promise.resolve(status());
    if (L.until - Math.floor(Date.now() / 1000) > 20 * DAY) return Promise.resolve(status());
    renewing = (async () => {
      try { const api = STORE_API(); if (!api) return;
        const r = await fetch(api.replace(/\/+$/, '') + '/activate.php', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: s.licKey, device: deviceId(), deviceName: deviceName(), product: ED.id, version: app.getVersion() }) });
        const j = await r.json().catch(() => null);
        if (r.ok && j && j.licence) { const N = readLicence(j.licence); if (N && N.device === deviceId() && (N.until || 0) >= L.until) { const s2 = settings(); s2.licence = j.licence; s2.licChecked = Math.floor(Date.now() / 1000); delete s2.licError; saveSettings(s2); } } }
      catch (e) { /* offline: keep the licence we have */ }
      const st = status(); const w = getWin(); if (w) w.webContents.send('lic:changed', st); return st;
    })().finally(() => { renewing = null; });
    return renewing;
  }
  /* one check at a time, never longer than 15 seconds: the page shows "Checking" only while a check is really running */
  function refresh() {
    if (ED) return renewRental();   // a purchased licence is for good; a rental asks the store for the month it has paid since

    if (checking) return checking;
    checking = (async () => {
      const token = getToken(); const s = settings();
      if (!token) return status();
      { const w = getWin(); if (w) w.webContents.send('lic:changed', status({ checking: true })); }
      let r; try { r = await Promise.race([cloudFetch(s.cloudServer || defaultServer, 'POST', 'licence', checkBody(), token), new Promise(res => setTimeout(() => res({ status: 0, json: {} }), 15000))]); }
      catch (e) { r = { status: -1, json: { error: 'The licence check failed: ' + e.message } }; }
      const s2 = settings();
      if (r.status === 200 && r.json.licence && readLicence(r.json.licence)) { s2.licence = r.json.licence; s2.licChecked = Math.floor(Date.now() / 1000); s2.licDesk = r.json.desk || null; delete s2.licError; delete s2.licReach; delete s2.licVerify;
        /* bizmanager.co.za holds the account's name and email: the app takes them from each check */
        const L2 = readLicence(r.json.licence); const oldEm = s2.cloudUser && s2.cloudUser.email; if (L2 && L2.email) s2.cloudUser = Object.assign({}, s2.cloudUser || {}, { email: L2.email, name: L2.name || (s2.cloudUser && s2.cloudUser.name) });
        saveSettings(s2); if (L2 && L2.email && onAccount) try { onAccount({ email: L2.email, name: L2.name, old: oldEm }); } catch (e) {} }
      else if (r.status === 403 && r.json && r.json.needVerify) { delete s2.licReach; s2.licVerify = { email: (s2.cloudUser && s2.cloudUser.email) || '' }; s2.licError = 'Confirm your email address to start: open the link we emailed to ' + (s2.licVerify.email || 'you') + '.'; saveSettings(s2); }
      else if (r.status === 0) { /* offline: keep the licence we have */ s2.licReach = Math.floor(Date.now() / 1000); saveSettings(s2); }
      else { delete s2.licReach; delete s2.licVerify; s2.licError = r.status === 401 ? 'Your sign-in has ended. Sign in again so BizManager can check your licence.' : ((r.json && r.json.error) || (r.status === 200 ? 'The licence from the server could not be verified on this computer. Update BizManager, then click Check now.' : 'The server answered ' + r.status + '.')); saveSettings(s2); }
      const st = status({ checking: false }); const w = getWin(); if (w) w.webContents.send('lic:changed', st); return st;
    })().finally(() => { checking = null; });
    return checking;
  }
  ipcMain.handle('lic:status', () => status());
  ipcMain.handle('lic:refresh', () => refresh());
  /* "Show my companies' names on bizmanager.co.za": off until the person switches it on; takes effect at once (a check is sent) */
  ipcMain.handle('lic:share', (e, on) => { const s = settings(); s.shareCoNames = !!on; saveSettings(s); return refresh(); });
  /* the website, already signed in: a one-time link (valid 3 minutes) so the person does not sign in again in the browser.
     Plans open on "BizManager for Windows" (yearly, nothing to choose). Back in the app, the licence is checked again when
     the window comes to the front. */
  ipcMain.handle('lic:site', async (e, page) => { const s = settings(); const L = readLicence(s.licence); const site = (L && L.site) || s.cloudServer || defaultServer;
    page = String(page || 'billing').replace(/[^a-z.]/g, ''); const to = page === 'billing' ? 'desktop' : page; let url = site + '/#' + to;
    const token = getToken();
    if (token && ['desktop', 'account'].includes(to)) { const r = await Promise.race([cloudFetch(s.cloudServer || defaultServer, 'POST', 'auth/handoff', { to }, token), new Promise(res => setTimeout(() => res({ status: 0, json: {} }), 8000))]).catch(() => ({ status: 0, json: {} }));
      if (r.status === 200 && r.json && /^[a-f0-9]{48}$/.test(String(r.json.token || ''))) url = site + '/#go/' + r.json.token; }
    if (to === 'billing.desktop') { const s2 = settings(); s2.licAwait = Math.floor(Date.now() / 1000); saveSettings(s2); }
    shell.openExternal(url); return true; });
  /* confirming the email address, from the app: send the link again, or correct the address (the password is asked again) */
  ipcMain.handle('lic:resend', async () => { const s = settings(); const t = getToken(); if (!t) return { ok: false, error: 'Sign in first.' };
    const r = await cloudFetch(s.cloudServer || defaultServer, 'POST', 'auth/resend', {}, t); return r.status === 200 ? { ok: true, email: (s.cloudUser && s.cloudUser.email) || '' } : { ok: false, error: (r.json && r.json.error) || 'The link could not be sent. Check your internet connection.' }; });
  ipcMain.handle('lic:email', async (e, o) => { const s = settings(); const t = getToken(); if (!t) return { ok: false, error: 'Sign in first.' };
    const r = await cloudFetch(s.cloudServer || defaultServer, 'POST', 'account/email', { email: String((o && o.email) || ''), password: String((o && o.password) || '') }, t);
    if (r.status !== 200) return { ok: false, error: (r.json && r.json.error) || 'The address could not be changed.' };
    const s2 = settings(); if (r.json.user) s2.cloudUser = Object.assign({}, s2.cloudUser || {}, { email: r.json.user.email, name: r.json.user.name || (s2.cloudUser && s2.cloudUser.name) });
    s2.licVerify = { email: r.json.user ? r.json.user.email : '' }; s2.licError = 'Confirm your email address to start: open the link we emailed to ' + s2.licVerify.email + '.'; saveSettings(s2);
    const st = status(); const w = getWin(); if (w) w.webContents.send('lic:changed', st); return { ok: true, email: s2.licVerify.email }; });
  /* the window came to the front: after a visit to the website (a payment, a confirmed email) check again, at most once a minute */
  let focusAt = 0;
  function focus() { const s = settings(); if (ED || !getToken() || checking || Date.now() - focusAt < ((!app.isPackaged && Number(process.env.AFS_TEST_FOCUS_MS)) || 60000)) return;
    const waiting = (s.licAwait && Date.now() / 1000 - s.licAwait < 6 * 3600) || s.licVerify; let st; try { st = status(); } catch (e) { return; }
    if (!waiting && st.ok && st.state !== 'trial') return; if (!waiting && st.ok && st.state === 'trial' && Date.now() / 1000 - (s.licChecked || 0) < 3600) return;
    focusAt = Date.now(); refresh().then(r => { const s2 = settings(); if (s2.licAwait && r && r.ok && r.state !== 'trial') { delete s2.licAwait; saveSettings(s2); } }).catch(() => {}); }
  ipcMain.handle('lic:code', () => deviceId().toUpperCase().replace(/(.{4})(?=.)/g, '$1-'));
  /* a licence file for a computer that never goes online (downloaded on bizmanager.co.za for this computer's activation code) */
  async function importLicence(file) {
    let o; try { o = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { ok: false, error: 'That is not an BizManager licence file.' }; }
    if (!o || (o.type !== 'bizmanager-licence' && !(ED && o.type === 'accsoft-licence'))) return { ok: false, error: 'That is not an BizManager licence file.' };
    const L = readLicence(o.licence); if (!L) return { ok: false, error: 'The licence file could not be verified. Download it again from BizManager online.' };
    if (ED && L.product !== ED.id && L.product !== 'erp' && (ED.addons || []).includes(L.product) && L.device === deviceId()) { if (!status().ok) return { ok: false, error: 'Activate ' + ED.name + ' first.' }; const s0 = settings(); s0.addons = Object.assign({}, s0.addons || {}); s0.addons[L.product] = o.licence; saveSettings(s0); const st0 = status(); const w0 = getWin(); if (w0) w0.webContents.send('lic:changed', st0); return Object.assign({ ok: true, added: L.planName }, st0); }
    if (ED && L.product !== ED.id && L.product !== 'erp') return { ok: false, error: 'This licence file is for ' + (L.planName || 'another tool') + ', not for ' + ED.name + '.' };
    if (L.device !== deviceId()) return { ok: false, error: 'This licence file was made for another computer (' + (L.deviceName || 'unknown') + '). Use the activation code shown on this computer.' };
    const cur = readLicence(settings().licence); if (!ED && cur && cur.device === L.device && cur.iat > L.iat && cur.until >= L.until) return { ok: false, error: 'This computer already has a newer licence.' };
    const s = settings(); s.licence = o.licence; s.licChecked = Math.floor(Date.now() / 1000); delete s.licError; const m = verifyManifest(o.update2) || verifyManifest(o.update); if (m) o.update = verifyManifest(o.update2) ? o.update2 : o.update; if (m && (!s.offManifest || !verifyManifest(s.offManifest) || !newer(verifyManifest(s.offManifest).version, m.version))) s.offManifest = o.update; saveSettings(s);
    const st = status(); const w = getWin(); if (w) w.webContents.send('lic:changed', st); if (m && newer(m.version, app.getVersion())) checkUpdate().catch(() => {}); return Object.assign({ ok: true }, st); }
  ipcMain.handle('lic:import', async (e, file) => { if (!file) { const r = await dialog.showOpenDialog(getWin(), { title: 'Open the BizManager licence file', properties: ['openFile'], filters: [{ name: 'BizManager licence', extensions: ['afslicence', 'json'] }] }); if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true }; file = r.filePaths[0]; } return importLicence(file); });
  ipcMain.handle('lic:forget', () => { const s = settings(); delete s.licence; delete s.licError; saveSettings(s); return status(); });

  /* ---------- updates ---------- */
  let latest = null, downloading = false;
  async function checkUpdate() {
    const url = UPDATE_SERVER + UPDATE_PATH;   // latest.json stays for apps up to 1.29.1 (signed with the earlier update key)
    let m;
    let offline = false;
    try { const r = await fetch(url + '?t=' + Date.now(), { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'BizManager-Desktop/' + app.getVersion() } }); if (!r.ok) { try { healthNote && healthNote('update', 'download/update.json', r.status); } catch (e) {} } if (!r.ok) return { ok: false, error: 'No update information (' + r.status + ').' }; m = await r.json(); }
    catch (e) { try { healthNote && healthNote('update', 'download/update.json', 0); } catch (e2) {} const om = verifyManifest(settings().offManifest); if (!om) return { ok: false, error: 'Could not reach ' + UPDATE_SERVER + '.', offline: true }; m = null; offline = true;
      const info = { ok: true, offline: true, current: app.getVersion(), version: om.version, notes: om.notes || '', released: om.released, size: om.size, available: newer(om.version, app.getVersion()), allowed: true, file: om.file };
      latest = Object.assign({ sha256: String(om.sha256).toLowerCase(), url: null }, info); const w = getWin(); if (w && info.available) w.webContents.send('upd:available', info); return info; }
    const body = verifyManifest(m); if (!body) return { ok: false, error: 'The update information could not be verified.' };
    { const s0 = settings(); if (!s0.offManifest || newer(body.version, s0.offManifest.version) || body.version === s0.offManifest.version) { s0.offManifest = m; saveSettings(s0); } }
    const info = { ok: true, current: app.getVersion(), version: body.version, notes: body.notes || '', released: body.released, size: body.size, available: newer(body.version, app.getVersion()) };
    info.allowed = true;
    latest = Object.assign({ url: new URL(body.file, url).toString(), sha256: String(body.sha256).toLowerCase() }, info);
    const s = settings(); s.updChecked = Math.floor(Date.now() / 1000); saveSettings(s);
    const w = getWin(); if (w && info.available) w.webContents.send('upd:available', info);
    return info;
  }
  async function installUpdate() {
    if (downloading) return { ok: false, error: 'The update is already downloading.' };
    if (!latest || !latest.available) { const i = await checkUpdate(); if (!i.ok || !i.available) return { ok: false, error: i.error || 'You already have the latest version.' }; }
    if (!latest.allowed) return { ok: false, error: latest.reason };
    if (!latest.url) return { ok: false, error: 'This computer cannot reach the internet. Copy the installer (' + (latest.file || 'BizManager-Setup.exe') + ') to it and use Install from a file.', offline: true };
    downloading = true; const w = getWin(); const send = p => { if (w) w.webContents.send('upd:progress', p); };
    const target = path.join(os.tmpdir(), 'BizManager-Update-' + latest.version + '.exe');
    try {
      const r = await fetch(latest.url, { headers: { 'User-Agent': 'BizManager-Desktop/' + app.getVersion() } });
      if (!r.ok || !r.body) throw new Error('The download failed (' + r.status + ').');
      const total = Number(r.headers.get('content-length')) || latest.size || 0;
      const hash = crypto.createHash('sha256'); const out = fs.createWriteStream(target); let got = 0, last = 0;
      for await (const chunk of r.body) { hash.update(chunk); got += chunk.length; if (!out.write(chunk)) await new Promise(res => out.once('drain', res)); if (Date.now() - last > 200) { last = Date.now(); send({ got, total }); } }
      await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
      send({ got, total, done: true });
      if (latest.size && got !== latest.size) throw new Error('The download was incomplete. Please try again.');
      if (hash.digest('hex') !== latest.sha256) throw new Error('The downloaded file did not pass the security check, so it was not installed.');
      if (process.env.AFS_UPDATE_DRYRUN) { downloading = false; return { ok: true, dryRun: true, path: target }; }
      // The installer waits for BizManager to close, replaces it and opens the new version. Companies are not touched.
      spawn(target, ['/UPDATE'], { detached: true, stdio: 'ignore', windowsHide: false, cwd: os.tmpdir() }).unref();
      setTimeout(() => app.quit(), 400);
      return { ok: true };
    } catch (e) { downloading = false; try { fs.unlinkSync(target); } catch (_) {} return { ok: false, error: e.message || String(e) }; }
  }
  /* an installer copied to a computer without internet: installed only if it is exactly the release described in the signed manifest */
  async function installFromFile(file) {
    const m = verifyManifest(settings().offManifest);
    if (!m) return { ok: false, error: 'BizManager needs the details of the new version first. Import the latest licence file (it carries them), or connect to the internet once.' };
    if (!newer(m.version, app.getVersion())) return { ok: false, error: 'You already have BizManager ' + app.getVersion() + '. There is no newer version to install.' };
    if (!file) { const r = await dialog.showOpenDialog(getWin(), { title: 'Choose the BizManager ' + m.version + ' installer', properties: ['openFile'], filters: [{ name: 'BizManager installer', extensions: ['exe'] }] }); if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true }; file = r.filePaths[0]; }
    const target = path.join(os.tmpdir(), 'BizManager-Update-' + m.version + '.exe'); fs.copyFileSync(file, target);   // the copy is what is checked and run
    const hash = crypto.createHash('sha256'); await new Promise((res, rej) => fs.createReadStream(target).on('data', d => hash.update(d)).on('end', res).on('error', rej));
    if (hash.digest('hex') !== String(m.sha256).toLowerCase()) { try { fs.unlinkSync(target); } catch (e) {} return { ok: false, error: 'That file is not the BizManager ' + m.version + ' installer (it did not pass the security check), so it was not installed.' }; }
    if (process.env.AFS_UPDATE_DRYRUN) return { ok: true, dryRun: true, path: target, version: m.version };
    spawn(target, ['/UPDATE'], { detached: true, stdio: 'ignore', windowsHide: false, cwd: os.tmpdir() }).unref(); setTimeout(() => app.quit(), 400); return { ok: true, version: m.version };
  }
  ipcMain.handle('upd:fromFile', (e, file) => installFromFile(file));
  ipcMain.handle('upd:check', () => checkUpdate());
  ipcMain.handle('upd:install', () => installUpdate());
  ipcMain.handle('upd:latest', () => latest ? Object.assign({}, latest, { url: undefined, sha256: undefined }) : null);

  // check the licence and for updates shortly after start, then every six hours
  app.whenReady().then(() => {
    try { for (const f of fs.readdirSync(os.tmpdir())) if (/^BizManager-Update-[\d.]+\.exe$/.test(f) && !f.includes(app.getVersion() + '.exe')) fs.unlinkSync(path.join(os.tmpdir(), f)); } catch (e) {}   // installers from earlier updates
    setTimeout(() => { refresh().catch(() => {}); }, status().ok ? 4000 : 300);
    if (!process.env.AFS_NO_UPDATE_CHECK) setTimeout(() => checkUpdate().catch(() => {}), 5000);
    setInterval(() => { refresh().catch(() => {}); if (!process.env.AFS_NO_UPDATE_CHECK) checkUpdate().catch(() => {}); }, 6 * 3600 * 1000);
  });
  let onAccount = null;
  return { refresh, status, checkUpdate, installUpdate, focus, deviceId, setOnAccount: fn => { onAccount = fn; } };
};
