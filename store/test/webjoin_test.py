"""Sign up and add a company inside the web version, and the home-screen (PWA) install files.   python3 store/test/webjoin_test.py"""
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
    import urllib.request; urllib.request.urlopen(BASE + '/web/api/web.php?a=me').read()
    with sync_playwright() as pw:
        br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.route('**/config.js', lambda r: r.fulfill(content_type='application/javascript', body="window.STORE_CONFIG={paystackKey:'pk_test_x',api:'%s/api/'};" % BASE))
        pg.route('**/js.paystack.co/**', lambda r: r.fulfill(content_type='application/javascript', body="window.PaystackPop=function(){};PaystackPop.prototype.newTransaction=function(o){ window.__ps=o; window.mkorder().then(function(){ o.onSuccess({reference:'ref_test_1'}); }); };"))
        pg.route('**/track.js', lambda r: r.fulfill(content_type='application/javascript', body="window.__tr=[];window.track=function(e,x){window.__tr.push(e);};"))
        pg.route('**/api/plan.php*', lambda r: r.fulfill(content_type='application/json', body='{"plan":"PLN_x","currency":"USD","n":1,"pct":100}'))
        pg.route('**/api/order.php*', lambda r: r.fulfill(content_type='text/html', body='ok'))
        def mkorder():
            sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status) VALUES ('rJ','trading','Joiner','new@example.test',7,'USD','AS-JJJJJ-BBBBB-CCCCC-DDDDD',?,'rent',?,'active')", (int(time.time()), int(time.time()) + 30 * 86400)); return True
        pg.expose_function('mkorder', mkorder)
        # install files
        pg.goto(BASE + '/web/'); pg.wait_for_selector('#f-in')
        ok(pg.evaluate("!!document.querySelector('link[rel=manifest]')"), 'the page links its manifest')
        mf = json.loads(urllib.request.urlopen(BASE + '/web/manifest.webmanifest').read()); ok(mf['display'] == 'standalone' and any(i['sizes'] == '512x512' for i in mf['icons']) and mf['start_url'] == './', 'the manifest makes it an installable app')
        ok(all(urllib.request.urlopen(BASE + '/web/' + i['src']).status == 200 for i in mf['icons']), 'its icons are all there')
        pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(()=>true)", timeout=15000)
        ok(pg.evaluate("navigator.serviceWorker.ready.then(r=>r.scope.endsWith('/web/'))"), 'a service worker covers the web version')
        ok('afs-web-' in urllib.request.urlopen(BASE + '/web/sw.js').read().decode(), 'the service worker file is served')
        # signed out with a rent link: sign in or create an account
        pg.goto(BASE + '/web/#rent=trading'); pg.reload(); pg.wait_for_selector('#f-in'); ok('create an account to rent' in pg.inner_text('main'), 'a rent link asks to sign in or create an account')
        pg.click('#b-su'); pg.wait_for_selector('#f-s'); pg.fill('#e', 'new@example.test'); pg.click('#f-s button[type=submit]'); pg.wait_for_selector('.msg[role=status]'); ok('on its way' in pg.inner_text('#m'), 'a new address is sent a link to choose a password'); SU = pg.evaluate('window.__tr||[]')
        tok = re.findall(r'/web/#reset=([a-f0-9]{64})', open(os.path.join(DB, 'mail.txt')).read())[-1]
        pg.goto(BASE + '/web/#reset=' + tok); pg.reload(); pg.wait_for_selector('#f-r'); pg.fill('#p1', 'a long enough password'); pg.fill('#p2', 'a long enough password'); pg.click('#f-r button')
        pg.wait_for_selector('#f-a'); t = pg.inner_text('main'); ok('Add a company' in t and 'Trading &' in t and pg.evaluate("document.querySelectorAll('input[name=s]').length") == 12, 'after the password the pending system is offered, with every system listed')
        ok(pg.evaluate("document.querySelector('input[name=s]:checked').value") == 'trading', 'the system from the rent link is already chosen')
        pg.click('#b-pay'); ok('name' in pg.inner_text('#m').lower(), 'a name is needed first')
        pg.fill('#nm', 'New Co'); pg.click('#b-pay'); ok('terms' in pg.inner_text('#m').lower(), 'the terms must be agreed')
        pg.check('#ag'); pg.click('#b-pay')
        pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); ok(pg.evaluate('WZ.name') == 'Joiner', 'after payment the new rental goes straight to setting up the company, with the name already in it')
        ok(pg.evaluate("window.__ps.plan")=='PLN_x' and pg.evaluate("window.__ps.metadata.plan")=='rent' and pg.evaluate("window.__ps.email")=='new@example.test', 'Paystack is opened for the monthly plan with the account email')
        ev = pg.evaluate('window.__tr||[]'); ok(all(x in ev for x in ('w_add', 'w_pay')) and 'w_signup' in SU, 'the web app reports sign-up, add company and Paystack to the statistics: %s %s' % (SU, ev))
        pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-new]'); ok('Add another company' in pg.inner_text('main'), 'the home page offers another company')
        ok(len(errs) == 0, 'no script errors in the page: %s' % errs[:3])
        br.close()
finally:
    srv.terminate(); shutil.rmtree(T, ignore_errors=True)
print('ALL PASSED' if not fails else '%d FAILED' % fails); sys.exit(1 if fails else 0)
