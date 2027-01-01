// Users and permissions on the BizManager Company Server: the same rules as bizmanager.co.za (server/api/access.php).
// Every part of the company data belongs to an area (parts it does not know belong to company settings); a save that changes
// anything outside the person's areas is refused. People without payroll access get employees without their personal and pay
// details, and what they send back keeps those details as they were.
'use strict';
const PRESETS = {
  accountant: { crm: 'edit', sales: 'edit', purchases: 'edit', banking: 'edit', inventory: 'edit', payroll: 'edit', pos: 'edit', accounting: 'edit', reports: 'view', settings: 'edit' },
  bookkeeper: { crm: 'view', sales: 'edit', purchases: 'edit', banking: 'edit', inventory: 'edit', payroll: 'none', pos: 'edit', accounting: 'view', reports: 'view', settings: 'none' },
  viewer: { crm: 'view', sales: 'view', purchases: 'view', banking: 'view', inventory: 'view', payroll: 'none', pos: 'view', accounting: 'view', reports: 'view', settings: 'none' }
};
const NAMES = { crm: 'the CRM', sales: 'sales', purchases: 'purchases', banking: 'banking', inventory: 'inventory and manufacturing', payroll: 'payroll and leave', pos: 'point of sale', accounting: 'accounting and IFRS', settings: 'company settings', reports: 'reports' };
const DOC_AREA = { quote: 'sales', so: 'sales', inv: 'sales', crn: 'sales', rcp: 'sales', obc: 'sales', po: 'purchases', sinv: 'purchases', sret: 'purchases', spay: 'purchases', obs: 'purchases',
  bank: 'banking', trf: 'banking', adj: 'inventory', wo: 'inventory', mi: 'inventory', prd: 'inventory', ncr: 'inventory', stt: 'inventory', payrun: 'payroll', jnl: 'accounting' };
const TOP_AREA = { company: 'settings', settings: 'settings', classes: 'accounting', accounts: 'accounting', tb: 'accounting', monthly: 'accounting', supp: 'accounting', narr: 'accounting',
  v: 'shared', moved: 'shared', movedFrom: 'shared', movedUndo: 'shared', movePos: 'shared', access: 'admin' };
const BOOKS_AREA = { crm: 'crm', customers: 'sales', suppliers: 'purchases', banks: 'banking', recs: 'banking', rules: 'banking', feed: 'banking', items: 'inventory', whs: 'inventory', whDefault: 'inventory', mfg: 'inventory', pricing: 'sales', kits: 'sales', cgroups: 'sales', rfqs: 'purchases', trace: 'inventory', credapps: 'sales', service: 'sales', packs: 'inventory', edi: 'purchases',
  employees: 'payroll', payroll: 'payroll', leaveTypes: 'payroll', obTargets: 'accounting', vatReturns: 'accounting', vatOffset: 'accounting', exHide: 'accounting', seq: 'shared', numbering: 'shared', audit: 'shared' };
const POS_DOCS = ['inv', 'crn', 'rcp', 'bank', 'trf'];
const EMP_KEEP = ['id', 'code', 'first', 'last', 'title', 'costAcc', 'active', 'start', 'end', 'dept', 'division', 'div'];

const isObj = x => x && typeof x === 'object';
function norm(v) {   // an empty value counts as missing
  if (Array.isArray(v) || isObj(v)) { const o = Array.isArray(v) ? [] : {}; let any = false;
    for (const k of Object.keys(v)) { const x = norm(v[k]); if (x !== null) { any = true; if (Array.isArray(o)) o.push(x); else o[k] = x; } else if (Array.isArray(o)) o.push(null); }
    return any ? o : null; }
  return v === '' || v === null || v === undefined ? null : v;
}
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const keys = (a, b) => [...new Set([...Object.keys(isObj(a) ? a : {}), ...Object.keys(isObj(b) ? b : {})])];

function levels(role, data, email) {
  if (role === 'owner' || role === 'admin') return null;
  const r = (((data || {}).access || {}).users || {})['e:' + String(email || '').toLowerCase()];
  return r && isObj(r.areas) ? r.areas : (PRESETS[role] || PRESETS.viewer);
}
const hasRule = (data, email) => { const r = (((data || {}).access || {}).users || {})['e:' + String(email || '').toLowerCase()]; return !!(r && isObj(r.areas)); };
function changes(old, neu) {
  const out = [];
  for (const k of keys(old, neu)) { if (k === 'books') continue; if (!same(old[k], neu[k])) out.push([TOP_AREA[k] || 'settings', k]); }
  const ob = isObj(old.books) ? old.books : {}, nb = isObj(neu.books) ? neu.books : {};
  for (const k of keys(ob, nb)) {
    const x = ob[k], y = nb[k]; if (same(x, y)) continue;
    if (k === 'taxCodes' && same(taxNorm(x, nb.country), taxNorm(y, nb.country))) continue;
    if (k === 'docs') {
      for (const t of keys(x, y)) {
        const a = {}, b = {}; (Array.isArray((x || {})[t]) ? x[t] : []).forEach(d => { if (isObj(d)) a[String(d.id || '')] = d; }); (Array.isArray((y || {})[t]) ? y[t] : []).forEach(d => { if (isObj(d)) b[String(d.id || '')] = d; });
        for (const id of keys(a, b)) { const p = a[id], q = b[id]; if (same(p, q)) continue;
          const pos = (isObj(p) && p.pos && p.pos.shift) || (isObj(q) && q.pos && q.pos.shift);
          out.push([pos && POS_DOCS.includes(t) ? 'pos' : (DOC_AREA[t] || 'settings'), 'docs.' + t]); }
      }
    } else if (k === 'ifrs') { for (const s of keys(x, y)) if (!same((x || {})[s], (y || {})[s])) out.push([['emp', 'leave'].includes(s) ? 'payroll' : 'accounting', 'ifrs.' + s]); }
    else if (k === 'pos') { for (const s of keys(x, y)) if (!same((x || {})[s], (y || {})[s])) out.push(['pos', 'pos.' + s]); }
    else out.push([BOOKS_AREA[k] || 'settings', 'books.' + k]);
  }
  return out;
}
/* null when the save is allowed, otherwise [message, extra] */
function checkSave(role, old, neu, email) {
  if (role === 'owner' || role === 'admin') return null;
  const lv = levels(role, old, email);
  for (const [area, what] of changes(old, neu)) {
    if (area === 'shared') continue;
    if (area === 'admin') return ['Only an administrator can change who may do what in this company.', {}];
    if ((lv[area] || 'none') === 'edit') continue;
    return ['You can ' + ((lv[area] || 'none') === 'view' ? 'view but not change' : 'not use') + ' ' + (NAMES[area] || area) + ' in this company. Ask your administrator if you need to.', { area, part: what }];
  }
  return null;
}
const level = (role, data, email, area) => { const lv = levels(role, data, email); return lv ? (lv[area] || 'none') : 'edit'; };
/* employees without personal and pay details, for someone without payroll access */
function redact(role, data, email) {
  if (role === 'accountant' && isObj(data) && isObj(data.biz)) data.biz = { private: true };   // the business's own tasks stay with the business
  if (level(role, data, email, 'payroll') !== 'none' || !isObj(data.books) || !Array.isArray(data.books.employees)) return data;
  data.books.employees = data.books.employees.map(e => { if (!isObj(e)) return e; const o = { redacted: true }; EMP_KEEP.forEach(k => { if (e[k] !== undefined) o[k] = e[k]; }); return o; });
  return data;
}
/* put back what was left out before checking a save */
function restore(old, neu) {
  const oe = ((old || {}).books || {}).employees, ne = ((neu || {}).books || {}).employees;
  if (!Array.isArray(oe) || !Array.isArray(ne)) return neu;
  const byId = new Map(oe.filter(isObj).map(e => [String(e.id), e]));
  if (ne.some(e => isObj(e) && e.redacted && Object.keys(e).some(k => k !== 'redacted' && !EMP_KEEP.includes(k)))) return null;   // someone without payroll access tried to change pay details
  neu.books.employees = ne.map(e => { if (!isObj(e) || !e.redacted) return e; const o = byId.get(String(e.id)); if (!o) { const c = Object.assign({}, e); delete c.redacted; return c; } const c = Object.assign({}, o); EMP_KEEP.forEach(k => { if (e[k] !== undefined) c[k] = e[k]; }); return c; });
  return neu;
}
/* VAT codes carry dated rates. One published by BizFin is applied by whoever saves next, so it is not a change of settings: an entry marked pub is
   left out when it is exactly the published rate for its date (the figures this server received from bizfin.co.zm). */
let PUB = { items: {} };
const setPub = j => { PUB = j && j.items ? j : { items: {} }; };
function pubRate(c, iso) { let best = null; for (const x of (PUB.items || {})[(c || 'ZM') + '|vat.std'] || []) { const f = x.from || ''; if (f > iso) continue; if (!best || f >= (best.from || '')) best = x; } return best ? +best.v : 16; }
function taxNorm(codes, country) {
  if (!Array.isArray(codes)) return codes;
  return codes.map(t => { if (!t || typeof t !== 'object') return t; const o = Object.assign({}, t); if (Array.isArray(o.rates) && o.rates.length) {
    const keep = o.rates.filter(e => !(e && e.pub && e.from && Math.abs(+e.rate - pubRate(country, e.from)) < 0.0001)); if (keep.length === 1 && !keep[0].from) { o.rate = +keep[0].rate; delete o.rates; } else { o.rates = keep; delete o.rate; } }
    if (o.rate !== undefined) o.rate = +o.rate; return o; });
}
module.exports = { taxNorm, setPub, PRESETS, NAMES, levels, hasRule, changes, checkSave, level, redact, restore };
