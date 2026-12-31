// Every button action (ACTS['name']) is defined once in the app; later code may only wrap an existing one (keeping the
// original), never replace it by accident with an unrelated action of the same name. (The app is one file: books/app.js.)
const fs = require('fs'); const B = '/home/claude/site/public_html/assets/'; const built = fs.readdirSync(B).filter(f => /^app-.*\.js$/.test(f)).map(f => ({ f, m: fs.statSync(B + f).mtimeMs })).sort((x, y) => y.m - x.m)[0];
const t = fs.readFileSync(B + built.f, 'utf8');   // the built program: books/app.js with every layer file added
// newer versions of the same action, deliberately replacing the older one (reviewed)
const SAME = ['save-project', 'load-project', 'new-co', 'reload-sample', 'afs-word', 'goto-reports', 'afs-pdf', 'afs-print', 'ma-pdf', 'page-pdf', 'report-pack', 'rp-go', 'co-export', 'co-import', 'doc-stock-ok', 'feed-import',
  'pos-pin-ok', 'pos-padk'];   // the last two: set afresh each time a PIN pad opens (supervisor PIN, cashier sign-in)
const defs = {}; let fails = 0; const re = /ACTS\[['"]([\w-]+)['"]\]\s*=(?!=)/g; let m;
while ((m = re.exec(t))) { const k = m[1]; const before = t.slice(Math.max(0, m.index - 300), m.index); const wraps = new RegExp("=\\s*ACTS\\[['\"]" + k.replace(/-/g, '\\-') + "['\"]\\]\\s*;").test(before);
  (defs[k] = defs[k] || []).push({ line: t.slice(0, m.index).split('\n').length, wraps }); }
for (const [k, d] of Object.entries(defs)) { const fresh = d.filter(x => !x.wraps); if (fresh.length > 1 && !SAME.includes(k)) { console.log('  FAIL ACTS[\'' + k + '\'] defined afresh on lines ' + fresh.map(x => x.line).join(', ')); fails++; } }
for (const k of SAME) if (!defs[k]) { console.log('  FAIL reviewed action ' + k + ' no longer exists: take it off the list'); fails++; }
console.log(Object.keys(defs).length + ' actions checked'); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
