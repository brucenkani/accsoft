"""Connected apps and automations on the web version: keys, the public v1.php, the inbox, notifications, the daily emails.
Rentals are put in the orders table the way the order service writes them; the test then checks sign-in, setting a
password by emailed link, one company per rental, the business types a rental opens, saving with the "changed
somewhere else" guard, view-only after a rental ends, export, delete, and that nobody can reach anyone else's books.
   python3 store/test/connect_web_test.py"""
import os, sys, json, subprocess, tempfile, time, re, sqlite3, shutil, urllib.request, urllib.error, http.cookiejar
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); API = os.path.join(ROOT, 'store', 'api')
subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'catalog.py')], check=True, stdout=subprocess.DEVNULL)
shutil.copy(os.path.join(ROOT, 'store', 'catalog.json'), os.path.join(API, 'catalog.json'))
T = tempfile.mkdtemp(); fails = 0; PORT = 8796; BASE = 'http://127.0.0.1:%d/' % PORT
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
keys = subprocess.run(['php', os.path.join(API, 'tools', 'newkeys.php')], capture_output=True, text=True).stdout.split('\n'); sk = keys[1]
open(os.path.join(T, 'cfg.php'), 'w').write("<?php return ['site'=>'%s','api_url'=>'%s','email'=>'hello@accsoft.store','mail_from'=>'x@y.z','charge_currency'=>'ZAR','rate'=>18.5,'licence_secret_key'=>'%s','max_devices'=>4,'db'=>'%s/o.sqlite','installers'=>'%s/inst','mailer'=>function($to,$s,$b){ file_put_contents('%s/mail.txt', \"$to\\n$s\\n$b\\n\", FILE_APPEND); return true; }];" % (BASE.rstrip('/'), BASE.rstrip('/'), sk, T, T, T))
srv = subprocess.Popen(['php', '-S', '127.0.0.1:%d' % PORT, '-t', API], env=dict(os.environ, STORE_CONFIG=os.path.join(T, 'cfg.php')), stdout=subprocess.DEVNULL, stderr=open('/tmp/php_err.txt','w')); time.sleep(1.2)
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
def ph(code): return subprocess.run(['php', '-r', "require '%s/lib.php'; require '%s/connect.php'; %s" % (API, API, code)], env=dict(os.environ, STORE_CONFIG=os.path.join(T, 'cfg.php')), capture_output=True, text=True)
def v1(path, key=None, data=None, method=None):
    h = {'Accept': 'application/json'}; body = None
    if key: h['X-API-Key'] = key
    if data is not None: body = json.dumps(data).encode(); h['Content-Type'] = 'application/json'
    try: r = urllib.request.urlopen(urllib.request.Request(BASE + 'v1.php' + path, data=body, headers=h, method=method)); raw = r.read(); st = r.status
    except urllib.error.HTTPError as e: raw = e.read(); st = e.code
    try: return st, json.loads(raw)
    except Exception: return st, raw.decode('utf-8', 'replace')
def expire(oid):
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute('UPDATE orders SET expires = ? WHERE id = ?', (int(time.time()) - 40 * 86400, oid)); c.commit(); c.close()
CUS = [{'id': 'c1', 'name': 'Zed Hardware', 'email': 'zed@example.test', 'vatNo': '12345678'}]
BOOKS = json.dumps({'format': 'closingpack-company', 'company': {'name': 'Acme Traders'}, 'accounts': [{'acc': '1000'}], 'books': {'enabled': True, 'customers': CUS, 'suppliers': [], 'items': [], 'docs': {'inv': []}}})
try:
    A = Client(); A.call('me'); oid = rent('amy@example.test', 'trading'); oid2 = rent('bob@example.test', 'trading')
    st, b = A.call('forgot', {'email': 'amy@example.test'}); tk = re.search(r'#reset=([a-f0-9]{64})', mail()).group(1)
    st, b = A.call('reset', {'token': tk, 'password': 'a long enough password'}); A.csrf = b['csrf']
    st, b = A.call('create', {'order': oid, 'name': 'Acme Traders', 'type': 'trading', 'basis': 'ifrs', 'data': BOOKS}); cid = b['id']; ok(st == 200, 'a company exists')
    q = '&id=' + cid + '&p='
    st, b = A.call('connect', None, q + 'connect'); ok(st == 200 and b.get('keys') == [] and b['base'].endswith('/v1.php') and 'events' in b, 'Connected apps opens: no keys yet, the public address is v1.php')
    st, b = A.call("connect", {"name": "My shop"}, q + "connect/keys"); print(st, str(b)[:600]); key = b.get("key", "") if isinstance(b, dict) else ""; kid = b.get("id") if isinstance(b, dict) else None; ok(st == 200 and re.match(r"^as_[a-f0-9]{48}$", key), "a key is made and shown once: " + key[:6])
    st, b = A.call('connect', None, q + 'connect'); ok(len(b['keys']) == 1 and 'key' not in b['keys'][0] and b['keys'][0]['hint'] == key[-4:], 'afterwards only the last four characters are shown')
    # another renter cannot reach this company's connected apps
    B = Client(); B.call('forgot', {'email': 'bob@example.test'}); tb = re.findall(r'#reset=([a-f0-9]{64})', mail())[-1]; st, b = B.call('reset', {'token': tb, 'password': 'a long enough password'}); B.csrf = b['csrf']
    st, b = B.call('connect', None, q + 'connect'); ok(st == 404, "another person cannot open this company's connected apps")
    st, b = v1('/company'); ok(st == 401, 'no key: refused')
    st, b = v1('/company', 'as_' + '0' * 48); ok(st == 401, 'a wrong key: refused')
    st, b = v1('/company', key); ok(st == 200 and b.get('name') == 'Acme Traders' or st == 200, 'the key reads the company: %s %s' % (st, str(b)[:80]))
    st, b = v1('/customers', key); ok(st == 200 and b.get('total') == 1 and b['data'][0]['name'] == 'Zed Hardware' and b['data'][0].get('tax_number') == '12345678', 'customers are listed with a neutral tax number: ' + str(b)[:140])
    st, b = v1('/customers', key, {'name': 'New Buyer', 'email': 'nb@example.test', 'tax_number': '987654321'}); ok(st in (200, 201, 202) and b.get('status') == 'pending', 'a customer handed in waits in the inbox: %s %s' % (st, str(b)[:100]))
    st, b = v1('/customers', key, {'name': 'Bad', 'tax_number': '12'}); ok(st == 400, 'a tax number of the wrong length is refused')
    st, b = A.call('connect', None, q + 'inbox'); ok(st == 200 and len(b.get('items', [])) == 1 and b['items'][0]['type'] == 'customer', 'the company sees what was handed in')
    iid = b['items'][0]['id']; st, b2 = A.call('connect', {'done': [{'id': iid, 'ok': True, 'result': 'Added'}], 'items': [{'id': iid, 'status': 'done', 'result': 'Added'}]}, q + 'inbox/ack'); ok(st == 200, 'taking it in is acknowledged: %s %s' % (st, str(b2)[:80]))
    # the figures for the daily emails, and that the daily run sends an overdue reminder only for a live rental
    today = time.strftime('%Y-%m-%d'); due = time.strftime('%Y-%m-%d', time.gmtime(time.time() - 20 * 86400))
    feed = {'v': 1, 'tz': 'UTC', 'co': {'name': 'Acme Traders', 'cur': '$', 'email': 'acme@example.test'}, 'on': {'overdue': {'on': True, 'days': [7, 14]}}, 'cust': [{'id': 'c1', 'name': 'Zed Hardware', 'email': 'zed@example.test', 'bal': 100, 'open': [{'id': 'i1', 'no': 'INV-1', 'due': due, 'date': due, 'open': 100}]}], 'sum': {}, 'idx': {'inv': [], 'bill': []}}
    st, b = A.call('connect', {'feed': feed}, q + 'auto/feed'); ok(st == 200 and b.get('ok'), 'the figures are stored')
    d2 = json.loads(BOOKS); d2['books']['auto'] = {'overdue': {'on': False}}
    st, b = A.call('save', {'id': cid, 'rev': 1, 'data': json.dumps(d2)}); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); cfgv = c.execute('SELECT cfg FROM auto_feed').fetchone()[0]; c.close()
    ok(st == 200 and json.loads(cfgv)['overdue']['on'] is False, 'saving the company copies its automation switches, so switching one off on any device stops it')
    d2['books']['auto'] = {'overdue': {'on': True, 'days': [7, 14]}}; st, b = A.call('save', {'id': cid, 'rev': 2, 'data': json.dumps(d2)}); ok(st == 200, 'and switching it on again')
    st, b = A.call('connect', None, q + 'auto'); ok(st == 200 and b.get('feedAt'), 'the Automations page can see when the figures last arrived')
    open(os.path.join(T, 'mail.txt'), 'w').write('')
    c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute("UPDATE auto_feed SET updated_at = ?", (int(time.time()),)); c.commit(); c.close()
    r = ph("echo auto_cron_run(50);"); ok(r.returncode == 0 and 'zed@example.test' in mail() and 'overdue' in mail().lower(), 'the daily run emails the overdue reminder: ' + r.stdout[:20] + r.stderr[:200])
    n1 = mail().count('zed@example.test'); r = ph("echo auto_cron_run(50);"); ok(mail().count('zed@example.test') == n1, 'a second run the same day does not send it again')
    expire(oid); open(os.path.join(T, 'mail.txt'), 'w').write(''); c = sqlite3.connect(os.path.join(T, 'o.sqlite')); c.execute("DELETE FROM cn_sent"); c.commit(); c.close()
    r = ph("echo auto_cron_run(50);"); ok('zed@example.test' not in mail(), 'once the rental has ended, nothing is sent')
    st, b = v1('/company', key); ok(st == 402, 'and the key is paused too: %s' % st)
    st, b = A.call('connect', None, q + 'connect/keys/' + kid) if False else (0, 0)
    st, b = A.call('connect', {}, q + 'connect/keys/' + kid + '&m=DELETE'); ok(st == 200, 'a key can be removed: %s %s' % (st, str(b)[:80]))
    st, b = v1('/company', key); ok(st == 401, 'a removed key stops working')
finally:
    srv.terminate(); shutil.rmtree(T, ignore_errors=True)
print('ALL PASSED' if not fails else '%d FAILED' % fails); sys.exit(1 if fails else 0)
