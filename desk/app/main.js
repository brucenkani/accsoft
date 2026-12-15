// BizManager desktop – Electron main process
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, safeStorage, Tray, nativeImage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

/* An Accounting Software tool carries edition.json (written by store/build_desktop.py): which product this is, where the
   store is and the store's public keys. The firm's own app has no such file and nothing below changes for it. */
const EDITION = (() => { try { const e = JSON.parse(fs.readFileSync(path.join(__dirname, 'edition.json'), 'utf8')); return e && e.id ? e : null; } catch (e) { return null; } })();
const APP_NAME = 'BizManager';
app.setName(APP_NAME);
if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let companyPath = null;
const userDir = () => app.getPath('userData');
const statePath = () => path.join(userDir(), 'state.json');
const settingsPath = () => path.join(userDir(), 'settings.json');

function readJSON(p, fallback) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return fallback; } }
/* write to a temporary file, flush it to disk, then put it in place: a power cut leaves the old file or the new one, never half */
function writeAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp-' + process.pid;
  const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, typeof data === 'string' ? data : Buffer.from(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  for (let i = 0; ; i++) {   // a virus scanner or a sync program can hold the file for a moment
    try { fs.renameSync(tmp, p); return; } catch (e) { if (i >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { throw e; } const t = Date.now() + 120 * (i + 1); while (Date.now() < t) { /* wait */ } }
  }
}
function settings() { return Object.assign({ reportsDir: path.join(app.getPath('documents'), 'BizManager Reports'), companiesDir: path.join(app.getPath('documents'), 'BizManager Companies'), recent: [] }, readJSON(settingsPath(), {})); }
// BizManager was previously called ClosingPack: carry over the list of companies and the last one opened.
function migrateFromClosingPack() {
  try {
    if (fs.existsSync(settingsPath())) return;
    const old = readJSON(path.join(app.getPath('appData'), 'ClosingPack', 'settings.json'), null);
    const oldCo = path.join(app.getPath('documents'), 'ClosingPack Companies');
    if (!old && !fs.existsSync(oldCo)) return;
    const s = { recent: (old && old.recent) || [], lastCompany: old && old.lastCompany, legacyDirs: [oldCo] };
    if (old && old.reportsDir && !/ClosingPack Reports$/.test(old.reportsDir)) s.reportsDir = old.reportsDir;
    saveSettings(s);
  } catch (e) { /* best effort */ }
}
function saveSettings(s) { writeAtomic(settingsPath(), JSON.stringify(s, null, 2)); }

/* Nothing on this computer (companies, files, reports, the company server, printing) is reachable until someone has signed
   in (auth.js). Saving is still allowed while the screen is locked, so nothing typed is lost. */
let AUTH = null;
const OPEN_CHANNELS = /^(auth:|app:|cloud:info$|conn:|co:lockState$|lic:(status|refresh|site|code)$|upd:(check|latest|install)$)/;
const SAVE_CHANNELS = /^co:(save|saveSync|relock)$/;   // also while locked: the company file's own lock is kept alive
// what only an administrator of this computer may do: run the company server, move folders, delete companies, drop the licence
const ADMIN_CHANNELS = /^(srv:(start|stop|setup|config|chooseDir|adminLink)$|co:(setDir|trash|delete)$|reports:chooseDir$|lic:forget$|cloud:(login|register|logout)$)/;
// the server's page (a window connected to a company server) may only go back to this computer
const REMOTE_CHANNELS = /^(conn:disconnect|app:version)$/;
const RENDERER = () => require('url').pathToFileURL(path.join(__dirname, 'renderer')).href + '/';
function fromApp(e, ch) { const u = String((e.senderFrame && e.senderFrame.url) || (e.sender && e.sender.getURL && e.sender.getURL()) || '');
  if (u.startsWith(RENDERER())) return true; return REMOTE_CHANNELS.test(ch); }
{ const _handle = ipcMain.handle.bind(ipcMain), _on = ipcMain.on.bind(ipcMain);
  const allowed = ch => OPEN_CHANNELS.test(ch) || (AUTH && (SAVE_CHANNELS.test(ch) ? AUTH.okForSave() : AUTH.ok() && (!ADMIN_CHANNELS.test(ch) || AUTH.isAdmin())));
  ipcMain.handle = (ch, fn) => _handle(ch, (e, ...a) => { if (!fromApp(e, ch)) throw new Error('Not allowed.'); if (!allowed(ch)) throw new Error(ADMIN_CHANNELS.test(ch) && AUTH && AUTH.ok() ? 'Only an administrator of this computer can do this.' : 'Sign in to BizManager first.'); return fn(e, ...a); });
  ipcMain.on = (ch, fn) => _on(ch, (e, ...a) => { if (!fromApp(e, ch) || !allowed(ch)) { e.returnValue = false; return; } return fn(e, ...a); }); }

const TITLE = 'BizManager';   // shown in the window title; the app's internal name (settings folder) stays BizManager
function setTitle() { if (win) win.setTitle(TITLE + (REMOTE ? ' — company server ' + REMOTE.replace(/^https?:\/\//, '') : companyPath ? ' — ' + path.basename(companyPath, path.extname(companyPath)) : '')); }
const safeName = s => String(s || 'Company').replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').replace(/[. ]+$/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i, '_$1$2').slice(0, 80) || 'Company';

/* The window shows either the companies on this computer (local), or the companies on a company server in the office
   (connect): then it loads the server's own page, with a preload that gives it no access to this computer's files. */
let REMOTE = null;            // origin of the company server this window is connected to
let quitting = false;
/* serial ports (ESC/POS receipt printers and cash drawers on COM ports): the page asks, the first matching port is used */
const serialDone = new WeakSet();
function allowSerial(ses) { if (serialDone.has(ses)) return; serialDone.add(ses); try {
  ses.on('select-serial-port', (e, ports, wc, cb) => { e.preventDefault(); const want = (settings().posPort || ''); const pick = ports.find(p => p.portName === want || p.portId === want) || ports[0]; cb(pick ? pick.portId : ''); });
  const ok = o => { o = String(o || ''); return o === 'file://' || o.startsWith('file:') || (REMOTE && (o === REMOTE || o.startsWith(REMOTE + '/'))); };
  ses.setDevicePermissionHandler(d => d.deviceType === 'serial' && ok(d.origin));
  ses.setPermissionCheckHandler((wc, perm, origin) => perm === 'serial' ? ok(origin) : !['media', 'geolocation', 'notifications', 'midi', 'midiSysex', 'hid', 'usb', 'openExternal'].includes(perm));
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-sanitized-write', 'fullscreen', 'pointerLock', 'serial'].includes(perm))); } catch (e) {} }
function createWindow(opts) {
  opts = opts || {};
  const s = settings(); REMOTE = s.mode === 'connect' && s.connect ? s.connect : null;
  if (REMOTE && !trusted(REMOTE)) { const saved = REMOTE; REMOTE = null; setTimeout(() => { connectTo(saved).then(r => { if (!r.ok && win) dialog.showMessageBox(win, { type: 'warning', title: 'Company server', message: r.error }); }); }, 800); }   // an older plain connection: reconnect securely
  const old = win; const bounds = old ? old.getBounds() : null;
  win = new BrowserWindow(Object.assign({
    width: 1440, height: 920, minWidth: 980, minHeight: 640, show: false, backgroundColor: '#EEF1F5', title: 'BizManager',
    icon: path.join(__dirname, 'renderer', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { preload: path.join(__dirname, REMOTE ? 'preload_remote.js' : 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, partition: REMOTE ? 'persist:server' : undefined }
  }, bounds || {}));
  if (old) { old.removeAllListeners('close'); old.removeAllListeners('closed'); old.destroy(); }
  allowSerial(win.webContents.session); const pinned = REMOTE ? pinSession(win.webContents.session) : null;
  if (REMOTE) { const w0 = win; Promise.resolve(pinned).catch(() => {}).then(() => { if (w0 && !w0.isDestroyed()) w0.loadURL(REMOTE + '/'); }); win.webContents.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3) serverUnreachable(desc); }); }
  else win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { if (!opts.hidden) win.show(); });
  win.on('focus', () => { try { if (!REMOTE && typeof LIC !== 'undefined' && LIC) LIC.focus(); } catch (e) {} });   // back from the website (a payment, a confirmed email): check the licence again
  const sameServer = url => REMOTE && (url === REMOTE || url.startsWith(REMOTE + '/'));
  // the point-of-sale customer display: a second window of this app, to drag onto a screen facing the customer
  const ownPage = url => url.split('#')[0].split('?')[0] === require('url').pathToFileURL(path.join(__dirname, 'renderer', 'index.html')).href;
  win.webContents.setWindowOpenHandler(({ url, frameName }) => { if (frameName === 'afs-display' && (REMOTE ? sameServer(url) : ownPage(url))) return { action: 'allow', overrideBrowserWindowOptions: { width: 800, height: 480, autoHideMenuBar: true, title: 'BizManager – customer display', backgroundColor: '#173B7A', webPreferences: { preload: path.join(__dirname, REMOTE ? 'preload_remote.js' : 'preload.js'), contextIsolation: true, sandbox: true } } };
    if (/^mailto:/i.test(url) && url.length < 8000) { shell.openExternal(url); return { action: 'deny' }; }   // emailing a document: the email program opens with the message
    if (/^https?:/i.test(url) && !sameServer(url)) openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (REMOTE ? !sameServer(url) : !ownPage(url)) { e.preventDefault(); if (/^https?:/i.test(url)) openOutside(url); else if (/^mailto:/i.test(url) && url.length < 8000) shell.openExternal(url); } });
  // the customer display may not open further windows or leave its page
  win.webContents.on('did-create-window', child => { child.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); child.webContents.on('will-navigate', e => e.preventDefault()); });
  win.on('page-title-updated', e => e.preventDefault());
  // while this computer runs the company server, closing the window keeps the server running next to the clock
  win.on('close', e => { if (SERVER && !quitting) { e.preventDefault(); win.hide(); trayNote(); } });
  win.on('closed', () => { win = null; });
  menu(); setTitle();
}
async function serverUnreachable(desc) {
  if (!win) return;
  const r = await dialog.showMessageBox(win, { type: 'warning', title: 'Company server', message: 'BizManager cannot reach the company server at ' + REMOTE + '.', detail: 'Check that the server computer is switched on and BizManager is running on it, and that you are on the office network (' + (desc || 'no answer') + ').', buttons: ['Try again', 'Work on this computer', 'Exit'], defaultId: 0, cancelId: 2 });
  if (r.response === 0) { win.loadURL(REMOTE + '/'); } else if (r.response === 1) disconnect(); else { quitting = true; app.quit(); } }
function disconnect() { const s = settings(); s.mode = 'local'; saveSettings(s); createWindow(); }

function menu() {
  const send = a => () => win && win.webContents.send('menu', a);
  const isMac = process.platform === 'darwin';
  if (REMOTE) {   // connected to a company server: its page has its own menus
    Menu.setApplicationMenu(Menu.buildFromTemplate([...(isMac ? [{ role: 'appMenu' }] : []),
      { label: 'File', submenu: [{ label: 'Work on this computer (disconnect from the server)', click: () => disconnect() }, { label: 'Reload', accelerator: 'F5', click: () => win && win.loadURL(REMOTE + '/') }, { type: 'separator' }, isMac ? { role: 'close' } : { role: 'quit', label: 'Exit' }] },
      { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { label: 'Help', submenu: [{ label: 'Check for updates…', click: () => updatesNative() }, { label: 'About BizManager', click: () => dialog.showMessageBox(win, { type: 'info', title: 'About BizManager', message: 'BizManager ' + app.getVersion(), detail: 'Connected to the company server at ' + REMOTE + '.' }) }] }]));
    return;
  }
  const tpl = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [
      { label: 'New company…', accelerator: 'CmdOrCtrl+N', click: send('co-new') },
      { label: 'Open company file…', accelerator: 'CmdOrCtrl+O', click: send('co-import') },
      { label: 'Companies', click: send('goto-companies') },
      { label: 'Close company', accelerator: 'CmdOrCtrl+W', click: send('co-close') },
      { label: 'Explore the demo company', click: send('demo-open') },
      { label: 'Save a copy…', accelerator: 'CmdOrCtrl+Shift+S', click: send('co-export') },
      { label: 'Open companies folder', click: () => shell.openPath(coDir()) },
      { type: 'separator' },
      { label: 'Import trial balance…', accelerator: 'CmdOrCtrl+I', click: send('upload-tb') },
      { label: 'Save report pack…', accelerator: 'CmdOrCtrl+Shift+R', click: send('report-pack') },
      { label: 'Save financial statements as PDF…', accelerator: 'CmdOrCtrl+P', click: send('afs-pdf') },
      { label: 'Saved report packs', click: send('goto-reports') },
      { label: 'Company server…', click: send('goto-server') },
      { label: 'Open reports folder', click: () => { const d = settings().reportsDir; fs.mkdirSync(d, { recursive: true }); shell.openPath(d); } },
      { type: 'separator' },
      isMac ? { role: 'close' } : { role: 'quit', label: 'Exit' }
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools', visible: false }] },
    { label: 'Help', submenu: [
      { label: 'Open data folder', click: () => shell.openPath(userDir()) },
      { label: 'Visit bizmanager.co.za', click: () => shell.openExternal('https://bizmanager.co.za') },
      { label: 'Check for updates…', click: send('check-updates') },
      { label: 'Licence and plan', click: send('goto-licence') },
      { type: 'separator' },
      { label: 'About BizManager', click: () => dialog.showMessageBox(win, { type: 'info', title: 'About BizManager', message: 'BizManager ' + app.getVersion(), detail: 'Accounting, payroll, IFRS 18 financial statements and management accounts.\n\nCompany file: ' + (companyPath || '(none)') + '\nElectron ' + process.versions.electron }) }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

/* ---------- IPC ---------- */
const toBuf = d => (typeof d === 'string') ? Buffer.from(d, 'utf8') : Buffer.from(d);
const FILTERS = {
  pdf: { name: 'PDF document', extensions: ['pdf'] }, xlsx: { name: 'Excel workbook', extensions: ['xlsx'] }, doc: { name: 'Word document', extensions: ['doc'] }, docx: { name: 'Word document', extensions: ['docx'] },
  html: { name: 'Web page', extensions: ['html'] }, csv: { name: 'CSV file', extensions: ['csv'] }, json: { name: 'JSON file', extensions: ['json'] }, closingpack: { name: 'ClosingPack project', extensions: ['closingpack'] }, cpbooks: { name: 'Company file', extensions: ['cpbooks'] }, bizmanager: { name: 'BizManager company file', extensions: ['bizmanager'] }
};

ipcMain.handle('file:save', async (e, { defaultName, data }) => {
  const ext = path.extname(defaultName).slice(1).toLowerCase();
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), defaultName), filters: [FILTERS[ext] || { name: 'File', extensions: [ext || '*'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, toBuf(data));
  return r.filePath;
});

/* ---------- Company files (.bizmanager): one file per company, kept in Documents\BizManager Companies ---------- */
const CO_EXT = '.bizmanager';
const CO_EXTS = ['.bizmanager', '.cpbooks'];
const coDir = () => { const d = settings().companiesDir; fs.mkdirSync(d, { recursive: true }); return d; };
function uniquePath(dir, stem) { let p = path.join(dir, stem + CO_EXT), i = 2; while (fs.existsSync(p)) p = path.join(dir, `${stem} (${i++})${CO_EXT}`); return p; }
function remember(p) { const s = settings(); s.lastCompany = p; s.recent = [p].concat((s.recent || []).filter(x => x !== p)).slice(0, 20); saveSettings(s); companyPath = p; setTitle(); if (lock.path !== p) acquire(p); }

/* ---------- company files on a shared network folder: one person changes a company at a time ----------
   Opening a company writes "<file>.lock" next to it and keeps it fresh every 30 seconds. Anyone else who opens the same
   company gets it read only, with the name of the person and computer that has it open. A lock left behind by a computer
   that crashed or lost the network is taken over after two minutes without a heartbeat. */
const LOCK_STALE = 120, LOCK_BEAT = 30;
const ME = { user: (() => { try { return os.userInfo().username; } catch (e) { return 'user'; } })(), host: os.hostname(), id: require('crypto').randomBytes(8).toString('hex') };
let lock = { path: null, ro: false, by: null };
const lockFile = p => p + '.lock';
const nowS = () => Math.floor(Date.now() / 1000);
function readLock(p) { try { return JSON.parse(fs.readFileSync(lockFile(p), 'utf8')); } catch (e) { return null; } }
function lockState() { return { path: lock.path, ro: lock.ro, by: lock.by ? { user: lock.by.user, host: lock.by.host, since: lock.by.since } : null, free: !!lock.free, changed: !!lock.changed, copy: lock.copy || null }; }
function sendLock() { if (win) win.webContents.send('co:lock', lockState()); }
function acquire(p) {
  releaseLock();
  const cur = readLock(p);
  if (cur && cur.id !== ME.id && nowS() - (cur.beat || 0) < LOCK_STALE) { lock = { path: p, ro: true, by: cur }; sendLock(); return lockState(); }
  const mine = JSON.stringify({ user: ME.user, host: ME.host, id: ME.id, since: nowS(), beat: nowS() });
  try {
    if (cur) { const t = lockFile(p) + '.' + ME.id; fs.writeFileSync(t, mine); fs.renameSync(t, lockFile(p)); }   // a stale lock is replaced in one step
    else { const fd = fs.openSync(lockFile(p), 'wx'); fs.writeSync(fd, mine); fs.closeSync(fd); }
    const again = readLock(p);   // two computers taking over at the same moment: only one keeps it
    if (again && again.id !== ME.id) lock = { path: p, ro: true, by: again }; else lock = { path: p, ro: false, by: null, since: nowS() };
  } catch (e) { const again = readLock(p); if (again && again.id !== ME.id) lock = { path: p, ro: true, by: again }; else lock = { path: p, ro: false, by: null, noLock: true }; }   // someone was quicker, or the folder is read only
  seen(p); sendLock(); return lockState(); }
/* what the company file looked like when this computer last read or wrote it: a save over a file that changed since then
   (another computer saved while this one slept or lost the network) is not written over it */
const KNOWN = new Map();
function stamp(p) { try { const st = fs.statSync(p); return st.size + ':' + Math.round(st.mtimeMs); } catch (e) { return null; } }
function seen(p) { const t = stamp(p); if (t) KNOWN.set(p, t); }
function conflictCopy(p, data) {
  const stem = path.basename(p, path.extname(p)) + ' (unsaved copy from ' + safeName(ME.host) + ' ' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + ')';
  const c = uniquePath(path.dirname(p), stem); try { writeAtomic(c, data); return c; } catch (e) { try { const c2 = uniquePath(coDir(), stem); writeAtomic(c2, data); return c2; } catch (e2) { return null; } } }
/* may this computer write the company file now? false: someone else has it, or it changed since it was read */
function mayWrite(p, data) {
  if (lock.ro && lock.path === p) return false;
  if (lock.path === p && !lock.noLock) { const cur = readLock(p); if (cur && cur.id !== ME.id) { lock.ro = true; lock.by = cur; lock.copy = conflictCopy(p, data); sendLock(); return false; } }
  const was = KNOWN.get(p), now = stamp(p);
  if (was && now && was !== now) { const cur = readLock(p); lock = { path: p, ro: true, by: cur && cur.id !== ME.id ? cur : { user: 'another computer', host: '', since: nowS() }, changed: true, copy: conflictCopy(p, data) }; sendLock(); return false; }
  return true;
}
function releaseLock() { if (lock.path && !lock.ro && !lock.noLock) { const cur = readLock(lock.path); if (cur && cur.id === ME.id) { try { fs.unlinkSync(lockFile(lock.path)); } catch (e) {} } } lock = { path: null, ro: false, by: null }; }
setInterval(() => { if (!lock.path) return; const cur = readLock(lock.path);
  if (!lock.ro) { if (lock.noLock) return; if (cur && cur.id !== ME.id) { lock.ro = true; lock.by = cur; sendLock(); return; }
    try { fs.writeFileSync(lockFile(lock.path), JSON.stringify({ user: ME.user, host: ME.host, id: ME.id, since: lock.since || nowS(), beat: nowS() })); } catch (e) {} }
  else { const free = !cur || nowS() - (cur.beat || 0) >= LOCK_STALE; if (free !== !!lock.free) { lock.free = free; sendLock(); } } }, LOCK_BEAT * 1000);
app.on('will-quit', () => releaseLock());
ipcMain.handle('co:lockState', () => lockState());
ipcMain.handle('co:relock', () => { if (!companyPath) return lockState(); lock.path = null; return acquire(companyPath); });
ipcMain.handle('co:getDir', () => coDir());
ipcMain.handle('co:setDir', async () => { const r = await dialog.showOpenDialog(win, { title: 'Folder for company files (a shared network folder works too)', properties: ['openDirectory', 'createDirectory'], defaultPath: coDir() }); if (r.canceled || !r.filePaths[0]) return null;
  const s = settings(); const old = s.companiesDir; s.companiesDir = r.filePaths[0]; s.legacyDirs = [...new Set((s.legacyDirs || []).concat(old && old !== s.companiesDir ? [old] : []))]; saveSettings(s); return s.companiesDir; });
const backedUp = new Set();
function backupCompany(p) {
  try { if (!fs.existsSync(p)) return; const day = new Date().toISOString().slice(0, 10); const key = p + day; if (backedUp.has(key)) return; backedUp.add(key);
    const dir = path.join(userDir(), 'backups'); fs.mkdirSync(dir, { recursive: true });
    const stem = path.basename(p, path.extname(p)); const target = path.join(dir, `${stem} ${day}${CO_EXT}`); if (!fs.existsSync(target)) fs.copyFileSync(p, target);
    try { const pd = p + '.pos'; if (fs.existsSync(pd)) { const t = target + '.pos'; fs.mkdirSync(t, { recursive: true }); for (const f of fs.readdirSync(pd)) fs.copyFileSync(path.join(pd, f), path.join(t, f)); } } catch (e) {}   // the till slips too
    const re = new RegExp('^' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\d{4}-\\d\\d-\\d\\d\\' + CO_EXT + '$'); const mine = fs.readdirSync(dir).filter(f => re.test(f)).sort(); while (mine.length > 14) { const old = path.join(dir, mine.shift()); fs.unlinkSync(old); fs.rmSync(old + '.pos', { recursive: true, force: true }); }
  } catch (e) { /* best effort */ }
}
/* earlier versions: a copy of the company before a save, at most one every 10 minutes, the last 30 kept (as online) */
const versionsDir = p => path.join(userDir(), 'versions', safeName(path.basename(p, path.extname(p))).slice(0, 60) + '-' + require('crypto').createHash('sha1').update(path.resolve(p).toLowerCase()).digest('hex').slice(0, 10));
function versionCompany(p, force) {
  try { if (!fs.existsSync(p)) return; const dir = versionsDir(p); fs.mkdirSync(dir, { recursive: true });
    const list = fs.readdirSync(dir).filter(f => /^\d+\.bizmanager$/.test(f)).sort(); const last = list.length ? +list[list.length - 1].split('.')[0] : 0;
    if (!force && Date.now() - last < 10 * 60 * 1000) return;
    fs.copyFileSync(p, path.join(dir, Date.now() + '.bizmanager')); list.push('x');
    const all = fs.readdirSync(dir).filter(f => /^\d+\.bizmanager$/.test(f)).sort(); while (all.length > 30) fs.unlinkSync(path.join(dir, all.shift()));
  } catch (e) { /* best effort */ } }
function versionList(p) { const out = [];
  try { const dir = versionsDir(p); for (const f of fs.readdirSync(dir)) if (/^\d+\.bizmanager$/.test(f)) { const st = fs.statSync(path.join(dir, f)); out.push({ id: 'v/' + f, at: +f.split('.')[0], size: st.size, kind: 'save' }); } } catch (e) {}
  try { const dir = path.join(userDir(), 'backups'); const stem = path.basename(p, path.extname(p)); const re = new RegExp('^' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' (\\d{4}-\\d\\d-\\d\\d)\\' + CO_EXT + '$');
    for (const f of fs.readdirSync(dir)) { const m = re.exec(f); if (m) { const st = fs.statSync(path.join(dir, f)); out.push({ id: 'b/' + f, at: st.mtimeMs, size: st.size, kind: 'daily', day: m[1] }); } } } catch (e) {}
  return out.sort((a, b) => b.at - a.at); }
function versionPath(p, id) { const [k, f] = String(id || '').split('/'); if (!f || f.includes('..') || /[\\/]/.test(f)) return null;
  const q = k === 'v' ? path.join(versionsDir(p), f) : k === 'b' ? path.join(userDir(), 'backups', f) : null; return q && fs.existsSync(q) ? q : null; }
function isCompanyFile(p) { if (typeof p !== 'string' || !CO_EXTS.includes(path.extname(p).toLowerCase())) return false; const t = path.resolve(p); const s = settings(); return [s.companiesDir].concat(s.legacyDirs || []).some(d => t.startsWith(path.resolve(d) + path.sep)) || (s.recent || []).includes(p); }
ipcMain.handle('co:boot', () => {
  const s = settings();
  if (s.lastCompany && fs.existsSync(s.lastCompany)) { try { const data = fs.readFileSync(s.lastCompany, 'utf8'); if (/"isSample":true/.test(data.slice(-400))) return null;   // the demo company is never opened by itself
    remember(s.lastCompany); seen(s.lastCompany); return { path: s.lastCompany, data }; } catch (e) {} }
  // first run after upgrading from the single-project version: turn the working data into a company file
  const legacyState = [statePath(), path.join(app.getPath('appData'), 'ClosingPack', 'state.json')].find(f => fs.existsSync(f));
  if (legacyState) { try { const data = fs.readFileSync(legacyState, 'utf8'); const o = JSON.parse(data); if (o && o.company && !o.isSample) { const p = uniquePath(coDir(), safeName(o.company.name)); writeAtomic(p, data); fs.renameSync(legacyState, legacyState + '.migrated'); remember(p); return { path: p, data }; } } catch (e) {} }
  return null;
});
/* closing the company: the file is let go (lock released) and the next start shows the welcome page */
ipcMain.handle('co:close', () => { releaseLock(); companyPath = null; const s = settings(); delete s.lastCompany; saveSettings(s); setTitle(); return true; });
ipcMain.handle('co:newPath', (e, name) => { const p = uniquePath(coDir(), safeName(name)); remember(p); return p; });
ipcMain.handle('co:save', (e, { p, data }) => { if (!isCompanyFile(p)) throw new Error('Not a company file.'); if (DELETED.has(path.resolve(p))) return false; if (!LIC_EDIT(data)) return false; if (!mayWrite(p, data)) return false;
  backupCompany(p); versionCompany(p); writeAtomic(p, data); seen(p); if (companyPath !== p) remember(p); return true; });
ipcMain.on('co:saveSync', (e, { p, data }) => { let ok = true;
  try { if (isCompanyFile(p) && !DELETED.has(path.resolve(p)) && LIC_EDIT(data)) { if (mayWrite(p, data)) { writeAtomic(p, data); seen(p); } } }
  catch (err) { ok = false; const c = conflictCopy(p, data); try { dialog.showErrorBox('BizManager could not save the company', 'The last changes could not be written to ' + p + ' (' + err.message + ').' + (c ? '\n\nThey were kept in ' + c + '.' : '')); } catch (e2) {} }
  e.returnValue = ok; });
function coList() {
  const s = settings(); const set = new Set();
  [s.companiesDir].concat(s.legacyDirs || []).forEach(d => { try { fs.readdirSync(d).filter(f => CO_EXTS.includes(path.extname(f).toLowerCase())).forEach(f => set.add(path.join(d, f))); } catch (e) {} });
  (s.recent || []).forEach(p => { if (fs.existsSync(p)) set.add(p); });
  const out = [];
  for (const p of set) { try { const st = fs.statSync(p); const o = JSON.parse(fs.readFileSync(p, 'utf8')); out.push({ path: p, name: (o.company && o.company.name) || path.basename(p, path.extname(p)), country: o.books && o.books.country || '', yearEnd: o.company && o.company.yearEnd || '', books: !!(o.books && o.books.enabled) && String((o.company || {}).dataMode || '') !== 'tb', sample: !!o.isSample, practice: !!(o.company && o.company.practice), moved: !!(o.moved && o.moved.to), key: typeof o.coKey === 'string' && /^[a-f0-9]{16,40}$/.test(o.coKey) ? o.coKey : '', updated: st.mtimeMs, file: path.basename(p) }); } catch (e) {} }
  return out.sort((a, b) => b.updated - a.updated);
}
ipcMain.handle('co:list', () => coList());
/* what a licence check says about the companies on this computer: a key per company (so a file seen by two computers through
   a shared folder counts once) and whether it has full books; the name, year end and last save only when the person has
   switched on "Show my companies' names on bizmanager.co.za". Moved and sample companies are left out. */
function coKey(c) { return c.key || ('h' + require('crypto').createHash('sha1').update([String(c.name || '').trim().toLowerCase(), c.yearEnd || '', c.country || ''].join('|')).digest('hex').slice(0, 32)); }
function deskCos() { return coList().filter(c => !c.sample && !c.moved).map(c => ({ k: coKey(c), books: !!c.books, n: c.name, ye: c.yearEnd, at: Math.floor((c.updated || 0) / 1000) })); }
ipcMain.handle('co:open', (e, p) => { if (!isCompanyFile(p) || !fs.existsSync(p)) return null; const data = fs.readFileSync(p, 'utf8'); remember(p); seen(p); return { path: p, data }; });
ipcMain.handle('co:saveAs', async (e, { data, name }) => { if (IS_DEMO(data)) return null;
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), safeName(name) + ' copy' + CO_EXT), filters: [{ name: 'BizManager company file', extensions: ['bizmanager'] }] });
  if (r.canceled || !r.filePath) return null; writeAtomic(r.filePath, data); return r.filePath;
});
ipcMain.handle('co:choose', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'BizManager company files', extensions: ['bizmanager', 'cpbooks', 'closingpack', 'json'] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  let p = r.filePaths[0]; const data = fs.readFileSync(p, 'utf8');
  if (!CO_EXTS.includes(path.extname(p).toLowerCase())) { let name = 'Company'; try { name = JSON.parse(data).company.name; } catch (e) {} p = uniquePath(coDir(), safeName(name)); writeAtomic(p, data); }
  remember(p); seen(p); return { path: p, data };
});
/* Deleting a company removes it completely from this computer: the file, its lock, its till slips, its daily backups, the
   reports saved for it (unless another company has the same name) and its place in the recent list. Nothing goes to the
   Recycle Bin. A file someone else has open cannot be deleted. */
const DELETED = new Set();
function companyFilesHere() { const s = settings(); const set = new Set();
  [s.companiesDir].concat(s.legacyDirs || []).forEach(d => { try { fs.readdirSync(d).filter(f => CO_EXTS.includes(path.extname(f).toLowerCase())).forEach(f => set.add(path.join(d, f))); } catch (e) {} });
  (s.recent || []).forEach(p => { if (fs.existsSync(p)) set.add(p); }); return [...set]; }
const coNameOf = p => { try { const fd = fs.openSync(p, 'r'); const buf = Buffer.alloc(8192); const n = fs.readSync(fd, buf, 0, 8192, 0); fs.closeSync(fd);   // the name is near the start of the file
    const m = /"company"\s*:\s*\{\s*"name"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(buf.slice(0, n).toString('utf8')); if (m) return JSON.parse(m[1]);
    const o = JSON.parse(fs.readFileSync(p, 'utf8')); return String((o.company && o.company.name) || ''); } catch (e) { return ''; } };
ipcMain.handle('co:delete', async (e, p) => {
  if (!isCompanyFile(p) || !fs.existsSync(p)) return { ok: false, error: 'That company file was not found.' };
  const cur = readLock(p);
  if ((p === companyPath && lock.ro) || (cur && cur.id !== ME.id && nowS() - (cur.beat || 0) < LOCK_STALE)) return { ok: false, error: ((cur && cur.user) || 'Someone') + (cur && cur.host ? ' on ' + cur.host : '') + ' has this company open. Ask them to close it, then try again.' };
  const name = coNameOf(p), stem = path.basename(p, path.extname(p));
  if (p === companyPath) { releaseLock(); companyPath = null; try { setTitle(); } catch (err) {} }
  DELETED.add(path.resolve(p)); KNOWN.delete(p);
  fs.rmSync(p, { force: true }); try { fs.rmSync(lockFile(p), { force: true }); } catch (err) {} try { fs.rmSync(posDirOf(p), { recursive: true, force: true }); } catch (err) {}
  const rest = companyFilesHere().filter(x => path.resolve(x) !== path.resolve(p));
  try { if (!rest.some(x => path.basename(x, path.extname(x)) === stem)) { const dir = path.join(userDir(), 'backups'); const re = new RegExp('^' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\d{4}-\\d\\d-\\d\\d\\' + CO_EXT + '$');
      for (const f of fs.readdirSync(dir).filter(f => re.test(f))) { fs.rmSync(path.join(dir, f), { force: true }); fs.rmSync(path.join(dir, f + '.pos'), { recursive: true, force: true }); } } } catch (err) {}
  try { if (name && !rest.some(x => coNameOf(x) === name)) { const base = path.resolve(settings().reportsDir); const d = path.resolve(base, safeName(name)); if (d.startsWith(base + path.sep)) fs.rmSync(d, { recursive: true, force: true }); } } catch (err) {}
  const s = settings(); s.recent = (s.recent || []).filter(x => x !== p); if (s.lastCompany === p) s.lastCompany = null; saveSettings(s);
  return { ok: true };
});
ipcMain.handle('co:trash', async (e, p) => { if (!isCompanyFile(p) || p === companyPath) return false; await shell.trashItem(p); const s = settings(); s.recent = (s.recent || []).filter(x => x !== p); saveSettings(s); return true; });
ipcMain.handle('co:openDir', () => shell.openPath(coDir()));
ipcMain.handle('co:versions', (e, p) => isCompanyFile(p) ? versionList(p) : []);
ipcMain.handle('co:restoreVersion', (e, { p, id }) => { if (!isCompanyFile(p) || !fs.existsSync(p)) return { ok: false, error: 'The company file is not there any more.' };
  const q = versionPath(p, id); if (!q) return { ok: false, error: 'That version is not there any more.' };
  const data = fs.readFileSync(q, 'utf8'); try { JSON.parse(data); } catch (err) { return { ok: false, error: 'That version cannot be read.' }; }
  if (!LIC_EDIT(data)) return { ok: false, error: 'This computer has no valid licence, so companies are view only.' }; if (!mayWrite(p, data)) return { ok: false, error: 'Someone else has this company open.' };
  versionCompany(p, true); writeAtomic(p, data); seen(p); return { ok: true, data }; });
/* ---------- the practice workspace on this computer: one practice file next to the company files ---------- */
const pmFile = () => path.join(coDir(), 'BizManager Practice.afspractice');
ipcMain.handle('pm:read', () => { const p = pmFile(); try { return { path: p, data: fs.readFileSync(p, 'utf8'), stamp: stamp(p) }; } catch (e) { return { path: p, data: null, stamp: null }; } });
ipcMain.handle('pm:write', (e, { data, stamp: base }) => { const p = pmFile(); const now = stamp(p);
  if (base !== undefined && now && base !== now) return { ok: false, conflict: true, data: fs.readFileSync(p, 'utf8'), stamp: now };
  if (fs.existsSync(p)) { try { fs.copyFileSync(p, p + '.bak'); } catch (err) {} }
  writeAtomic(p, data); return { ok: true, stamp: stamp(p) }; });
/* client logins: encrypted with Windows' own data protection for this Windows account */
ipcMain.handle('pm:enc', (e, t) => { t = String(t || ''); if (!t) return ''; try { if (safeStorage.isEncryptionAvailable()) return 'e:' + safeStorage.encryptString(t).toString('base64'); } catch (err) {} return 'p:' + Buffer.from(t, 'utf8').toString('base64'); });
ipcMain.handle('pm:dec', (e, v) => { v = String(v || ''); try { if (v.startsWith('e:')) return safeStorage.decryptString(Buffer.from(v.slice(2), 'base64')); if (v.startsWith('p:')) return Buffer.from(v.slice(2), 'base64').toString('utf8'); } catch (err) { return null; } return ''; });
/* another company file than the one open (the practice's own books): read it, or write it when nobody has it open */
ipcMain.handle('co:peek', (e, p) => { if (!isCompanyFile(p) || !fs.existsSync(p)) return null; return { path: p, data: fs.readFileSync(p, 'utf8'), stamp: stamp(p) }; });
ipcMain.handle('co:put', (e, { p, data, stamp: base }) => { if (!isCompanyFile(p) || !fs.existsSync(p)) return { ok: false, error: 'The company file is not there any more.' };
  if (p === companyPath) return { ok: false, error: 'That company is open: save it there.' };
  if (!LIC_EDIT(data)) return { ok: false, error: 'This computer has no valid licence, so companies are view only.' };
  const cur = readLock(p); if (cur && cur.id !== ME.id && nowS() - (cur.beat || 0) < LOCK_STALE) return { ok: false, error: (cur.user || 'Someone') + (cur.host ? ' on ' + cur.host : '') + ' has this company open. Try again when they close it.' };
  const now = stamp(p); if (base && now !== base) return { ok: false, conflict: true, stamp: now };
  backupCompany(p); writeAtomic(p, data); return { ok: true, stamp: stamp(p) }; });

/* ---------- point of sale: till slips next to the company file ("<company>.bizmanager.pos", one file per month) ---------- */
const posDirOf = p => p + '.pos';
function posAll(p, month) { let files = []; try { files = fs.readdirSync(posDirOf(p)).filter(f => /^\d{4}-\d\d\.jsonl$/.test(f)).sort(); } catch (e) {} if (month) files = files.filter(f => f.startsWith(month));
  const m = new Map(); for (const f of files) for (const line of fs.readFileSync(path.join(posDirOf(p), f), 'utf8').split('\n')) { if (!line) continue; try { const x = JSON.parse(line); m.set(x.id, x); } catch (e) {} } return [...m.values()]; }
function posAppend(p, x) { const month = /^\d{4}-\d\d/.test(String(x.date || '')) ? String(x.date).slice(0, 7) : new Date().toISOString().slice(0, 7); fs.mkdirSync(posDirOf(p), { recursive: true });
  const fd = fs.openSync(path.join(posDirOf(p), month + '.jsonl'), 'a'); try { fs.writeSync(fd, JSON.stringify(x) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } }
ipcMain.handle('pos:add', (e, { p, sale }) => { if (!isCompanyFile(p)) return { error: 'Not a company file.' }; if (lock.ro && lock.path === p) return { error: 'This company is open read only on this computer.' };
  if (!sale || !/^[a-f0-9]{24,40}$/.test(String(sale.id || ''))) return { error: 'The till slip is not valid.' }; if (posAll(p).some(y => y.id === sale.id)) return { ok: true, already: true }; posAppend(p, sale); return { ok: true }; });
ipcMain.handle('pos:list', (e, { p, q }) => { if (!isCompanyFile(p)) return []; q = q || {}; let a = posAll(p);
  ['shift', 'reg', 'no'].forEach(k => { if (q[k]) a = a.filter(x => x[k] === q[k]); }); if (q.from) a = a.filter(x => String(x.date) >= q.from); if (q.to) a = a.filter(x => String(x.date) <= q.to);
  return a.sort((x, y) => String(x.at).localeCompare(String(y.at))); });
/* receipt printers: silent printing to a chosen printer (58 or 80 mm roll), or the normal print window */
ipcMain.handle('pos:printers', async () => { try { return (await win.webContents.getPrintersAsync()).map(pr => ({ name: pr.name, display: pr.displayName || pr.name, isDefault: !!pr.isDefault })); } catch (e) { return []; } });
ipcMain.handle('pos:print', async (e, { html, printer, widthMM, silent }) => withHiddenPage(html, w => new Promise(res => {
  const opts = { silent: !!silent, printBackground: true, margins: { marginType: 'none' } };
  if (printer) opts.deviceName = printer; if (widthMM) opts.pageSize = { width: Math.round(widthMM * 1000), height: 297000 };
  w.webContents.print(opts, (ok, why) => res({ ok, error: ok ? null : String(why || 'The receipt was not printed.') })); })));

/* ---------- the BizManager account: signing in only fetches the licence for this computer; companies are never sent ----------
   (the token is encrypted with the Windows account) */
const DEFAULT_SERVER = EDITION ? String(EDITION.store.url).replace(/\/+$/, '') : 'https://bizmanager.co.za';
/* links to other websites open in the browser only after the person agrees, so a page cannot quietly send data out */
async function openOutside(url) { let u; try { u = new URL(url); } catch (e) { return; } if (!/^https?:$/.test(u.protocol)) return;
  if (/(^|\.)bizmanager\.com$/i.test(u.hostname) && u.protocol === 'https:') return shell.openExternal(u.href);
  const r = await dialog.showMessageBox(win || undefined, { type: 'question', buttons: ['Open in the browser', 'Cancel'], defaultId: 1, cancelId: 1, title: 'Open a link', message: 'Open this website in your browser?', detail: u.origin + (u.pathname.length > 1 ? u.pathname.slice(0, 80) : '') });
  if (r.response === 0) shell.openExternal(u.href); }
/* signing in to anything other than bizmanager.co.za (or the server already used) is confirmed in a window the page cannot click */
async function confirmServer(srv) { if (srv === DEFAULT_SERVER || srv === settings().cloudServer || !app.isPackaged) return true;
  const r = await dialog.showMessageBox(win || undefined, { type: 'warning', buttons: ['Continue', 'Cancel'], defaultId: 1, cancelId: 1, title: 'Sign in to another server', message: 'Send your email address and password to ' + new URL(srv).host + '?', detail: 'Only continue if you typed this address yourself and trust it. BizManager accounts are normally on bizmanager.co.za.' });
  return r.response === 0; }
let MEM_TOKEN = null;   // used when Windows cannot encrypt the token: it is kept for this session only, never written in plain text
function cleanServer(u) { u = String(u || '').trim().replace(/\/+$/, ''); if (!u) return DEFAULT_SERVER; if (!/^https:\/\/[^\s/]+(\/[^\s]*)?$/i.test(u) && !(!app.isPackaged && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(u))) throw new Error('Enter an address starting with https://'); return u; }
function getToken() { const s = settings(); if (!s.cloudToken) return MEM_TOKEN; try { const b = Buffer.from(s.cloudToken, 'base64'); return s.cloudTokenEnc ? safeStorage.decryptString(b) : b.toString('utf8'); } catch (e) { return null; } }
function setToken(t, user, server) { const s = settings(); MEM_TOKEN = null; if (t) { const enc = safeStorage.isEncryptionAvailable(); if (enc) { s.cloudToken = safeStorage.encryptString(t).toString('base64'); s.cloudTokenEnc = true; } else { MEM_TOKEN = t; delete s.cloudToken; delete s.cloudTokenEnc; } s.cloudUser = user; s.cloudServer = server; } else { delete s.cloudToken; delete s.cloudTokenEnc; delete s.cloudUser; } saveSettings(s); }
/* failed calls to the server are noted and sent to the administrator the next time a call gets through (Admin > System health) */
function healthNote(kind, p, st) { try { if (EDITION || /^health\//.test(String(p))) return;   // a store tool reports nothing const s = settings(); const q = Array.isArray(s.healthQ) ? s.healthQ : [];
  q.push({ k: kind, p: String(p || '').split('?')[0].replace(/[0-9a-f]{12,}/g, ':id').slice(0, 80), s: st | 0, t: Date.now() }); s.healthQ = q.slice(-20); saveSettings(s); } catch (e) {} }
let HQ_BUSY = false;
async function healthFlush(server) { if (HQ_BUSY) return; try { const q = settings().healthQ; if (!Array.isArray(q) || !q.length) return; HQ_BUSY = true;
  const r = await fetch(server + '/api/health/report', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AFS': '1', 'User-Agent': 'BizManager-Desktop/' + app.getVersion() }, body: JSON.stringify({ events: q }) });
  if (r.ok) { const s = settings(); s.healthQ = []; saveSettings(s); } } catch (e) {} HQ_BUSY = false; }
async function cloudFetch(server, method, p, body, token) {
  const headers = { 'Content-Type': 'application/json', 'X-AFS': '1', 'User-Agent': 'BizManager-Desktop/' + app.getVersion() };
  if (token) headers.Authorization = 'Bearer ' + token;
  let r; try { r = await fetch(server + '/api/' + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); } catch (e) { healthNote('net', p, 0); return { status: 0, json: { error: 'Could not reach ' + server + '. Check your internet connection.' } }; }
  let j = null; try { j = await r.json(); } catch (e) {}
  // a web page where the server's answer should be: the host's security check stood in the way (it only lets browsers through)
  if (!j && /text\/html/i.test(r.headers.get('content-type') || '')) { healthNote('wall', p, r.status); return { status: r.status, wall: true, json: { error: 'The website\'s security check did not let the app through. Nothing is wrong with your password. Please tell BizManager support.' } }; }
  if (r.status >= 500) healthNote('http', p, r.status); else healthFlush(server);
  return { status: r.status, json: j || {} };
}
const LIC = require('./licence')({ settings, saveSettings, cloudFetch, getToken, getWin: () => (REMOTE ? null : win), defaultServer: DEFAULT_SERVER, healthNote, serverInfo: () => { if (!SERVER) return null; const i = SERVER.info(); return { users: i.users, active: i.active, seats: i.seats, companies: i.companies }; }, companyDirs: () => { const s = settings(); return [s.companiesDir].concat(s.legacyDirs || []); }, deskCos });
/* the main process also refuses changes the licence does not allow (the page shows companies view only then). The demo
   company is never written to a file: it can be tried out freely, but nothing of it is ever saved. */
const IS_DEMO = data => { if (typeof data !== 'string' || !data.includes('"isSample":true')) return false; try { return JSON.parse(data).isSample === true; } catch (e) { return false; } };
const LIC_EDIT = data => { if (IS_DEMO(data)) return false; try { if (LIC.status().ok) return true; } catch (e) {} return false; };
AUTH = require('./auth')({ app, settings, saveSettings, cloudFetch, cleanServer, defaultServer: DEFAULT_SERVER, getWin: () => (REMOTE ? null : win), licence: LIC,
  setLicenceToken: (t, user) => setToken(t, user, settings().cloudServer || DEFAULT_SERVER), hasLicenceToken: () => !!getToken(), getLicenceToken: () => getToken(), deviceId: () => LIC.deviceId(),
  testMode: !app.isPackaged && process.env.AFS_TEST_NOAUTH === '1' });
LIC.setOnAccount(u => AUTH && AUTH.syncAccount(u));
async function updatesNative() {
  const i = await LIC.checkUpdate(); if (!i.ok) return dialog.showMessageBox(win, { type: 'info', message: i.error || 'Could not check for updates.' });
  if (!i.available) return dialog.showMessageBox(win, { type: 'info', message: 'You have the latest version of BizManager (' + i.current + ').' });
  const r = await dialog.showMessageBox(win, { type: 'info', message: 'BizManager ' + i.version + ' is ready to install.', detail: (i.notes || '') + '\n\nBizManager downloads it, checks its digital signature, installs it and opens again.', buttons: ['Update now', 'Later'], defaultId: 0, cancelId: 1 });
  if (r.response === 0) { const x = await LIC.installUpdate(); if (!x.ok) dialog.showMessageBox(win, { type: 'warning', message: x.error }); } }

/* ================================================================ the BizManager Company Server on this computer
   Runs inside this app (no separate installation). Its data folder holds the companies, people and daily backups. */
const SRVCORE = require('./server/core');
let SERVER = null, CORE = null, tray = null, srvLockT = null, trayNoted = false;
// a folder that OneDrive (or another sync program) copies around is no place for a live server's data
const synced = d => /[\\/](OneDrive|Dropbox|Google Drive|iCloudDrive)([ -][^\\/]*)?([\\/]|$)/i.test(String(d || ''));
const srvCfg = () => Object.assign({ port: 8780, dataDir: synced(app.getPath('documents')) ? path.join(userDir(), 'Company server data') : path.join(app.getPath('documents'), 'BizManager Server'), autostart: false, running: false }, settings().server || {});
function saveSrv(patch) { const s = settings(); s.server = Object.assign(srvCfg(), patch); saveSettings(s); }
function srvLog(m) { try { const f = path.join(srvCfg().dataDir, 'server.log'); fs.appendFileSync(f, new Date().toISOString() + ' ' + m + '\n'); if (fs.statSync(f).size > 2e6) fs.renameSync(f, f + '.old'); } catch (e) {} }
function core() { const c = srvCfg(); if (!CORE || CORE.dataDir !== c.dataDir || (!SERVER && !fs.existsSync(path.join(c.dataDir, 'bizmanager-server.json')))) CORE = SRVCORE.createServer({ dataDir: c.dataDir, version: app.getVersion(), webDir: path.join(__dirname, 'server', 'web'), licence: () => LIC.status(), log: srvLog }); return CORE; }
function addresses(port) { const out = ['https://' + os.hostname() + ':' + port]; const nets = os.networkInterfaces();
  for (const k of Object.keys(nets)) for (const n of nets[k] || []) if (n.family === 'IPv4' && !n.internal && !/^169\.254\./.test(n.address)) out.push('https://' + n.address + ':' + port); return out; }
// one server per data folder: a second computer pointed at the same folder is refused
const srvLockFile = () => path.join(srvCfg().dataDir, 'server.lock');
function takeSrvLock() { const f = srvLockFile(); let cur = null; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (cur && (cur.host !== os.hostname() || cur.pid !== process.pid) && Date.now() / 1000 - (cur.beat || 0) < 120) return 'The company server is already running from this data folder on ' + cur.host + '. Run only one server per data folder.';
  const beat = () => { try { fs.writeFileSync(f, JSON.stringify({ host: os.hostname(), pid: process.pid, beat: Math.floor(Date.now() / 1000) })); } catch (e) {} };
  beat(); clearInterval(srvLockT); srvLockT = setInterval(beat, 30000); return null; }
function releaseSrvLock() { clearInterval(srvLockT); try { const cur = JSON.parse(fs.readFileSync(srvLockFile(), 'utf8')); if (cur.pid === process.pid && cur.host === os.hostname()) fs.unlinkSync(srvLockFile()); } catch (e) {} }
async function startServer() {
  if (SERVER) return { ok: true };
  const L = LIC.status(); if (!L.ok) return { ok: false, error: 'The company server needs an active licence on this computer. ' + (L.reason || '') };
  const c = srvCfg(); try { fs.mkdirSync(c.dataDir, { recursive: true }); } catch (e) { return { ok: false, error: 'The data folder cannot be created: ' + e.message }; }
  const lk = takeSrvLock(); if (lk) return { ok: false, error: lk };
  const k = core();
  try { await k.start(c.port); } catch (e) { releaseSrvLock(); return { ok: false, error: e.code === 'EADDRINUSE' ? 'Port ' + c.port + ' is already used by another program on this computer. Choose another port (for example 8781).' : e.code === 'EACCES' ? 'Windows did not allow BizManager to use port ' + c.port + '. Choose a port above 1024.' : e.message }; }
  SERVER = k; saveSrv({ running: true }); srvLog('started on port ' + c.port); makeTray(); LIC.refresh().catch(() => {}); return { ok: true };
}
async function stopServer() { if (!SERVER) return; await SERVER.stop(); SERVER = null; releaseSrvLock(); saveSrv({ running: false }); srvLog('stopped'); if (tray) { tray.destroy(); tray = null; } }
function showWin() { if (!win) createWindow(); else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } }
function makeTray() {
  if (tray) return; try { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'renderer', process.platform === 'win32' ? 'icon.ico' : 'icon.png'))); } catch (e) { return; }
  const port = srvCfg().port;
  tray.setToolTip('BizManager Company Server · ' + addresses(port)[0]);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'BizManager Company Server is running', enabled: false }, { label: addresses(port)[0], enabled: false }, { type: 'separator' },
    { label: 'Open BizManager', click: showWin }, { label: 'Open the server in a browser', click: () => shell.openExternal('http://localhost:' + port + '/') }, { type: 'separator' },
    { label: 'Stop the server and exit', click: async () => { await stopServer(); quitting = true; app.quit(); } }]));
  tray.on('double-click', showWin);
}
function trayNote() { if (trayNoted) return; trayNoted = true; try { new Notification({ title: 'BizManager Company Server is still running', body: 'People on your network can keep working. Right-click the BizManager icon next to the clock to open BizManager or stop the server.' }).show(); } catch (e) {} }
function setAutostart(on) { try { app.setLoginItemSettings({ openAtLogin: !!on, args: on ? ['--server'] : [] }); } catch (e) {} saveSrv({ autostart: !!on }); }
ipcMain.handle('srv:status', () => { const c = srvCfg(); let info = {}; try { info = core().info(); } catch (e) { info = { error: e.message }; }
  return Object.assign(info, { code: info.tls ? info.tls.code : null, running: !!SERVER, port: c.port, dataDir: c.dataDir, addresses: SERVER ? addresses(c.port) : [], autostart: !!c.autostart, hasAdmin: (info.users || 0) > 0, lastServer: settings().lastServer || '' }); });
ipcMain.handle('srv:start', () => startServer());
ipcMain.handle('srv:stop', () => stopServer().then(() => ({ ok: true })));
ipcMain.handle('srv:setup', (e, o) => core().createAdmin(String(o.name || ''), String(o.email || ''), String(o.password || '')));
ipcMain.handle('srv:config', (e, o) => { if (o.port !== undefined) { const p = parseInt(o.port, 10); if (p >= 1024 && p <= 65535 && !SERVER) saveSrv({ port: p }); } if (o.autostart !== undefined) setAutostart(o.autostart); return { ok: true }; });
ipcMain.handle('srv:chooseDir', async (e, kind) => {
  if (kind === 'data' && SERVER) return { error: 'Stop the server before moving its data folder.' };
  const r = await dialog.showOpenDialog(win, { title: kind === 'data' ? 'Folder for the company server data (on this computer)' : 'Folder for the daily backups', properties: ['openDirectory', 'createDirectory'], defaultPath: kind === 'data' ? srvCfg().dataDir : core().info().backupDir });
  if (r.canceled || !r.filePaths[0]) return null;
  if (kind === 'data' && synced(r.filePaths[0])) return { error: 'That folder is kept in sync by OneDrive or a similar program, which can damage a live server\'s data. Choose a folder outside it (for example C:\\BizManager Server). Daily backups can go to a synced folder.' };
  if (kind === 'data') { saveSrv({ dataDir: r.filePaths[0] }); CORE = null; } else core().setBackupDir(r.filePaths[0]);
  return { ok: true }; });
ipcMain.handle('srv:browser', () => shell.openExternal('http://localhost:' + srvCfg().port + '/'));
ipcMain.handle('srv:adminLink', () => core().adminResetLink('http://localhost:' + srvCfg().port));
/* connecting this window to a company server: always encrypted, except to the server on this same computer. The server's
   certificate is its own; the first time, the person compares its security code with the one shown on the server computer,
   and from then on only that certificate is accepted for that server (nobody else on the network can pose as it). */
const { isLoopHost, cleanUrl, explain: explainConn } = require('./server/diagnose');
const shortCode = fp => Buffer.from(String(fp).replace(/^sha256\//, ''), 'base64').toString('hex').toUpperCase().slice(0, 16).match(/.{4}/g).join('-');
const pins = () => settings().serverPins || {};
function trusted(origin) { try { const x = new URL(origin); return x.protocol === 'http:' ? isLoopHost(x.hostname) : !!pins()[x.hostname.toLowerCase()]; } catch (e) { return false; } }
function probe(url) { return new Promise(res => { const x = new URL(url + '/api/health'); const lib = x.protocol === 'https:' ? require('https') : require('http');
  const q = lib.request({ host: x.hostname.replace(/^\[|\]$/g, ''), port: x.port, path: x.pathname, method: 'GET', rejectUnauthorized: false, timeout: 6000, servername: require('net').isIP(x.hostname) ? undefined : x.hostname }, r => {
    let fp = null; try { const c = r.socket.getPeerCertificate && r.socket.getPeerCertificate(); if (c && c.raw) fp = 'sha256/' + require('crypto').createHash('sha256').update(c.raw).digest('base64'); } catch (e) {}
    let d = ''; r.on('data', b => { if (d.length < 1e5) d += b; }); r.on('end', () => { let j = null; try { j = JSON.parse(d); } catch (e) {} res({ ok: r.statusCode === 200, j, fp }); }); });
  q.on('timeout', () => q.destroy(new Error('timeout'))); q.on('error', e => res({ ok: false, error: e.message, code: e.code || (/timeout/.test(e.message) ? 'timeout' : '') })); q.end(); }); }
async function connectTo(u) {
  const url = cleanUrl(u); if (!url) return { ok: false, error: 'Enter the server address, for example OFFICE-SERVER:8780' };
  const r = await probe(url);
  if (!r.ok || !r.j) return { ok: false, error: 'No BizManager Company Server answered at ' + url + '. Check the address, that the server computer is on and BizManager is running on it (version 1.20.5 or later), and that you are on the office network.' };
  if (!r.j.selfhost) return { ok: false, error: url + ' is not an BizManager Company Server.' };
  const host = new URL(url).hostname.toLowerCase();
  if (url.startsWith('https:')) {
    if (!r.fp) return { ok: false, error: 'The server at ' + url + ' did not identify itself.' };
    const had = pins()[host];
    if (had !== r.fp) {
      const auto = !app.isPackaged && process.env.AFS_TEST_TRUST === '1';
      if (!auto) { const b = await dialog.showMessageBox(win, { type: had ? 'warning' : 'question', title: 'Company server', message: had ? 'The security code of ' + host + ' has changed.' : 'Check the security code of the company server', detail: (had ? 'This can happen when the server computer was set up again, but it can also mean that another computer is pretending to be the server. Only continue if the administrator confirms the new code.\n\n' : 'On the server computer, open BizManager, Company server: it shows a security code. Continue only if it is exactly the same as this one.\n\n') + 'Security code: ' + shortCode(r.fp), buttons: ['It matches, connect', 'Cancel'], defaultId: 1, cancelId: 1 });
        if (b.response !== 0) return { ok: false, error: 'Not connected: the security code was not confirmed.' }; }
      const s0 = settings(); s0.serverPins = Object.assign({}, s0.serverPins, { [host]: r.fp }); saveSettings(s0);
    }
  }
  const s = settings(); s.mode = 'connect'; s.connect = url; s.lastServer = url; saveSettings(s); setTimeout(() => createWindow(), 50); return { ok: true, name: r.j.name };
}
/* the window's own connection to the server accepts exactly the pinned certificate */
function pinSession(ses) { if (pinSession.done && pinSession.done.has(ses)) return; (pinSession.done = pinSession.done || new WeakSet()).add(ses);
  let ready = Promise.resolve(); try { ready = ses.setProxy({ mode: 'direct' }); } catch (e) {}   // the company server is on the office network: never through a proxy
  ses.setCertificateVerifyProc((req, cb) => { const want = pins()[String(req.hostname || '').toLowerCase()]; if (!want) return cb(-3); cb(req.certificate && req.certificate.fingerprint === want ? 0 : -2); }); return ready; }
/* test a server address without connecting to it, and say in plain words what is wrong when it fails */
ipcMain.handle('conn:check', async (e, u) => {
  const url = cleanUrl(u); if (!url) return { ok: false, explain: explainConn('other', ''), error: 'Type the address of the server.' };
  const r = await probe(url);
  if (!r.ok || !r.j) return { ok: false, url, explain: explainConn(r.code || (r.error ? '' : 'notserver'), url), error: r.error || '' };
  if (!r.j.selfhost) return { ok: false, url, explain: explainConn('notserver', url) };
  return { ok: true, url, name: r.j.name || '', code: r.fp ? shortCode(r.fp) : null, pinned: !!(r.fp && pins()[new URL(url).hostname.toLowerCase()] === r.fp) };
});
ipcMain.handle('conn:connect', (e, u) => connectTo(u));
ipcMain.handle('srv:wizard', () => { const c = srvCfg(); const d = require('./server/diagnose'); return { host: os.hostname(), port: c.port, firewall: d.firewallSteps(c.port), command: d.firewallCommand(c.port), team: (info => d.teamMessage({ addresses: SERVER ? addresses(c.port) : [], code: info && info.tls ? info.tls.code : '' }))((() => { try { return core().info(); } catch (e) { return null; } })()) }; });
ipcMain.handle('conn:local', () => SERVER ? connectTo('http://localhost:' + srvCfg().port) : { ok: false, error: 'The server is not running.' });
ipcMain.handle('conn:disconnect', () => { disconnect(); return true; });
ipcMain.handle('app:version', () => app.getVersion());
/* the statutory rates published on bizmanager.co.za: public figures only; nothing about this computer or its companies is sent */
let STAT_C = null;
ipcMain.handle('stat:fetch', async () => { if (EDITION) return null;   /* a store tool's rates are the buyer's own */ if (STAT_C && Date.now() - STAT_C.t < 30 * 60e3) return STAT_C.j;
  try { const r = await fetch(((!app.isPackaged && process.env.AFS_STAT_SERVER) || DEFAULT_SERVER) + '/api/stat', { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'BizManager-Desktop/' + app.getVersion() } });
    if (!r.ok) return null; const j = await r.json(); if (!j || typeof j.ver !== 'number') return null; STAT_C = { t: Date.now(), j }; return j; } catch (e) { return null; } });
ipcMain.handle('cloud:info', () => { const s = settings(); return { server: s.cloudServer || DEFAULT_SERVER, signedIn: !!getToken(), user: s.cloudUser || null, encrypted: !!s.cloudTokenEnc }; });
ipcMain.handle('cloud:login', async (e, { server, email, password }) => {
  let srv; try { srv = cleanServer(server); } catch (err) { return { status: 400, json: { error: err.message } }; }
  if (!(await confirmServer(srv))) return { status: 400, json: { error: 'Sign-in cancelled.' } };
  const r = await cloudFetch(srv, 'POST', 'auth/login', { email, password, client: 'desktop' });
  if (r.status === 200 && r.json.token) { setToken(r.json.token, r.json.user, srv); delete r.json.token; r.licence = await LIC.refresh(); }
  return r;
});
ipcMain.handle('cloud:register', async (e, { server, name, email, password, kind, firmName, terms }) => {
  let srv; try { srv = cleanServer(server); } catch (err) { return { status: 400, json: { error: err.message } }; }
  if (!(await confirmServer(srv))) return { status: 400, json: { error: 'Sign-in cancelled.' } };
  const r = await cloudFetch(srv, 'POST', 'auth/register', { name, email, password, kind: kind === 'accountant' ? 'accountant' : 'business', firmName, client: 'desktop', terms: !!terms });
  if (r.status === 200 && r.json.token) { setToken(r.json.token, r.json.user, srv); delete r.json.token; r.licence = await LIC.refresh(); }
  return r;
});
// help and support: tickets and announcements on bizmanager.co.za, with the signed-in account
ipcMain.handle('support:call', async (e, { method, path: p, body }) => { if (!/^(desk\/reviews(\/[a-f0-9]{24,64}\/(messages|seen|applied))?|desk\/licence|support\/tickets(\/[a-f0-9]{24,64}(\/(reply|close))?)?|announcements(\?app=desktop)?|announcements\/[a-f0-9]{24,64}\/dismiss|support\/usage|companies|companies\/[a-f0-9]{24,64}(\/(members|pos\/import|pos\/sales(\?[a-z0-9=&\-]*)?))?)$/.test(String(p || '')) || !['GET', 'POST', 'PUT'].includes(method) || (method === 'PUT' && !/^companies\/[a-f0-9]{24,64}$/.test(String(p)))) return { status: 400, json: { error: 'Not allowed.' } };
  const s = settings(); const t = getToken(); if (!t) return { status: 401, json: { error: 'Sign in to your BizManager account on the Licence page first.' } };
  return cloudFetch(s.cloudServer || DEFAULT_SERVER, method, p, method === 'GET' ? undefined : (body || {}), t); });
ipcMain.handle('cloud:logout', async () => { const s = settings(); const t = getToken(); if (t) await cloudFetch(s.cloudServer || DEFAULT_SERVER, 'POST', 'auth/logout', {}, t); setToken(null); return true; });   // the licence stays: it keeps working offline until its next check
// Render an HTML document in a hidden window, then PDF or print it
/* a document being printed may load only itself, embedded images and the app's own fonts: nothing else on this computer */
const PRINT_OK = new Set(); let printGuarded = false;
function printGuard(ses, docUrl) { PRINT_OK.add(docUrl); if (printGuarded) return; printGuarded = true; const appDir = require('url').pathToFileURL(path.join(__dirname, 'renderer')).href + '/';
  ses.webRequest.onBeforeRequest((d, cb) => { const u = d.url; cb({ cancel: !(PRINT_OK.has(u.split('#')[0]) || /^(data|blob|devtools|chrome):/i.test(u) || (u.startsWith(appDir) && /\.(woff2?|ttf|otf|png|jpe?g|svg|css)$/i.test(u.split('?')[0]))) }); }); }
async function withHiddenPage(html, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bizmanager-'));
  const file = path.join(tmpDir, 'doc.html');
  fs.writeFileSync(file, html, 'utf8');
  const w = new BrowserWindow({ show: false, width: 1100, height: 1400, webPreferences: { sandbox: true, contextIsolation: true, javascript: false, partition: 'afs-print' } });
  printGuard(w.webContents.session, require('url').pathToFileURL(file).href);
  try {
    await w.loadFile(file);
    await new Promise(r => setTimeout(r, 250)); // let fonts settle
    return await fn(w);
  } finally { PRINT_OK.delete(require('url').pathToFileURL(file).href); w.destroy(); fs.rmSync(tmpDir, { recursive: true, force: true }); }
}
const footer = label => `<div style="width:100%;font-size:7.5px;color:#666;font-family:Georgia,serif;padding:0 14mm;display:flex;justify-content:space-between"><span>${String(label).replace(/[<>&]/g, '')}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
ipcMain.handle('pdf:render', async (e, { html, landscape, footerLabel }) => {
  const buf = await withHiddenPage(html, w => w.webContents.printToPDF({
    pageSize: 'A4', landscape: !!landscape, printBackground: true,
    margins: { top: 0.55, bottom: 0.7, left: 0.55, right: 0.55 },
    displayHeaderFooter: !!footerLabel, headerTemplate: '<div></div>', footerTemplate: footer(footerLabel || '')
  }));
  return new Uint8Array(buf);
});
ipcMain.handle('pdf:print', async (e, { html }) => withHiddenPage(html, w => new Promise(res => w.webContents.print({ silent: false, printBackground: true }, ok => res(ok)))));
// Save what the main window currently shows (e.g. the dashboard with its charts)
ipcMain.handle('pdf:window', async (e, { landscape }) => new Uint8Array(await win.webContents.printToPDF({ pageSize: 'A4', landscape: !!landscape, printBackground: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } })));

// Reports archive
function insideReports(p) { const base = path.resolve(settings().reportsDir); const t = path.resolve(p); return t === base || t.startsWith(base + path.sep); }
ipcMain.handle('reports:dir', () => settings().reportsDir);
ipcMain.handle('reports:chooseDir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose where to keep saved reports', properties: ['openDirectory', 'createDirectory'], defaultPath: settings().reportsDir });
  if (r.canceled || !r.filePaths[0]) return null;
  const s = settings(); s.reportsDir = r.filePaths[0]; saveSettings(s); return s.reportsDir;
});
ipcMain.handle('reports:write', async (e, { company, period, files }) => {
  const dir = path.join(settings().reportsDir, safeName(company), safeName(period));
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  const OK_EXT = ['.pdf', '.xlsx', '.xls', '.docx', '.doc', '.csv', '.html', '.htm', '.zip', '.json', '.txt', '.xml', '.png'];
  for (const f of files) {
    if (!OK_EXT.includes(path.extname(String(f.name || '')).toLowerCase())) throw new Error('Reports can only be saved as documents (' + String(f.name || '').slice(0, 60) + ').');
    let target = path.join(dir, safeName(f.name));
    const ext = path.extname(target), stem = target.slice(0, target.length - ext.length);
    let i = 2; while (fs.existsSync(target)) target = `${stem} (${i++})${ext}`;
    fs.writeFileSync(target, toBuf(f.data)); written.push(target);
  }
  return { dir, written };
});
ipcMain.handle('reports:list', () => {
  const base = settings().reportsDir; const out = [];
  const walk = (d, depth) => { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const en of ents) { const p = path.join(d, en.name); if (en.isDirectory()) { if (depth < 3) walk(p, depth + 1); } else if (!en.name.startsWith('.')) { const st = fs.statSync(p); out.push({ path: p, rel: path.relative(base, p), name: en.name, size: st.size, mtime: st.mtimeMs }); } } };
  walk(base, 0); out.sort((a, b) => b.mtime - a.mtime); return { base, files: out };
});
ipcMain.handle('shell:open', (e, p) => { if (!(insideReports(p) || p === settings().reportsDir)) return 'not allowed'; let isDir = false; try { isDir = fs.statSync(p).isDirectory(); } catch (e2) {}
  if (!isDir && !['.pdf', '.xlsx', '.docx', '.csv', '.zip', '.json', '.txt', '.xml', '.png'].includes(path.extname(p).toLowerCase())) { shell.showItemInFolder(p); return ''; } return shell.openPath(p); });   // older formats that can carry macros or scripts are shown, not opened
ipcMain.handle('shell:show', (e, p) => { if (insideReports(p)) shell.showItemInFolder(p); return true; });
ipcMain.handle('shell:openReportsDir', () => { const d = settings().reportsDir; fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });
ipcMain.handle('reports:trash', async (e, p) => { if (!insideReports(p)) return false; await shell.trashItem(p); return true; });

app.on('second-instance', () => showWin());
app.on('before-quit', () => { quitting = true; });
app.whenReady().then(async () => { migrateFromClosingPack(); const bg = process.argv.includes('--server');
  const c = srvCfg(); if (bg || c.running) { const r = await startServer(); if (!r.ok && bg) dialog.showErrorBox('BizManager Company Server', r.error); }
  createWindow({ hidden: bg && !!SERVER }); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !SERVER) app.quit(); });
app.on('will-quit', () => { if (SERVER) { try { SERVER.stop(); } catch (e) {} releaseSrvLock(); } });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
