// Desktop test of one store tool (Electron on Linux, run from the built app folder):
//   first run with a sign-in kept on the computer, a company for any country, view only until the licence key is
//   entered, activation against the order service, and working offline afterwards.
// Run by desktop_test.py, which starts the order service and passes: <appdir> <home> <licence key> <product name>
const pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const [APP, HOME, KEY, NAME] = process.argv.slice(2); const EL = require('path').join(__dirname, '..', '..', 'desk', 'elin', 'electron');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const launch = async extra => { const app = await pw._electron.launch({ executablePath: EL, args: ['--no-sandbox', APP], env: Object.assign({}, process.env, { HOME, XDG_CONFIG_HOME: HOME + '/.config' }, extra || {}) });
  const w = await app.firstWindow(); const errs = []; w.on('pageerror', e => errs.push(e.message)); await w.waitForTimeout(3000); return { app, w, errs }; };
const text = w => w.evaluate(() => document.body.innerText);
(async () => {
  let { app, w, errs } = await launch();
  ok((await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle())).startsWith(NAME), 'the window is titled ' + NAME);
  let t = await text(w);
  ok(/Set up /.test(t) && !/online account|free account|create an account|sign in with your/i.test(t) && !/BizManager|bizmanager/.test(t), 'first run asks for a sign-in kept on this computer: no account, no old name');
  await w.fill('#da input[name=name]', 'Test Owner'); await w.fill('#da input[name=password]', 'correct horse 42'); await w.fill('#da input[name=password2]', 'correct horse 42');
  await w.click('#da button[type=submit]'); await w.waitForTimeout(2500); t = await text(w);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d1_key.png' });
  // the recovery key is shown once: confirm it has been kept
  for (let i = 0; i < 3 && await w.$('#da'); i++) { const c = await w.$('#da input[type=checkbox]'); if (c) await c.check().catch(() => {}); const b = await w.$('#da button.pri, #da button[type=submit]'); if (b) await b.click().catch(() => {}); await w.waitForTimeout(1200); }
  ok(!(await w.$('#da')), 'signed in after setting up'); t = await text(w);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d2_welcome.png' });
  ok(!/BizManager|bizmanager\.co\.za|Virtual Business/.test(t), 'the welcome page carries no old name');
  ok(/Welcome to/.test(t) && /licence key/i.test(t) && !/accountant or bookkeeper/i.test(t) && (process.env.HAS_PRACTICE === '1' || !/practice/i.test(t)), 'the welcome page is this tool\'s own and asks for the licence key');
  await w.evaluate(() => ACTS['co-new']()); await w.waitForTimeout(700);
  { const tt = await text(w); const wz = !!(await w.$('#wz-name')); if (!/Enter your licence key first/.test(tt) || wz) console.log('   debug: wizard=' + wz + ' hash=' + await w.evaluate(() => location.hash) + ' text=' + tt.replace(/\n/g, ' | ').slice(-400));
    ok(/Enter your licence key first/.test(tt) && !wz, 'a company cannot be added before the tool is activated'); }
  await w.evaluate(() => closeModal());
  // activation
  await w.evaluate(() => { location.hash = 'licence'; }); await w.waitForTimeout(1200);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d3_licence.png' });
  await w.fill('#ed-key', 'AS-AAAAA-AAAAA-AAAAA-AAAAA'); await w.click('[data-act="ed-activate"]'); await w.waitForTimeout(2500);
  ok(/not found/i.test(await w.innerText('#ed-lic-msg')), 'a wrong key is refused with a clear message');
  await w.fill('#ed-key', KEY); await w.click('[data-act="ed-activate"]'); await w.waitForTimeout(3000); t = await w.evaluate(() => document.getElementById('main').innerText);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d4_licensed.png' });
  ok(/Licensed/.test(t) && /Test Buyer Ltd/.test(t) && /For good/.test(t), 'the right key activates: licensed to the buyer, for good');
  // the practice workspace: only in the tools that carry it
  await w.evaluate(() => { location.hash = 'practice'; }); await w.waitForTimeout(1800); t = await text(w);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d4b_practice.png' });
  if (process.env.HAS_PRACTICE === '1') { ok(/practice/i.test(t) && !/could not be drawn|BizManager|bizmanager\.co\.za|SARS|CIPC|South Africa/.test(t), 'the practice workspace opens, with no old name or country wording'); console.log('   practice page: ' + t.replace(/\n+/g, ' | ').slice(0, 500)); }
  else ok(/Welcome to/.test(t) && !/Set up your practice/i.test(t), 'the practice workspace is not part of this tool');
  await w.evaluate(() => { try { closeModal(); } catch (e) {} location.hash = 'welcome'; }); await w.waitForTimeout(900);
  // a company for any country
  await w.evaluate(() => ACTS['co-new']()); await w.waitForTimeout(800);
  await w.fill('#wz-name', 'Harbour Traders'); await w.fill('#wz-countryName', 'New Zealand'); await w.fill('#wz-currencyName', 'New Zealand Dollar'); await w.fill('#wz-symbol', '$');
  await w.fill('#wz-taxName', 'GST'); await w.fill('#wz-taxRate', '15'); await w.waitForTimeout(300);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d5_wizard.png' });
  for (let i = 0; i < 6; i++) { const done = await w.evaluate(() => { const c = document.querySelector('[data-act="wz-create"]'); if (c) { c.click(); return true; } const n = document.querySelector('[data-act="wz-next"]'); if (n) n.click(); return false; }); await w.waitForTimeout(700); if (done) break; }
  await w.waitForTimeout(2500);
  const co = await w.evaluate(() => (typeof S !== 'undefined' && S && S.books) ? { name: S.company.name, country: S.books.country, region: S.books.region, sym: S.company.symbol, rate: (S.books.taxCodes.find(c => c.kind === 'standard') || {}).rate, menu: menuModel().map(g => g.label) } : null);
  ok(co && co.name === 'Harbour Traders' && co.country === 'OTHER' && co.region.country === 'New Zealand' && co.region.taxName === 'GST' && co.rate === 15, 'a company is created for any country, with its own tax name and rate');
  ok(co && (process.env.TOOL_MENU ? co.menu.join('|') === process.env.TOOL_MENU : co.menu.length >= Number(process.env.MENU_MIN || 8) && co.menu.includes('Customise')), 'the menu is this tool\'s only: ' + (co && co.menu.join(', ')));
  // GST, not VAT, on a screen that shows tax
  if (process.env.BASIS === 'usgaap') { const u = await w.evaluate(() => { const r = afsSections(); const out = r.out || r; const tocs = out.map(o => o.toc); return { fw: ET().framework, opts: fwOptions(ET(), ET().framework), tocs }; });
    ok(u.fw === 'usgaap' && /US GAAP/.test(u.opts) && !/IFRS for SMEs/.test(u.opts) && u.tocs.includes('Balance sheet') && u.tocs.includes('Income statement'), 'a US GAAP licence locks the tool to US GAAP: ' + u.fw + ', ' + u.tocs.join('|')); }
  else { const u = await w.evaluate(() => ({ fw: ET().framework, opts: fwOptions(ET(), ET().framework) })); ok(u.fw !== 'usgaap' && !/US GAAP/.test(u.opts), 'an IFRS licence does not offer US GAAP'); }
  if (process.env.SUITE_HAS) { const a = await w.evaluate(o => ({ has: o.has.map(p => AFS_ED_API.allowed(p)), not: o.not.map(p => AFS_ED_API.allowed(p)) }), { has: process.env.SUITE_HAS.split(','), not: process.env.SUITE_NOT.split(',') });
    ok(a.has.every(Boolean) && !a.not.some(Boolean), 'the system holds the modules on its licence and no others: ' + JSON.stringify(a)); }
  { // the window makes its own check: a program that only claims to be licensed does not get editing rights
    const r = await w.evaluate(async () => { const sleep = ms => new Promise(r => setTimeout(r, ms)); if (typeof licEditable !== 'function' || !S || S.isSample) return 'skip';
      const real = LICD, before = licEditable(); LICD = Object.assign({}, real, { ok: true, tok: real.tok.split('.')[0] + '.' + 'A'.repeat(86) }); licEditable(); await sleep(700); const forged = licEditable();
      LICD = real; licEditable(); await sleep(700); return { before, forged, after: licEditable() }; });
    ok(r === 'skip' || (r.before === true && r.forged === false && r.after === true), 'the window refuses editing when the licence it is shown does not verify: ' + JSON.stringify(r)); }
  if (process.env.TAX_PAGE) { await w.evaluate(h => { location.hash = h; }, process.env.TAX_PAGE); await w.waitForTimeout(1200); t = await w.evaluate(() => document.getElementById('main').innerText);
    ok(/GST/.test(t) && !/\bVAT\b/.test(t), 'the ' + process.env.TAX_PAGE + ' screen says GST, not VAT'); }
  ok(await w.evaluate(() => licEditable()), 'the company can now be worked on');
  await w.evaluate(() => { location.hash = 'dash'; }); await w.waitForTimeout(800);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d6_home.png' });
  // every page of the tool opens
  const pages = await w.evaluate(() => [].concat(...menuModel().map(g => g.link ? [g.link] : [].concat(...g.cols.map(c => c.items.map(i => i[0]))))));
  let bad = []; for (const h of pages) { await w.evaluate(h => { try { closeModal(); } catch (e) {} location.hash = h; }, h); await w.waitForTimeout(250); const m = await w.evaluate(() => document.getElementById('main').innerText); if (/could not be drawn|could not be prepared/.test(m) || m.trim().length < 20) bad.push(h); }
  ok(!bad.length, pages.length + ' pages open' + (bad.length ? ', failing: ' + bad.join(' ') : ''));
  ok(!errs.length, 'no script errors ' + errs.slice(0, 3).join(' | '));
  // an add-on: a second key switches on more pages inside this tool
  if (process.env.ADDON_KEY) { const AN = process.env.ADDON_NAME;
    await w.evaluate(() => { try { closeModal(); } catch (e) {} location.hash = 'licence'; }); await w.waitForTimeout(1200);
    ok(new RegExp('Add-ons').test(await text(w)) && /Not added/.test(await text(w)), 'the Licence page lists the add-on ' + AN + ' as not added');
    await w.fill('#ed-key', process.env.ADDON_KEY); await w.click('[data-act="ed-activate"]'); await w.waitForTimeout(3000);
    const m2 = await w.evaluate(() => menuModel().map(g => g.label)); const want = process.env.ADDON_MENU.split('|');
    ok(want.every(l => m2.includes(l)) && /Active/.test(await text(w)), 'its key adds its pages to the menu: ' + m2.join(', '));
    const ap = await w.evaluate(n => { const g = menuModel().find(x => x.label === n); return g ? (g.link ? [g.link] : [].concat(...g.cols.map(c => c.items.map(i => i[0])))) : []; }, want[0]);
    let badA = []; for (const h of ap) { await w.evaluate(h => { try { closeModal(); } catch (e) {} location.hash = h; }, h); await w.waitForTimeout(300); const mm = await w.evaluate(() => document.getElementById('main').innerText); if (/could not be drawn|could not be prepared|comes with the|is part of/.test(mm) || mm.trim().length < 20) badA.push(h); }
    ok(ap.length > 0 && !badA.length, 'the add-on\'s ' + ap.length + ' pages open' + (badA.length ? ', failing: ' + badA.join(' ') : ''));
    if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d6b_addon.png' }); }
  // shared with colleagues: the tool's own server on this computer, reached from a browser
  await w.evaluate(() => { try { closeModal(); } catch (e) {} go('server'); }); await w.waitForTimeout(1200);
  if (process.env.SHOTS) await w.screenshot({ path: process.env.SHOTS + '/d7_server.png' });
  await w.fill('#sv-port', '8798'); await w.click('[data-act="sv-start"]'); await w.waitForTimeout(2500);
  let h = null; try { h = await (await fetch('http://127.0.0.1:8798/api/health')).json(); } catch (e) {}
  ok(h && h.selfhost, 'the built-in server starts and answers on the network');
  if (await w.$('#sv-admin')) { await w.fill('#sva-n', 'Office Admin'); await w.fill('#sva-e', 'admin@office.test'); await w.fill('#sva-p', 'server admin password'); await w.click('#sv-admin button[type=submit]'); await w.waitForTimeout(1200); }
  const br = await pw.chromium.launch(); const pg = await br.newPage(); const perr = []; pg.on('pageerror', e => perr.push(e.message));
  await pg.goto('http://127.0.0.1:8798/'); await pg.waitForTimeout(2500);
  const web = await pg.evaluate(() => ({ title: document.title, ed: window.AFS_EDITION && window.AFS_EDITION.id, text: document.body.innerText }));
  if (process.env.SHOTS) await pg.screenshot({ path: process.env.SHOTS + '/d8_browser.png' });
  ok(web.ed === process.env.TOOL_ID && web.title === NAME && !/BizManager|bizmanager\.co\.za|Virtual Business/.test(web.text), 'a colleague\'s browser gets this tool, under its own name: ' + web.title);
  await pg.fill('input[name=email]', 'admin@office.test').catch(() => {}); await pg.fill('input[name=password]', 'server admin password').catch(() => {}); await pg.click('button[type=submit]').catch(() => {}); await pg.waitForTimeout(2500);
  const inn = await pg.evaluate(() => ({ me: typeof ME !== 'undefined' && ME && ME.email, text: document.body.innerText.slice(0, 600) }));
  if (process.env.SHOTS) await pg.screenshot({ path: process.env.SHOTS + '/d9_browser_in.png' });
  ok(inn.me === 'admin@office.test', 'and can sign in to it' + (inn.me ? '' : ': ' + inn.text.replace(/\n/g, ' | ').slice(0, 200)));
  ok(!perr.length, 'no script errors in the browser ' + perr.slice(0, 2).join(' | '));
  await br.close(); await w.evaluate(() => window.desktop.srvStop && window.desktop.srvStop()).catch(() => {}); await w.waitForTimeout(800);
  await w.evaluate(async () => { try { await saveNow(); } catch (e) {} }); await app.close();
  // the store is gone (no internet): the tool still opens, licensed
  ({ app, w, errs } = await launch({ AFS_STORE_API: 'http://127.0.0.1:9' }));
  const st = await w.evaluate(() => window.desktop.licStatus());
  ok(st && st.ok && st.name === 'Test Buyer Ltd' && st.offline, 'started again with no store to reach: still licensed');
  await app.close();
  // ---- tampering ----
  { const fs = require('fs'), path = require('path'), crypto = require('crypto');
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
    const sf = walk(HOME).find(p => /\.json$/.test(p) && /"licence"\s*:/.test(fs.readFileSync(p, 'utf8'))); const keep = fs.readFileSync(sf, 'utf8'); const S0 = JSON.parse(keep);
    // a licence for everything, signed with somebody else's key
    const real = JSON.parse(Buffer.from(S0.licence.split('.')[0], 'base64url').toString()); const kp = crypto.generateKeyPairSync('ed25519');
    const body = JSON.stringify(Object.assign({}, real, { product: 'erp', modules: undefined })); fs.writeFileSync(sf, JSON.stringify(Object.assign({}, S0, { licence: Buffer.from(body).toString('base64url') + '.' + crypto.sign(null, Buffer.from(body), kp.privateKey).toString('base64url') })));
    ({ app, w, errs } = await launch({ AFS_STORE_API: 'http://127.0.0.1:9' })); let st2 = await w.evaluate(() => window.desktop.licStatus()); await app.close();
    ok(st2 && !st2.ok, 'a licence signed with another key is not accepted');
    // the real licence with a module added by hand
    const body2 = JSON.stringify(Object.assign({}, real, { modules: (real.modules || []).concat(['manufacturing']), product: real.product === 'suite' ? 'suite' : 'erp' })); fs.writeFileSync(sf, JSON.stringify(Object.assign({}, S0, { licence: Buffer.from(body2).toString('base64url') + '.' + S0.licence.split('.')[1] })));
    ({ app, w, errs } = await launch({ AFS_STORE_API: 'http://127.0.0.1:9' })); st2 = await w.evaluate(() => window.desktop.licStatus()); await app.close();
    ok(st2 && !st2.ok, 'a licence edited after it was signed is not accepted');
    // the program's own files changed
    fs.writeFileSync(sf, keep); const victim = path.join(APP, 'preload.js'); const was = fs.readFileSync(victim); fs.writeFileSync(victim, Buffer.concat([was, Buffer.from('\n;')]));
    ({ app, w, errs } = await launch({ AFS_STORE_API: 'http://127.0.0.1:9' })); st2 = await w.evaluate(() => window.desktop.licStatus()); await app.close(); fs.writeFileSync(victim, was);
    ok(st2 && !st2.ok && st2.state === 'changed', 'a copy whose program files were changed is not licensed: ' + (st2 && st2.state)); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
