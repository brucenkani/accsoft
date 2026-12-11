// Works on the top-level statements of books/app.js (parsed with TypeScript), for removing whole features safely.
//   node top.js list <from> <to> [width]   statements overlapping the lines: range, what they declare or how they start
//   node top.js refs <from> <to>           names declared in the range that are still used outside it
//   node top.js del  <from> <to> [...more from to pairs]   delete the statements lying wholly inside each range
//   node top.js find <regex> [width]       top-level statements whose text matches, one line each
const ts = require(require('child_process').execSync('npm root -g').toString().trim() + '/typescript'); const fs = require('fs');
const F = process.env.APP || '/home/claude/books/app.js'; const src = fs.readFileSync(F, 'utf8'); const sf = ts.createSourceFile('app.js', src, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
const line = pos => sf.getLineAndCharacterOfPosition(pos).line + 1;
const stmts = sf.statements.map(s => { const a = s.getStart(sf), b = s.getEnd(); const names = [];
  if (ts.isFunctionDeclaration(s) && s.name) names.push(s.name.text); if (ts.isClassDeclaration(s) && s.name) names.push(s.name.text);
  if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach(d => { const grab = n => { if (ts.isIdentifier(n)) names.push(n.text); else if (n.elements) n.elements.forEach(e => e.name && grab(e.name)); }; grab(d.name); });
  return { a, b, l1: line(a), l2: line(b), names, text: src.slice(a, b) }; });
const [cmd, ...args] = process.argv.slice(2);
const inRange = (s, f, t) => s.l1 >= f && s.l2 <= t;
if (cmd === 'list') { const [f, t, w] = args.map(Number); stmts.filter(s => s.l2 >= f && s.l1 <= t).forEach(s => console.log(`${s.l1}-${s.l2}${inRange(s, f, t) ? '' : ' (crosses)'} ${s.names.length ? '[' + s.names.join(',') + '] ' : ''}${s.text.replace(/\s+/g, ' ').slice(0, w || 110)}`)); }
else if (cmd === 'find') { const re = new RegExp(args[0]); const w = +args[1] || 110; stmts.filter(s => re.test(s.text)).forEach(s => { const m = re.exec(s.text); console.log(`${s.l1}-${s.l2} ${s.names.length ? '[' + s.names.slice(0, 4).join(',') + '] ' : ''}…${s.text.slice(Math.max(0, m.index - 40), m.index + w).replace(/\s+/g, ' ')}`); }); }
else if (cmd === 'refs') { const [f, t] = args.map(Number); const inside = stmts.filter(s => inRange(s, f, t)); const a = inside[0].a, b = inside[inside.length - 1].b; const outside = src.slice(0, a) + '\n' + src.slice(b);
  inside.forEach(s => s.names.forEach(n => { const re = new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '(?![\\w$])', 'g'); const hits = []; let m; while ((m = re.exec(outside))) { hits.push(line(m.index < a ? m.index : m.index + (b - a) - 1)); if (hits.length > 6) break; } if (hits.length) console.log(`${n} (declared ${s.l1}) used outside at lines ${hits.join(', ')}`); }));
  console.log('checked', inside.reduce((q, s) => q + s.names.length, 0), 'names in', inside.length, 'statements, lines', inside[0].l1 + '-' + inside[inside.length - 1].l2); }
else if (cmd === 'del') { const cuts = []; for (let i = 0; i < args.length; i += 2) { const f = +args[i], t = +args[i + 1]; const inside = stmts.filter(s => inRange(s, f, t)); if (!inside.length) { console.error('nothing wholly inside', f, t); process.exit(1); } if (inside[0].l1 !== f || inside[inside.length - 1].l2 !== t) console.log(`note: ${f}-${t} trimmed to whole statements ${inside[0].l1}-${inside[inside.length - 1].l2}`); cuts.push([inside[0].a, inside[inside.length - 1].b]); }
  cuts.sort((x, y) => y[0] - x[0]); let out = src; let n = 0; cuts.forEach(([a, b]) => { let e = b; while (out[e] === ' ' || out[e] === '\t') e++; if (out[e] === '\n') e++; n += out.slice(a, e).split('\n').length - 1; out = out.slice(0, a) + out.slice(e); });
  fs.writeFileSync(F, out); try { new Function(out); console.log('deleted about', n, 'lines; syntax ok;', out.split('\n').length, 'lines now'); } catch (e) { fs.writeFileSync(F, src); console.log('SYNTAX ERROR after delete, restored:', e.message); process.exit(1); } }
