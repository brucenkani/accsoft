// Installable web app on bizmanager.co.za (PHP test server on :8770 serving site/public_html): service worker, install
// prompt, offline page, update to a new version, the off switch, and that company data is never stored on the device.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const fs = require('fs');
const U = 'http://localhost:8770/'; const H = '/home/claude/site/public_html'; const SW = H + '/sw.js';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
const original = fs.readFileSync(SW, 'utf8');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1300, height: 850 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto(U); await p.waitForTimeout(2500);
    const man = await (await fetch(U + 'manifest.webmanifest')).json();
    ok(man.name === 'BizManager' && man.display === 'standalone' && man.start_url === '/' && man.icons.some(i => i.purpose === 'maskable') && man.icons.some(i => i.sizes === '192x192'), 'manifest: name, standalone window, icons (including maskable)');
    for (const i of man.icons) { const r = await fetch(U + i.src.slice(1)); ok(r.ok && (await r.arrayBuffer()).byteLength > 1000, 'icon served ' + i.src); }
    const reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, active: !!r.active }; });
    ok(reg.active && reg.scope === U, 'service worker active for the whole site');
    await p.reload(); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'after a reload the page is served through it');
    // sign up and work: saves go to the server, nothing from /api/ is kept on the device
    await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]', 'Pat Pwa'); await p.fill('input[name=email]', 'pat' + Date.now() + '@pwa.test'); await p.fill('input[name=password]', 'installable app 26'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(2000);
    require('child_process').execFileSync('php', ['-r', "$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec('UPDATE users SET email_verified_at=1');"]); await p.reload(); await p.waitForTimeout(2000); /* accounts confirm their email before working */
    await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(3000);
    const v0 = await p.evaluate(() => CO.version); await p.evaluate(() => { S.books.customers.push({ id: 'PW1', code: 'PW1', name: 'Pwa Customer', terms: 30 }); dirty(); }); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => CO.version) === v0 + 1 && !(await p.evaluate(() => CO.pending)), 'saving works as before (version ' + v0 + ' → ' + (v0 + 1) + ')');
    const cached = await p.evaluate(async () => { const out = []; for (const k of await caches.keys()) { const cc = await caches.open(k); for (const r of await cc.keys()) out.push(k + ' ' + new URL(r.url).pathname); } return out; });
    ok(cached.length >= 10 && cached.every(x => /^afs-static-\d+\.\d+\.\d+ \/(assets\/|favicon\.svg|manifest\.webmanifest|offline\.html)/.test(x) || x === 'afs-page /'), 'only fonts, libraries, icons, the offline page and the app page itself are stored (' + cached.length + ' files)');
    ok(!cached.some(x => /\/api\/|\.bizmanager/.test(x)), 'no company data and no API answers on the device');
    // install suggestion (the browser's own event, simulated)
    await p.evaluate(() => { location.hash = 'companies'; }); await p.waitForTimeout(800);
    await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: '/tmp/claude-0/cl/pwa-card.png' });
    ok(!!(await p.$('#pwa-card')) && /Install BizManager/.test(await p.textContent('#pwa-card')), 'signed in on My companies: offered once to install');
    ok(!!(await p.$('.um [data-act="pwa-install"], .co-mg [data-act="pwa-install"]')), 'Install the app in the account menu');
    await p.click('#pwa-card [data-act="pwa-install"]'); await p.waitForTimeout(500); ok(await p.evaluate(() => window.__prompted === true) && !(await p.$('#pwa-card')), 'Install opens the browser\'s own install dialog');
    await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => {}; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); }); await p.waitForTimeout(3000);
    if (await p.$('#pwa-card')) await p.click('[data-act="pwa-later"]');
    await p.evaluate(() => { location.hash = 'dash'; }); await p.waitForTimeout(400); await p.evaluate(() => { location.hash = 'companies'; }); await p.waitForTimeout(3500);
    ok(!(await p.$('#pwa-card')), 'after "Not now" it is not offered again');
    await p.evaluate(() => { location.hash = 'companies'; }); await p.waitForTimeout(300); await p.click('.cocard'); await p.waitForTimeout(2500);
    ok(!(await p.$('#pwa-card')), 'never shown inside a company while working');
    // offline
    require('child_process').execSync("pkill -f 'php -S localhos[t]:8770' || true"); await sleep(800); await p.goto(U).catch(() => {}); await p.waitForTimeout(1500);
    ok(/You are offline/.test(await p.textContent('body')), 'server cannot be reached: a clear offline page instead of a browser error');
    require('child_process').execSync("cd /home/claude/site/public_html && (AFS_CONFIG=/home/claude/server/test/config.php setsid nohup php -S localhost:8770 /home/claude/server/test/router.php > /tmp/claude-0/php8770.log 2>&1 < /dev/null &)"); await sleep(1200); await p.goto(U); await p.waitForTimeout(2500);
    ok(await p.evaluate(() => !!ME), 'back online: signed in as before');
    // a new version is published
    fs.writeFileSync(SW, original.replace(/const VERSION = '[^']+'/, "const VERSION = '9.9.9'"));
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await p.waitForTimeout(3000);
    ok(!!(await p.$('#pwa-upd')) && /new version/.test(await p.textContent('#pwa-upd')), 'a new version on the server: "A new version of BizManager is ready – Reload"');
    await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => null), p.click('[data-act="pwa-reload"]')]); await p.waitForTimeout(2500);
    const keys = await p.evaluate(async () => await caches.keys());
    ok(keys.includes('afs-static-9.9.9') && !keys.some(k => k !== 'afs-static-9.9.9' && k.startsWith('afs-static-')) && !(await p.$('#pwa-upd')), 'Reload switches to it and removes the old files (' + keys.join(',') + ')');
    // the off switch
    fs.copyFileSync('/home/claude/books/pwa/off/sw.js', SW);
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); }); await p.waitForTimeout(4000);
    const off = await p.evaluate(async () => ({ regs: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).filter(k => k.startsWith('afs-static-') || k === 'afs-page').length }));
    fs.writeFileSync(SW, original);
    await p.goto(U); await p.waitForTimeout(2500);
    ok(off.regs === 0 && off.caches === 0, 'off switch: removed from the browser with its stored files');
    ok(await p.evaluate(() => !!ME) && /My companies|Home/.test(await p.textContent('#main')), 'and the site keeps working as a normal website');
  } finally { fs.writeFileSync(SW, original); }
  console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { fs.writeFileSync(SW, original); console.error(e); process.exit(1); });
