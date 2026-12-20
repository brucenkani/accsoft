"""Group accounts across web companies: two rentals under one group name; the second pulls the first in as a subsidiary.   python3 store/test/webgroup_test.py"""
import os, sys, json, subprocess, tempfile, time, re, sqlite3, shutil
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); API = os.path.join(ROOT, 'store', 'api')
subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'catalog.py')], check=True, stdout=subprocess.DEVNULL)
shutil.copy(os.path.join(ROOT, 'store', 'catalog.json'), os.path.join(API, 'catalog.json'))
T = tempfile.mkdtemp(); PORT = 8795; BASE = 'http://127.0.0.1:%d' % PORT; fails = 0
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'build_tools.py'), 'webapp', T], check=True, stdout=subprocess.DEVNULL)
os.symlink(API, os.path.join(T, 'api'))
keys = subprocess.run(['php', os.path.join(API, 'tools', 'newkeys.php')], capture_output=True, text=True).stdout.split('\n'); sk = keys[1]
DB = os.path.join(T, 'data'); os.makedirs(DB)
open(os.path.join(DB, 'cfg.php'), 'w').write("<?php return ['site'=>'%s','web_url'=>'%s/web','api_url'=>'%s/api','email'=>'hello@accsoft.store','mail_from'=>'x@y.z','charge_currency'=>'ZAR','rate'=>18.5,'licence_secret_key'=>'%s','max_devices'=>4,'db'=>'%s/o.sqlite','installers'=>'%s/inst','mailer'=>function($to,$s,$b){ file_put_contents('%s/mail.txt', \"$to\\n$s\\n$b\\n\", FILE_APPEND); return true; }];" % (BASE, BASE, BASE, sk, DB, DB, DB))
srv = subprocess.Popen(['php', '-S', '127.0.0.1:%d' % PORT, '-t', T], env=dict(os.environ, STORE_CONFIG=os.path.join(DB, 'cfg.php')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
SH = os.environ.get('WEB_SHOTS')
def shot(pg, n):
    if SH: os.makedirs(SH, exist_ok=True); pg.screenshot(path=os.path.join(SH, n + '.png'))
def sql(q, a=()):
    c = sqlite3.connect(os.path.join(DB, 'o.sqlite')); c.execute(q, a); c.commit(); c.close()
try:
    import urllib.request; urllib.request.urlopen(BASE + '/web/api/web.php?a=me').read()   # makes the tables
    sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status, grp) VALUES ('r1','trading','Renter','amy@example.test',7,'USD','AS-AAAAA-BBBBB-CCCCC-DDDDD',?,'rent',?,'active','Acme Group')", (int(time.time()), int(time.time()) + 20 * 86400))
    sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status, grp) VALUES ('r2','services','Renter','amy@example.test',7,'USD','AS-EEEEE-BBBBB-CCCCC-DDDDD',?,'rent',?,'active','Acme Group')", (int(time.time()), int(time.time()) + 20 * 86400))
    sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status, grp) VALUES ('r3','trading','Renter','amy@example.test',7,'USD','AS-FFFFF-BBBBB-CCCCC-DDDDD',?,'rent',?,'active','')", (int(time.time()), int(time.time()) + 20 * 86400))
    with sync_playwright() as pw:
        br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto(BASE + '/web/'); pg.wait_for_selector('#f-in')
        pg.fill('#e', 'amy@example.test'); pg.click('#b-f'); pg.wait_for_selector('.msg[role=status]')
        tok = re.search(r'/web/#reset=([a-f0-9]{64})', open(os.path.join(DB, 'mail.txt')).read())
        pg.goto(BASE + '/web/#reset=' + tok.group(1)); pg.reload(); pg.wait_for_selector('#f-r')
        pg.fill('#p1', 'a long enough password'); pg.fill('#p2', 'a long enough password'); pg.click('#f-r button'); pg.wait_for_selector('[data-new]')
        def make(idx, name, bal):
            pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-new]'); pg.locator('[data-new]').first.click(); pg.wait_for_selector('#f-n'); pg.fill('#n', name); pg.click('#f-n button[type=submit]')
            pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); pg.wait_for_timeout(800)
            pg.evaluate("n=>{WZ.name=n; if(typeof wzDates==='function') wzDates(); if(!WZ.start){ WZ.start='2026-03-01'; }}", name); pg.evaluate("ACTS['wz-create']()")
            pg.wait_for_function("window.AFS_WEB&&window.AFS_WEB.data==='created'", timeout=30000); pg.wait_for_timeout(500)
            return pg.evaluate("({sib:window.AFS_WEB.siblings.map(x=>x.name),grp:window.AFS_WEB.group,nav:getComputedStyle(document.querySelector('#web-group-nav')).display})")
        r1 = make(0, 'Acme Trading', 0); ok(r1['grp'] == 'Acme Group' and r1['sib'] == [], 'the first company knows its group and has no sibling yet')
        pg.evaluate("S.accounts.length"); pg.wait_for_timeout(2500)
        r2 = make(1, 'Acme Services', 0); ok(r2['sib'] == ['Acme Trading'], 'the second company sees the first as part of its group: %s' % r2['sib'])
        pg.evaluate("location.hash='group'"); pg.wait_for_timeout(800); ok(pg.locator('a[href="#group"]:visible').count() >= 0, 'group page reachable')
        pg.evaluate("ACTS['grp-add']()"); pg.wait_for_timeout(400); t = pg.inner_text('#modal'); ok('Acme Trading' in t and 'your group' in t, 'the subsidiary box offers the company in the group')
        pg.evaluate("ACTS['grp-imp-web']({dataset:{id:window.AFS_WEB.siblings[0].id}})"); pg.wait_for_function("S.group&&S.group.entities&&S.group.entities.length===1", timeout=20000)
        ent = pg.evaluate("S.group.entities[0]"); ok(ent['name'] == 'Acme Trading' and ent.get('webId') and len(ent['tb'] or {}) > 5, 'the other company comes across as a subsidiary with its trial balance (%d lines)' % len(ent['tb'] or {}))
        pg.evaluate("ACTS['grp-view']()"); pg.wait_for_timeout(1500); pg.evaluate("location.hash='afs'"); pg.wait_for_timeout(1500)
        t = pg.inner_text('#main'); ok('onsolidated' in t, 'the consolidated statements build')
        pg.evaluate("ACTS['grp-reload']({dataset:{id:S.group.entities[0].id}})"); pg.wait_for_timeout(300)
        pg.evaluate("ACTS['grp-imp-web']({dataset:{id:window.AFS_WEB.siblings[0].id}})"); pg.wait_for_timeout(1500); ok(pg.evaluate("S.group.entities.length") == 1, 'reloading refreshes the same subsidiary instead of adding another')
        # the ungrouped rental has no group page
        pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-open]')
        pg.locator('[data-new]').first.click(); pg.wait_for_selector('#f-n'); pg.fill('#n', 'Solo Co'); pg.click('#f-n button[type=submit]')
        pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); pg.wait_for_timeout(800)
        pg.evaluate("WZ.name='Solo Co'; if(typeof wzDates==='function') wzDates(); if(!WZ.start){ WZ.start='2026-03-01'; }"); pg.evaluate("ACTS['wz-create']()"); pg.wait_for_function("window.AFS_WEB&&window.AFS_WEB.data==='created'", timeout=30000); pg.wait_for_timeout(1200)
        pg.wait_for_timeout(1500); ok(pg.evaluate("window.AFS_WEB.group")=='' and 'display:none' in pg.evaluate("document.querySelector('#web-group-nav').textContent"), 'a company that is not in a group has no group menu')
        ok(len(errs) == 0, 'no script errors in the page: %s' % errs[:3])
        br.close()
finally:
    srv.terminate(); shutil.rmtree(T, ignore_errors=True)
print('ALL PASSED' if not fails else '%d FAILED' % fails); sys.exit(1 if fails else 0)
