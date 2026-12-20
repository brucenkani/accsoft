"""Web version service test: the real PHP service is driven end to end with a stand-in for the mailbox.
Rentals are put in the orders table the way the order service writes them; the test then checks sign-in, setting a
password by emailed link, one company per rental, the business types a rental opens, saving with the "changed
somewhere else" guard, view-only after a rental ends, export, delete, and that nobody can reach anyone else's books.
   python3 store/test/web_test.py"""
import os, sys, json, subprocess, tempfile, time, re, sqlite3, shutil, urllib.request, urllib.error, http.cookiejar
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); API = os.path.join(ROOT, 'store', 'api')
subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'catalog.py')], check=True, stdout=subprocess.DEVNULL)
shutil.copy(os.path.join(ROOT, 'store', 'catalog.json'), os.path.join(API, 'catalog.json'))
T = tempfile.mkdtemp(); fails = 0; PORT = 8794; BASE = 'http://127.0.0.1:%d/' % PORT
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
keys = subprocess.run(['php', os.path.join(API, 'tools', 'newkeys.php')], capture_output=True, text=True).stdout.split('\n'); sk = keys[1]
open(os.path.join(T, 'cfg.php'), 'w').write("<?php return ['site'=>'%s','api_url'=>'%s','email'=>'hello@accsoft.store','mail_from'=>'x@y.z','charge_currency'=>'ZAR','rate'=>18.5,'licence_secret_key'=>'%s','max_devices'=>4,'db'=>'%s/o.sqlite','installers'=>'%s/inst','mailer'=>function($to,$s,$b){ file_put_contents('%s/mail.txt', \"$to\\n$s\\n$b\\n\", FILE_APPEND); return true; }];" % (BASE.rstrip('/'), BASE.rstrip('/'), sk, T, T, T))
srv = subprocess.Popen(['php', '-S', '127.0.0.1:%d' % PORT, '-t', API], env=dict(os.environ, STORE_CONFIG=os.path.join(T, 'cfg.php')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
class Client:
    def __init__(self): self.jar = http.cookiejar.CookieJar(); self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar)); self.csrf = ''
    def call(self, a, data=None, qs=''):
        h = {'Accept': 'application/json'}; body = None
        if data is not None: body = json.dumps(data).encode(); h['Content-Type'] = 'application/json'
        if self.csrf: h['X-CSRF'] = self.csrf
        try: r = self.op.open(urllib.request.Request(BASE + 'web.php?a=' + a + qs, data=body, headers=h)); raw = r.read(); st = r.status
        except urllib.error.HTTPError as e: raw = e.read(); st = e.code
        try: return st, json.loads(raw)
        except Exception: return st, raw.decode('utf-8', 'replace')
def mail(): p = os.path.join(T, 'mail.txt'); return open(p).read() if os.path.exists(p) else ''
def rent(email, product, days=30, ref=None):
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM orders').fetchone()[0] + 1
    c.execute("INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, plan, expires, status) VALUES (?,?,?,?,?,?,?,?,?,?,'active')", (ref or 'ref-%d' % n, product, 'Renter', email, 7, 'USD', 'AS-TESTK-%05d-AAAAA-BBBBB' % n, int(time.time()), 'rent', int(time.time()) + days * 86400 - 8 * 86400))
    c.commit(); oid = c.execute('SELECT MAX(id) FROM orders').fetchone()[0]; c.close(); return oid
def expire(oid):
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute('UPDATE orders SET expires = ? WHERE id = ?', (int(time.time()) - 40 * 86400, oid)); c.commit(); c.close()
BOOKS = json.dumps({'format': 'closingpack-company', 'company': {'name': 'Acme Traders'}, 'accounts': [{'acc': '1000'}], 'books': {'enabled': True}})
try:
    A = Client(); call = A.call
    call('me'); oid1 = None
    # the service creates its tables on the first request that touches the store
    st, b = A.call('me'); ok(st == 200 and b.get('user') is None, 'not signed in: the service says so, plainly')
    oid1 = rent('amy@example.test', 'trading'); oid2 = rent('amy@example.test', 'erp'); oid_own = rent('amy@example.test', 'services'); rent('bob@example.test', 'services')
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute("UPDATE orders SET plan = 'own' WHERE id = ?", (oid_own,)); c.commit(); c.close()   # bought to own: Windows only
    st, b = A.call('login', {'email': 'amy@example.test', 'password': 'nothing-set-yet'}); ok(st == 401, 'no password yet: sign-in refused')
    st, b = A.call('forgot', {'email': 'nobody@example.test'}); ok(st == 200 and 'nobody@example.test' in mail(), 'a new address can sign up: it is emailed a link to choose a password')
    st, b = A.call('forgot', {'email': 'AMY@example.test'}); m = mail(); tk = re.search(r'#reset=([a-f0-9]{64})(?![\s\S]*#reset=)', m)
    ok(st == 200 and tk and 'amy@example.test' in m, 'a renter is emailed a link to set a password')
    st, b = A.call('reset', {'token': tk.group(1), 'password': 'short'}); ok(st == 400, 'a short password is refused')
    st, b = A.call('reset', {'token': tk.group(1), 'password': 'a long enough password'}); ok(st == 200 and b.get('csrf'), 'the link sets the password and signs in')
    A.csrf = b['csrf']
    st, b2 = Client().call('reset', {'token': tk.group(1), 'password': 'another long password'}); ok(st == 400, 'the link works once only')
    st, b = A.call('me'); sl = b['slots']
    ok(st == 200 and len(sl) == 2 and {s['product'] for s in sl} == {'trading', 'erp'}, 'two rentals are two company licences; the one bought to own is not a web licence')
    s_tr = next(s for s in sl if s['product'] == 'trading'); s_erp = next(s for s in sl if s['product'] == 'erp')
    ok([t['id'] for t in s_tr['types']] == ['trading'] and len(s_erp['types']) == 12 and s_erp['types'][-1]['id'] == 'erp', 'a system opens its own kind of business; the All-in-One opens any kind')
    # create
    st, b = A.call('create', {'order': oid1, 'name': 'Acme Traders', 'type': 'services', 'basis': 'ifrs', 'data': BOOKS}); ok(st == 400, 'a Trading rental cannot open a Services company')
    st, b = A.call('create', {'order': oid_own, 'name': 'X', 'type': 'services', 'basis': 'ifrs', 'data': BOOKS}); ok(st == 404, 'a licence bought to own has no web company')
    st, b = A.call('create', {'order': oid1, 'name': '', 'type': 'trading', 'basis': 'ifrs', 'data': BOOKS}); ok(st == 400, 'a company needs a name')
    st, b = A.call('create', {'order': oid1, 'name': 'Acme Traders', 'type': 'trading', 'basis': 'usgaap', 'data': 'not json'}); ok(st == 400, 'something that is not a company file is refused')
    st, b = A.call('create', {'order': oid1, 'name': 'Acme Traders', 'type': 'trading', 'basis': 'usgaap', 'data': BOOKS}); cid = b.get('id'); ok(st == 200 and cid and b['rev'] == 1, 'a company is created on its rental')
    st, b = A.call('create', {'order': oid1, 'name': 'Second', 'type': 'trading', 'basis': 'ifrs', 'data': BOOKS}); ok(st == 409, 'one rental is one company: a second is refused')
    st, b = A.call('me'); co = next(s for s in b['slots'] if s['order'] == oid1)['company']; ok(co and co['basis'] == 'usgaap' and co['type'] == 'trading', 'the kind of business and the basis are recorded')
    # open and save
    st, b = A.call('open', qs='&id=' + cid); ok(st == 200 and json.loads(b['data'])['company']['name'] == 'Acme Traders' and b['live'] is True and b['rev'] == 1, 'the company opens exactly as saved')
    d2 = json.loads(BOOKS); d2['company']['name'] = 'Acme Traders Ltd'; d2['x'] = 'é' * 1000
    st, b = A.call('save', {'id': cid, 'rev': 1, 'data': json.dumps(d2), 'name': 'Acme Traders Ltd'}); ok(st == 200 and b['rev'] == 2, 'saving moves the revision on')
    st, b = A.call('save', {'id': cid, 'rev': 1, 'data': json.dumps(d2)}); ok(st == 409 and 'somewhere else' in b['error'], 'saving from an old copy is refused, not allowed to overwrite newer work')
    st, b = A.call('open', qs='&id=' + cid); ok(json.loads(b['data'])['x'] == 'é' * 1000 and b['name'] == 'Acme Traders Ltd', 'what was saved comes back intact, accents included')
    st, raw = A.call('export', qs='&id=' + cid); ok(st == 200 and isinstance(raw, dict) and raw['company']['name'] == 'Acme Traders Ltd', 'the whole company can be exported as a company file')
    # other people
    B = Client(); st, b = B.call('forgot', {'email': 'bob@example.test'}); tk2 = re.findall(r'#reset=([a-f0-9]{64})', mail())[-1]; st, b = B.call('reset', {'token': tk2, 'password': 'bobs long password'}); B.csrf = b['csrf']
    st, b = B.call('open', qs='&id=' + cid); ok(st == 404, "someone else cannot open Amy's company")
    st, b = B.call('save', {'id': cid, 'rev': 2, 'data': BOOKS}); ok(st == 404, "someone else cannot save over Amy's company")
    st, b = B.call('delete', {'id': cid, 'confirm': 'Acme Traders Ltd'}); ok(st == 404, "someone else cannot delete Amy's company")
    st, b = B.call('create', {'order': oid1, 'name': 'Mine now', 'type': 'trading', 'basis': 'ifrs', 'data': BOOKS}); ok(st == 404, "someone else cannot use Amy's rental")
    # sign-in rules
    C = Client(); st, b = C.call('login', {'email': 'amy@example.test', 'password': 'wrong wrong wrong'}); ok(st == 401, 'a wrong password is refused')
    st, b = C.call('login', {'email': 'amy@example.test', 'password': 'a long enough password'}); ok(st == 200, 'the right password signs in'); C.csrf = b['csrf']
    D = Client(); D.csrf = 'x'; st, b = D.call('open', qs='&id=' + cid); ok(st == 401, 'no sign-in, no books')
    E = Client(); st, b = E.call('login', {'email': 'amy@example.test', 'password': 'a long enough password'}); E.csrf = 'wrong'
    st, b = E.call('save', {'id': cid, 'rev': 2, 'data': BOOKS}); ok(st == 403, 'a save without the page\'s own token is refused')
    st, b = C.call('password', {'current': 'a long enough password', 'password': 'a brand new password'}); ok(st == 200, 'a password can be changed')
    st, b = C.call('me'); ok(st == 200 and b.get('user'), 'the session that changed it stays in')
    st, b = E.call('me'); ok(b.get('user') is None, 'every other sign-in ended')
    st, b = Client().call('login', {'email': 'amy@example.test', 'password': 'a long enough password'}); ok(st == 401, 'the old password no longer works')
    st, b = A.call('login', {'email': 'amy@example.test', 'password': 'a brand new password'}); A.csrf = b['csrf']; ok(st == 200, 'the new one does')
    # the rental ends
    expire(oid1); st, b = A.call('me'); s = next(s for s in b['slots'] if s['order'] == oid1); ok(s['live'] is False and s['company'], 'an ended rental still shows its company')
    st, b = A.call('open', qs='&id=' + cid); ok(st == 200 and b['live'] is False, 'the company still opens, marked view only')
    st, b = A.call('save', {'id': cid, 'rev': 2, 'data': BOOKS}); ok(st == 402 and 'view only' in b['error'], 'nothing more can be saved once the rental has ended')
    st, raw = A.call('export', qs='&id=' + cid); ok(st == 200 and raw['company']['name'] == 'Acme Traders Ltd', 'and the books can still be taken away')
    ph = lambda code: subprocess.run(['php', '-r', "putenv('STORE_CONFIG=%s'); require '%s/lib.php'; %s" % (os.path.join(T, 'cfg.php'), API, code)], capture_output=True, text=True)
    ph("web_backup(db(), time() + 30);"); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM web_backups WHERE company_id = ?', (cid,)).fetchone()[0]; c.close(); ok(n == 1, 'the daily copy takes the saved company')
    ph("web_backup(db(), time() + 40);"); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM web_backups WHERE company_id = ?', (cid,)).fetchone()[0]; c.close(); ok(n == 1, 'and a day with no changes adds nothing')
    # delete
    st, b = A.call('delete', {'id': cid, 'confirm': 'wrong name'}); ok(st == 400, 'deleting needs the company name typed')
    st, b = A.call('delete', {'id': cid, 'confirm': 'Acme Traders Ltd'}); ok(st == 200, 'a company can be deleted')
    st, b = A.call('open', qs='&id=' + cid); ok(st == 404, 'a deleted company no longer opens')
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM web_companies WHERE id = ?', (cid,)).fetchone()[0]; c.close(); ok(n == 1, 'but it is kept for 30 days in case it was a mistake')
    st, b = A.call('logout', {}); st, b = A.call('me'); ok(b.get('user') is None, 'signing out ends the session')
    # the daily copy: php runs web_backup() the way the daily sweep does
    r = ph("web_backup(db(), time() + 60);"); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM web_backups').fetchone()[0]; c.close()
    ok(r.returncode == 0 and n == 1, 'a deleted company keeps its copy for the 30 days, so it can be put back: ' + str(n) + ' ' + r.stderr[:80])
    import base64
    ph("web_backup(db(), time() + 120);")
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute("INSERT INTO web_backups (company_id, taken, rev, size, data) VALUES ('x', 1, 1, 1, x'00')"); c.commit(); c.close()
    ph("web_backup(db(), time() + 180);"); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); n = c.execute('SELECT COUNT(*) FROM web_backups').fetchone()[0]; c.close(); ok(n == 1, 'copies older than 30 days, or of nothing, are dropped')
finally:
    srv.terminate(); shutil.rmtree(T, ignore_errors=True)
print('ALL PASSED' if not fails else '%d FAILED' % fails); sys.exit(1 if fails else 0)
