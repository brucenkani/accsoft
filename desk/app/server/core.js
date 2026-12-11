// BizManager Company Server: the BizManager online service, run on a computer in the office instead of on bizmanager.co.za.
// Everyone on the company network signs in from a browser or the desktop app and works on the same companies at the
// same time. Companies, users and backups stay in a folder on that computer: nothing is sent to bizmanager.co.za.
// Plain Node (no Electron), so it can be tested on its own. Same rules as server/api/index.php.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const ACC = require('./access');
const TLS = require('./tls');
const net = require('net');
const https = require('https');

const RANK = { viewer: 1, bookkeeper: 2, accountant: 3, admin: 4, owner: 5 };
const COMPANY_ROLES = ['admin', 'accountant', 'bookkeeper', 'viewer'];
const FIRM_ROLES = ['admin', 'staff'];
const SESSION_DAYS = 30, DESKTOP_DAYS = 180, SNAPSHOTS_KEPT = 30, BACKUPS_KEPT = 30;
const now = () => Math.floor(Date.now() / 1000);
const rid = (n = 12) => crypto.randomBytes(n).toString('hex');
const th = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const J = x => JSON.stringify(x);

class HttpErr extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra || {}; } }
const fail = (msg, status = 400, extra) => { throw new HttpErr(status, msg, extra); };
class Done { constructor(status, body) { this.status = status; this.body = body; } }
const out = (body, status = 200) => { throw new Done(status, body); };

function writeAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp-' + process.pid + '-' + rid(3);
  const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, p);
}
const readJSON = (p, fb) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return fb; } };

/* ---------------------------------------------------------------- passwords */
function hashPw(p) { const salt = crypto.randomBytes(16); const h = crypto.scryptSync(String(p), salt, 32, { N: 16384, r: 8, p: 1 }); return 's1$' + salt.toString('hex') + '$' + h.toString('hex'); }
function checkPw(p, stored) {
  const m = /^s1\$([a-f0-9]+)\$([a-f0-9]+)$/.exec(String(stored || ''));
  const salt = m ? Buffer.from(m[1], 'hex') : Buffer.alloc(16); const want = m ? Buffer.from(m[2], 'hex') : Buffer.alloc(32);
  const h = crypto.scryptSync(String(p || ''), salt, 32, { N: 16384, r: 8, p: 1 });   // the same work whether or not the account exists
  return !!m && crypto.timingSafeEqual(h, want);
}
function passwordOk(p) {
  p = String(p || '');
  if (p.length < 10) return 'Use at least 10 characters for your password.';
  if (p.length > 200) return 'That password is too long.';
  if (/^(.)\1+$/.test(p) || ['password123', '1234567890', 'qwertyuiop', 'bizmanager123'].includes(p.toLowerCase())) return 'Choose a less predictable password.';
  return null;
}
const emailOk = e => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e) && e.length <= 190;
const normEmail = e => String(e || '').trim().toLowerCase();
const cleanName = n => String(n || '').replace(/[<>"]|[a-z]+:\/\//gi, '').replace(/\s+/g, ' ').trim();
const str = (b, k, max = 200) => (b && typeof b[k] === 'string' ? b[k] : (b && typeof b[k] === 'number' ? String(b[k]) : '')).slice(0, max);

/* ---------------------------------------------------------------- company data rules (as index.php) */
function validCompany(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
  const obj = x => x && typeof x === 'object';
  if (!obj(d.company) || !obj(d.accounts)) return false;
  for (const k of ['classes', 'tb', 'monthly', 'supp', 'narr', 'settings']) if (d[k] !== undefined && d[k] !== null && !obj(d[k])) return false;
  if (d.books !== undefined && d.books !== null) {
    if (!obj(d.books)) return false;
    for (const k of ['docs', 'customers', 'suppliers', 'items', 'banks', 'employees', 'audit', 'numbering']) if (d.books[k] !== undefined && d.books[k] !== null && !obj(d.books[k])) return false;
    for (const arr of Object.values(d.books.docs || {})) { if (!obj(arr)) return false; for (const doc of Object.values(arr)) if (!obj(doc)) return false; }
  }
  return true;
}
const summaryOf = d => ({ name: String((d.company || {}).name || 'Company').slice(0, 160), country: String((d.books || {}).country || '').slice(0, 8), year_end: String((d.company || {}).yearEnd || '').slice(0, 10) });
const nn = x => x === undefined ? null : x;
function protectedParts(d) {
  const b = d.books || {};
  return J([nn(d.company), nn(d.settings), nn(d.classes), nn(b.lockDate), nn(b.controls), nn(b.taxCodes), nn((b.payroll || {}).tables),
    (Array.isArray(b.items) ? b.items : []).map(i => [nn(i && i.id), nn(i && i.openQty), nn(i && i.openCost)]), nn(b.vatRegistered), nn(b.vatNo), nn(b.vatPeriod), nn(b.country), nn(b.startDate), nn(d.accounts),
    nn(d.tb), nn(d.monthly), nn(d.supp), nn(d.narr), nn(((b.pos || {}).cfg))]);
}
function bookkeeperCheck(old, neu, lockApplies = true) {
  for (const arr of Object.values((neu.books || {}).docs || {})) { const seen = new Set();
    for (const d of Object.values(arr)) { const id = d && (typeof d.id === 'string' || typeof d.id === 'number') ? String(d.id) : ''; if (!id || seen.has(id)) return 'Every transaction needs a unique reference. Reload the company and try again.'; seen.add(id); } }
  const lock = lockApplies ? String((old.books || {}).lockDate || '') : '';
  if (lock) {
    const lk = r => (Array.isArray(r) ? r : []).filter(x => x && typeof x === 'object' && String(x.date || '') <= lock);
    if (J(lk((old.books || {}).recs)) !== J(lk((neu.books || {}).recs))) return 'Bank reconciliations on or before ' + lock + ' are locked.';
    const od = (old.books || {}).docs || {}, nd = (neu.books || {}).docs || {};
    for (const t of new Set([...Object.keys(od), ...Object.keys(nd)])) {
      const a = {}, b = {}; Object.values(od[t] || {}).forEach(d => { if (d && d.id !== undefined) a[String(d.id)] = d; }); Object.values(nd[t] || {}).forEach(d => { if (d && d.id !== undefined) b[String(d.id)] = d; });
      for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[id], y = b[id]; if (J(x) === J(y)) continue;
        for (const dt of [x && x.date, y && y.date].filter(Boolean).map(String)) if (dt <= lock) return 'Transactions dated on or before ' + lock + ' are locked. Ask the owner or accountant.'; }
    }
  }
  const oa = (old.books || {}).audit || [], na = (neu.books || {}).audit || [];
  if (!Array.isArray(oa) || !Array.isArray(na)) return 'The audit trail cannot be changed.';
  // entries are only ever added at the end (a save adds at most 1 000); the oldest are dropped only to stay at 5 000
  const n = oa.length, m = na.length;
  if (m > 5000) return 'The audit trail cannot be changed.';
  if (n) {
    const last = J(oa[n - 1]); let j = -1; for (let k = Math.min(m, n) - 1; k >= 0; k--) if (J(na[k]) === last) { j = k; break; }
    if (j < 0) return 'The audit trail cannot be changed.';
    const kept = j + 1, dropped = n - kept, added = m - kept;
    if (J(na.slice(0, kept)) !== J(oa.slice(dropped))) return 'The audit trail cannot be changed.';
    if (added > 1000) return 'Too many changes at once. Save more often.';
    if (dropped > 0 && m !== 5000) return 'The audit trail cannot be changed.';
    if (dropped > added) return 'The audit trail cannot be changed.';
  }
  return null;
}
function changeSummary(old, neu) {
  const parts = []; const od = (old.books || {}).docs || {}, nd = (neu.books || {}).docs || {};
  const labels = { inv: 'invoice', crn: 'credit note', rcp: 'receipt', quote: 'quote', po: 'purchase order', sinv: 'supplier invoice', sret: 'supplier return', spay: 'supplier payment', bank: 'bank transaction', trf: 'transfer', jnl: 'journal', adj: 'stock adjustment', payrun: 'pay run' };
  for (const [k, l] of Object.entries(labels)) { const a = Array.isArray(od[k]) ? od[k].length : 0, b = Array.isArray(nd[k]) ? nd[k].length : 0;
    if (b > a) parts.push((b - a) + ' ' + l + (b - a > 1 ? 's' : '') + ' added'); else if (b < a) parts.push((a - b) + ' ' + l + (a - b > 1 ? 's' : '') + ' removed'); }
  for (const k of ['customers', 'suppliers', 'items', 'employees']) if (J((old.books || {})[k] || []) !== J((neu.books || {})[k] || [])) parts.push(k + ' updated');
  if (J(old.tb || []) !== J(neu.tb || [])) parts.push('trial balance updated');
  if (protectedParts(old) !== protectedParts(neu)) parts.push('settings updated');
  return parts.length ? parts.slice(0, 6).join(', ') : 'changes saved';
}
const activeTills = d => ((((d.books || {}).pos || {}).cfg || {}).registers || []).filter(r => r && typeof r === 'object' && r.active !== false).length;
const activeEmployees = d => ((d.books || {}).employees || []).filter(x => x && typeof x === 'object' && x.active !== false).length;

/* ================================================================= the server */
function createServer(opt) {
  const dataDir = opt.dataDir;
  const version = opt.version || '0.0.0';
  const licence = opt.licence || (() => ({ ok: true, planName: 'Company server', limits: { users: 999, companies: 999, employees: 9999, tbClients: true } }));
  const log = opt.log || (() => {});
  fs.mkdirSync(path.join(dataDir, 'companies'), { recursive: true });
  const P = { db: path.join(dataDir, 'bizmanager-server.json'), co: id => path.join(dataDir, 'companies', id + '.json'), snap: (id, v) => path.join(dataDir, 'snapshots', id, v + '.json'), secret: path.join(dataDir, 'server.key') };
  const cfgFile = path.join(dataDir, 'server-settings.json');
  const cfg = () => Object.assign({ name: 'BizManager Company Server', backupDir: path.join(dataDir, 'backups') }, readJSON(cfgFile, {}));
  let db = readJSON(P.db, null);
  const fresh = { users: [], sessions: [], tokens: [], firms: [], firm_members: [], companies: [], company_members: [], assign: [], invites: [], activity: [], vault: [] };
  db = Object.assign(fresh, db || {});
  let dirty = false;
  const persist = () => { writeAtomic(P.db, J(db)); dirty = false; };
  if (!fs.existsSync(P.db)) persist();
  const secret = () => { if (!fs.existsSync(P.secret)) writeAtomic(P.secret, rid(32)); return crypto.createHash('sha256').update('afs-fiscal|' + fs.readFileSync(P.secret, 'utf8').trim()).digest(); };
  const presence = new Map();   // company id → Map(user id → last seen)
  const throttles = new Map();
  function throttle(key, max, windowS) { const t = now(); const a = (throttles.get(key) || []).filter(x => x > t - windowS); if (a.length >= max) fail('Too many attempts. Please wait a few minutes and try again.', 429); a.push(t); throttles.set(key, a); }

  /* ---------- lookups ---------- */
  const userById = id => db.users.find(u => u.id === id) || null;
  const nameOf = id => { const u = userById(id); return u ? u.name : null; };
  const publicUser = u => ({ id: u.id, email: u.email, name: u.name, kind: u.kind, verified: true, admin: !!u.admin });
  const firmRole = (uid, fid) => { if (!fid) return null; const m = db.firm_members.find(x => x.firm_id === fid && x.user_id === uid); return m ? m.role : null; };
  const userFirms = uid => db.firm_members.filter(m => m.user_id === uid).map(m => { const f = db.firms.find(x => x.id === m.firm_id); return f && { id: f.id, name: f.name, owner_id: f.owner_id, role: m.role }; }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  function companyRole(uid, c) {
    let best = null, rank = 0;
    const d = db.company_members.find(m => m.company_id === c.id && m.user_id === uid); if (d) { best = d.role; rank = RANK[d.role] || 0; }
    if (c.owner_id === uid) return 'owner';
    const fr = firmRole(uid, c.firm_id);
    if (fr) { let r = null; if (fr === 'owner' || fr === 'admin') r = c.owner_id ? 'accountant' : 'owner'; else if (db.assign.some(a => a.firm_id === c.firm_id && a.company_id === c.id && a.user_id === uid)) r = 'accountant'; if (r && RANK[r] > rank) best = r; }
    return best;
  }
  function logAct(ctx, cid, fid, action, detail) { db.activity.unshift({ id: rid(), company_id: cid || null, firm_id: fid || null, user_id: ctx.u ? ctx.u.id : null, action, detail: String(detail || '').slice(0, 500), created_at: now() }); if (db.activity.length > 5000) db.activity.length = 5000; dirty = true; }

  /* ---------- the licence of this server (held by the desktop app on this computer) ---------- */
  function lic() { let L; try { L = licence() || {}; } catch (e) { L = {}; } const lim = L.limits || {}; return { ok: !!L.ok, reason: L.reason || '', planName: L.planName || '', until: L.until || 0, daysLeft: L.daysLeft, users: Number(lim.users || 1), companies: Number(lim.companies || 1), employees: Number(lim.employees || 0), tbClients: !!lim.tbClients, tills: Number(lim.tills || 0) }; }
  const activeUsers = () => db.users.filter(u => !u.disabled).sort((a, b) => (b.admin ? 1 : 0) - (a.admin ? 1 : 0) || a.created_at - b.created_at || (a.id < b.id ? -1 : 1));
  function seatCheck() { const L = lic(); if (activeUsers().length + 1 > L.users) fail('The server licence covers ' + L.users + ' user' + (L.users === 1 ? '' : 's') + '. Disable someone who no longer needs access, or add user seats to the plan.', 402, { upgrade: true }); }
  /* full books for the plan: a reporting-only company (trial balances posted to a ledger) does not count */
  function dataBooks(d) { return !!((d && d.books || {}).enabled) && String((d && d.company || {}).dataMode || '') !== 'tb'; }
  function companyBooks(c) { if (c.books === undefined || c.booksV !== 2) { const d = readJSON(P.co(c.id), {}); c.books = dataBooks(d); c.booksV = 2; } return !!c.books; }
  function companyLicence(c, booksNow) {
    const L = lic();
    if (!L.ok) return { ok: false, reason: 'expired', msg: 'The licence of this company server has ended' + (L.reason ? ' (' + L.reason.replace(/\.$/, '') + ')' : '') + '. Companies are view only until it is renewed on the server computer.', payer: 'the server administrator', mine: false };
    const books = booksNow === undefined ? companyBooks(c) : booksNow;
    const counted = db.companies.filter(x => !x.deleted_at && (!L.tbClients || (x.id === c.id ? books : companyBooks(x)))).sort((a, b) => a.created_at - b.created_at || (a.id < b.id ? -1 : 1)).map(x => x.id);
    if (L.tbClients && !books) return { ok: true, cover: 'server', employees: L.employees, tills: L.tills };
    const pos = counted.indexOf(c.id);
    if (pos < 0 || pos < L.companies) return { ok: true, cover: 'server', employees: L.employees, tills: L.tills };
    return { ok: false, reason: 'companies', msg: 'The ' + (L.planName || 'server') + ' licence covers ' + L.companies + ' compan' + (L.companies === 1 ? 'y' : 'ies') + (L.tbClients ? ' with full books' : '') + '. This one is over the limit, so it is view only.', payer: 'the server administrator', mine: false, employees: L.employees };
  }
  const needPlan = (msg, extra) => fail(msg, 402, Object.assign({ upgrade: true }, extra || {}));

  /* ---------- sessions ---------- */
  function newSession(ctx, u, kind) { const t = rid(32); const exp = now() + 86400 * (kind === 'desktop' ? DESKTOP_DAYS : SESSION_DAYS);
    db.sessions = db.sessions.filter(s => s.expires_at > now()); db.sessions.push({ h: th(t), user_id: u.id, kind, created_at: now(), expires_at: exp, last_seen: now(), ip: ctx.ip, agent: ctx.agent });
    u.last_login_at = now(); dirty = true; if (kind === 'web') ctx.setCookie(t, exp); return t; }
  function me(ctx, required = true) {
    if (ctx.u !== undefined) { if (!ctx.u && required) fail('Please sign in.', 401); return ctx.u; }
    ctx.u = null;
    if (ctx.token) { const s = db.sessions.find(x => x.h === th(ctx.token)); if (s && s.expires_at > now()) { const u = userById(s.user_id); if (u && !u.disabled) { ctx.u = u; ctx.sess = s;
      if (s.last_seen < now() - 300) { s.last_seen = now(); s.expires_at = now() + 86400 * (s.kind === 'desktop' ? DESKTOP_DAYS : SESSION_DAYS); dirty = true; if (s.kind === 'web') ctx.setCookie(ctx.token, s.expires_at); } } } }
    if (!ctx.u && required) fail('Please sign in.', 401);
    return ctx.u;
  }
  function loadCompany(ctx, cid, need = 'viewer') {
    const u = me(ctx); const c = db.companies.find(x => x.id === cid);
    if (!c || c.deleted_at) fail('Company not found.', 404);
    const role = companyRole(u.id, c); if (!role) fail('Company not found.', 404);
    if (RANK[role] < RANK[need]) fail('Your role in this company does not allow that.', 403);
    return Object.assign({}, c, { role });
  }
  function loadFirm(ctx, fid, admin) { const u = me(ctx); const f = db.firms.find(x => x.id === fid); const r = f && firmRole(u.id, fid); if (!r) fail('Practice not found.', 404); if (admin && !['owner', 'admin'].includes(r)) fail('Only practice administrators can do this.', 403); return Object.assign({}, f, { role: r }); }
  /* a person's level in one area of a company (owners and administrators: edit) */
  function areaLevel(ctx, c, area) { if (['owner', 'admin'].includes(c.role)) return 'edit'; let d = {}; try { d = JSON.parse(readData(c.id)); } catch (e) {} return ACC.level(c.role, d, me(ctx).email, area); }
  function areaRequire(ctx, c, area) { if (areaLevel(ctx, c, area) !== 'edit') fail('You can not use ' + ACC.NAMES[area] + ' in this company. Ask your administrator if you need to.', 403, { area }); }
  function touchPresence(ctx, cid) { const u = me(ctx); if (!presence.has(cid)) presence.set(cid, new Map()); presence.get(cid).set(u.id, now()); }

  /* ---------- invitations: no email on a company server, the person who invites passes the link on ---------- */
  function createInvite(ctx, type, cid, fid, email, role, message) {
    const u = me(ctx);
    db.invites.forEach(i => { if (i.type === type && (i.company_id || '') === (cid || '') && (i.firm_id || '') === (fid || '') && i.email === email && !i.accepted_at && !i.revoked_at && i.expires_at > now()) i.revoked_at = now(); });
    const token = rid(24); const i = { id: rid(), h: th(token), type, company_id: cid || null, firm_id: fid || null, email, role, message: String(message || '').slice(0, 500), invited_by: u.id, created_at: now(), expires_at: now() + 86400 * 14 };
    db.invites.push(i); dirty = true;
    return { id: i.id, url: ctx.site + '/#invite/' + token, emailed: false, email, role, hasAccount: db.users.some(x => x.email === email) };
  }
  const inviteRows = f => db.invites.filter(i => f(i) && !i.accepted_at && !i.revoked_at && i.expires_at > now()).sort((a, b) => b.created_at - a.created_at).map(i => ({ id: i.id, email: i.email, role: i.role, invitedBy: nameOf(i.invited_by), created: i.created_at, expires: i.expires_at }));
  function findInvite(token) {
    if (!/^[a-f0-9]{48}$/.test(token)) fail('This invitation link is not valid.', 404);
    const i = db.invites.find(x => x.h === th(token)); if (!i) fail('This invitation link is not valid.', 404);
    if (i.revoked_at) fail('This invitation was cancelled. Ask for a new one.', 410);
    if (i.accepted_at) fail('This invitation has already been accepted.', 410);
    if (i.expires_at < now()) fail('This invitation has expired. Ask for a new one.', 410);
    return i;
  }
  function paidUsersCheck(c, role) { /* on a company server every active account uses a seat; checked when accounts are created */ }
  function makeToken(uid, purpose, days) { const t = rid(24); db.tokens = db.tokens.filter(x => x.expires_at > now() && !x.used_at); db.tokens.push({ h: th(t), user_id: uid, purpose, expires_at: now() + 86400 * days }); dirty = true; return t; }

  /* ---------- company data ---------- */
  const readData = cid => fs.readFileSync(P.co(cid), 'utf8');
  function snapshot(c, dataJson, by) {
    const dir = path.join(dataDir, 'snapshots', c.id);
    const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^\d+\.json$/.test(f)).map(f => parseInt(f, 10)).sort((a, b) => a - b) : [];
    c.snaps = c.snaps || {};
    writeAtomic(P.snap(c.id, c.version), dataJson); c.snaps[c.version] = { saved_at: now(), saved_by: by };
    have.push(c.version);
    while (have.length > SNAPSHOTS_KEPT) { const v = have.shift(); try { fs.unlinkSync(P.snap(c.id, v)); } catch (e) {} delete c.snaps[v]; }
    c.last_snap = now();
  }

  /* ================================================================= routes */
  const R = {};
  /* the statutory rates published on bizmanager.co.za, passed on to the office (public figures; nothing is sent there) */
  let statC = null;
  R['GET stat'] = async () => { if (!(statC && Date.now() - statC.t < 30 * 60e3)) { try { const r = await fetch((process.env.AFS_STAT_SERVER || 'https://bizmanager.co.za') + '/api/stat', { signal: AbortSignal.timeout(15000) }); const j = r.ok ? await r.json() : null; if (j && typeof j.ver === 'number') statC = { t: Date.now(), j }; } catch (e) {} }
    out(statC ? statC.j : { ver: -1, items: {} }); };
  R['GET me'] = ctx => { const u = me(ctx, false); if (!u) out({ user: null, selfhost: selfInfo(ctx) });
    const L = lic();
    out({ user: publicUser(u), firms: userFirms(u.id), invites: db.invites.filter(i => i.email === u.email && !i.accepted_at && !i.revoked_at && i.expires_at > now()).map(i => ({ id: i.id, type: i.type, role: i.role, created_at: i.created_at, company: (db.companies.find(c => c.id === i.company_id) || {}).name || null, firm: (db.firms.find(f => f.id === i.firm_id) || {}).name || null, inviter: nameOf(i.invited_by) })),
      server: version, plan: { plan: L.ok ? 'server' : null, name: L.planName || 'Company server', state: L.ok ? 'active' : 'expired', until: L.until, daysLeft: L.daysLeft, billing: false }, selfhost: selfInfo(ctx) }); };
  const selfInfo = ctx => ({ name: cfg().name, version, open: db.users.length === 0 });
  R['POST auth/register'] = (ctx, b) => {
    const name = cleanName(str(b, 'name', 120)), email = normEmail(str(b, 'email', 190)), pass = String(b.password || '');
    throttle('reg:' + ctx.ip, 30, 3600);
    if (!name) fail('Enter your name.'); if (!emailOk(email)) fail('Enter a valid email address.'); { const e = passwordOk(pass); if (e) fail(e); }
    if (db.users.some(u => u.email === email)) fail('An account with this email already exists. Sign in instead, or ask the administrator to reset your password.', 409);
    const first = db.users.length === 0;
    if (first && !ctx.local) fail('Create the administrator on the server computer itself (BizManager, Company server).', 403);
    // an invitation is proven by its link (the token), not only by knowing the email address it was sent to
    const tok = str(b, 'invite', 64); const inv = /^[a-f0-9]{48}$/.test(tok) ? db.invites.find(i => i.h === th(tok)) : null;
    if (!first && !(inv && inv.email === email && !inv.accepted_at && !inv.revoked_at && inv.expires_at > now())) fail('Accounts on this company server are created by invitation. Open the invitation link you were given (it is for ' + (inv ? inv.email : 'your email address') + '), or ask the administrator or the owner of your company to invite you.', 403);
    if (!first) seatCheck();
    const u = { id: rid(), email, name, pass: hashPw(pass), kind: b.kind === 'accountant' ? 'accountant' : 'business', admin: first, created_at: now() };
    db.users.push(u);
    if (u.kind === 'accountant') { const f = { id: rid(), name: cleanName(str(b, 'firmName', 160)) || u.name + ' Accounting', owner_id: u.id, created_at: now() }; db.firms.push(f); db.firm_members.push({ firm_id: f.id, user_id: u.id, role: 'owner', created_at: now() }); }
    const t = newSession(ctx, u, b.client === 'desktop' ? 'desktop' : 'web'); dirty = true;
    out({ user: publicUser(u), token: b.client === 'desktop' ? t : null });
  };
  R['POST auth/login'] = (ctx, b) => {
    const email = normEmail(str(b, 'email', 190));
    throttle('login:ip:' + ctx.ip, 30, 900); throttle('login:em:' + email + '|' + ctx.ip, 8, 900);
    const u = db.users.find(x => x.email === email);
    const okPw = checkPw(b.password, u ? u.pass : null);
    if (!u || !okPw) fail('That email and password do not match an account.', 401);
    if (u.disabled) fail('This account has been disabled. Ask the administrator of this company server.', 403);
    const L = lic(); const pos = activeUsers().findIndex(x => x.id === u.id);
    if (pos >= L.users) fail('The server licence covers ' + L.users + ' user' + (L.users === 1 ? '' : 's') + ', and this account is beyond that. Ask the administrator to add user seats or disable an account that is no longer used.', 402);
    throttles.delete('login:em:' + email + '|' + ctx.ip);
    const t = newSession(ctx, u, b.client === 'desktop' ? 'desktop' : 'web');
    out({ user: publicUser(u), token: b.client === 'desktop' ? t : null });
  };
  R['POST auth/logout'] = ctx => { if (ctx.token) { db.sessions = db.sessions.filter(s => s.h !== th(ctx.token)); dirty = true; } ctx.setCookie('', 0); out({ ok: true }); };
  R['POST auth/forgot'] = () => out({ ok: true, selfhost: true });
  R['POST auth/reset'] = (ctx, b) => {
    throttle('reset:' + ctx.ip, 20, 3600);
    const e = passwordOk(b.password); if (e) fail(e);
    const t = str(b, 'token', 64); if (!/^[a-f0-9]{48}$/.test(t)) fail('This link is not valid.');
    const r = db.tokens.find(x => x.h === th(t) && x.purpose === 'reset'); if (!r || r.used_at || r.expires_at < now()) fail('This link has expired or was already used. Ask the administrator for a new one.', 410);
    r.used_at = now(); const u = userById(r.user_id); if (!u || u.disabled) fail('This account has been disabled.', 403);
    u.pass = hashPw(b.password); db.sessions = db.sessions.filter(s => s.user_id !== u.id); newSession(ctx, u, 'web'); dirty = true;
    out({ user: publicUser(u) });
  };
  R['POST auth/verify'] = () => out({ ok: true });
  R['POST auth/resend'] = ctx => { me(ctx); out({ ok: true }); };
  R['POST account'] = (ctx, b) => { const u = me(ctx); const n = cleanName(str(b, 'name', 120)); if (!n) fail('Enter your name.'); u.name = n; dirty = true; out({ ok: true }); };
  R['POST account/password'] = (ctx, b) => { const u = me(ctx); throttle('pw:' + u.id, 10, 900); if (!checkPw(b.current, u.pass)) fail('Your current password is not correct.', 403); const e = passwordOk(b.password); if (e) fail(e);
    u.pass = hashPw(b.password); db.sessions = db.sessions.filter(s => s.user_id !== u.id || s.h === th(ctx.token)); dirty = true; out({ ok: true }); };
  R['POST account/signout-all'] = ctx => { const u = me(ctx); db.sessions = db.sessions.filter(s => s.user_id !== u.id); dirty = true; out({ ok: true }); };

  /* ---------- companies ---------- */
  R['GET companies'] = ctx => { const u = me(ctx); const mine = new Set(userFirms(u.id).map(f => f.id));
    out({ companies: db.companies.filter(c => !c.deleted_at).map(c => ({ c, role: companyRole(u.id, c) })).filter(x => x.role).map(({ c, role }) => { const f = c.firm_id && db.firms.find(x => x.id === c.firm_id);
      return { id: c.id, name: c.name, country: c.country, yearEnd: c.year_end, role, firm: f ? { id: f.id, name: f.name, mine: mine.has(f.id) } : null, owner: nameOf(c.owner_id), updated: c.updated_at, updatedBy: nameOf(c.updated_by), version: c.version }; }).sort((a, b) => a.name.localeCompare(b.name)) }); };
  R['POST companies'] = (ctx, b) => {
    const u = me(ctx); const d = b.data;
    if (!validCompany(d)) fail('The company data is not valid.');
    delete d.isSample; delete d.cloud;
    throttle('create:' + u.id, 60, 3600);
    const fid = str(b, 'firmId', 32) || null; let owner = u.id;
    if (fid) { if (!firmRole(u.id, fid)) fail('You are not a member of that practice.', 403); owner = null; }
    const L = lic(); if (!L.ok) needPlan('The licence of this company server has ended. Renew it on the server computer to add companies.');
    const books = dataBooks(d);
    if (!(L.tbClients && !books)) { const n = db.companies.filter(x => !x.deleted_at && (!L.tbClients || companyBooks(x))).length; if (n >= L.companies) needPlan('The ' + (L.planName || 'server') + ' licence covers ' + L.companies + ' compan' + (L.companies === 1 ? 'y' : 'ies') + (L.tbClients ? ' with full books' : '') + '. Upgrade the plan to add more.'); }
    const sm = summaryOf(d); const c = { id: rid(), name: sm.name, country: sm.country, year_end: sm.year_end, owner_id: owner, firm_id: fid, version: 1, books, created_at: now(), created_by: u.id, updated_at: now(), updated_by: u.id };
    writeAtomic(P.co(c.id), J(d)); db.companies.push(c);
    if (fid && firmRole(u.id, fid) === 'staff') db.assign.push({ firm_id: fid, company_id: c.id, user_id: u.id });
    logAct(ctx, c.id, fid, 'company.created', sm.name);
    let invite = null; const ce = normEmail(str(b, 'clientEmail', 190));
    if (fid && ce) { if (!emailOk(ce)) fail('The client email address is not valid.'); invite = createInvite(ctx, 'company', c.id, null, ce, 'owner', str(b, 'message', 500)); }
    dirty = true; out({ id: c.id, version: 1, invite });
  };
  R['GET companies/:id'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); touchPresence(ctx, c.id); const f = c.firm_id && db.firms.find(x => x.id === c.firm_id);
    out({ id: c.id, version: c.version, role: c.role, data: ACC.redact(c.role, JSON.parse(readData(c.id)), me(ctx).email), firm: f ? { id: f.id, name: f.name } : null, ownerless: !c.owner_id, licence: companyLicence(c) }); };
  R['GET companies/:id/ping'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); touchPresence(ctx, c.id); const u = me(ctx); const pm = presence.get(c.id) || new Map();
    out({ version: c.version, updatedBy: nameOf(c.updated_by), updated: c.updated_at, active: [...pm.entries()].filter(([id, t]) => id !== u.id && t > now() - 90).map(([id]) => ({ id, name: nameOf(id) })), role: c.role, licence: companyLicence(c) }); };
  R['PUT companies/:id'] = (ctx, b, s) => {
    const c0 = loadCompany(ctx, s[1], 'bookkeeper'); const u = me(ctx); const c = db.companies.find(x => x.id === c0.id); const d = b.data;
    if (!validCompany(d)) fail('The company data is not valid.');
    delete d.isSample; delete d.cloud;
    const curJson = readData(c.id);
    if (c.version !== (parseInt(b.baseVersion, 10) || 0)) out({ conflict: true, version: c.version, data: ACC.redact(c0.role, JSON.parse(curJson), u.email), updatedBy: nameOf(c.updated_by) }, 409);
    const old = JSON.parse(curJson);
    if (ACC.restore(old, d) === null) fail('You can not use payroll and leave in this company. Ask your administrator if you need to.', 403, { area: 'payroll' });
    if (c0.role === 'accountant') { if (old.biz !== undefined) d.biz = old.biz; else delete d.biz; }
    const lc = companyLicence(c, dataBooks(d)); if (!lc.ok) needPlan(lc.msg, { licence: lc });
    const L = lic(); const n = activeEmployees(d); if (L.employees && n > L.employees && n > activeEmployees(old)) needPlan('The licence covers ' + L.employees + ' active payroll employees per company. Add an employee pack to add more.');
    const tn = activeTills(d); if (tn > L.tills && tn > activeTills(old)) needPlan(L.tills ? 'The licence includes ' + L.tills + ' point-of-sale till' + (L.tills === 1 ? '' : 's') + '. Add another till to the plan to open this one.' : 'Point-of-sale tills are an add-on to the plan. Add a till to the plan, then set it up here.');
    if (!['owner', 'admin'].includes(c0.role)) {
      const ae = ACC.checkSave(c0.role, old, d, u.email); if (ae) fail(ae[0], 403, ae[1]);
      if (c0.role === 'bookkeeper' && !ACC.hasRule(old, u.email) && protectedParts(old) !== protectedParts(d)) fail('Bookkeepers cannot change company settings, the chart of accounts, tax codes, lock dates, trial balances or report notes. Ask the owner or accountant.', 403);
      const m = bookkeeperCheck(old, d, ACC.level(c0.role, old, u.email, 'settings') !== 'edit'); if (m) fail(m, 403); }
    let dj; try { dj = J(d); } catch (e) { fail('The company data contains a value that cannot be saved.'); }
    if (!dj || dj.length < 20) fail('The company data is not valid.');
    if (!c.last_snap || c.last_snap < now() - 120) snapshot(c, curJson, c.updated_by);
    const sm = summaryOf(d); writeAtomic(P.co(c.id), dj);
    Object.assign(c, { version: c.version + 1, name: sm.name, country: sm.country, year_end: sm.year_end, updated_at: now(), updated_by: u.id, books: dataBooks(d), booksV: 2 });
    const detail = changeSummary(old, d);
    const last = db.activity.find(a => a.company_id === c.id && a.user_id === u.id && a.action === 'company.saved' && (a.firm_id || '') === (c.firm_id || ''));
    if (last && last.created_at > now() - 600) { last.detail = detail; last.created_at = now(); db.activity.splice(db.activity.indexOf(last), 1); db.activity.unshift(last); } else logAct(ctx, c.id, c.firm_id, 'company.saved', detail);
    touchPresence(ctx, c.id); dirty = true; out({ version: c.version });
  };
  /* Deleting a company removes it completely: its file, saved versions, till slips, members, assignments,
     invitations and activity. Only the owner can do it, after typing the company's name. Server backups made earlier still hold
     it until they age out. */
  const coKey = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
  function purgeCompany(cid) {
    for (const f of [P.co(cid)]) { try { fs.rmSync(f, { force: true }); } catch (e) {} }
    for (const d of [path.join(dataDir, 'snapshots', cid), posDir(cid)]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) {} }
    db.companies = db.companies.filter(x => x.id !== cid);
    db.company_members = db.company_members.filter(m => m.company_id !== cid);
    db.assign = db.assign.filter(a => a.company_id !== cid);
    db.invites = db.invites.filter(i => i.company_id !== cid);
    db.activity = db.activity.filter(a => a.company_id !== cid);
    presence.delete(cid); dirty = true;
  }
  R['DELETE companies/:id'] = (ctx, b, s) => { const c0 = loadCompany(ctx, s[1], 'owner'); const c = db.companies.find(x => x.id === c0.id);
    if (coKey(b && b.confirm) !== coKey(c.name)) fail('Type the company name exactly as shown to confirm.', 400);
    purgeCompany(c.id); logAct(ctx, null, c.firm_id, 'company.deleted', c.name); out({ ok: true }); };
  R['GET companies/:id/members'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); const U = id => { const u = userById(id); return u && { id: u.id, name: u.name, email: u.email }; };
    let firm = null; if (c.firm_id) { const f = db.firms.find(x => x.id === c.firm_id); firm = { id: f.id, name: f.name, people: db.firm_members.filter(m => m.firm_id === f.id && (['owner', 'admin'].includes(m.role) || db.assign.some(a => a.firm_id === f.id && a.company_id === c.id && a.user_id === m.user_id))).map(m => Object.assign(U(m.user_id) || {}, { role: m.role })).sort((a, b) => String(a.name).localeCompare(String(b.name))) }; }
    const mg = RANK[c.role] >= RANK.admin;
    out({ role: c.role, owner: c.owner_id ? U(c.owner_id) : null, members: db.company_members.filter(m => m.company_id === c.id).map(m => Object.assign(U(m.user_id) || {}, { role: m.role, created_at: m.created_at })), firm, invites: mg ? inviteRows(i => i.type === 'company' && i.company_id === c.id) : [], canManage: mg }); };
  R['POST companies/:id/invite'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1], 'admin'); const u = me(ctx); throttle('invite:' + u.id, 60, 3600);
    const email = normEmail(str(b, 'email', 190)), role = str(b, 'role', 12);
    if (!emailOk(email)) fail('Enter a valid email address.');
    if (role === 'owner' && (c.owner_id || c.role !== 'owner')) fail('This company already has an owner.');
    if (role !== 'owner' && !COMPANY_ROLES.includes(role)) fail('Choose a role.');
    if (role === 'admin' && c.role !== 'owner') fail('Only the owner can invite administrators.', 403);
    const ex = db.users.find(x => x.email === email);
    if (ex && (ex.id === c.owner_id || db.company_members.some(m => m.company_id === c.id && m.user_id === ex.id))) fail('This person already has access.');
    if (ex && ex.disabled) fail('That account is disabled on this server. Ask the administrator to enable it first.');
    if (!ex) { const L = lic(); const pending = new Set(db.invites.filter(i => !i.accepted_at && !i.revoked_at && i.expires_at > now() && !db.users.some(x => x.email === i.email)).map(i => i.email)); pending.add(email);
      if (activeUsers().length + pending.size > L.users) needPlan('The server licence covers ' + L.users + ' user' + (L.users === 1 ? '' : 's') + ' and they are all taken (including invitations not yet accepted). Disable an account that is no longer used, or add user seats to the plan.'); }
    const inv = createInvite(ctx, 'company', c.id, null, email, role, str(b, 'message', 500)); logAct(ctx, c.id, c.firm_id, 'member.invited', email + ' as ' + role); out(inv); };
  R['POST companies/:id/members/:id'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1], 'admin'); const role = str(b, 'role', 12); if (!COMPANY_ROLES.includes(role)) fail('Choose a role.');
    if (role === 'admin' && c.role !== 'owner') fail('Only the owner can make someone an administrator.', 403);
    const m = db.company_members.find(x => x.company_id === c.id && x.user_id === s[3]); if (!m) fail('That person is not a member.', 404);
    if (m.role === 'admin' && c.role !== 'owner') fail('Only the owner can change an administrator.', 403);
    m.role = role; logAct(ctx, c.id, c.firm_id, 'member.role', ((userById(s[3]) || {}).email || '') + ' → ' + role); dirty = true; out({ ok: true }); };
  R['DELETE companies/:id/members/:id'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1], 'admin'); const m = db.company_members.find(x => x.company_id === c.id && x.user_id === s[3]); if (!m) fail('That person is not a member.', 404);
    if (m.role === 'admin' && c.role !== 'owner') fail('Only the owner can remove an administrator.', 403);
    db.company_members.splice(db.company_members.indexOf(m), 1); logAct(ctx, c.id, c.firm_id, 'member.removed', (userById(s[3]) || {}).email || ''); dirty = true; out({ ok: true }); };
  R['DELETE companies/:id/invites/:id'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1], 'admin'); const i = db.invites.find(x => x.id === s[3] && x.company_id === c.id && !x.accepted_at); if (i) { i.revoked_at = now(); dirty = true; } out({ ok: true }); };
  R['DELETE companies/:id/firm'] = (ctx, b, s) => { const c0 = loadCompany(ctx, s[1]); const u = me(ctx); const c = db.companies.find(x => x.id === c0.id);
    if (!c.firm_id) fail('No practice is linked.'); const fr = firmRole(u.id, c.firm_id); const ownerSide = ['owner', 'admin'].includes(c0.role) && c.owner_id;
    if (!ownerSide && !['owner', 'admin'].includes(fr)) fail('Only the company owner or the practice administrators can do this.', 403);
    if (!c.owner_id) fail('This company is run by the practice and has no business owner yet. Invite the client as owner first.');
    db.assign = db.assign.filter(a => a.company_id !== c.id); logAct(ctx, c.id, c.firm_id, 'firm.unlinked', ''); c.firm_id = null; dirty = true; out({ ok: true }); };
  R['POST companies/:id/leave'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); const u = me(ctx); if (c.owner_id === u.id) fail('The owner cannot leave. Delete the company, or make someone else the owner first.');
    db.company_members = db.company_members.filter(m => !(m.company_id === c.id && m.user_id === u.id)); db.assign = db.assign.filter(a => !(a.company_id === c.id && a.user_id === u.id)); logAct(ctx, c.id, c.firm_id, 'member.left', u.email); dirty = true; out({ ok: true }); };
  R['GET companies/:id/activity'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); out({ items: db.activity.filter(a => a.company_id === c.id).slice(0, 200).map(a => ({ action: a.action, detail: a.detail, created_at: a.created_at, name: nameOf(a.user_id) })) }); };
  R['GET companies/:id/versions'] = (ctx, b, s) => { const c0 = loadCompany(ctx, s[1], 'admin'); const c = db.companies.find(x => x.id === c0.id);
    out({ versions: Object.entries(c.snaps || {}).map(([v, x]) => ({ version: +v, saved_at: x.saved_at, name: nameOf(x.saved_by) })).filter(x => fs.existsSync(P.snap(c.id, x.version))).sort((a, b) => b.version - a.version) }); };
  R['POST companies/:id/versions/restore'] = (ctx, b, s) => { const c0 = loadCompany(ctx, s[1], 'admin'); const u = me(ctx); const c = db.companies.find(x => x.id === c0.id); const ver = parseInt(b.version, 10) || 0;
    let snap; try { snap = fs.readFileSync(P.snap(c.id, ver), 'utf8'); } catch (e) { fail('That version is no longer available.', 404); }
    const sd = JSON.parse(snap); const lc = companyLicence(c, dataBooks(sd)); if (!lc.ok) needPlan(lc.msg, { licence: lc });
    snapshot(c, readData(c.id), u.id); const sm = summaryOf(sd); writeAtomic(P.co(c.id), snap);
    Object.assign(c, { version: c.version + 1, name: sm.name, country: sm.country, year_end: sm.year_end, updated_at: now(), updated_by: u.id, books: dataBooks(sd), booksV: 2 });
    logAct(ctx, c.id, c.firm_id, 'company.restored', 'restored version ' + ver); dirty = true; out({ version: c.version }); };

  /* ---------- point of sale: till slips kept apart from the company file, one file per company per month ---------- */
  const posDir = cid => path.join(dataDir, 'pos', cid);
  function posAll(cid, month) { const dir = posDir(cid); let files = []; try { files = fs.readdirSync(dir).filter(f => /^\d{4}-\d\d\.jsonl$/.test(f)).sort(); } catch (e) {} if (month) files = files.filter(f => f.startsWith(month));
    const out = []; for (const f of files) { for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { if (!line) continue; try { out.push(JSON.parse(line)); } catch (e) {} } }
    const byId = new Map(); out.forEach(x => byId.set(x.id, x)); return [...byId.values()]; }   // a later line with the same id (fiscal details added) replaces the earlier one
  R['GET companies/:id/pos/sales'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); const q = ctx.query; let a = posAll(c.id);
    if (q.get('shift')) a = a.filter(x => x.shift === q.get('shift')); if (q.get('reg')) a = a.filter(x => x.reg === q.get('reg')); if (q.get('no')) a = a.filter(x => x.no === q.get('no'));
    if (q.get('from')) a = a.filter(x => String(x.date) >= q.get('from')); if (q.get('to')) a = a.filter(x => String(x.date) <= q.get('to'));
    out({ sales: a.sort((x, y) => String(x.at).localeCompare(String(y.at)) || String(x.no).localeCompare(String(y.no))).slice(0, 20000) }); };
  R['POST companies/:id/pos/sales'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1], 'bookkeeper'); areaRequire(ctx, c, 'pos'); const x = b.sale;
    if (!x || typeof x !== 'object' || !/^[a-f0-9]{24,40}$/.test(String(x.id || '')) || !Array.isArray(x.lines) || !Array.isArray(x.tenders) || x.lines.length > 500) fail('The till slip is not valid.');
    const line = J(x); if (line.length > 400000) fail('The till slip is too large.');
    if (posAll(c.id).some(y => y.id === x.id)) out({ ok: true, already: true });
    const lc = companyLicence(c); if (!lc.ok) needPlan(lc.msg, { licence: lc });
    const d = JSON.parse(readData(c.id)); const regs = ((((d.books || {}).pos || {}).cfg || {}).registers || []).filter(r => r && r.active !== false); const i = regs.findIndex(r => r.id === x.reg);
    if (i < 0) fail('This till is not set up for the company. Refresh and choose a till.', 409);
    if ((((d.books || {}).pos || {}).shifts || []).some(sh => sh && sh.id === x.shift && sh.status === 'closed')) fail('This shift was already closed (on another device, or the company was changed). The slip was not stored: open a new shift and ring the sale up again.', 409);
    if (i >= lic().tills) needPlan('This till is not covered by the licence. Add a point-of-sale till to the plan.');
    const month = /^\d{4}-\d\d/.test(String(x.date || '')) ? String(x.date).slice(0, 7) : new Date().toISOString().slice(0, 7);
    fs.mkdirSync(posDir(c.id), { recursive: true }); const fd = fs.openSync(path.join(posDir(c.id), month + '.jsonl'), 'a'); try { fs.writeSync(fd, line + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    out({ ok: true }); };

  /* ---------- practices ---------- */
  R['POST firms'] = (ctx, b) => { const u = me(ctx); const name = cleanName(str(b, 'name', 160)); if (!name) fail('Enter the practice name.'); throttle('firm:' + u.id, 10, 3600);
    const f = { id: rid(), name, owner_id: u.id, created_at: now() }; db.firms.push(f); db.firm_members.push({ firm_id: f.id, user_id: u.id, role: 'owner', created_at: now() }); u.kind = 'accountant'; dirty = true; out({ id: f.id }); };
  R['POST firms/:id'] = (ctx, b, s) => { loadFirm(ctx, s[1], true); const name = cleanName(str(b, 'name', 160)); if (!name) fail('Enter the practice name.'); db.firms.find(x => x.id === s[1]).name = name; dirty = true; out({ ok: true }); };
  R['GET firms/:id'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const admin = ['owner', 'admin'].includes(f.role);
    const members = db.firm_members.filter(m => m.firm_id === f.id).map(m => { const x = userById(m.user_id) || {}; return { id: x.id, name: x.name, email: x.email, role: m.role, created_at: m.created_at, last_login_at: x.last_login_at || null }; }).sort((a, b) => (b.role === 'owner') - (a.role === 'owner') || String(a.name).localeCompare(String(b.name)));
    const clients = db.companies.filter(c => c.firm_id === f.id && !c.deleted_at && (admin || db.assign.some(a => a.firm_id === f.id && a.company_id === c.id && a.user_id === u.id))).sort((a, b) => a.name.localeCompare(b.name)).map(c => { const o = userById(c.owner_id); const pend = db.invites.find(i => i.company_id === c.id && i.role === 'owner' && !i.accepted_at && !i.revoked_at && i.expires_at > now());
      return { id: c.id, name: c.name, country: c.country, year_end: c.year_end, updated_at: c.updated_at, updated_by: nameOf(c.updated_by), owner_name: o ? o.name : null, owner_email: o ? o.email : null, ownerless: !c.owner_id, pendingOwner: pend ? pend.email : null, assigned: db.assign.filter(a => a.firm_id === f.id && a.company_id === c.id).map(a => a.user_id) }; });
    const ids = new Set(clients.map(c => c.id));
    const act = db.activity.filter(a => a.firm_id === f.id && (!a.company_id || ((db.companies.find(c => c.id === a.company_id) || {}).firm_id === f.id)) && (admin || ids.has(a.company_id))).slice(0, 60).map(a => ({ action: a.action, detail: a.detail, created_at: a.created_at, name: nameOf(a.user_id), company: (db.companies.find(c => c.id === a.company_id) || {}).name || null }));
    out({ firm: { id: f.id, name: f.name, role: f.role }, members, clients, invites: admin ? inviteRows(i => i.type === 'firm' && i.firm_id === f.id) : [], activity: act }); };
  R['POST firms/:id/invite'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1], true); const u = me(ctx); throttle('invite:' + u.id, 60, 3600);
    const email = normEmail(str(b, 'email', 190)), role = str(b, 'role', 12);
    if (!emailOk(email)) fail('Enter a valid email address.'); if (!FIRM_ROLES.includes(role)) fail('Choose a role.');
    const ex = db.users.find(x => x.email === email); if (ex && firmRole(ex.id, f.id)) fail('This person is already in your practice.');
    if (!ex) { const L = lic(); if (activeUsers().length + 1 > L.users) needPlan('The server licence covers ' + L.users + ' users and they are all taken. Add user seats to the plan.'); }
    const inv = createInvite(ctx, 'firm', null, f.id, email, role, str(b, 'message', 500)); logAct(ctx, null, f.id, 'firm.invited', email + ' as ' + role); out(inv); };
  R['POST firms/:id/members/:id'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1], true); const role = str(b, 'role', 12); if (!FIRM_ROLES.includes(role)) fail('Choose a role.');
    if (s[3] === f.owner_id) fail('The practice owner keeps full access.');
    if (f.role !== 'owner' && (firmRole(s[3], f.id) === 'admin' || role === 'admin')) fail('Only the practice owner can change administrators.', 403);
    const m = db.firm_members.find(x => x.firm_id === f.id && x.user_id === s[3]); if (m) { m.role = role; dirty = true; } out({ ok: true }); };
  R['DELETE firms/:id/members/:id'] = (ctx, b, s) => { const u = me(ctx); const f = loadFirm(ctx, s[1], s[3] !== u.id);
    if (s[3] === f.owner_id) fail('The practice owner cannot be removed.');
    if (s[3] !== u.id && f.role !== 'owner' && firmRole(s[3], f.id) === 'admin') fail('Only the practice owner can remove an administrator.', 403);
    db.firm_members = db.firm_members.filter(m => !(m.firm_id === f.id && m.user_id === s[3])); db.assign = db.assign.filter(a => !(a.firm_id === f.id && a.user_id === s[3]));
    logAct(ctx, null, f.id, 'firm.removed', (userById(s[3]) || {}).email || ''); dirty = true; out({ ok: true }); };
  R['DELETE firms/:id/invites/:id'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1], true); const i = db.invites.find(x => x.id === s[3] && x.firm_id === f.id && !x.accepted_at); if (i) { i.revoked_at = now(); dirty = true; } out({ ok: true }); };
  /* ---------- practice workspace: client records, work, deadlines, settings (one versioned file per practice) and client logins ---------- */
  db.vault = db.vault || [];
  const PMF = fid => path.join(dataDir, 'practice', fid + '.json');
  const pmLoad = fid => readJSON(PMF(fid), null) || { data: null, version: 0, updated_at: 0, updated_by: null };
  const pmIds = (d, k) => ((d && d[k]) || []).filter(x => x && typeof x === 'object' && x.id != null).map(x => String(x.id));
  const pmAccess = (f, data, cid, uid) => { if (['owner', 'admin'].includes(f.role)) return true; const c = ((data && data.clients) || []).find(x => x && x.id === cid); if (!c) return false;
    if ((c.team || []).includes(uid) || c.partner === uid || c.manager === uid) return true; return !!(c.companyId && db.assign.some(a => a.firm_id === f.id && a.company_id === c.companyId && a.user_id === uid)); };
  const vaultKey = () => { if (!fs.existsSync(P.secret)) writeAtomic(P.secret, rid(32)); return crypto.createHash('sha256').update('afs-vault|' + fs.readFileSync(P.secret, 'utf8').trim()).digest(); };
  const vSeal = (id, plain) => { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', vaultKey(), iv); c.setAAD(Buffer.from('afs-vault|' + id)); const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]); return 'v1:' + Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64'); };
  const vOpen = (id, b) => { try { if (!String(b).startsWith('v1:')) return null; const r = Buffer.from(b.slice(3), 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', vaultKey(), r.subarray(0, 12)); d.setAAD(Buffer.from('afs-vault|' + id)); d.setAuthTag(r.subarray(12, 28)); return Buffer.concat([d.update(r.subarray(28)), d.final()]).toString('utf8'); } catch (e) { return null; } };
  const vRow = v => ({ id: v.id, clientId: v.client_id, system: v.system, url: v.url || '', username: v.username || '', hasSecret: !!v.secret, notes: v.notes || '', updated: v.updated_at, updatedBy: nameOf(v.updated_by), revealed: v.revealed_at || null });
  const pmClientName = (data, cid) => (((data && data.clients) || []).find(c => c && c.id === cid) || {}).name || '';
  function pmPurgeFirm(fid) { try { fs.rmSync(PMF(fid), { force: true }); } catch (e) {} db.vault = db.vault.filter(v => v.firm_id !== fid); dirty = true; }
  R['GET firms/:id/pm'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const p = pmLoad(f.id);
    out({ version: p.version, data: p.data, updated: p.updated_at, updatedBy: nameOf(p.updated_by), role: f.role, me: u.id, mail: false, members: db.firm_members.filter(m => m.firm_id === f.id).map(m => { const x = userById(m.user_id) || {}; return { id: x.id, name: x.name, email: x.email, role: m.role }; }).sort((a, z) => String(a.name).localeCompare(String(z.name))) }); };
  R['PUT firms/:id/pm'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const data = b && b.data; const base = +(b && b.baseVersion) || 0;
    if (!data || typeof data !== 'object' || !Array.isArray(data.clients)) fail('The practice records are not valid.');
    const json = J(data); if (json.length > 6 * 1024 * 1024) fail('The practice records are too large (6 MB). Archive old work first.', 413);
    const cur = pmLoad(f.id); if (cur.version !== base) out({ conflict: true, version: cur.version, data: cur.data }, 409);
    const old = cur.data || {};
    if (!['owner', 'admin'].includes(f.role)) {
      if (J(old.settings || null) !== J(data.settings || null) || J(old.services || null) !== J(data.services || null)) fail('Only partners and administrators can change the practice settings and services.', 403);
      const keep = new Set(pmIds(data, 'clients')); if (pmIds(old, 'clients').some(id => !keep.has(id))) fail('Only partners and administrators can remove clients.', 403);
      const was = new Map(((old.clients) || []).filter(c => c && c.id != null).map(c => [String(c.id), c])); for (const c of data.clients) { const o = c && was.get(String(c.id)); if (o && ['team', 'partner', 'manager', 'companyId'].some(k => J(o[k] === undefined ? null : o[k]) !== J(c[k] === undefined ? null : c[k]))) fail('Only partners and administrators can change who works on a client.', 403); } }
    fs.mkdirSync(path.join(dataDir, 'practice'), { recursive: true });
    writeAtomic(PMF(f.id), J({ data, version: cur.version + 1, updated_at: now(), updated_by: u.id }));
    const keep = new Set(pmIds(data, 'clients'));
    pmIds(old, 'clients').filter(id => !keep.has(id)).forEach(cid => { const n = db.vault.filter(v => v.firm_id === f.id && v.client_id === cid).length; db.vault = db.vault.filter(v => !(v.firm_id === f.id && v.client_id === cid)); logAct(ctx, null, f.id, 'pm.client.removed', pmClientName(old, cid) + (n ? ' (and ' + n + ' saved login' + (n === 1 ? '' : 's') + ')' : '')); });
    dirty = true; out({ version: cur.version + 1 }); };
  /* the business side: its accountant's work for it, the requests sent to it and the practice's quotes and invoices (no email on a Company Server) */
  const pmClientOf = (d, cid) => ((d && d.clients) || []).find(c => c && c.companyId === cid) || null;
  const pmSaveRaw = (fid, p, uid) => { fs.mkdirSync(path.join(dataDir, 'practice'), { recursive: true }); p.version = (p.version || 0) + 1; p.updated_at = now(); p.updated_by = uid; writeAtomic(PMF(fid), J(p)); return p.version; };
  R['GET companies/:id/practice'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); if (!c.firm_id) out({ linked: false });
    const f = db.firms.find(x => x.id === c.firm_id); const d = pmLoad(c.firm_id).data || {}; const cl = pmClientOf(d, c.id);
    const res = { linked: true, firm: { id: f.id, name: f.name }, client: !!cl, jobs: [], requests: [], docs: null }; if (!cl) out(res);
    const old = (now() - 86400 * 60) * 1000;
    (d.jobs || []).forEach(j => { if (!j || j.clientId !== cl.id || (j.status === 'done' && +(j.doneAt || 0) < old)) return; const ck = (j.checklist || []).filter(x => x && typeof x === 'object');
      res.jobs.push({ id: String(j.id), title: String(j.title || ''), period: String(j.period || ''), due: String(j.due || ''), status: String(j.status || 'todo'), svc: String(j.svc || ''), key: String(String(j.auto || '').split('|')[2] || ''), steps: ck.length, stepsDone: ck.filter(x => x.done).length }); });
    res.requests = (d.requests || []).filter(r => r && r.clientId === cl.id);
    const bid = String((d.settings || {}).booksCompanyId || ''), cust = String(cl.custId || '');
    if (bid && cust && db.companies.some(x => x.id === bid && !x.deleted_at)) { let bd = null; try { bd = JSON.parse(readData(bid)); } catch (e) {}
      if (bd && bd.books) { const B = bd.books, docs = {}; ['quote', 'inv', 'crn', 'rcp'].forEach(t => ((B.docs || {})[t] || []).forEach(x => { if (x && x.cust === cust && !['draft', 'void'].includes(x.status)) { const y = Object.assign({}, x); delete y.notesInt; delete y.audit; (docs[t] = docs[t] || []).push(y); } }));
        res.docs = { docs, taxCodes: B.taxCodes || [], vatRegistered: B.vatRegistered !== false, vatGroup: B.vatGroup || null, currency: String((d.settings || {}).currency || '') }; } }
    out(res); };
  R['POST companies/:id/practice/requests/:id'] = (ctx, b, s) => { const c = loadCompany(ctx, s[1]); const u = me(ctx); const text = str(b, 'text', 4000).trim(), answered = !!(b && b.answered);
    if (!text && !answered) fail('Write your answer.'); if (!c.firm_id) fail('This company has no accountant on this server.', 404);
    const p = pmLoad(c.firm_id); const d = p.data || {}; const cl = pmClientOf(d, c.id); if (!cl) fail('Your accountant has not linked this company to a client yet.', 404);
    const r = (d.requests || []).find(x => x && x.id === s[4] && x.clientId === cl.id); if (!r) fail('This request no longer exists.', 404);
    r.replies = r.replies || []; if (text) r.replies.push({ id: rid(6), at: Date.now(), side: 'client', name: u.name, text }); if (answered) r.status = 'answered';
    pmSaveRaw(c.firm_id, p, u.id); logAct(ctx, c.id, c.firm_id, 'request.answered', r.title || ''); dirty = true; out({ request: r }); };
  R['POST firms/:id/requests'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const clientId = str(b, 'clientId', 40), title = str(b, 'title', 200).trim(), detail = str(b, 'detail', 4000).trim(), due = str(b, 'due', 10);
    if (!title) fail('Say what you need from the client.'); if (due && !/^\d{4}-\d\d-\d\d$/.test(due)) fail('Choose a valid date.');
    const p = pmLoad(f.id); if (!p.data) fail('Set up the practice records first.', 404); const d = p.data;
    if (!pmAccess(f, d, clientId, u.id)) fail('Only people who work on this client can ask them for things.', 403);
    const cl = (d.clients || []).find(x => x && x.id === clientId); if (!cl) fail('Choose a client from your client list.', 404);
    const req = { id: rid(12), clientId, title, detail, due, status: 'open', at: Date.now(), by: u.id, byName: u.name, replies: [] };
    d.requests = (d.requests || []).filter(x => x && typeof x === 'object'); d.requests.push(req);
    const v = pmSaveRaw(f.id, p, u.id); logAct(ctx, null, f.id, 'request.sent', title + ' – ' + cl.name); dirty = true; out({ request: req, version: v, emailed: false }); };
  R['POST firms/:id/requests/:id'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const text = str(b, 'text', 4000).trim(), status = str(b, 'status', 10);
    if (status && !['open', 'answered', 'done'].includes(status)) fail('Choose a status.');
    const p = pmLoad(f.id); const d = p.data || {}; const r = (d.requests || []).find(x => x && x.id === s[3]); if (!r) fail('This request no longer exists.', 404);
    if (!pmAccess(f, d, r.clientId, u.id)) fail('Only people who work on this client can change its requests.', 403);
    r.replies = r.replies || []; if (text) { r.replies.push({ id: rid(6), at: Date.now(), side: 'practice', name: u.name, text }); if (!status) r.status = 'open'; } if (status) r.status = status;
    const v = pmSaveRaw(f.id, p, u.id); out({ request: r, version: v }); };
  R['GET firms/:id/vault'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const p = pmLoad(f.id);
    out({ items: db.vault.filter(v => v.firm_id === f.id && pmAccess(f, p.data, v.client_id, u.id)).sort((a, z) => a.system.localeCompare(z.system)).map(vRow) }); };
  const vaultSave = (ctx, b, s, vid) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const p = pmLoad(f.id); b = b || {};
    let cid = str(b, 'clientId', 40); const ex = vid ? db.vault.find(v => v.id === vid && v.firm_id === f.id) : null; if (vid && !ex) fail('This login no longer exists.', 404); if (ex) cid = ex.client_id;
    if (!pmIds(p.data, 'clients').includes(cid)) fail('Choose a client from your client list.', 404);
    if (!pmAccess(f, p.data, cid, u.id)) fail('Only people who work on this client can manage its logins.', 403);
    const sys = str(b, 'system', 120).trim(); if (!sys) fail('Enter the system, for example SARS eFiling.');
    let url = str(b, 'url', 300).trim(); if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url; if (url) { try { new URL(url); } catch (e) { fail('The web address is not valid.'); } }
    throttle('vault:' + u.id, 300, 3600);
    const id = vid || rid(); const sec = typeof b.secret === 'string' ? b.secret.slice(0, 500) : null; const nm = pmClientName(p.data, cid);
    const v = ex || { id, firm_id: f.id, client_id: cid, created_at: now(), secret: '' };
    Object.assign(v, { system: sys, url, username: str(b, 'username', 200), notes: str(b, 'notes', 1000), updated_at: now(), updated_by: u.id }); if (sec !== null) v.secret = sec ? vSeal(id, sec) : '';
    if (!ex) db.vault.push(v); logAct(ctx, null, f.id, ex ? 'vault.saved' : 'vault.added', sys + ' for ' + nm + (ex && sec !== null ? ' (password changed)' : '')); dirty = true; out({ item: vRow(v) }); };
  R['POST firms/:id/vault'] = (ctx, b, s) => vaultSave(ctx, b, s, null);
  R['POST firms/:id/vault/:id'] = (ctx, b, s) => vaultSave(ctx, b, s, s[3]);
  R['DELETE firms/:id/vault/:id'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const p = pmLoad(f.id); const ex = db.vault.find(v => v.id === s[3] && v.firm_id === f.id); if (!ex) fail('This login no longer exists.', 404);
    if (!pmAccess(f, p.data, ex.client_id, u.id)) fail('Only people who work on this client can manage its logins.', 403);
    db.vault = db.vault.filter(v => v !== ex); logAct(ctx, null, f.id, 'vault.deleted', ex.system + ' for ' + pmClientName(p.data, ex.client_id)); dirty = true; out({ ok: true }); };
  R['POST firms/:id/vault/:id/reveal'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1]); const u = me(ctx); const p = pmLoad(f.id); const ex = db.vault.find(v => v.id === s[3] && v.firm_id === f.id); if (!ex) fail('This login no longer exists.', 404);
    if (!pmAccess(f, p.data, ex.client_id, u.id)) fail('Only people who work on this client can see its logins.', 403);
    throttle('reveal:' + u.id, 120, 3600); const sec = ex.secret ? vOpen(ex.id, ex.secret) : ''; if (sec === null) fail('This password cannot be read with the server\'s current key. Enter it again.', 409);
    ex.revealed_at = now(); logAct(ctx, null, f.id, 'vault.revealed', ex.system + ' for ' + pmClientName(p.data, ex.client_id)); dirty = true; out({ secret: sec }); };
  R['POST firms/:id/assign'] = (ctx, b, s) => { const f = loadFirm(ctx, s[1], true); const cid = str(b, 'companyId', 32), uid = str(b, 'userId', 32);
    if (!db.companies.some(c => c.id === cid && c.firm_id === f.id)) fail('That client is not linked to your practice.', 404);
    if (!firmRole(uid, f.id)) fail('That person is not in your practice.', 404);
    db.assign = db.assign.filter(a => !(a.firm_id === f.id && a.company_id === cid && a.user_id === uid)); if (b.assigned) db.assign.push({ firm_id: f.id, company_id: cid, user_id: uid }); dirty = true; out({ ok: true }); };

  /* ---------- invitations ---------- */
  R['GET invites/:id'] = (ctx, b, s) => { throttle('inv:' + ctx.ip, 60, 600); const i = findInvite(s[1]); const u = me(ctx, false); const inv = userById(i.invited_by) || {};
    out({ type: i.type, role: i.role, company: (db.companies.find(c => c.id === i.company_id) || {}).name || null, firm: (db.firms.find(f => f.id === i.firm_id) || {}).name || null, inviter: inv.name, inviterEmail: inv.email, email: i.email, message: i.message,
      hasAccount: db.users.some(x => x.email === i.email), signedInAs: u ? u.email : null, myFirms: u ? userFirms(u.id).filter(f => ['owner', 'admin'].includes(f.role)) : [] }); };
  R['POST invites/:id/accept'] = (ctx, b, s) => { const u = me(ctx); const i = findInvite(s[1]);
    if (u.email !== i.email) fail('This invitation was sent to ' + i.email + '. Sign in with that email address to accept it.', 403);
    if (i.type === 'firm') { i.accepted_at = now(); i.accepted_by = u.id; if (!firmRole(u.id, i.firm_id)) db.firm_members.push({ firm_id: i.firm_id, user_id: u.id, role: i.role, created_at: now() }); u.kind = 'accountant'; logAct(ctx, null, i.firm_id, 'firm.joined', u.email); dirty = true; out({ firmId: i.firm_id }); }
    const c = db.companies.find(x => x.id === i.company_id && !x.deleted_at); if (!c) fail('That company no longer exists.', 410);
    if (i.role === 'owner' && c.owner_id) fail('This company already has an owner.', 409);
    i.accepted_at = now(); i.accepted_by = u.id;
    db.company_members = db.company_members.filter(m => !(m.company_id === c.id && m.user_id === u.id));
    if (i.role === 'owner') c.owner_id = u.id; else db.company_members.push({ company_id: c.id, user_id: u.id, role: i.role, created_at: now() });
    const fid = str(b, 'firmId', 32); let linked = c.firm_id;
    if (fid && !c.firm_id && ['owner', 'admin'].includes(firmRole(u.id, fid)) && ['accountant', 'admin'].includes(i.role)) { c.firm_id = fid; linked = fid; logAct(ctx, c.id, fid, 'firm.linked', (db.firms.find(f => f.id === fid) || {}).name || ''); }
    logAct(ctx, c.id, linked, 'member.joined', u.email + ' as ' + i.role); dirty = true; out({ companyId: c.id }); };
  R['POST invites/:id/decline'] = (ctx, b, s) => { const u = me(ctx); const i = findInvite(s[1]); if (u.email !== i.email) fail('This invitation was sent to someone else.', 403); i.revoked_at = now(); dirty = true; out({ ok: true }); };

  /* ---------- running the server (its administrators) ---------- */
  const needAdmin = ctx => { const u = me(ctx); if (!u.admin) fail('Only an administrator of this company server can do this.', 403); return u; };
  R['GET admin/server'] = ctx => { needAdmin(ctx); const L = lic(); const act = activeUsers();
    out({ name: cfg().name, version, dataDir, backupDir: cfg().backupDir, licence: L, seats: { used: act.length, limit: L.users },
      companies: db.companies.filter(c => !c.deleted_at).length, companiesBooks: db.companies.filter(c => !c.deleted_at && companyBooks(c)).length,
      users: db.users.slice().sort((a, b) => a.name.localeCompare(b.name)).map(u => ({ id: u.id, name: u.name, email: u.email, admin: !!u.admin, disabled: !!u.disabled, created: u.created_at, lastLogin: u.last_login_at || null, seat: !u.disabled && act.indexOf(u) < L.users,
        companies: db.companies.filter(c => !c.deleted_at && companyRole(u.id, c)).length })),
      backups: listBackups().slice(0, 40) }); };
  R['POST admin/server/users'] = (ctx, b) => { needAdmin(ctx); const name = cleanName(str(b, 'name', 120)), email = normEmail(str(b, 'email', 190));
    if (!name) fail('Enter the person\'s name.'); if (!emailOk(email)) fail('Enter a valid email address.');
    if (db.users.some(u => u.email === email)) fail('There is already an account with this email address.', 409);
    seatCheck();
    const u = { id: rid(), email, name, pass: '', kind: 'business', admin: !!b.admin, created_at: now() }; db.users.push(u);
    const t = makeToken(u.id, 'reset', 7); dirty = true;
    out({ id: u.id, url: ctx.site + '/#reset/' + t }); };
  R['POST admin/server/users/:id'] = (ctx, b, s) => { const me0 = needAdmin(ctx); const u = userById(s[3]); if (!u) fail('No such account.', 404);
    if (b.disabled !== undefined) { if (u.id === me0.id) fail('You cannot disable your own account.'); if (!b.disabled && u.disabled) seatCheck(); u.disabled = !!b.disabled; if (u.disabled) db.sessions = db.sessions.filter(x => x.user_id !== u.id); }
    if (b.admin !== undefined) { if (u.id === me0.id && !b.admin) fail('You cannot remove your own administrator rights.'); u.admin = !!b.admin; }
    if (typeof b.name === 'string') { const n = cleanName(b.name.slice(0, 120)); if (n) u.name = n; }
    if (typeof b.email === 'string') { const e = normEmail(b.email.slice(0, 190)); if (!emailOk(e)) fail('Enter a valid email address.'); if (db.users.some(x => x.email === e && x.id !== u.id)) fail('There is already an account with this email address.', 409); u.email = e; }
    dirty = true; out({ ok: true }); };
  R['POST admin/server/users/:id/signout'] = (ctx, b, s) => { needAdmin(ctx); const u = userById(s[3]); if (!u) fail('No such account.', 404); const n = db.sessions.filter(x => x.user_id === u.id).length; db.sessions = db.sessions.filter(x => x.user_id !== u.id); dirty = true; out({ ok: true, sessions: n }); };
  /* deleting a person: their own companies go with them (completely), their access to everyone else's is removed */
  R['DELETE admin/server/users/:id'] = (ctx, b, s) => { const me0 = needAdmin(ctx); const u = userById(s[3]); if (!u) fail('No such account.', 404);
    if (u.id === me0.id) fail('You cannot delete your own account.');
    if (normEmail(str(b || {}, 'confirm', 190)) !== u.email) fail('Type the person\'s email address exactly to confirm.', 400);
    let cos = 0; db.companies.filter(c => c.owner_id === u.id).map(c => c.id).forEach(id => { purgeCompany(id); cos++; });
    db.firms.filter(f => f.owner_id === u.id).forEach(f => { db.companies.filter(c => c.firm_id === f.id && !c.owner_id).map(c => c.id).forEach(id => { purgeCompany(id); cos++; });
      pmPurgeFirm(f.id); db.companies.forEach(c => { if (c.firm_id === f.id) c.firm_id = null; }); db.firm_members = db.firm_members.filter(m => m.firm_id !== f.id); db.assign = db.assign.filter(a => a.firm_id !== f.id); db.invites = db.invites.filter(i => i.firm_id !== f.id); });
    db.firms = db.firms.filter(f => f.owner_id !== u.id);
    db.company_members = db.company_members.filter(m => m.user_id !== u.id); db.firm_members = db.firm_members.filter(m => m.user_id !== u.id); db.assign = db.assign.filter(a => a.user_id !== u.id);
    db.sessions = db.sessions.filter(x => x.user_id !== u.id); db.tokens = db.tokens.filter(x => x.user_id !== u.id); db.invites = db.invites.filter(i => !((i.invited_by === u.id || i.email === u.email) && !i.accepted_at));
    db.activity.forEach(a => { if (a.user_id === u.id) a.user_id = null; }); presence.forEach(m => m.delete(u.id));
    db.users = db.users.filter(x => x.id !== u.id); logAct(ctx, null, null, 'user.deleted', u.email + ' (' + cos + ' companies)'); dirty = true; out({ ok: true, companies: cos }); };
  R['POST admin/server/users/:id/reset'] = (ctx, b, s) => { needAdmin(ctx); const u = userById(s[3]); if (!u) fail('No such account.', 404); if (u.disabled) fail('Enable the account first.');
    db.tokens.forEach(x => { if (x.user_id === u.id && x.purpose === 'reset' && !x.used_at) x.used_at = now(); });
    const t = makeToken(u.id, 'reset', 2); out({ url: ctx.site + '/#reset/' + t }); };
  R['POST admin/server/backup'] = ctx => { needAdmin(ctx); const r = backup('manual'); out(r); };
  R['POST admin/server/name'] = (ctx, b) => { needAdmin(ctx); const n = cleanName(str(b, 'name', 80)); if (!n) fail('Enter a name.'); const c = readJSON(cfgFile, {}); c.name = n; writeAtomic(cfgFile, J(c)); out({ ok: true }); };

  /* ---------- backups: a full copy of the data every day, kept 30 days ---------- */
  function listBackups() { const d = cfg().backupDir; let a = []; try { a = fs.readdirSync(d).filter(f => /^\d{4}-\d\d-\d\d/.test(f)).map(f => { const st = fs.statSync(path.join(d, f)); return { name: f, when: Math.floor(st.mtimeMs / 1000) }; }); } catch (e) {} return a.sort((x, y) => y.name.localeCompare(x.name)); }
  function copyDir(src, dst) { fs.mkdirSync(dst, { recursive: true }); for (const e of fs.readdirSync(src, { withFileTypes: true })) { const s = path.join(src, e.name), t = path.join(dst, e.name); if (e.isDirectory()) copyDir(s, t); else if (!/\.tmp-/.test(e.name)) fs.copyFileSync(s, t); } }
  function backup(kind) {
    if (dirty) persist();
    const bd = cfg().backupDir; const d = new Date(); const pad = n => String(n).padStart(2, '0');
    const name = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` + (kind === 'manual' ? ` ${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}` : '');
    const target = path.join(bd, name);
    if (kind !== 'manual' && fs.existsSync(target)) return { ok: true, name, skipped: true };
    const tmp = target + '.partial'; fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    fs.copyFileSync(P.db, path.join(tmp, path.basename(P.db)));
    // the server key goes into backups only when they stay inside the server's own data folder
    const inside = path.resolve(bd).startsWith(path.resolve(dataDir) + path.sep);
    for (const f of ['server-settings.json'].concat(inside ? ['server.key'] : [])) if (fs.existsSync(path.join(dataDir, f))) fs.copyFileSync(path.join(dataDir, f), path.join(tmp, f));
    copyDir(path.join(dataDir, 'companies'), path.join(tmp, 'companies'));
    if (fs.existsSync(path.join(dataDir, 'pos'))) copyDir(path.join(dataDir, 'pos'), path.join(tmp, 'pos'));
    fs.rmSync(target, { recursive: true, force: true }); fs.renameSync(tmp, target);
    const all = listBackups(); const days = [...new Set(all.map(b => b.name.slice(0, 10)))].sort().reverse();
    for (const b of all) if (days.indexOf(b.name.slice(0, 10)) >= BACKUPS_KEPT) fs.rmSync(path.join(bd, b.name), { recursive: true, force: true });
    log('backup ' + name); return { ok: true, name };
  }

  /* ---------- HTTP ---------- */
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json', '.mjs': 'text/javascript; charset=utf-8' };
  const SEC = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' };
  function serveStatic(req, res, pth) {
    if (!opt.webDir) { res.writeHead(404, SEC); return res.end('Not found'); }
    let rel = decodeURIComponent(pth).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(opt.webDir, rel);
    if (!file.startsWith(path.resolve(opt.webDir) + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, SEC); return res.end('Not found'); }
    res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': rel === 'index.html' ? 'no-cache' : 'max-age=3600' }, SEC));
    fs.createReadStream(file).pipe(res);
  }
  const isLoop = a => /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/.test(String(a || ''));
  /* DNS rebinding: a web page cannot reach this server under its own domain name. Only IP addresses, single-label
     computer names (e.g. OFFICE-PC) and the names this server was given are answered. */
  const hostOk = h => { h = String(h || '').toLowerCase().replace(/:\d+$/, '').replace(/^\[(.*)\]$/, '$1'); if (!h) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':') || /^[a-z0-9-]+$/.test(h)) return true;
    return [os.hostname(), 'localhost'].concat(opt.names || []).map(x => String(x).toLowerCase()).some(n => h === n || h === n + '.local'); };
  async function handle(req, res, secure) {
    if (!hostOk(req.headers.host)) { res.writeHead(421, Object.assign({ 'Content-Type': 'text/plain' }, SEC)); return res.end('Misdirected request'); }
    const u = new URL(req.url, 'http://x');
    if (!u.pathname.startsWith('/api/') && u.pathname !== '/api') return serveStatic(req, res, u.pathname);
    const cookies = Object.fromEntries(String(req.headers.cookie || '').split(';').map(x => x.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, v.join('=')]));
    const auth = /^Bearer\s+([a-f0-9]{64})$/i.exec(String(req.headers.authorization || ''));
    const headers = Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, SEC); const setC = [];
    const ctx = { query: u.searchParams, ip: String(req.socket.remoteAddress || ''), local: isLoop(req.socket.remoteAddress), agent: String(req.headers['user-agent'] || '').slice(0, 200), site: (secure ? 'https://' : 'http://') + String(req.headers.host || 'localhost').replace(/[^A-Za-z0-9.:\-\[\]]/g, ''),
      token: auth ? auth[1] : (/^[a-f0-9]{64}$/.test(cookies.afs_sess || '') ? cookies.afs_sess : null),
      setCookie: (t, exp) => setC.push(`afs_sess=${t}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}; Expires=${new Date((exp || 0) * 1000).toUTCString()}`) };
    let status = 200, body;
    try {
      const segs = u.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
      if (!segs.length || segs[0] === 'health') out({ ok: true, version, selfhost: true, name: cfg().name, ready: true, addons: (() => { try { return (licence() || {}).addons || []; } catch (e) { return []; } })() });
      if (req.method !== 'GET' && req.headers['x-afs'] !== '1') fail('Missing request header.', 403);
      let b = {};
      // nobody can make the server read a large request before signing in
      const signedIn = !!(ctx.token && db.sessions.some(x => x.h === th(ctx.token) && x.expires_at > now()));
      const cap = signedIn ? 64 * 1024 * 1024 : 64 * 1024;
      if (Number(req.headers['content-length'] || 0) > cap) { ctx.close = true; fail('The request is too large. Sign in first.', 413); }
      if (req.method !== 'GET') { const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > cap) { ctx.close = true; fail('The request is too large.', 413); } chunks.push(c); } const txt = Buffer.concat(chunks).toString('utf8'); if (txt) { try { b = JSON.parse(txt); } catch (e) { fail('The request is not valid JSON.'); } } if (!b || typeof b !== 'object') b = {}; }
      const key = req.method + ' ' + segs.map(x => /^[a-f0-9]{24,64}$/.test(x) ? ':id' : x).join('/');
      if (R[key]) await R[key](ctx, b, segs);
      if (/^(GET|POST|DELETE|PUT) (billing|licence|admin\/billing)/.test(key)) fail('Plans and billing are managed on the server computer, in the BizManager desktop app (Licence).', 404);
      fail('Not found.', 404);
    } catch (e) {
      if (e instanceof Done) { status = e.status; body = e.body; }
      else if (e instanceof HttpErr) { status = e.status; body = Object.assign({ error: e.message }, e.extra); }
      else { log('error ' + (e && e.stack || e)); status = 500; body = { error: 'The server could not complete that request. Please try again.' }; }
    }
    try { if (dirty) persist(); } catch (e) { log('save failed ' + e.message); status = 500; body = { error: 'The server could not save. Check that its data folder is available and not full.' }; }
    if (setC.length) headers['Set-Cookie'] = setC;
    if (ctx.close) headers.Connection = 'close';
    res.writeHead(status, headers); res.end(J(body === undefined ? {} : body));
  }

  // companies deleted by earlier versions were only marked, and their files kept in a recycle folder: finish the job
  try { db.companies.filter(c => c.deleted_at).map(c => c.id).forEach(purgeCompany); fs.rmSync(path.join(dataDir, 'deleted'), { recursive: true, force: true }); if (dirty) persist(); } catch (e) {}
  let srv = null, timer = null, tlsInfo = null; const socks = new Set();
  const api = {
    dataDir, backup, listBackups,
    get port() { return srv && srv.address() ? srv.address().port : null; },
    /* one port, two languages: encrypted (https) for the office network, plain http only from this computer itself */
    start(port, host) { return new Promise((resolve, reject) => {
      const names = [os.hostname(), 'localhost'].concat(opt.names || []), ips = ['127.0.0.1', '::1'];
      for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (!n.internal && (n.family === 'IPv4' || n.family === 4)) ips.push(n.address);
      try { tlsInfo = TLS.ensure(dataDir, names, ips); } catch (e) { log('tls ' + e.message); tlsInfo = null; }
      const run = secure => (q, r) => { handle(q, r, secure).catch(e => { log('fatal ' + e.stack); try { r.writeHead(500); r.end('{}'); } catch (_) {} }); };
      const plain = http.createServer((q, r) => {
        if (isLoop(q.socket.remoteAddress) || !tlsInfo) return run(false)(q, r);
        const h = String(q.headers.host || 'localhost').replace(/[^A-Za-z0-9.:\-\[\]]/g, ''); r.writeHead(308, Object.assign({ Location: 'https://' + h + q.url }, SEC)); r.end(); });
      const enc = tlsInfo ? https.createServer({ key: tlsInfo.key, cert: tlsInfo.cert, minVersion: 'TLSv1.2' }, run(true)) : null;
      [plain, enc].filter(Boolean).forEach(x => { x.keepAliveTimeout = 65000; x.headersTimeout = 70000; x.requestTimeout = 300000; x.on('clientError', (e, sock) => { try { sock.destroy(); } catch (_) {} }); });
      // the first byte says which: 0x16 starts a TLS handshake. It is peeked without putting the socket in flowing mode.
      srv = net.createServer({ pauseOnConnect: true }, sock => { socks.add(sock); sock.on('close', () => socks.delete(sock)); sock.on('error', () => {}); sock.setTimeout(120000, () => sock.destroy());
        const pick = () => { const b = sock.read(1); if (b === null) return sock.once('readable', pick); sock.unshift(b); (b[0] === 0x16 && enc ? enc : plain).emit('connection', sock); };
        sock.once('readable', pick); sock.resume(); sock.pause(); });
      srv.on('error', reject);
      srv.listen(port, host || '0.0.0.0', () => { srv.removeListener('error', reject); srv.on('error', e => log('server error ' + e.message)); resolve(api.port); });
      clearInterval(timer); const tick = () => { try { backup('daily'); } catch (e) { log('backup failed ' + e.message); } }; setTimeout(tick, 5000); timer = setInterval(tick, 3600 * 1000); }); },
    stop() { clearInterval(timer); timer = null; return new Promise(res => { if (!srv) return res(); try { if (dirty) persist(); } catch (e) {} for (const s of socks) { try { s.destroy(); } catch (_) {} } socks.clear(); srv.close(() => res()); srv = null; }); },
    get tls() { return tlsInfo ? { fingerprint: tlsInfo.fingerprint, code: tlsInfo.code } : null; },
    running: () => !!srv,
    users: () => db.users.length,
    info() { const L = lic(); return { tls: tlsInfo ? { fingerprint: tlsInfo.fingerprint, code: tlsInfo.code } : null, users: db.users.length, active: activeUsers().length, seats: L.users, companies: db.companies.filter(c => !c.deleted_at).length, name: cfg().name, backupDir: cfg().backupDir, lastBackup: (listBackups()[0] || {}).name || null }; },
    /* the first administrator, created on the server computer itself */
    createAdmin(name, email, password) { name = cleanName(name); email = normEmail(email); if (!name) return { error: 'Enter your name.' }; if (!emailOk(email)) return { error: 'Enter a valid email address.' }; const pe = passwordOk(password); if (pe) return { error: pe };
      if (db.users.some(u => u.email === email)) return { error: 'There is already an account with this email address.' };
      if (db.users.some(u => u.admin && !u.disabled)) return { error: 'This server already has an administrator.' };
      db.users.push({ id: rid(), email, name, pass: hashPw(password), kind: 'business', admin: true, created_at: now() }); persist(); return { ok: true }; },
    /* a new sign-in link for an administrator who forgot the password (only from the server computer) */
    adminResetLink(site) { const u = db.users.find(x => x.admin && !x.disabled); if (!u) return null; const t = makeToken(u.id, 'reset', 1); persist(); return { email: u.email, url: site + '/#reset/' + t }; },
    setName(n) { n = cleanName(n).slice(0, 80); if (!n) return; const c = readJSON(cfgFile, {}); c.name = n; writeAtomic(cfgFile, J(c)); },
    setBackupDir(d) { const c = readJSON(cfgFile, {}); c.backupDir = d; writeAtomic(cfgFile, J(c)); },
    _db: () => db
  };
  return api;
}
module.exports = { createServer, merge: null, _t: { protectedParts, bookkeeperCheck, changeSummary, hashPw, checkPw } };
