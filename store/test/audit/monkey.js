// "Press every button" audit. Opens the demo company in the preview page, visits every page of the program (and the
// first record and the New form of each list), presses every button once, and reports anything that throws an error.
// A thrown error is always a fault: the user pressed a button and nothing (or the wrong thing) happened.
//   node monkey.js <preview-url> [--kinds] [--only=page1,page2] [--json=out.json]
// Works on the preview build only (no server, nothing is saved anywhere).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const url = process.argv[2]; const arg = n => { const a = process.argv.find(x => x.startsWith('--' + n)); return a ? (a.split('=')[1] || true) : null; };
const SKIP_ACT = /sign-?out|logout|leave-demo|try-demo|reload|co-del|co-open|co-switch|wipe|reset|install|paystack|^pay-|^bp-|^sub-|licen|share|^wa-|print|export-all|backup|restore|co-import|load-project|theme|lang|help|tour|goto-online|upd-/i;
const SKIP_PAGE = /^(landing|signin|signup|forgot|reset|verify|out|hub|terms|privacy|invite|accept|pay|admin.*|billing|test-drive|install|download)$/;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); const errs = []; let cur = '';
  p.on('pageerror', e => errs.push({ at: cur, msg: e.message, stack: (e.stack || '').split('\n').slice(1, 4).map(s => s.trim().replace(/https?:\/\/[^ )]*\//, '')).join(' < ') }));
  p.on('dialog', d => d.dismiss().catch(() => { })); p.on('download', d => d.cancel().catch(() => { }));
  const boot = async (kind) => { await p.goto(url); await p.waitForTimeout(1200);
    await p.evaluate(async (kind) => { window.print = () => { }; window.open = () => null; window.addEventListener('unhandledrejection', e => { setTimeout(() => { throw (e.reason instanceof Error ? e.reason : new Error('rejected: ' + String(e.reason))); }); });
      await ACTS['try-demo'](); await new Promise(r => setTimeout(r, 1200));
      if (kind) { const s = bkNewCompanyState({ name: 'Example ' + kind, regNo: '', country: S.company.countryCode || S.entity && S.entity.country || 'ZW', vatReg: true, vatNo: '', currencyName: S.company.currencyName, symbol: S.company.symbol, yeMonth: 12, yearEnd: S.company.yearEnd, start: S.books.startDate || S.books.start, mode: 'books', kind }); await coCreate(s); await new Promise(r => setTimeout(r, 900)); } }, kind || '').catch(e => errs.push({ at: 'boot ' + (kind || ''), msg: String(e).slice(0, 300), stack: '' })); };
  const visit = async (h) => { cur = h; return p.evaluate(async h => { try { if (typeof closeModal === 'function') closeModal(); } catch (e) { } location.hash = h; await new Promise(r => setTimeout(r, 380)); const m = document.querySelector('#main'); if (!m) return null;
    const links = [...m.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(x => x.startsWith(h.split('.')[0] + '.'));
    const acts = []; const seen = new Set(); document.querySelectorAll('#main [data-act], .modal [data-act]').forEach((el, i) => { const k = el.dataset.act + '|' + (el.dataset.t || el.dataset.k || el.dataset.st || el.dataset.p || ''); if (seen.has(k) || el.disabled) return; seen.add(k); el.setAttribute('data-mk', String(acts.length)); acts.push(el.dataset.act); });
    return { links: [...new Set(links)].slice(0, 40), acts, text: m.innerText.length }; }, h).catch(e => { errs.push({ at: h, msg: 'page did not open: ' + String(e).slice(0, 200), stack: '' }); return null; }); };
  const press = async (h, i, act) => { cur = h + '  →  button "' + act + '"'; await p.evaluate(async i => { const el = document.querySelector('[data-mk="' + i + '"]'); if (!el) return; el.click(); await new Promise(r => setTimeout(r, 160));
    const mm = document.querySelector('.modal'); if (mm) { const ok = mm.querySelector('.btn.primary[data-act], [data-act$="-save"], [data-act$="-ok"]'); if (ok && !/del|remove|sign|pay|reset|wipe/i.test(ok.dataset.act || '')) { ok.click(); await new Promise(r => setTimeout(r, 160)); } } }, i).catch(e => { if (!/Execution context was destroyed|navigation/i.test(String(e))) errs.push({ at: cur, msg: String(e).slice(0, 200), stack: '' }); }); await p.waitForTimeout(40); };
  const crawl = async (kind, filter) => { await boot(kind); let pages = await p.evaluate(() => Object.keys(PAGES)).catch(() => []); pages = pages.filter(x => !SKIP_PAGE.test(x)); if (filter) pages = pages.filter(filter);
    let nb = 0, np = 0; const done = new Set();
    for (const pg of pages) { const queue = [pg]; let first = true;
      while (queue.length) { const h = queue.shift(); if (done.has(h)) continue; done.add(h); let v = await visit(h); if (!v) { await boot(kind); continue; } np++;
        if (first) { first = false; const nw = v.links.find(x => /\.new$/.test(x)); const rec = v.links.find(x => !/\.new$/.test(x)); if (nw) queue.push(nw); else queue.push(pg + '.new'); if (rec) queue.push(rec); }
        for (let i = 0; i < v.acts.length && i < 40; i++) { if (SKIP_ACT.test(v.acts[i])) continue; const here = await p.evaluate(() => location.hash.slice(1)).catch(() => null);
          if (here === null || !(await p.evaluate(() => typeof PAGES === 'object' && !!S).catch(() => false))) { await boot(kind); v = await visit(h); if (!v) break; }
          else if (here !== h || !(await p.evaluate(i => !!document.querySelector('[data-mk="' + i + '"]'), i).catch(() => false))) { v = await visit(h); if (!v) break; }
          await press(h, i, v.acts[i]); nb++; } }
      if (np % 25 === 0) await boot(kind); }
    return { np, nb, pages }; };
  const only = arg('only'); const base = await crawl('', only ? (x => String(only).split(',').includes(x)) : null); let kinds = [];
  if (arg('kinds')) { const basePages = new Set(base.pages); for (const k of ['clinic', 'trust', 'hotel', 'school', 'production', 'projects', 'practices']) { const n0 = errs.length; const r = await crawl(k, x => /^(cl|tr|ht|sc|clinic|trust|hotel|school|pat|appt|visit|claim|matter|room|book|folio|stud|class|term|fee|recurring|cosec|mfg|bom|wo|proj|job|practice|time)/.test(x)); kinds.push(k + ': ' + r.np + ' pages, ' + r.nb + ' buttons, ' + (errs.length - n0) + ' errors'); } }
  const uniq = {}; for (const e of errs) { const k = e.msg + '|' + e.stack.split(' < ')[0]; (uniq[k] = uniq[k] || { msg: e.msg, stack: e.stack, at: [] }).at.push(e.at); }
  const list = Object.values(uniq).map(u => ({ msg: u.msg, where: [...new Set(u.at)].slice(0, 6), times: u.at.length, stack: u.stack }));
  console.log('pages opened: ' + base.np + ', buttons pressed: ' + base.nb + (kinds.length ? '\n' + kinds.join('\n') : '') + '\nfaults: ' + list.length);
  list.forEach((u, i) => console.log('\n' + (i + 1) + '. ' + u.msg + '\n   where: ' + u.where.join('  ;  ') + (u.times > 1 ? '   (' + u.times + ' times)' : '') + '\n   code:  ' + u.stack));
  const j = arg('json'); if (j) require('fs').writeFileSync(j, JSON.stringify({ base: { pages: base.np, buttons: base.nb }, kinds, faults: list }, null, 1));
  await b.close(); process.exit(list.length ? 1 : 0);
})();
