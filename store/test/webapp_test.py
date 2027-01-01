"""The web version in a real browser: the page at web.accsoft.store, the accounting engine, and the real PHP service behind it.
Sets a password from the emailed link, creates a company on a rental (kind of business and basis chosen on the page), saves
work to the server, reloads and opens it again, checks the engine opens one company per rental and is view only when the rental
has ended.   python3 store/test/webapp_test.py"""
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
    sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status) VALUES ('r1','trading','Renter','amy@example.test',7,'USD','AS-AAAAA-BBBBB-CCCCC-DDDDD',?,'rent',?,'active')", (int(time.time()), int(time.time()) + 20 * 86400))
    with sync_playwright() as pw:
        br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('dialog', lambda d: d.accept())
        pg.goto(BASE + '/web/'); pg.wait_for_selector('#f-in')
        ok('Sign in' in pg.inner_text('h1') and 'Accounting Software on the web' in pg.inner_text('.bar'), 'the page opens on the sign-in form')
        pg.click('#b-f'); pg.wait_for_selector('.msg[role=alert]'); ok('email address first' in pg.inner_text('#m'), 'asking to reset without an address says what to do')
        pg.fill('#e', 'amy@example.test'); pg.click('#b-f'); pg.wait_for_selector('.msg[role=status]'); ok('on its way' in pg.inner_text('#m'), 'asking for a link gives a plain answer')
        tok = re.search(r'/web/#reset=([a-f0-9]{64})', open(os.path.join(DB, 'mail.txt')).read()); ok(bool(tok), "the emailed link points at the web version's own address")
        pg.goto(BASE + '/web/#reset=' + tok.group(1)); pg.reload(); pg.wait_for_selector('#f-r')
        pg.fill('#p1', 'a long enough password'); pg.fill('#p2', 'a different password'); pg.click('#f-r button'); pg.wait_for_selector('.msg[role=alert]'); ok('not the same' in pg.inner_text('#m'), 'two different passwords are caught on the page')
        pg.fill('#p2', 'a long enough password'); pg.click('#f-r button'); pg.wait_for_selector('[data-new]')
        ok('Your companies' in pg.inner_text('h1') and 'Trading & Retail' in pg.inner_text('main') and 'Rental active' in pg.inner_text('main'), 'after setting the password the rentals are listed')
        # create
        ok('Subscription' in pg.inner_text('main') and 'Paid up to' in pg.inner_text('main') and pg.locator('[data-card]').count() == 1, 'each rental shows its subscription, with Update my card and Cancel')
        pg.click('[data-stop]'); pg.wait_for_selector('#sm0 .msg.err'); ok('not finished' in pg.inner_text('#sm0') and 'Paid up to' in pg.inner_text('main'), 'cancelling before Paystack has set the rental up says so and changes nothing')
        shot(pg, '1-list'); pg.click('[data-new]'); pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); pg.wait_for_timeout(800)
        ok(pg.locator('#f-n').count() == 0 and pg.evaluate("WZ.name") == 'Renter', 'a single-kind system skips the create form and the wizard already holds the name given when renting')
        pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); pg.wait_for_timeout(800)
        pg.evaluate("location.hash='#dash'"); pg.wait_for_selector('#gate-add'); ok('Add your company' in pg.inner_text('#root') and pg.locator('.demo-bar').count() == 0 and 'a year of invoices' not in pg.inner_text('#root'), 'with no company yet the dashboard asks to add one instead of showing the demo')
        ok(pg.evaluate("getComputedStyle(document.getElementById('gate-demo')).color") != 'rgb(255, 255, 255)', 'the program\'s plain buttons have readable text (the page\'s own white button text no longer leaks in)')
        pg.click('#gate-demo'); pg.wait_for_timeout(800); ok('a year of invoices' in pg.inner_text('#root'), 'the demo opens when it is asked for')
        pg.evaluate("location.hash='#wizard'"); pg.wait_for_timeout(600)
        pg.wait_for_timeout(500); shot(pg, '3-wizard'); ok(pg.evaluate("window.AFS_WEB.type==='trading'&&!!WZ"), 'the engine starts the wizard for the chosen kind of business')
        pg.evaluate("WZ.name='Acme Traders'; WZ.basis='usgaap'; if(typeof wzDates==='function') wzDates(); if(!WZ.start){ WZ.start='2026-03-01'; }")
        pg.evaluate("ACTS['wz-create']()"); pg.wait_for_function("window.AFS_WEB&&window.AFS_WEB.data==='created'", timeout=30000)
        info = pg.evaluate("({n:S.company.name,k:S.company.kind,b:S.company.basis,ops:S.company.ops,id:CO_ID,sample:!!S.isSample})")
        ok(info['n'] == 'Acme Traders' and info['k'] == 'trading' and info['b'] == 'usgaap' and info['ops'] == ['trade'] and info['id'] and not info['sample'], 'the company is created with its kind, basis and operations: %s' % info)
        pg.wait_for_timeout(500); shot(pg, '4-dashboard'); ok(pg.evaluate("!demoLike()"), 'the new company is not treated as a demo'); ok(pg.evaluate("document.querySelectorAll('.demo-bar').length")==0, 'no demo bar')
        # work is saved to the server
        pg.evaluate("S.company.tradingName='Acme Wholesale'; dirty? dirty(): save();"); pg.wait_for_function("document.querySelector('#savestate')&&/Saved to your account/.test(document.querySelector('#savestate').textContent)", timeout=30000)
        ok(True, 'a change is saved to the account, and the page says so')
        sv = pg.evaluate("fetch('api/web.php?a=me',{credentials:'same-origin'}).then(r=>r.json())"); co = sv['slots'][0]['company']; ok(co and co['name'] == 'Acme Traders' and co['rev'] >= 2 and co['basis'] == 'usgaap', 'the server holds the company, its revision moved on: rev %s' % (co or {}).get('rev'))
        # the Companies page is the one company
        pg.evaluate("location.hash='companies'"); pg.wait_for_selector('.cocard'); shot(pg, '5-companies'); t = pg.inner_text('#main'); ok('kept safely on our server' in t and 'Acme Traders' in t and 'Sign out' in t and 'US GAAP' in t, 'the Companies page shows the one company, its basis, and the way out')
        pg.evaluate("ACTS['co-new']()"); pg.wait_for_timeout(300); tt = pg.evaluate("[...document.querySelectorAll('.toast,[role=status],#toast')].map(e=>e.textContent).join('|')"); ok('Each rental is one company' in tt, 'a second company on the same rental is not offered: %s' % tt[:80])
        # reload: back to the list, open it, the books are as left
        pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-open]'); ok('Acme Traders' in pg.inner_text('main') and 'US GAAP' in pg.inner_text('main'), 'after a reload the page remembers the sign-in and lists the company')
        pg.click('[data-open]'); pg.wait_for_function("typeof S!=='undefined'&&S&&S.company&&!S.isSample", timeout=60000); pg.wait_for_timeout(600)
        again = pg.evaluate("({n:S.company.name,t:S.company.tradingName,b:S.company.basis,k:S.company.kind})"); ok(again == {'n': 'Acme Traders', 't': 'Acme Wholesale', 'b': 'usgaap', 'k': 'trading'}, 'opened again, the books are exactly as left: %s' % again)
        ok(pg.evaluate("licEditable()") is True, 'while the rental is active the books can be changed')
        ok(pg.locator('#web-strip').count() == 1 and 'My companies' in pg.inner_text('#web-strip') and 'Subscription' in pg.inner_text('#web-strip'), 'inside the program a bar leads back to My companies, Add a company, Subscription and Sign out')
        pg.click('#web-strip [data-h]'); pg.wait_for_selector('[data-open]'); ok('Your companies' in pg.inner_text('h1') and 'Subscription' in pg.inner_text('main'), 'My companies leads back to the account page, with the subscription box')
        pg.click('[data-open]'); pg.wait_for_function("typeof S!=='undefined'&&S&&S.company&&!S.isSample", timeout=60000); pg.wait_for_timeout(1200)
        pg.click('#web-strip [data-a]'); pg.wait_for_selector('#f-a'); ok('Add a company' in pg.inner_text('h1'), 'Add a company in the bar opens the add-a-company screen directly')
        pg.click('#b-b'); pg.wait_for_selector('[data-open]'); pg.click('[data-open]'); pg.wait_for_function("typeof S!=='undefined'&&S&&S.company&&!S.isSample", timeout=60000); pg.wait_for_timeout(1200)
        pg.evaluate("document.body.insertAdjacentHTML('beforeend','<div id=sup-fab class=sup-fab><button class=sup-btn style=width:48px;height:48px>?</button></div>')")
        ov = pg.evaluate("""()=>{const a=document.getElementById('as-fab'),h=document.querySelector('.sup-fab');if(!a||!h)return 'missing '+!!a+' '+!!h;const x=a.getBoundingClientRect(),y=h.getBoundingClientRect();return x.right>y.left&&x.left<y.right&&x.bottom>y.top&&x.top<y.bottom?'overlap':'ok'}""")
        ok(ov == 'ok', 'the Assistant button does not sit under the help button: ' + ov)
        pg.click('#as-fab'); pg.wait_for_timeout(400); ok(pg.evaluate("getComputedStyle(document.getElementById('sup-fab')).display") == 'none', 'the help button steps aside while the Assistant is open')
        pg.fill('#as-q', 'journal'); pg.press('#as-q', 'Enter'); pg.wait_for_timeout(1500); al = pg.inner_text('#as-log'); ok('Here is what the system has for' in al, 'a single word gets the plainer wording')
        pg.click('[data-act=as-clear]'); pg.wait_for_timeout(300); ok('Ask how to do something' in pg.inner_text('#as-log'), 'Clear empties the conversation')
        pg.click('#as-panel .as-x'); pg.wait_for_timeout(300); pg.evaluate("document.getElementById('sup-fab').remove()")
        # Connected apps and Automations work in the web version, against the real service
        pg.evaluate("location.hash='#connect'"); pg.wait_for_timeout(2500); ct = pg.inner_text('#main')
        ok('New key' in ct, 'Connected apps opens in the web version with its keys section')
        pg.click('[data-act=cn-key-new]'); pg.fill('#cnk-n', 'My shop'); pg.click('[data-act=cn-key-go]'); pg.wait_for_timeout(2000); kt = pg.input_value('#cnk-v') if pg.locator('#cnk-v').count() else ''
        km = re.search(r'as_[a-f0-9]{48}', kt); ok(bool(km), 'a key is made from the page and shown once')
        if km:
            import urllib.request as _u; rq = _u.Request(BASE + '/api/v1.php/company', headers={'X-API-Key': km.group(0)})
            try: ok(json.loads(_u.urlopen(rq).read()).get('name') is not None, 'and that key reads the company through the public address')
            except Exception as e: ok(False, 'the public address answered: %s' % e)
        pg.click('[data-act=cn-key-done]'); pg.evaluate("location.hash='#automate'"); pg.wait_for_timeout(2000); at = pg.inner_text('#main')
        ok('Automations' in at and 'only' not in at.lower()[:300], 'Automations opens in the web version: ' + at[:100].replace('\n', ' '))
        pg.wait_for_timeout(1500); 
        nav = pg.inner_text('header, nav, .topnav') if pg.locator('header, nav, .topnav').count() else pg.inner_text('body'); ok('Point of sale' in nav or 'Sales' in nav, 'the Trading system shows its sales menus: %s' % nav[:150].replace(chr(10),' | '))
        ok('US GAAP' in nav and 'IFRS' not in nav, 'a US GAAP company shows US GAAP in its menu, not IFRS')
        ok('Manufacturing' not in nav and 'Specialist' not in nav and pg.evaluate("window.AFS_EDITION.id")=='trading', 'and not the ERP-only ones: the company opens with its own system\'s menus')
        # a second browser window changes the same company; the first one is told, not allowed to overwrite
        pg2 = ctx.new_page(); pg2.goto(BASE + '/web/'); pg2.wait_for_selector('[data-open]'); pg2.click('[data-open]'); pg2.wait_for_function("typeof S!=='undefined'&&S&&S.company&&!S.isSample", timeout=60000)
        pg2.evaluate("S.company.tradingName='From the other window'; save();"); pg2.wait_for_function("/Saved to your account/.test(document.querySelector('#savestate').textContent)", timeout=30000)
        pg.evaluate("S.company.tradingName='Stale edit'; save();"); pg.wait_for_selector('#web-banner', timeout=30000); ok('somewhere else' in pg.inner_text('#web-banner'), 'a stale copy is stopped with a plain message, and told to download its copy')
        pg2.close()
        # the rental ends: view only
        sql("UPDATE orders SET expires = ?", (int(time.time()) - 40 * 86400,))
        pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-open]'); ok('Rental ended' in pg.inner_text('main') and 'Download a copy' in pg.inner_text('main'), 'an ended rental is marked on the list, with the download still there')
        pg.click('[data-open]'); pg.wait_for_function("typeof S!=='undefined'&&S&&S.company&&!S.isSample", timeout=60000); pg.wait_for_timeout(800)
        ok(pg.evaluate("licEditable()") is False and 'View only' in pg.inner_text('#root'), 'the engine opens it view only, with the banner')
        # the All-in-One: any kind of business, every menu
        sql("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status) VALUES ('r2','erp','Renter','amy@example.test',10,'USD','AS-EEEEE-BBBBB-CCCCC-DDDDD',?,'rent',?,'active')", (int(time.time()), int(time.time()) + 20 * 86400))
        pg.goto(BASE + '/web/'); pg.wait_for_selector('[data-new]'); pg.click('[data-new]'); pg.wait_for_selector('#f-n'); ok(pg.locator('input[name=t]').count() == 12, 'the All-in-One offers every kind of business, and "more than one"')
        ok(pg.locator('#n').count() == 0 and 'Renter' in pg.inner_text('h1'), 'the name is not asked again'); pg.check('input[name=t][value=hotel]'); pg.click('#f-n button[type=submit]')
        pg.wait_for_function("typeof WZ!=='undefined'&&WZ&&typeof ACTS!=='undefined'", timeout=60000); pg.wait_for_timeout(800)
        pg.evaluate("WZ.name='Sea View Guest House'; if(typeof wzDates==='function') wzDates(); if(!WZ.start){ WZ.start='2026-03-01'; }"); pg.evaluate("ACTS['wz-create']()"); pg.wait_for_function("window.AFS_WEB&&window.AFS_WEB.data==='created'", timeout=30000)
        nav = pg.inner_text('body'); ok(pg.evaluate("window.AFS_EDITION.id")=='erp' and 'Specialist' in nav and pg.evaluate("S.books.verticals")==['hotel'] and pg.evaluate("S.company.kind")=='hotel', 'a Hotels company on the All-in-One has every menu and the hotel screens switched on: %s' % [pg.evaluate('window.AFS_EDITION.id'), 'Manufacturing' in nav, pg.evaluate('S.books.verticals'), pg.evaluate('S.company.kind')])
        ok(len(errs) == 0, 'no script errors in the page: %s' % errs[:3])
        br.close()
finally:
    srv.terminate(); shutil.rmtree(T, ignore_errors=True)
print('ALL PASSED' if not fails else '%d FAILED' % fails); sys.exit(1 if fails else 0)
