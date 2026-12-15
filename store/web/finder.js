/* "Find my system": the search over business-type tags, and the two-question picker.
   The data (window.FINDER) is written into the page by store/finder.py. Nothing is sent anywhere: the search runs in the browser.
   The scoring and the advice are plain functions on the object FinderCore, so store/test/finder_test.js can check them in Node. */
(function (root) {
  'use strict';
  // words that say nothing about the kind of business
  var STOP = {}; ('a an the my our your for i we you of to in on at and or is are am do does did need want run own have has with using use ' +
    'accounting software system app program package solution business company small new get looking find help ' +
    'that this it its as by from be can will would like some any all').split(' ').forEach(function (w) { STOP[w] = 1; });
  // the systems the All-in-One covers: every one of them (the specialist ones are switched on per company under Specialist modules)
  var ERP_COVERS = { trading: 1, production: 1, projects: 1, services: 1, clinic: 1, trust: 1, hotel: 1, school: 1, npo: 1, practices: 1, group: 1 };
  var FITRANK = { full: 0, good: 1, partial: 2 };

  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
    return s.replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stem(w) {
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function toks(s) { var n = norm(s); return n ? n.split(' ').map(stem) : []; }
  function skel(w) { return w.replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1'); }
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur = [], i, j, best;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; best = i;
      for (j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); if (cur[j] < best) best = cur[j]; }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  // one searchable record per business type
  function build(data) {
    return data.types.map(function (t) {
      var nameT = toks(t.name).filter(function (w) { return w !== 'or' && w !== 'and'; });
      var phrases = [norm(t.name)].concat(t.tags.map(norm));
      var tagT = {}, all = {};
      t.tags.forEach(function (g) { toks(g).forEach(function (w) { if (w !== 'and') tagT[w] = 1; }); });
      nameT.forEach(function (w) { all[w] = 1; }); Object.keys(tagT).forEach(function (w) { all[w] = 1; });
      return { t: t, nameT: nameT, nameSet: nameT.reduce(function (o, w) { o[w] = 1; return o; }, {}), tagT: tagT, all: Object.keys(all), phrases: phrases };
    });
  }

  function scoreOne(rec, qn, qt) {
    var score = 0, matched = 0, i, j, w, best, k;
    if (qn.length >= 3) {
      var ph = 0;
      for (i = 0; i < rec.phrases.length; i++) {
        if (rec.phrases[i] === qn) { ph = 10; break; }
        if (ph < 6 && (' ' + rec.phrases[i] + ' ').indexOf(' ' + qn + ' ') >= 0) ph = 6;
      }
      score += ph;
    }
    for (i = 0; i < qt.length; i++) {
      w = qt[i]; best = 0;
      if (rec.nameSet[w]) best = 3; else if (rec.tagT[w]) best = 2.2;
      else if (w.length >= 3) {
        for (j = 0; j < rec.all.length; j++) { k = rec.all[j]; if (k.length > w.length && k.indexOf(w) === 0) { best = 1.4; break; } }
        if (!best && w.length >= 5) { var m = w.length >= 8 ? 2 : 1; for (j = 0; j < rec.all.length; j++) { k = rec.all[j]; if (k.length >= 4 && lev(w, k, m) <= m) { best = 1; break; } } }
        // the same consonants in the same order catches the common slips: restraunt, accomodation, enginering
        if (!best && w.length >= 6) { var sk = skel(w); if (sk.length >= 4) for (j = 0; j < rec.all.length; j++) { if (rec.all[j].length >= 6 && skel(rec.all[j]) === sk) { best = 1; break; } } }
      }
      if (best) { matched++; score += best; }
    }
    return { score: score, matched: matched };
  }

  // the business types that match what the visitor typed, best first
  function search(index, q, max) {
    var qn = norm(q); if (!qn) return [];
    var qt = toks(q).filter(function (w) { return !STOP[w]; }); if (!qt.length) qt = toks(q).filter(function (w) { return w.length >= 3; });
    if (!qt.length) return [];
    var out = [], i, r;
    for (i = 0; i < index.length; i++) { r = scoreOne(index[i], qn, qt); if (r.matched) out.push({ t: index[i].t, score: r.score, matched: r.matched, order: i }); }
    if (!out.length) return [];
    out.sort(function (a, b) { return (b.matched - a.matched) || (b.score - a.score) || (FITRANK[a.t.fit] - FITRANK[b.t.fit]) || (a.order - b.order); });
    var top = out[0], keep = [];
    for (i = 0; i < out.length && keep.length < (max || 6); i++) { if (out[i].matched >= Math.max(1, top.matched - (qt.length > 2 ? 1 : 0)) && out[i].score >= Math.max(1, top.score * 0.45)) keep.push(out[i]); }
    return keep;
  }

  // the systems behind a list of matches: the first-choice system of the best match first, then the others
  function systems(matches) {
    var seen = {}, list = [];
    matches.forEach(function (m) { if (!seen[m.t.system]) { seen[m.t.system] = 1; list.push(m.t.system); } });
    return list.slice(0, 3);
  }

  // The picker: the main kind of business, and the other kinds it also does.
  function advise(primary, extras) {
    extras = (extras || []).filter(function (x) { return x && x !== primary; });
    if (!extras.length) return { system: primary, kind: 'one', extra: [] };
    var all = [primary].concat(extras), allErp = all.every(function (x) { return ERP_COVERS[x]; });
    if (allErp) return { system: 'erp', kind: 'erp', extra: [], alt: { system: primary, extra: extras } };
    // Healthcare, Trust Accounting or Non-profit is involved: take that system and add the other kinds to it as another kind of business
    var special = ['clinic', 'trust', 'hotel', 'school', 'npo'].filter(function (x) { return all.indexOf(x) >= 0; });
    var base = (special.indexOf(primary) >= 0) ? primary : special[0];
    return { system: base, kind: 'addkinds', extra: all.filter(function (x) { return x !== base; }) };
  }

  var Core = { norm: norm, toks: toks, build: build, search: search, systems: systems, advise: advise, ERP_COVERS: ERP_COVERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  root.FinderCore = Core;

  /* ---------------- the page ---------------- */
  if (typeof document === 'undefined' || !root.FINDER) return;
  var D = root.FINDER, IDX = build(D), $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var form = $('#fm-form'), pool = $('#fm-pool'), out = $('#fm-out'), box = $('#fm-q'), status = $('#fm-status'), pOut = $('#fm-pick-out');
  if (!pool || !out || !box) return;
  var NAME = function (id) { return (D.sys[id] || {}).name || id; };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function giveBack(from) { $$('article.pc', from).forEach(function (c) { var w = c.querySelector('.fm-why'); if (w) w.remove(); c.hidden = true; pool.appendChild(c); }); }
  function useCard(id, whyNode) {
    var c = document.querySelector('article.pc[data-id="' + id + '"]'); if (!c) return null;
    var w = c.querySelector('.fm-why'); if (w) w.remove();
    if (whyNode) { var b = c.querySelector('.pc-b'); b.insertBefore(whyNode, b.firstChild); }
    c.hidden = false; return c;
  }
  function badge(fit) { return el('span', 'fm-fit fm-' + fit, D.fit[fit]); }
  function setStatus(t) { if (status) status.textContent = t; }
  function clearOut() { giveBack(out); giveBack(pOut); if (pOut) pOut.hidden = true; while (out.firstChild) out.removeChild(out.firstChild); }

  function matchRow(t) {
    var li = el('li', 'fm-row'), head = el('div', 'fm-rh');
    head.appendChild(el('b', '', t.name)); head.appendChild(badge(t.fit)); li.appendChild(head);
    var pick = el('p', 'fm-pick'); pick.appendChild(document.createTextNode('Our pick: ')); pick.appendChild(el('strong', '', NAME(t.system)));
    if (t.also.length) pick.appendChild(document.createTextNode('. Also worth a look: ' + t.also.map(NAME).join(' or ')));
    li.appendChild(pick);
    if (t.note) li.appendChild(el('p', 'fm-note', t.note));
    return li;
  }
  function show(title, intro, matches, scrollTo) {
    clearOut();
    out.appendChild(el('h2', 'fm-h', title));
    if (intro) out.appendChild(el('p', 'sub', intro));
    var ul = el('ul', 'fm-rows'); matches.forEach(function (m) { ul.appendChild(matchRow(m.t || m)); }); out.appendChild(ul);
    var grid = el('div', 'grid3 fm-cards'); out.appendChild(grid);
    systems(matches.map(function (m) { return m.t ? m : { t: m }; })).forEach(function (id, n) {
      var first = matches.filter(function (m) { return (m.t || m).system === id; }).map(function (m) { return (m.t || m).name; });
      var why = el('p', 'fm-why', (n === 0 ? 'Best fit for ' : 'Also fits ') + first.slice(0, 2).join(' and ').toLowerCase());
      var c = useCard(id, why); if (c) grid.appendChild(c);
    });
    out.hidden = false;
    if (scrollTo) out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  function none(q) {
    clearOut(); out.hidden = false;
    out.appendChild(el('h2', 'fm-h', 'We have not listed “' + q + '” yet'));
    out.appendChild(el('p', 'sub', 'That does not mean it will not fit. Each system is a complete set of books, so any business can keep its accounts in one. Try another word for what you do, or answer the two questions below, and tell us what you do so that we can add it.'));
    var a = el('p', 'fm-acts');
    var m = el('a', 'btn sm', 'Email us what you do'); m.href = 'mailto:' + D.email + '?subject=' + encodeURIComponent('Which system for: ' + q) + '&body=' + encodeURIComponent('Hello,\n\nMy business: ' + q + '\nWhat it does day to day:\n\n'); a.appendChild(m);
    var p = el('a', 'btn sm ghost', 'Answer two questions'); p.href = '#fm-pick'; a.appendChild(p); out.appendChild(a);
  }
  // keep the search box and the first results on screen together
  function bringIntoView() {
    var r = out.getBoundingClientRect(); if (out.hidden || r.top < innerHeight * 0.6) return;
    var f = form.getBoundingClientRect(), top = Math.max(0, f.top + (window.pageYOffset || 0) - 84);
    window.scrollTo({ top: top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function run(q, scrollTo) {
    q = (q || '').trim(); box.value = q;
    if (!q) { clearOut(); out.hidden = true; setStatus(''); return; }
    var m = search(IDX, q, 6);
    if (!m.length) { none(q); bringIntoView(); setStatus('No match for ' + q); return; }
    show(m.length === 1 ? 'Best match' : 'Closest matches', 'Here is what we suggest for ' + (m.length === 1 ? 'a ' + m[0].t.name.toLowerCase() : 'what you typed') + '. Every system comes with a live demo you can open before you buy.', m, false);
    bringIntoView();
    setStatus(m.length + (m.length === 1 ? ' match' : ' matches') + ' for ' + q);
  }
  function runType(i) { var t = D.types[i]; box.value = t.name; show('Our pick for a ' + t.name.toLowerCase(), 'Every system comes with a live demo you can open before you buy.', [t], true); setStatus('Showing ' + t.name); }

  var timer;
  box.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(box.value, false); try { history.replaceState(null, '', box.value.trim() ? '#q=' + encodeURIComponent(box.value.trim()) : location.pathname); } catch (e) {} }, 180); });
  form.addEventListener('submit', function (e) { e.preventDefault(); run(box.value, true); });
  $$('[data-q]').forEach(function (b) { b.addEventListener('click', function () { run(b.getAttribute('data-q'), true); try { history.replaceState(null, '', '#q=' + encodeURIComponent(b.getAttribute('data-q'))); } catch (e) {} }); });
  $$('a[data-t]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); runType(+a.getAttribute('data-t')); }); });

  /* the two questions */
  var pk = $('#fm-pick');
  function renderPick() {
    var main = $('input[name="fm-main"]:checked', pk); if (!main) return;
    var extras = $$('input[name="fm-extra"]:checked', pk).map(function (i) { return i.value; });
    var r = advise(main.value, extras), card, why = el('p', 'fm-why', 'Your answer');
    giveBack(pOut); giveBack(out); out.hidden = true; while (out.firstChild) out.removeChild(out.firstChild);
    while (pOut.firstChild) pOut.removeChild(pOut.firstChild);
    var msg;
    if (r.kind === 'one') msg = 'You do one kind of work, so one system is all you need: ' + NAME(r.system) + '.';
    else if (r.kind === 'erp') msg = 'You work across ' + [main.value].concat(extras).map(NAME).join(', ').replace(/, ([^,]*)$/, ' and $1') + '. The All-in-One keeps all of that on one ledger, in one company file, so you do not need a system for each.';
    else msg = NAME(r.system) + ' has screens that the All-in-One does not (patients and claims, or funds and grants), so start there. Then add ' + r.extra.map(NAME).join(' and ') + ' as another kind of business: at checkout it is ' + D.typeDiscount + '% less than that system’s price, and you can open companies of that kind in the program you already own.';
    pOut.appendChild(el('p', 'fm-advice', msg));
    var grid = el('div', 'grid3 fm-cards'); pOut.appendChild(grid);
    card = useCard(r.system, why); if (card) grid.appendChild(card);
    if (r.alt) { var o = el('p', 'fm-alt'); o.appendChild(document.createTextNode('Mostly one kind of work, with a little of the rest? ')); var a = el('a', '', 'See ' + NAME(r.alt.system)); a.href = D.sys[r.alt.system].href; o.appendChild(a); o.appendChild(document.createTextNode(' on its own. You can add the other kinds later.')); pOut.appendChild(o); }
    pOut.hidden = false;
  }
  function syncExtras() { var m = $('input[name="fm-main"]:checked', pk); $$('label.fm-opt', $('#fm-extras', pk)).forEach(function (l) { var i = l.querySelector('input'); var same = m && i.value === m.value; l.hidden = !!same; if (same) i.checked = false; }); }
  if (pk && pOut) {
    $$('input[name="fm-main"]', pk).forEach(function (i) { i.addEventListener('change', function () { syncExtras(); $('#fm-step2', pk).hidden = false; renderPick(); }); });
    $$('input[name="fm-extra"]', pk).forEach(function (i) { i.addEventListener('change', renderPick); });
  }

  // a link such as find.html#q=bakery runs the search
  function fromHash() { var m = /[#&]q=([^&]*)/.exec(location.hash || ''); if (m) { try { var q = decodeURIComponent(m[1]); if (q !== box.value.trim()) run(q, false); } catch (e) {} } }
  fromHash(); window.addEventListener('hashchange', fromHash);
})(typeof window !== 'undefined' ? window : this);
