// Lists (or with --apply and ids, deletes) top-level wrapper blocks `{ const _x=f; f=function(){…}; }` whose body is short,
// so pass-through wrappers left behind by removing other countries can be reviewed and deleted.
//   node wraps.js [maxBodyChars=260]            list: id, line, text
//   node wraps.js --apply 3,7,12                delete those ids (ids from the same file state as the listing)
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'); const fs = require('fs');
const F = process.env.APP || '/home/claude/books/app.js'; const src = fs.readFileSync(F, 'utf8'); const sf = ts.createSourceFile('app.js', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const ai = process.argv.indexOf('--apply'); const max = ai < 0 ? +(process.argv[2] || 260) : 1e9;
const out = []; sf.statements.forEach(s => { if (!ts.isBlock(s) || s.statements.length < 1 || s.statements.length > 2) return; const a = s.statements[0];
  if (!ts.isVariableStatement(a)) return; const t = src.slice(s.getStart(sf), s.getEnd()); if (!/^\{\s*const _\w+=[\w.\[\]'-]+;/.test(t)) return; out.push({ a: s.getStart(sf), b: s.getEnd(), line: sf.getLineAndCharacterOfPosition(s.getStart(sf)).line + 1, t }); });
if (ai >= 0) { const ids = new Set(process.argv[ai + 1].split(',').map(Number)); let r = src; out.map((o, i) => [o, i]).filter(([o, i]) => ids.has(i)).reverse().forEach(([o]) => { let b = o.b; if (r[b] === '\n') b++; r = r.slice(0, o.a) + r.slice(b); }); fs.writeFileSync(F, r); console.log('deleted', ids.size); }
else out.forEach((o, i) => { if (o.t.length <= max) console.log(i + '\t' + o.line + '\t' + o.t.replace(/\n/g, '⏎')); });
