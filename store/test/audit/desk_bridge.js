// Audit (Windows program): every function the screens ask the Windows program for must be offered by it
// (desk/app/preload.js), and every one offered must have a handler behind it (ipcMain.handle in desk/app/*.js).
//   node desk_bridge.js <built program .js> <desk/app folder>
const fs = require('fs'); const [, , js, dir] = process.argv; const t = fs.readFileSync(js, 'utf8'); const pre = fs.readFileSync(dir + '/preload.js', 'utf8');
const mains = fs.readdirSync(dir).filter(f => /\.js$/.test(f) && f !== 'preload.js').map(f => fs.readFileSync(dir + '/' + f, 'utf8')).join('\n');
const offered = new Set(); for (const m of pre.matchAll(/(?:^\s*|[,{]\s*)([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?(?:\(|[A-Za-z_$][\w$]*\s*=>|\{)/gm)) offered.add(m[1]);
const used = {}; for (const m of t.matchAll(/window\.desktop\.(?:auth\.)?([A-Za-z_$][\w$]*)/g)) used[m[1]] = (used[m[1]] || 0) + 1;
// short names for the bridge inside blocks:  const D=window.desktop;  const DAX=window.desktop.auth;
const lines = t.split('\n'); let open = []; lines.forEach((l, i) => { const m = /const (D|DAX|DK|DSK)=window\.desktop(?:\.auth)?;/.exec(l); if (m) { for (let j = i; j < Math.min(lines.length, i + 400); j++) { for (const u of lines[j].matchAll(new RegExp('(?<![\\w$.])' + m[1] + '\\.([a-z][\\w$]*)\\(', 'g'))) used[u[1]] = (used[u[1]] || 0) + 1; if (j > i && /^}/.test(lines[j])) break; } } });
const miss = Object.keys(used).filter(k => !offered.has(k) && !['auth', 'then', 'on'].includes(k));
const chan = new Set(); for (const m of pre.matchAll(/ipcRenderer\.(?:invoke|send|sendSync)\(\s*['"]([^'"]+)['"]/g)) chan.add(m[1]);
const handled = new Set(); for (const m of mains.matchAll(/(?:ipcMain\.(?:handle|on|handleOnce)|\b[A-Za-z]{1,3})\(\s*['"]([a-zA-Z]+:[^'"]+)['"]/g)) handled.add(m[1]);
const noHandler = [...chan].filter(c => !handled.has(c));
console.log(Object.keys(used).length + ' bridge functions used by the screens; ' + offered.size + ' names offered; ' + chan.size + ' channels');
console.log('Used but not offered by the Windows program: ' + miss.length + (miss.length ? '\n  ' + miss.map(k => k + ' (' + used[k] + ')').join(', ') : ''));
console.log('Offered but with no handler behind it: ' + noHandler.length + (noHandler.length ? '\n  ' + noHandler.join(', ') : '')); process.exit(miss.length + noHandler.length ? 1 : 0);
