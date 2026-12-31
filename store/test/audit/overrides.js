// Audit for "silent take-over" faults: one part of the program quietly replacing another part's button, page or function
// because both use the same name. JavaScript raises no error for this; the later definition simply wins.
//   node overrides.js <file1.js> [file2.js ...]      files in the order they are joined (or the one built file)
// Exit code 1 when anything is found in sections A to D.
const fs = require('fs');
const files = process.argv.slice(2).filter(a => !a.startsWith('--')); const JSON_OUT = process.argv.includes('--json');
if (!files.length) { console.error('give the program file(s)'); process.exit(2); }
const lines = []; for (const f of files) fs.readFileSync(f, 'utf8').split('\n').forEach((t, i) => lines.push({ f: f.split('/').slice(-1)[0], n: i + 1, t }));
const where = l => l.f + ':' + l.n; const out = { A: [], B: [], C: [], D: [], E: [] };
// A + C: keyed registrations at statement level:  NAME['key'] = ...   or   NAME.key = function/arrow
const reg = {}; const put = (r, k, l) => { ((reg[r] = reg[r] || {})[k] = reg[r][k] || []).push(l); };
const reA = /(?:^|[;{}]\s*)([A-Z][A-Z0-9_]{1,})\[(['"])([^'"]+)\2\]\s*=(?!=)/g, reB = /^([A-Z][A-Z0-9_]{1,})\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\(|[A-Za-z_$][\w$]*\s*=>)/;
for (const l of lines) { let m; reA.lastIndex = 0; if (/^\s{0,2}\S/.test(l.t)) { const head = l.t.replace(/^\s+/, ''); const m1 = /^([A-Z][A-Z0-9_]{1,})\[(['"])([^'"]+)\2\]\s*=(?!=)/.exec(head); if (m1) put(m1[1], m1[3], l); const m2 = reB.exec(head); if (m2) put(m2[1], m2[2], l); } }
for (const r of Object.keys(reg)) for (const k of Object.keys(reg[r])) { const a = reg[r][k]; if (a.length > 1) (r === 'ACTS' ? out.A : out.C).push({ registry: r, key: k, at: a.map(where), wins: where(a[a.length - 1]) }); }
// B: the same top-level function declared more than once
const fn = {}; for (const l of lines) { const m = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/.exec(l.t); if (m) (fn[m[1]] = fn[m[1]] || []).push(l); }
for (const k of Object.keys(fn)) if (fn[k].length > 1) out.B.push({ fn: k, at: fn[k].map(where), wins: where(fn[k][fn[k].length - 1]) });
// D: buttons whose action has no handler anywhere (fixed names only; names built at run time are skipped)
const all = lines.map(l => l.t).join('\n'); const have = new Set(Object.keys(reg.ACTS || {}));
for (const m of all.matchAll(/ACTS\[(['"])([^'"]+)\1\]/g)) have.add(m[2]); for (const m of all.matchAll(/ACTS\.([A-Za-z_$][\w$]*)\s*=/g)) have.add(m[1]);
for (const m of all.matchAll(/(?:^|[,{]\s*)(['"])([a-z][a-z0-9-]*)\1\s*:\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[a-z_$][\w$]*\s*=>)/gm)) have.add(m[2]);   // handlers given in object form
const used = {}; lines.forEach(l => { for (const m of l.t.matchAll(/data-act=\\?(['"])([a-z][a-z0-9_-]*)\\?\1/g)) (used[m[2]] = used[m[2]] || []).push(l); });
for (const k of Object.keys(used)) if (!have.has(k)) out.D.push({ act: k, at: used[k].slice(0, 3).map(where), count: used[k].length });
// E (information): handlers that no button or code refers to
for (const k of Object.keys(reg.ACTS || {})) { const q = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const n = (all.match(new RegExp("['\"=]" + q + "['\"\\\\]", 'g')) || []).length; if (n <= 1) out.E.push(k); }
if (JSON_OUT) console.log(JSON.stringify(out, null, 1)); else {
  const sec = (t, a, f) => { console.log('\n' + t + ': ' + a.length); a.forEach(x => console.log('  ' + f(x))); };
  sec('A. Button actions defined more than once (the last one wins, the others are dead)', out.A, x => x.key + '   ' + x.at.join('  ') );
  sec('B. Functions declared more than once (the last one wins)', out.B, x => x.fn + '   ' + x.at.join('  '));
  sec('C. Other registry entries defined more than once', out.C, x => x.registry + '[' + x.key + ']   ' + x.at.join('  '));
  sec('D. Buttons whose action has no handler', out.D, x => x.act + '   (' + x.count + ' uses) ' + x.at.join('  '));
  console.log('\nE. Handlers nothing refers to (information only): ' + out.E.length + (out.E.length ? '\n  ' + out.E.join(', ') : '')); }
process.exit(out.A.length + out.B.length + out.C.length + out.D.length ? 1 : 0);
