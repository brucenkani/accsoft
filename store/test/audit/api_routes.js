// Audit: every server address the program calls must exist on the server (website API); otherwise the button fails with "Not found".
//   node api_routes.js <built program .js> <server .php files...>
const fs = require('fs'); const [, , js, ...phps] = process.argv; const t = fs.readFileSync(js, 'utf8'); const php = phps.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const keys = new Set(), rx = [], pre = [];
for (const m of php.matchAll(/'((?:GET|POST|PUT|DELETE|PATCH) [A-Za-z0-9_\/:.\-]*)'/g)) keys.add(m[1]);
for (const m of php.matchAll(/\$path\s*===?\s*'\/([^']*)'/g)) for (const M of ['GET', 'POST', 'PUT', 'DELETE']) keys.add(M + ' ' + m[1]);
for (const m of php.matchAll(/preg_match\('(.)((?:(?!\1).)+)\1[a-zA-Z]*',\s*\$(?:k|key)\b/g)) { try { rx.push(new RegExp(m[2])); } catch (e) { } }
for (const m of php.matchAll(/str_starts_with\(\$(?:k|key),\s*'([^']+)'\)|strpos\(\$(?:k|key),\s*'([^']+)'\)\s*===\s*0/g)) pre.push(m[1] || m[2]);
// the program's calls:  api('GET','companies/'+id+'/ping')  or  api('POST',`firms/${f.id}/clients`)
const calls = {}; const re = /\bapi\(\s*(['"])(GET|POST|PUT|DELETE|PATCH)\1\s*,\s*/g; let m;
while ((m = re.exec(t))) { let i = re.lastIndex, depth = 0, q = null, arg = ''; for (; i < t.length; i++) { const c = t[i]; if (q) { if (c === '\\') { arg += c + t[++i]; continue; } if (c === q) q = null; arg += c; continue; } if (c === '"' || c === "'" || c === '`') { q = c; arg += c; continue; } if (c === '(' || c === '[' || c === '{') depth++; if (c === ')' || c === ']' || c === '}') { if (!depth) break; depth--; } if (c === ',' && !depth) break; arg += c; }
  if (!/^['"`]/.test(arg.trim())) continue;   // the address is worked out elsewhere: cannot be read here
  let p = ''; const parts = arg.match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|[^'"`]+/g) || [];
  for (const s of parts) { if (/^['"]/.test(s)) p += s.slice(1, -1); else if (s[0] === '`') p += s.slice(1, -1).replace(/\$\{[^}]*\}/g, ':id'); else if (s.replace(/[+\s]/g, '')) p += ':id'; }
  p = p.split('?')[0].replace(/:id(:id)+/g, ':id').replace(/\/$/, '/:id').replace(/^\//, ''); if (/:id[^\/]|[^\/]:id/.test(p)) p = p.replace(/[^\/]*:id[^\/]*/g, ':id'); const k = m[2] + ' ' + p; calls[k] = (calls[k] || 0) + 1; }
const segs = k => k.split(' ')[1].split('/'); const loose = (k) => { const [M] = k.split(' '); const a = segs(k); for (const s of keys) { if (!s.startsWith(M + ' ')) continue; const b = segs(s); if (b.length !== a.length) continue; if (a.every((x, i) => x === b[i] || x === ':id' || b[i] === ':id')) return true; } return false; };
const miss = []; for (const k of Object.keys(calls)) { if (keys.has(k) || loose(k) || pre.some(x => k.startsWith(x)) || rx.some(r => r.test(k) || r.test(k.replace(/:id/g, '12')) || r.test(k.replace(/:id/g, 'abc')) || (k.split(':id').length > 2 && r.source.replace(/\\\//g, '/').replace(/^\^/, '').startsWith(k.split(':id').slice(0, 2).join(':id'))))) continue; miss.push(k + '   (' + calls[k] + ' uses)'); }
console.log(Object.keys(calls).length + ' different server calls in the program; ' + keys.size + ' routes on the server');
console.log('Calls with no matching route: ' + miss.length); miss.sort().forEach(x => console.log('  ' + x)); process.exit(miss.length ? 1 : 0);
