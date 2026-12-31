// Audit: an add-on that "wraps" a button or page (keeps the original and adds to it) must come AFTER the original exists.
// If the original is defined later, was renamed or removed, the add-on silently does nothing, or fails when pressed.
//   node wraps.js <built program .js>      (or the files in the order they are joined)
const fs = require('fs'); const t = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n'); const out = [];
const lineOf = i => t.slice(0, i).split('\n').length;
for (const [reg, defRe, capRe] of [
  ['ACTS', k => new RegExp("ACTS\\[['\"]" + k + "['\"]\\]\\s*=(?!=)|ACTS\\." + k.replace(/-/g, '\\-') + "\\s*=(?!=)"), /=\s*ACTS\[(['"])([\w-]+)\1\]\s*[;,]/g],
  ['PAGES', k => new RegExp("PAGES\\[['\"]" + k + "['\"]\\]\\s*=(?!=)|PAGES\\." + k + "\\s*=(?!=)"), /=\s*PAGES(?:\[(['"])([\w-]+)\1\]|\.([A-Za-z_$][\w$]*))\s*[;,]/g]]) {
  let m; while ((m = capRe.exec(t))) { const k = m[2] || m[3]; const d = defRe(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); const first = t.search(d);
    const guarded = /if\(_\w+\)|&&_\w+|typeof _\w+/.test(t.slice(m.index, m.index + 160));
    if (first < 0) out.push({ reg, k, line: lineOf(m.index), why: 'the original does not exist anywhere' + (guarded ? ' (guarded: silently does nothing)' : ' (NOT guarded: fails when used)') });
    else if (first > m.index) out.push({ reg, k, line: lineOf(m.index), why: 'the original is only defined later, on line ' + lineOf(first) + (guarded ? ' (guarded: the add-on is silently skipped)' : ' (NOT guarded)') }); } }
console.log('Add-ons whose original is missing or comes later: ' + out.length); out.forEach(o => console.log('  ' + o.reg + "['" + o.k + "'] wrapped on line " + o.line + ': ' + o.why)); process.exit(out.length ? 1 : 0);
