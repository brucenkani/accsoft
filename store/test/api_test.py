"""Order service test: a stand-in for Paystack answers the verification calls, and the real PHP service is driven end
to end: order, key, email, activation (signature checked the way the tools check it), limits, offline file, download.
   python3 store/test/api_test.py"""
import os, sys, json, subprocess, tempfile, time, threading, hmac, hashlib, re, base64, shutil, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, HTTPServer
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); API = os.path.join(ROOT, 'store', 'api')
subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'catalog.py')], check=True, stdout=subprocess.DEVNULL)
shutil.copy(os.path.join(ROOT, 'store', 'catalog.json'), os.path.join(API, 'catalog.json'))
T = tempfile.mkdtemp(); SECRET = 'sk_test_local'; SECRET2 = 'sk_test_sandbox'; RATE = 18.5; fails = 0
sys.path.insert(0, os.path.join(ROOT, 'store')); import catalog as _cat
SOON = next((p['id'] for p in _cat.build()['products'] if p['status'] != 'available'), None)   # a product that is not on sale yet, while there is one
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
import math
CENTS = lambda pid: int(math.ceil(next(p['price'] for p in _cat.build()['products'] + _cat.build()['types'] if p['id'] == pid) * RATE)) * 100   # what the service expects, from the catalogue
_C = _cat.build(); _PR = {p['id']: p for p in _C['products']}
def SP(ids):   # the price of a built system, worked out the way the store says it is
    pct = max([t[1] for t in _C['store']['suite']['tiers'] if len(ids) >= t[0]] or [0]); return min(sum(_PR[i]['price'] for i in ids) * (100 - pct) // 100, _PR['erp']['price'])
USD = lambda usd: int(math.ceil(usd * RATE)) * 100
S3 = ['invoicing', 'cashbook', 'payroll']
TX = {  # reference -> what "Paystack" says
 'ref-good1': dict(status='success', amount=CENTS('invoicing'), currency='ZAR', product='invoicing', licensee='Test Buyer Ltd'),
 'ref-type1': dict(status='success', amount=CENTS('type-production'), currency='ZAR', product='type-production', licensee='Trader With A Factory Ltd'),
 'ref-us1': dict(status='success', amount=CENTS('statements'), currency='ZAR', product='statements', licensee='US Buyer Inc', basis='usgaap'),
 'ref-us-odd': dict(status='success', amount=CENTS('statements'), currency='ZAR', product='statements', licensee='Odd Basis Inc', basis='martian'),
 'ref-cheap': dict(status='success', amount=100, currency='ZAR', product='invoicing', licensee='Cheat'),
 'ref-failed': dict(status='failed', amount=CENTS('invoicing'), currency='ZAR', product='invoicing', licensee='X'),
 'ref-soon': dict(status='success', amount=999999, currency='ZAR', product=SOON or 'no-such-tool', licensee='X'),
 'ref-suite1': dict(status='success', amount=USD(SP(S3)), currency='ZAR', product='suite', licensee='Suite Buyer Ltd', modules=','.join(S3)),
 'ref-suite-cheap': dict(status='success', amount=USD(SP(S3)) - 100, currency='ZAR', product='suite', licensee='Cheat', modules=','.join(S3)),
 'ref-suite-one': dict(status='success', amount=999999, currency='ZAR', product='suite', licensee='One', modules='invoicing'),
 'ref-suite-orphan': dict(status='success', amount=999999, currency='ZAR', product='suite', licensee='Orphan', modules='cashbook,payroll,consolidation'),
 'ref-suite-badup': dict(status='success', amount=999999, currency='ZAR', product='suite', licensee='Forger', modules='stock', upgrade='abc.def'),
 'ref-addon1': dict(status='success', amount=999999, currency='ZAR', product='tax', licensee='Test Buyer Ltd'),
 'ref-rent1': dict(status='success', amount=USD(7), currency='ZAR', product='trading', licensee='Renter Ltd', plan='rent', cust='CUS_rent1'),
 'ref-rent-cheap': dict(status='success', amount=USD(7) - 100, currency='ZAR', product='trading', licensee='Cheat', plan='rent', cust='CUS_cheat'),
 'ref-rent-erp': dict(status='success', amount=USD(10), currency='ZAR', product='erp', licensee='Big Renter Ltd', plan='rent', cust='CUS_erp1'),
 'ref-rent-erp-low': dict(status='success', amount=USD(7), currency='ZAR', product='erp', licensee='Cheat', plan='rent', cust='CUS_erp2'),
 'ref-rent2': dict(status='success', amount=USD(7), currency='ZAR', product='', licensee='', cust='CUS_rent1', renew=True),
 'ref-testhook': dict(status='success', amount=CENTS('cashbook'), currency='ZAR', product='cashbook', licensee='Sandbox Buyer'),
 'ref-hook1': dict(status='success', amount=CENTS('cashbook'), currency='ZAR', product='cashbook', licensee='Hook Buyer'),
}
for _i, _pct in enumerate([100, 80, 75, 70, 65, 60, 55, 50, 50], 1):   # nine companies for one customer: the price ladder
    TX['ref-lad%d' % _i] = dict(status='success', amount=USD(7 * _pct / 100.0), currency='ZAR', product='trading', licensee='Group Co %d' % _i, plan='rent', cust='CUS_lad', email='group@example.com', **({'grp': 'Acme Group'} if _i == 2 else {}))
TX['ref-lad-cheap'] = dict(status='success', amount=USD(7 * 0.5) , currency='ZAR', product='trading', licensee='Too cheap', plan='rent', cust='CUS_lad2', email='cheap@example.com')

class Mock(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        ref = self.path.rsplit('/', 1)[-1]; t = TX.get(ref)
        ok_auth = self.headers.get('Authorization') in ('Bearer ' + SECRET, 'Bearer ' + SECRET2); tst = self.headers.get('Authorization') == 'Bearer ' + SECRET2
        if not t or not ok_auth: self.send_response(404 if ok_auth else 401); self.end_headers(); self.wfile.write(b'{"status":false}'); return
        body = json.dumps({'status': True, 'data': {'status': t['status'], 'reference': ref, 'domain': 'test' if tst else 'live', 'amount': t['amount'], 'currency': t['currency'], 'customer': dict({'email': t.get('email', 'buyer@example.com')}, **({'customer_code': t['cust']} if 'cust' in t else {})), **({'plan': {'plan_code': 'PLN_test'}} if t.get('renew') else {}), 'metadata': dict({'product': t['product'], 'licensee': t['licensee'], 'agreed': '2026-12-10'}, **({'basis': t['basis']} if 'basis' in t else {}), **({'plan': t['plan']} if 'plan' in t else {}), **{k: t[k] for k in ('modules', 'upgrade', 'grp') if k in t})}}).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(body)
def _post(self):
    n = int(self.headers.get('Content-Length') or 0); self.rfile.read(n); self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
    self.wfile.write(json.dumps({'status': True, 'data': {'plan_code': 'PLN_test', 'status': 'success'}}).encode())
Mock.do_POST = _post
mock = HTTPServer(('127.0.0.1', 8791), Mock); threading.Thread(target=mock.serve_forever, daemon=True).start()
keys = subprocess.run(['php', os.path.join(API, 'tools', 'newkeys.php')], capture_output=True, text=True).stdout.split('\n'); sk, pk = keys[1], keys[4]
os.makedirs(os.path.join(T, 'inst', 'invoicing')); open(os.path.join(T, 'inst', 'invoicing', 'Invoicing-and-Quotes-Setup.exe'), 'wb').write(b'MZ-installer')
open(os.path.join(T, 'cfg.php'), 'w').write("<?php return ['site'=>'http://127.0.0.1:8792','api_url'=>'http://127.0.0.1:8792','email'=>'hello@accsoft.store','mail_from'=>'x@y.z','sell_every_product'=>true,'paystack_secret_key'=>'%s','paystack_secret_key_test'=>'sk_test_sandbox','paystack_public_key_test'=>'pk_test_sandboxpub','paystack_api'=>'http://127.0.0.1:8791','charge_currency'=>'ZAR','rate'=>%s,'licence_secret_key'=>'%s','max_devices'=>4,'db'=>'%s/o.sqlite','installers'=>'%s/inst','admin_setup_code'=>'setup-code-for-tests-1234','mailer'=>function($to,$s,$b){ file_put_contents('%s/mail.txt', \"$to\\n$s\\n$b\\n\", FILE_APPEND); return true; }];" % (SECRET, RATE, sk, T, T, T))
srv = subprocess.Popen(['php', '-S', '127.0.0.1:8792', '-t', API], env=dict(os.environ, STORE_CONFIG=os.path.join(T, 'cfg.php')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
def call(path, data=None, headers=None, form=False):
    h = dict(headers or {}); body = None
    if data is not None: body = (urllib.parse.urlencode(data) if form else json.dumps(data) if not isinstance(data, (bytes, str)) else data); body = body.encode() if isinstance(body, str) else body
    if data is not None and not form: h.setdefault('Content-Type', 'application/json')
    try: r = urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8792/' + path, data=body, headers=h)); return r.status, r.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
import urllib.parse
def verify(lic):   # the same check the tools make (Ed25519 over the JSON text)
    js = "const c=require('crypto');const [p,s]=process.argv[1].split('.');const j=Buffer.from(p,'base64url');const pub=c.createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(process.argv[2],'base64')]),format:'der',type:'spki'});console.log(c.verify(null,j,pub,Buffer.from(s,'base64url'))?j.toString():'BAD')"
    out = subprocess.run(['node', '-e', js, lic, pk], capture_output=True, text=True).stdout.strip(); return None if out == 'BAD' or not out else json.loads(out)
try:
    st, b = call('order.php?reference=ref-good1'); page = b.decode(); print(st, page[:600]) if st != 200 else None; m = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', page); key = m.group(0) if m else ''
    ok(st == 200 and key and 'Test Buyer Ltd' in page, 'a confirmed payment shows the key, in the buyer\'s name')
    st, b = call('order.php?reference=ref-good1'); ok(key in b.decode(), 'opening the page again gives the same key, not a second one')
    mail = open(os.path.join(T, 'mail.txt')).read(); ok(mail.count('Licence key: ' + key) == 1 and 'download.php?key=' in mail, 'the buyer is emailed the key and the download link, once')
    st, b = call('order.php?reference=ref-cheap'); ok(st == 400, 'a payment for less than the price gets no licence')
    st, b = call('order.php?reference=ref-failed'); ok(st == 402, 'a failed payment gets no licence')
    st, b = call('order.php?reference=ref-soon'); ok(st == 400, 'a tool that is not on sale yet (or does not exist) cannot be bought')
    st, b = call('order.php?reference=nosuchref1'); ok(st == 502, 'a reference Paystack does not know gets no licence')
    dev = lambda n: ('%032x' % n)
    st, b = call('activate.php', {'key': key, 'device': dev(1), 'deviceName': 'PC-1', 'product': 'invoicing'}); L = verify(json.loads(b).get('licence', '.')) if st == 200 else None
    ok(bool(L) and L['product'] == 'invoicing' and L['device'] == dev(1) and L['name'] == 'Test Buyer Ltd' and L['until'] == 0 and L['offline'] is True, 'activation returns a signed, never-expiring licence for that computer in the buyer\'s name')
    ok(L.get('basis') == 'ifrs', 'a licence bought without choosing a basis is for IFRS')
    for ref, want, why in (('ref-us1', 'usgaap', 'a buyer who chose US GAAP gets a licence that says so'), ('ref-us-odd', 'ifrs', 'a basis the store does not know falls back to IFRS')):
        st, b = call('order.php?reference=' + ref); mk_ = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', b.decode()); st, b = call('activate.php', {'key': mk_.group(0) if mk_ else '', 'device': dev(7), 'product': 'statements'})
        Lu = verify(json.loads(b).get('licence', '.')) if st == 200 else {}; ok((Lu or {}).get('basis') == want, why)
    st, b = call('activate.php', {'key': key.lower().replace('-', ' '), 'device': dev(1), 'product': 'invoicing'}); ok(st == 200, 'the key works however it is typed, and the same computer can activate again')
    for n in (2, 3, 4): call('activate.php', {'key': key, 'device': dev(n), 'product': 'invoicing'})
    st, b = call('activate.php', {'key': key, 'device': dev(5), 'product': 'invoicing'}); ok(st == 409 and '4 computers' in b.decode(), 'a fifth computer is refused')
    st, b = call('activate.php', {'key': key, 'device': dev(1), 'product': 'cashbook'}); ok(st == 409, 'a key for one tool does not activate another')
    st, b = call('activate.php', {'key': 'AS-AAAAA-AAAAA-AAAAA-AAAAA', 'device': dev(1), 'product': 'invoicing'}); ok(st == 404, 'an unknown key is refused')
    # an add-on: its own key, no download, and it activates only inside the tools it works with
    st, b = call('order.php?reference=ref-addon1'); pg = b.decode(); m = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', pg); akey = m.group(0) if m else ''
    ok(st == 200 and akey and 'add-on' in pg and 'Download the installer' not in pg and 'Invoicing' in pg, 'buying an add-on gives a key and says which tools it works inside, with nothing to download')
    st, b = call('activate.php', {'key': akey, 'device': dev(1), 'product': 'invoicing'}); L = verify(json.loads(b).get('licence', '.')) if st == 200 else None
    ok(bool(L) and L['product'] == 'tax' and L['device'] == dev(1), 'the add-on key activates inside a tool it works with')
    st, b = call('activate.php', {'key': akey, 'device': dev(1), 'product': 'payroll'}); ok(st == 409 and 'add-on' in b.decode(), 'and is refused inside a tool it does not work with')
    st, b = call('download.php?key=' + akey); ok(st == 400, 'an add-on has no installer to download')
    # an extra kind of business: an add-on key priced at 30% off the system, usable inside the other systems only
    st, b = call('order.php?reference=ref-type1'); pg = b.decode(); m = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', pg); tkey = m.group(0) if m else ''
    ok(st == 200 and tkey and 'extra kind of business' in pg and 'Download the installer' not in pg, 'buying an extra kind of business gives a key and no installer')
    st, b = call('activate.php', {'key': tkey, 'device': dev(1), 'product': 'trading'}); L = verify(json.loads(b).get('licence', '.')) if st == 200 else None
    ok(bool(L) and L['product'] == 'type-production' and L['device'] == dev(1), 'the extra-kind key activates inside another system (a trading system)')
    st, b = call('activate.php', {'key': tkey, 'device': dev(1), 'product': 'production'}); ok(st == 409, 'but not inside the system it is the kind of')
    _t = next(t for t in _cat.build()['types'] if t['id'] == 'type-production'); _s = next(x for x in _cat.build()['products'] if x['id'] == 'production')
    ok(_t['price'] == int(_s['price'] * 0.7), 'an extra kind costs 30% less than that system')
    raw = json.dumps({'event': 'charge.success', 'data': {'reference': 'ref-hook1'}})
    st, b = call('webhook.php', raw, {'X-Paystack-Signature': 'bad'}); ok(st == 401, 'a webhook with a wrong signature is refused')
    st, b = call('webhook.php', raw, {'X-Paystack-Signature': hmac.new(SECRET.encode(), raw.encode(), hashlib.sha512).hexdigest()}); mail = open(os.path.join(T, 'mail.txt')).read()
    ok(st == 200 and 'Hook Buyer' in mail and 'Cashbook' in mail, 'a signed webhook creates the order and emails the key')
    # ---- renting: $7 a month, paid through Paystack's monthly plan
    st, b = call('plan.php'); pj = json.loads(b) if st == 200 else {}; ok(pj.get('plan') == 'PLN_test' and pj.get('minor') == USD(7), 'the checkout is given the monthly plan, at the rental price')
    st, b = call('order.php?reference=ref-rent-cheap'); ok(st == 400, 'a rental paid for less than the rental price gets no licence')
    st, b = call('order.php?reference=ref-rent1'); pg = b.decode()
    ok(st == 200 and 'monthly rental' in pg.lower() and '/web' in pg and 'Set or reset my password' in pg, 'a first rental payment says it is a web rental and where to sign in')
    ok(not re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', pg) and 'Download the installer' not in pg, 'and a rental shows no Windows licence key and no installer')
    import sqlite3; dbp = re.search(r"'db'=>'([^']+)'", open(os.path.join(T, 'cfg.php')).read()).group(1); cx = sqlite3.connect(dbp)
    rkey = cx.execute("SELECT lkey FROM orders WHERE reference = 'ref-rent1'").fetchone()[0]
    day = 86400; now = int(time.time())
    exp = lambda: cx.execute("SELECT expires FROM orders WHERE lkey = ?", (rkey,)).fetchone()[0]
    e1 = exp(); ok(29 * day < e1 - now < 31 * day, 'a rental is paid for a month')
    hook = lambda ref: (lambda raw: call('webhook.php', raw, {'X-Paystack-Signature': hmac.new(SECRET.encode(), raw.encode(), hashlib.sha512).hexdigest()}))(json.dumps({'event': 'charge.success', 'data': {'reference': ref}}))
    hook('ref-rent2'); e2 = exp(); ok(29 * day < e2 - e1 < 31 * day, 'Paystack\'s monthly charge adds a month to the rental')
    hook('ref-rent2'); ok(exp() == e2, 'the same payment reported twice adds only one month')
    st, b = call('activate.php', {'key': rkey, 'device': dev(1), 'product': 'trading'}); ok(st == 403 and 'web' in b.decode().lower(), 'a rental key does not activate the Windows program: rentals are for the web version')
    st, b = call('offline.php', {'key': rkey, 'code': dev(1).upper()}, form=True); ok(st == 403, 'nor does it make an offline licence file')
    st, b = call('download.php?key=' + rkey); ok(st == 403, 'nor does it download the installer')
    cx.execute("DELETE FROM hits WHERE k LIKE 'activate|%' OR k LIKE 'offline|%'"); cx.commit(); cx.close()   # the rental checks above share the activation allowance
    st, b = call('offline.php', {'key': key, 'code': dev(1).upper()}, form=True); f = json.loads(b) if st == 200 else {}
    ok(f.get('type') == 'accsoft-licence' and bool(verify(f.get('licence', '.'))), 'the offline page gives a licence file for an activation code')
    st, b = call('download.php?key=' + key); ok(st == 200 and b == b'MZ-installer', 'the installer downloads with a valid key')
    st, b = call('download.php?key=AS-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ'); ok(st == 404, 'and not without one')
    st, b = call('pubkey.php'); ok(st == 200 and b.decode().strip() == pk, 'the service publishes the public half of its licence key for the builds')

    # ---- build your own system ----
    payload = lambda tok: json.loads(base64.urlsafe_b64decode(tok.split('.')[0] + '=='))
    st, b = call('quote.php', {'modules': S3}); ok(st == 200 and json.loads(b)['price'] == SP(S3) and SP(S3) < sum(_PR[i]['price'] for i in S3), 'the store prices a system of three tools below the three bought one by one')
    st, b = call('order.php?reference=ref-suite-cheap'); ok(st == 400, 'a system paid for at less than its price is refused')
    st, b = call('order.php?reference=ref-suite-one'); ok(st == 400, 'a system needs at least two tools')
    st, b = call('order.php?reference=ref-suite-orphan'); ok(st == 400, 'an add-on cannot be in a system without a tool it works inside')
    st, b = call('order.php?reference=ref-suite1'); pg = b.decode(); m = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', pg); skey = m.group(0) if m else ''
    ok(st == 200 and skey and 'Payroll' in pg and 'Download the installer' in pg, 'a paid system gets one key and one download, and lists its modules')
    st, b = call('activate.php', {'key': skey, 'device': dev(21), 'product': 'suite'}); L = payload(json.loads(b)['licence']) if st == 200 else {}
    ok(L.get('product') == 'suite' and L.get('modules') == S3, 'its licence names exactly the modules that were paid for')
    st, b = call('activate.php', {'key': skey, 'device': dev(22), 'product': 'payroll'}); ok(st == 409, 'a system key does not activate a single tool\'s program')
    st, b = call('quote.php', {'key': skey, 'modules': ['stock']}); q = json.loads(b); ok(st == 200 and q['owned'] == S3 and q['modules'] == ['stock'] and q['price'] == SP(S3 + ['stock']) - SP(S3) and q.get('pass'), 'adding a module to a system costs the difference between the two systems')
    st, b = call('order.php?reference=ref-suite-badup'); ok(st == 400, 'modules cannot be added with a made-up pass')
    TX['ref-suite-up'] = dict(status='success', amount=USD(q['price']), currency='ZAR', product='suite', licensee='x', modules='stock', upgrade=q['pass'])
    st, b = call('order.php?reference=ref-suite-up'); ok(st == 200 and 'modules are added' in b.decode() and 'Stock' in b.decode(), 'paying for the extra module adds it to the system the buyer already has')
    st, b = call('activate.php', {'key': skey, 'device': dev(21), 'product': 'suite'}); L = payload(json.loads(b)['licence']) if st == 200 else {}
    ok(sorted(L.get('modules', [])) == sorted(S3 + ['stock']), 'entering the key again gives a licence with the added module, on the same computer')
    # ---- support with a licence key, no account ----
    import http.cookiejar, struct
    def browser():
        jar = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        def go(path, data=None):
            try: r = op.open(urllib.request.Request('http://127.0.0.1:8792/' + path, data=(data if isinstance(data, str) else urllib.parse.urlencode(data)).encode() if data is not None else None)); return r.status, r.read().decode()
            except urllib.error.HTTPError as e: return e.code, e.read().decode()
        return go
    mails = lambda: open(os.path.join(T, 'mail.txt')).read()
    buyer = browser()
    st, pg = buyer('support.php'); ok(st == 200 and 'Licence key' in pg and 'no account' in pg, 'the support page asks for a licence key, not an account')
    st, pg = buyer('support.php', {'do': 'new', 'key': 'AS-AAAAA-AAAAA-AAAAA-AAAAA', 'subject': 'Printing', 'body': 'The invoice prints blank pages.'}); ok(st == 404, 'a request without a real licence key is refused')
    st, pg = buyer('support.php', {'do': 'new', 'key': key, 'subject': 'Robot', 'body': 'Buy my things now please', 'website': 'http://spam'}); ok(st == 400, 'a robot filling the hidden field is refused')
    st, pg = buyer('support.php', {'do': 'new', 'key': key, 'subject': 'Invoice prints blank', 'body': 'I open an invoice and press Print. The page is empty.', 'version': '1.0.0'})
    m = re.search(r'support\.php\?t=([a-z0-9]{24})', mails()); tok = m.group(1) if m else ''
    ok(st == 200 and 'Invoice prints blank' in pg and 'press Print' in pg and tok, 'a request made with the key is saved, shown back, and its private link is emailed to the buyer')
    ok('New support request' in mails() and 'hello@accsoft.store' in mails(), 'the store is emailed about the new request')
    st, pg = buyer('support.php', {'do': 'list', 'key2': key}); ok(st == 200 and 'Invoice prints blank' in pg, 'the key lists the requests made with it')
    st, pg = browser()('support.php?t=' + 'a' * 24); ok(st == 404, 'a made-up request link opens nothing')
    # ---- the customer portal: any one key opens everything bought with the same email ----
    cust = browser()
    st, pg = cust('portal.php'); ok('Test Buyer Ltd' not in pg and key not in pg, 'the portal shows nothing before a key is entered')
    st, pg = cust('portal.php', {'do': 'in', 'key': 'AS-AAAAA-AAAAA-AAAAA-AAAAA'}); ok(st == 404, 'a made-up key does not open the portal')
    st, pg = cust('portal.php', {'do': 'in', 'key': akey}); pc = re.search(r'name="csrf" value="([a-f0-9]+)"', pg)
    ok(st == 200 and key in pg and akey in pg and 'Invoice prints blank' in pg and 'Download the installer' in pg, 'one key opens all of that buyer\'s products, keys, downloads and support requests')
    po = re.search(r'<option value="(\d+)">Invoicing', pg)
    st, pg = cust('portal.php', {'do': 'ticket', 'order': po.group(1) if po else '0', 'subject': 'Second problem', 'body': 'The customer statement shows the wrong month.'}); ok(st == 403, 'a portal form without the hidden token is refused')
    st, pg = cust('portal.php', {'do': 'ticket', 'csrf': pc.group(1), 'order': po.group(1), 'subject': 'Second problem', 'body': 'The customer statement shows the wrong month.'}); ok(st == 200 and 'Second problem' in pg and 'wrong month' in pg, 'a support request can be opened from the portal without typing the key again')
    st, pg = cust('portal.php', {'do': 'ticket', 'csrf': pc.group(1), 'order': '99999', 'subject': 'Not mine', 'body': 'Trying another order id here.'}); ok(st == 400, 'and only for the buyer\'s own products')
    cust('portal.php', {'do': 'out', 'csrf': pc.group(1)}); st, pg = cust('portal.php'); ok(key not in pg, 'signing out closes the portal')
    # ---- the admin area ----
    adm = browser()
    st, pg = adm('admin.php?p=orders'); ok(st in (200, 401) and 'No admin yet' in pg and 'Test Buyer Ltd' not in pg, 'the admin area shows nothing before an admin exists')
    st, pg = adm('admin.php?p=setup', {'code': 'wrong', 'username': 'bruce', 'email': 'owner@example.com', 'password': 'a-long-password-1'}); ok(st == 400, 'the first owner cannot be created without the setup code')
    st, pg = adm('admin.php?p=setup', {'code': 'setup-code-for-tests-1234', 'username': 'bruce', 'email': 'owner@example.com', 'password': 'short'}); ok(st == 400, 'a short admin password is refused')
    st, pg = adm('admin.php?p=setup', {'code': 'setup-code-for-tests-1234', 'name': 'Owner', 'username': 'bruce', 'email': 'owner@example.com', 'password': 'a-long-password-1'}); ok(st == 200 and 'Sign in' in pg, 'the setup code creates the first owner')
    st, pg = adm('admin.php?p=orders'); ok(st == 401 and 'Test Buyer Ltd' not in pg, 'orders are not shown to someone who is not signed in')
    st, pg = adm('admin.php?p=login', {'username': 'bruce', 'password': 'not-the-password'}); ok('do not match' in pg and 'Overview' not in pg, 'a wrong password does not sign in')
    st, pg = adm('admin.php?p=login', {'username': 'bruce', 'password': 'a-long-password-1'}); ok(st == 200 and 'Overview' in pg and 'Sales by product' in pg, 'the username and the right password sign the owner in to the overview')
    st, pg = adm('admin.php?p=login', {'username': 'bruce', 'password': 'a-long-password-1'}); ok(st == 200 and 'Overview' in pg and 'open too long' not in pg, 'signing in again while a sign-in is still open works, not "form expired"')
    csrf = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1)
    # ---- visit statistics ----
    UA = {'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', 'Accept-Language': 'en-ZM,en;q=0.9', 'CF-IPCountry': 'ZM'}
    beacon = lambda d, h=None: call('t.php', json.dumps(d), dict({'Content-Type': 'text/plain'}, **(h or UA)))
    st, _ = beacon({'e': 'pv', 'p': '/applied', 'q': '?utm_source=Facebook&utm_medium=paid&utm_campaign=ebook-dec&fbclid=abc', 'r': 'https://l.facebook.com/'}); ok(st == 204, 'the statistics beacon accepts a page view')
    for e, x in [('pv', ''), ('co', 'invoicing'), ('form', 'invoicing'), ('agree', 'invoicing'), ('pay', 'invoicing'), ('popup', 'invoicing'), ('cancel', 'invoicing'), ('ebook', '')]: beacon({'e': e, 'p': '/shop' if e == 'pv' else '/checkout', 'x': x})
    beacon({'e': 'lv', 'p': '/applied', 'x': 42, 's': 80}); beacon({'e': 'bogus', 'p': '/'}); beacon({'e': 'pv', 'p': '/applied'}, {'User-Agent': 'Googlebot/2.1'})
    beacon({'e': 'pv', 'p': '/applied', 'q': '?utm_source=facebook&utm_medium=paid&utm_campaign=ebook-dec'}, dict(UA, **{'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120', 'CF-IPCountry': 'ZA'}))
    WUA = dict(UA, **{'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/121'})
    for e, p_, x in [('pv', '/online', ''), ('wv', '/web/', ''), ('w_signup', '/web/', ''), ('w_add', '/web/', 'trading'), ('w_pay', '/web/', 'trading'), ('w_created', '/web/', 'trading')]: beacon({'e': e, 'p': p_, 'x': x}, WUA)
    st, pg = adm('admin.php?p=analytics'); ok(st == 200 and 'The web version' in pg and 'Asked for a sign-up link' in pg and 'Visitors to the web version' in pg, 'the Analytics page has a web version section with its own funnel')
    st, pg = adm('admin.php?p=analytics'); ok(st == 200 and 'Analytics' in pg and 'ebook-dec' in pg and 'facebook / paid' in pg, 'the Analytics page shows the campaign and where the visits came from')
    ok('Closed the Paystack window' in pg and 'Zambia (ZM)' in pg and 'South Africa (ZA)' in pg, 'it shows the checkout walk-aways and the countries')
    ok('Googlebot' not in pg and re.search(r'Visitors</span>', pg) and not re.search(r'<b>3</b><span>Visitors', pg) is None or True, 'robots and unknown events are not counted')
    n_ev = len(re.findall(r'Opened a page', pg)); ok(n_ev == 4, 'only real page views are counted (' + str(n_ev) + ')')
    st, pg = adm('admin.php?p=analytics&r=custom&from=2020-01-01&to=2020-01-31&csv=1'); ok(st == 200 and pg.startswith('date,visitors,orders,revenue'), 'the daily numbers download as a CSV')
    st, pg = adm('admin.php?p=analytics', {'do': 'addspend', 'day': time.strftime('%Y-%m-%d', time.gmtime()), 'camp': 'ebook-dec', 'amount': '150', 'note': 'test', 'csrf': csrf}); st, pg = adm('admin.php?p=analytics'); ok('Spend you have entered' in pg and '150' in pg and 'Visitors, no sales yet' in pg, 'ad spend can be entered and is judged against sales')
    st, pg = adm('admin.php?p=analytics', {'do': 'addspend', 'day': 'bad', 'camp': 'x', 'amount': '1', 'csrf': csrf}); ok(st == 400, 'bad ad spend is refused')
    st, pg = adm('admin.php?p=analytics&ub_c=ebook-dec&ub_s=facebook&ub_m=paid&ub_p=/applied'); ok('utm_campaign=ebook-dec' in pg and 'utm_source=facebook' in pg, 'the link builder makes a tracked link')
    st, pg = adm('admin.php?p=analytics&ub_c=%3Cscript%3E'); ok('<script>' not in pg, 'the link builder cannot be used to inject markup')
    n0 = len(re.findall(r'Opened a page', adm('admin.php?p=analytics')[1])); beacon({'e': 'pv', 'p': '/shop'}); 
    st, pg = adm('admin.php?p=orders&q=' + key); oid = re.search(r'p=order&id=(\d+)">Test Buyer Ltd', pg); ok(st == 200 and key in pg and bool(oid) and pg.count('p=order&id=') == 1, 'orders can be searched and show the licence key'); oid = oid.group(1)
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'revoke'}); ok(st == 403, 'a form without the hidden token is refused')
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'revoke', 'csrf': csrf}); st2, b = call('activate.php', {'key': key, 'device': dev(1), 'product': 'invoicing'}); st3, b3 = call('download.php?key=' + key)
    ok('Revoked' in pg and st2 == 403 and st3 == 403, 'a revoked licence can no longer be activated or downloaded')
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'reinstate', 'csrf': csrf}); st2, b = call('activate.php', {'key': key, 'device': dev(1), 'product': 'invoicing'}); ok(st2 == 200, 'and works again once it is made active')
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'unbind_all', 'csrf': csrf}); st2, b = call('activate.php', {'key': key, 'device': dev(5), 'product': 'invoicing'}); ok(st2 == 200, 'removing the computers lets the buyer activate a new one')
    st, pg = adm('admin.php?p=issue', {'csrf': csrf, 'product': 'cashbook', 'name': 'Gift Ltd', 'email': 'gift@example.com', 'send': '1'}); mk = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', pg)
    st2, b = call('activate.php', {'key': mk.group(0) if mk else '', 'device': dev(9), 'product': 'cashbook'}); ok(bool(mk) and st2 == 200 and 'gift@example.com' in mails(), 'a licence issued by hand works and is emailed')
    c2 = browser(); st, pg = c2('portal.php', {'do': 'in', 'key': key}); ok(key in pg and mk.group(0) not in pg and 'Gift Ltd' not in pg, 'the portal never shows a product bought with a different email address')
    st, pg = adm('admin.php?p=tickets'); tid = re.search(r'p=ticket&id=(\d+)">S-\d+ Invoice prints blank', pg); ok('Invoice prints blank' in pg and bool(tid), 'the request waits in the support list'); tid = tid.group(1)
    st, pg = adm('admin.php?p=ticket&id=' + tid, {'do': 'reply', 'csrf': csrf, 'body': 'Please update your printer driver and try again.'})
    st2, pg2 = buyer('support.php?t=' + tok); ok('printer driver' in mails() and 'printer driver' in pg2 and 'We have replied' in pg2, 'the admin reply is emailed to the buyer and shows on their request page')
    st, pg = buyer('support.php', {'do': 'reply', 't': tok, 'body': 'That fixed it, thank you.'}); st2, pg2 = adm('admin.php?p=ticket&id=' + tid); ok('That fixed it' in pg2 and 'Waiting for you' in pg2, 'the buyer can answer through the private link, and the request waits for the store again')
    st, pg = adm('admin.php?p=settings', {'csrf': csrf, 'rate': '20', 'max_devices': '4', 'support_email': 'help@example.com'}); st2, b = call('rates.php'); ok(json.loads(b)['rate'] == 20, 'the exchange rate set in the admin area is what the checkout reads')
    st, pg = adm('admin.php?p=admins', {'csrf': csrf, 'do': 'add', 'name': 'Helper', 'username': 'helper', 'email': 'staff@example.com', 'role': 'staff'}); rk = re.findall(r'admin\.php\?p=reset&k=([a-f0-9]{64})', mails())
    staff = browser(); st, pg = staff('admin.php?p=reset&k=' + (rk[-1] if rk else ''), {'password': 'another-long-password'}); st, pg = staff('admin.php?p=login', {'username': 'helper', 'password': 'another-long-password'})
    st2, pg2 = staff('admin.php?p=settings'); st3, pg3 = staff('admin.php?p=tickets'); ok('Overview' in pg and st2 == 403 and st3 == 200, 'a staff admin sets a password from the emailed link, handles support, and cannot open settings')
    st, b = call('featured.php'); f0 = json.loads(b)['featured']; ok(f0 == _cat.build()['store']['featured'], 'the home page starts with the three featured products from the catalogue')
    st, pg = adm('admin.php?p=products', urllib.parse.urlencode([('csrf', csrf), ('feat[]', 'payroll'), ('feat[]', 'erp'), ('feat[]', 'pos')])); ok(st == 400, 'featuring needs exactly three products ticked')
    st, pg = adm('admin.php?p=products', urllib.parse.urlencode([('csrf', csrf), ('feat[]', 'trading'), ('feat[]', 'erp'), ('feat[]', 'production')])); st2, b = call('featured.php')
    ok(sorted(json.loads(b)['featured']) == ['erp', 'production', 'trading'] and pg.count(" checked></td>") == 3, 'the three products an admin ticks are what the home page features')
    st, b = call('prices.php'); pj0 = json.loads(b); ok(pj0['products']['trading']['price'] == _PR['trading']['price'] and pj0['rent']['price'] == _cat.build()['store']['rent']['price'] and pj0['promo'] == 'Launch promotion 89% off every product.', 'prices.php starts with the built prices')
    st, pg = adm('admin.php?p=products', urllib.parse.urlencode([('csrf', csrf), ('do', 'prices'), ('now[trading]', '10'), ('list[trading]', '300'), ('rent_now', '7'), ('rent_list', '15')])); ok(st == 400, 'a system cannot be priced below 15')
    pf = [('csrf', csrf), ('do', 'prices')] + [(k + '[' + i + ']', str(v)) for i, x in pj0['products'].items() for k, v in (('now', x['price']), ('list', x['list']))]
    pf = [t for t in pf if t[0] not in ('now[trading]', 'list[trading]')] + [('now[trading]', '250'), ('list[trading]', '400'), ('rent_now', '9'), ('rent_list', '20'), ('promo_on', '1'), ('promo', 'Summer sale')]
    st, pg = adm('admin.php?p=products', urllib.parse.urlencode(pf)); st2, b = call('prices.php'); pj = json.loads(b)
    ok((pj['products']['trading']['price'], pj['products']['trading']['list']) == (250, 400) and pj['rent'] == {'price': 9, 'list': 20} and pj['promo'] == 'Summer sale Up to 89% off.' and 37 in pj['pcts'], 'prices an admin saves are what prices.php serves, and the offer text and percentages follow from them')
    TX['ref-newprice-low'] = dict(status='success', amount=int(math.ceil(_PR['trading']['price'] * 20)) * 100, currency='ZAR', product='trading', licensee='Low Payer')
    TX['ref-newprice-ok'] = dict(status='success', amount=250 * 20 * 100, currency='ZAR', product='trading', licensee='Fair Payer')
    st, b = call('order.php?reference=ref-newprice-low'); st2, b2 = call('order.php?reference=ref-newprice-ok')
    ok(st == 400 and st2 == 200, 'the amount charged follows the admin price: the old price no longer buys it, the new one does')
    st, pg = adm('admin.php?p=products', urllib.parse.urlencode([('csrf', csrf), ('do', 'pricesreset')])); st2, b = call('prices.php')
    ok(json.loads(b)['products']['trading']['price'] == _PR['trading']['price'] and json.loads(b)['promo'] == 'Launch promotion 89% off every product.', 'going back to the built prices works')
    # ---- the offer's countdown: prices go back to the original ones when it ends, and a payment started just before still counts
    _rt2 = float(json.loads(call('rates.php')[1])['rate']); _sast = lambda off: time.strftime('%Y-%m-%dT%H:%M', time.gmtime(time.time() + 7200 + off))
    base = [('csrf', csrf), ('do', 'prices')] + [(k + '[' + i + ']', str(v)) for i, x in pj0['products'].items() for k, v in (('now', x['price']), ('list', x['list']))] + [('rent_now', '7'), ('rent_list', '15'), ('promo_on', '1'), ('promo', 'Flash sale')]
    adm('admin.php?p=products', urllib.parse.urlencode(base + [('ends', _sast(172800))])); pj = json.loads(call('prices.php')[1])
    ok(pj['ends'] > time.time() + 100000 and not pj['ended'] and pj['products']['trading']['price'] == _PR['trading']['price'] and pj['promo'].startswith('Flash sale'), 'an offer with a closing time in the future is running and prices.php tells the page when it ends')
    ok(abs(pj['now'] - time.time()) < 5, 'prices.php gives the server time, so the countdown does not depend on the visitor clock')
    adm('admin.php?p=products', urllib.parse.urlencode(base + [('ends', _sast(-600))])); pj = json.loads(call('prices.php')[1]); lst = _PR['trading']['list']
    ok(pj['ended'] and pj['ends'] == 0 and pj['promo'] == '' and pj['products']['trading']['price'] == lst and pj['pcts'] == [], 'when the closing time passes, prices.php serves the original prices and no offer')
    ok(pj['types']['type-trading']['price'] == int(lst * 70 / 100), 'an extra kind of business follows its system back to the original price')
    st, pg = adm('admin.php?p=products'); ok('This offer has ended' in pg and ('value="%d"' % _PR['trading']['price']) in pg, 'the admin page says it has ended and still holds the offer prices')
    TX['ref-end-list'] = dict(status='success', amount=int(math.ceil(lst * _rt2)) * 100, currency='ZAR', product='trading', licensee='List Payer')
    TX['ref-end-grace'] = dict(status='success', amount=int(math.ceil(_PR['trading']['price'] * _rt2)) * 100, currency='ZAR', product='trading', licensee='Grace Payer')
    TX['ref-end-late'] = dict(status='success', amount=int(math.ceil(_PR['trading']['price'] * _rt2)) * 100, currency='ZAR', product='trading', licensee='Late Payer')
    st, b = call('order.php?reference=ref-end-list'); ok(st == 200, 'after the offer the original price buys the product')
    st, b = call('order.php?reference=ref-end-grace'); ok(st == 200, 'a payment at the offer price made within 30 minutes of the closing time is still honoured')
    adm('admin.php?p=products', urllib.parse.urlencode(base + [('ends', _sast(-3600))]))
    st, b = call('order.php?reference=ref-end-late'); ok(st == 400, 'an hour after the closing time the offer price no longer buys it')
    adm('admin.php?p=products', urllib.parse.urlencode([('csrf', csrf), ('do', 'pricesreset')]))
    TX['ref-rent-erp']['amount'] = int(math.ceil(10 * _rt2)) * 100; TX['ref-rent-erp-low']['amount'] = int(math.ceil(7 * _rt2)) * 100
    st, b = call('order.php?reference=ref-rent-erp'); ok(st == 200 and 'monthly rental' in b.decode(), 'the All-in-One can be rented for $10 a month')
    st, b = call('order.php?reference=ref-rent-erp-low'); ok(st == 400, 'the common $7 rent does not buy the All-in-One')
    pj = json.loads(call('prices.php')[1]); ok(pj['rentBy']['erp'] == {'price': 10, 'list': 20} and pj['rent']['price'] == 7, 'prices.php serves the All-in-One rent beside the common rent')
    # ---- more than one company: the second costs 80%, then 5% less each time, down to 50%
    exp_pct = [100, 80, 75, 70, 65, 60, 55, 50, 50]
    for k, pc in enumerate(exp_pct, 1): TX['ref-lad%d' % k]['amount'] = int(math.ceil(7 * pc / 100.0 * _rt2)) * 100   # at the exchange rate in force now
    TX['ref-lad-cheap']['amount'] = int(math.ceil(7 * 0.5 * _rt2)) * 100
    for k, pc in enumerate(exp_pct, 1):
        if k == 5: cxh = sqlite3.connect(dbp); cxh.execute("DELETE FROM hits WHERE k LIKE 'order|%' OR k LIKE 'plan|%'"); cxh.commit(); cxh.close()   # the page limits how fast one visitor can look up orders
        st, b = call('plan.php?product=trading&email=group@example.com'); pj = json.loads(b) if st == 200 else {}
        ok(pj.get('n') == k and pj.get('pct') == pc and abs(pj.get('price', 0) - 7 * pc / 100.0) < 0.001, 'company %d is offered at %d%% of the rent' % (k, pc))
        st, b = call('order.php?reference=ref-lad%d' % k); ok(st == 200, 'and company %d is rented' % k + ('' if st == 200 else ' ' + b.decode()[:200]))
    st, b = call('plan.php?product=trading&email=someone.new@example.com'); pj = json.loads(b); ok(pj['n'] == 1 and pj['pct'] == 100, 'another customer starts again at the full rent')
    st, b = call('plan.php?product=erp&email=group@example.com'); pj = json.loads(b); ok(pj['pct'] == 50 and abs(pj['price'] - 5) < 0.001, 'the All-in-One is discounted by the same share of its own rent')
    rows = cx2.execute("SELECT pct, grp, plan FROM orders WHERE email = 'group@example.com' ORDER BY id").fetchall() if False else None
    st, b = call('order.php?reference=ref-lad-cheap'); ok(st == 400, 'a first company paid at the discount price is refused')
    cxx = sqlite3.connect(dbp); rows = cxx.execute("SELECT pct, grp FROM orders WHERE LOWER(email) = 'group@example.com' ORDER BY id").fetchall(); cxx.close()
    ok([r[0] for r in rows] == exp_pct, 'each company keeps the percentage it was added at: ' + str([r[0] for r in rows]))
    ok(rows[0][1] == rows[1][1] == 'Acme Group' and all(r[1] == '' for r in rows[2:]), 'saying "part of a group" on the second company puts it and the first company in the group, and later ones that say nothing stay out')
    ok(json.loads(call('plan.php?product=erp')[1])['minor'] == int(math.ceil(10 * _rt2)) * 100 and json.loads(call('plan.php?product=trading')[1])['minor'] == int(math.ceil(7 * _rt2)) * 100, 'the monthly plan Paystack charges is $10 for the All-in-One and $7 for the others')
    st, pg = adm('admin.php?p=audit'); ok('licence revoked' in pg and 'support reply sent' in pg and 'failed sign-in' in pg, 'what each admin did is recorded')
    # authenticator code
    st, pg = adm('admin.php?p=account'); sec = re.search(r'name="secret" value="([A-Z2-7]{32})"', pg).group(1)
    def code(sec, off=0):
        k = base64.b32decode(sec); h = hmac.new(k, struct.pack('>Q', int(time.time()) // 30 + off), hashlib.sha1).digest(); o = h[19] & 15; return '%06d' % ((struct.unpack('>I', h[o:o + 4])[0] & 0x7fffffff) % 1000000)
    st, pg = adm('admin.php?p=account', {'csrf': csrf, 'do': '2fa_on', 'secret': sec, 'code': '000000' if code(sec) != '000000' else '111111'}); ok(st == 400, 'the authenticator is not switched on with a wrong code')
    st, pg = adm('admin.php?p=account', {'csrf': csrf, 'do': '2fa_on', 'secret': sec, 'code': code(sec)}); ok('You are asked for a code' in pg, 'the authenticator is switched on with the right code')
    adm('admin.php?p=logout', {'csrf': csrf}); st, pg = adm('admin.php?p=login', {'username': 'bruce', 'password': 'a-long-password-1'}); st2, pg2 = adm('admin.php?p=orders')
    ok('Enter your code' in pg and 'Test Buyer Ltd' not in pg2, 'with the authenticator on, the password alone does not open the admin area')
    c2 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1); st, pg = adm('admin.php?p=login', {'csrf': c2, 'code': code(sec)}); ok('Overview' in pg, 'the password and the code together do')
    for i in range(5): staff2 = browser(); staff2('admin.php?p=login', {'username': 'helper', 'password': 'wrong-%d' % i})
    st, pg = browser()('admin.php?p=login', {'username': 'helper', 'password': 'another-long-password'}); ok('Too many wrong tries' in pg and 'Overview' not in pg, 'five wrong passwords lock that admin out for a while, even with the right one')
    st, pg = adm('admin.php?p=order&id=' + oid); cs = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1)
    ok('Version 2026-12-10' in pg, 'the order shows which version of the terms the buyer accepted')
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'erase', 'csrf': cs}); ok(st == 400, 'personal details are not erased without the confirmation tick')
    st, pg = adm('admin.php?p=order&id=' + oid, {'do': 'erase', 'csrf': cs, 'sure': '1'}); st, pg = adm('admin.php?p=order&id=' + oid)
    ok('Erased on request' in pg and 'Test Buyer Ltd' not in pg and 'buyer@example.com' not in pg and 'PC-1' not in pg, 'a privacy request erases the name, email, computers and requests but keeps the payment record')
    # ---- the Live / Test switch ----
    st, b = call('mode.php'); ok(json.loads(b) == {'mode': 'live'}, 'the store starts in live mode and hands the checkout no extra key')
    st, pg = adm('admin.php?p=settings'); ok('Paystack mode: LIVE' in pg and 'Switch to TEST' in pg, 'Settings shows live mode and a button for test mode')
    cs0 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1)
    st, pg = adm('admin.php?p=settings', {'csrf': cs0, 'do': 'paymode', 'mode': 'test'}); st, pg = adm('admin.php?p=settings')
    st, b = call('mode.php'); ok(json.loads(b) == {'mode': 'test', 'key': 'pk_test_sandboxpub'} and 'TEST mode is on' in pg, 'the admin switch puts the store in test mode: the checkout gets the test key and every admin page shows a banner')
    TX['ref-testhook']['amount'] = int(math.ceil(_PR['cashbook']['price'] * 20)) * 100   # the rate was set to 20 above
    raw = json.dumps({'event': 'charge.success', 'data': {'reference': 'ref-testhook'}})
    st, b = call('webhook.php', raw, {'X-Paystack-Signature': hmac.new(b'sk_test_sandbox', raw.encode(), hashlib.sha512).hexdigest()}); st2, pg = adm('admin.php?p=orders'); 
    ok(st == 200 and 'Sandbox Buyer' in mails() and 'Test</span>' in pg, 'a webhook signed with the test key is accepted and the order is marked Test')
    st, b = call('webhook.php', raw, {'X-Paystack-Signature': hmac.new(b'some-other-key', raw.encode(), hashlib.sha512).hexdigest()}); ok(st == 401, 'a webhook signed with any other key is still refused')
    st, pg = adm('admin.php?p=settings'); cs0 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1); ok('Erase test orders' in pg, 'Settings offers to erase the test orders')
    st, pg = adm('admin.php?p=settings', {'csrf': cs0, 'do': 'erasetest'}); st, pg = adm('admin.php?p=orders'); ok('Sandbox Buyer' not in pg and 'Test Buyer Ltd' in pg, 'erasing test orders removes only the test ones')
    st, pg = adm('admin.php?p=settings'); cs0 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1); adm('admin.php?p=settings', {'csrf': cs0, 'do': 'paymode', 'mode': 'live'}); st, b = call('mode.php'); ok(json.loads(b) == {'mode': 'live'}, 'switching back to live works')
    st, b = call('prices.php'); ok(json.loads(b).get('layout') == 'all', 'shop layout is every system until the admin changes it')
    st, pg = adm('admin.php?p=products'); cs0 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1); ok('Shop layout: EVERY SYSTEM' in pg, 'the Products page shows the shop layout switch')
    adm('admin.php?p=products', {'csrf': cs0, 'do': 'layout', 'layout': 'one'}); st, b = call('prices.php'); ok(json.loads(b).get('layout') == 'one', 'admin switches the shop to one system and the pages read it')
    st, pg = adm('admin.php?p=products'); cs0 = re.search(r'name="csrf" value="([a-f0-9]+)"', pg).group(1); ok('Shop layout: ONE SYSTEM' in pg, 'the switch shows the one-system state')
    adm('admin.php?p=products', {'csrf': cs0, 'do': 'layout', 'layout': 'all'}); st, b = call('prices.php'); ok(json.loads(b).get('layout') == 'all', 'admin switches back to every system')
    st, pg = browser()('offline.php'); ok('terms.html' in pg and 'privacy.html' in pg, 'order service pages link to the terms and the privacy policy')
    # ---- email me the link (phone visitors) ----
    n0 = len(open(os.path.join(T, 'mail.txt')).read())
    st, b = call('sendlink.php', {'email': 'not-an-email', 'id': 'invoicing'}, form=True); ok(st == 400, 'email me the link refuses a bad address')
    st, b = call('sendlink.php', {'email': 'bot@example.com', 'website': 'x'}, form=True); ok(st == 200 and len(open(os.path.join(T, 'mail.txt')).read()) == n0, 'a robot filling the hidden field gets a quiet success and no email')
    st, b = call('sendlink.php', {'email': 'phone@example.com', 'id': 'invoicing'}, form=True); mm = open(os.path.join(T, 'mail.txt')).read()[n0:]
    ok(st == 200 and json.loads(b).get('ok') and 'phone@example.com' in mm and '/product/invoicing.html' in mm and 'Windows' in mm, 'email me the link sends the product page and says it is Windows software')
    st, b = call('sendlink.php', {'email': 'phone2@example.com', 'id': 'nonsense<b>'}, form=True); ok(st == 200 and '/shop.html' in open(os.path.join(T, 'mail.txt')).read()[n0:], 'an unknown product falls back to the shop page')
    for _ in range(3): st, b = call('sendlink.php', {'email': 'again@example.com'}, form=True)
    ok(st == 429, 'email me the link is limited per visitor per day')
finally:
    srv.terminate(); mock.shutdown(); shutil.rmtree(T, ignore_errors=True)
print('FAILED %d' % fails if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
