"""Builds a tool's program files with a throwaway licence key, starts the order service with a stand-in for Paystack,
buys a licence and runs desktop_test.js against the real app.   python3 store/test/desktop_test.py [id] [shots-dir]
Needs Electron for Linux unpacked in desk/elin and xvfb-run."""
import os, sys, json, subprocess, tempfile, time, threading, re, shutil, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); API = os.path.join(ROOT, 'store', 'api'); sys.path.insert(0, os.path.join(ROOT, 'store'))
import catalog
pid = sys.argv[1] if len(sys.argv) > 1 else 'invoicing'; shots = sys.argv[2] if len(sys.argv) > 2 else ''
P = next(p for p in catalog.build()['products'] if p['id'] == pid); T = tempfile.mkdtemp()
if P.get('addonOf'): sys.exit(pid + ' is an add-on: test the tool it works inside')
SYS = bool(P.get('includes')); _by = {x['id']: x for x in catalog.build()['products']}
_has = ','.join(_by[i]['pages'][0] for i in P.get('includes', [])[:3]); _not = ','.join(_by[t]['pages'][0] for t in ('manufacturing', 'pos', 'practice', 'audit') if t not in P.get('includes', []))
ADDON = '' if (pid == 'suite' or SYS) else (P.get('addons') or [''])[0]; AD = next((p for p in catalog.build()['products'] if p['id'] == ADDON), None)
json.dump(catalog.build(), open(os.path.join(API, 'catalog.json'), 'w'))
class Mock(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        ref = self.path.rsplit('/', 1)[-1]
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
        prod = ADDON if ref.startswith('addon-') else pid
        self.wfile.write(json.dumps({'status': True, 'data': {'status': 'success', 'reference': ref, 'amount': 99999999, 'currency': 'ZAR', 'customer': {'email': 'buyer@example.com'}, 'metadata': dict({'product': prod, 'licensee': 'Test Buyer Ltd', 'basis': os.environ.get('BASIS', 'ifrs')}, **({'modules': os.environ.get('SUITE_MODULES', 'invoicing,cashbook,payroll')} if prod == 'suite' else {}))}}).encode())
mock = HTTPServer(('127.0.0.1', 8793), Mock); threading.Thread(target=mock.serve_forever, daemon=True).start()
sk = ''   # the service makes its own key; the build takes the public half it publishes
open(os.path.join(T, 'cfg.php'), 'w').write("<?php return ['site'=>'http://127.0.0.1:8794','api_url'=>'http://127.0.0.1:8794','email'=>'hello@accsoft.store','mail_from'=>'','paystack_secret_key'=>'x','paystack_api'=>'http://127.0.0.1:8793','charge_currency'=>'ZAR','rate'=>18.5,'licence_secret_key'=>'%s','max_devices'=>4,'db'=>'%s/o.sqlite','installers'=>'%s'];" % (sk, T, T))
srv = subprocess.Popen(['php', '-S', '127.0.0.1:8794', '-t', API], env=dict(os.environ, STORE_CONFIG=os.path.join(T, 'cfg.php')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
rc = 1
try:
    pk = urllib.request.urlopen('http://127.0.0.1:8794/pubkey.php').read().decode().strip()
    W = os.path.join(T, 'build'); subprocess.run([sys.executable, os.path.join(ROOT, 'store', 'build_desktop.py'), pid, W], check=True, env=dict(os.environ, LICENCE_PUBLIC_KEY=pk, STORE_API='http://127.0.0.1:8794'))
    page = urllib.request.urlopen('http://127.0.0.1:8794/order.php?reference=desktop-test-1').read().decode(); key = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', page).group(0)
    akey = ''
    if ADDON: akey = re.search(r'AS-[A-Z0-9]{5}(?:-[A-Z0-9]{5}){3}', urllib.request.urlopen('http://127.0.0.1:8794/order.php?reference=addon-test-1').read().decode()).group(0)
    home = os.path.join(T, 'home'); os.makedirs(home)
    rc = subprocess.run(['xvfb-run', '-a', 'node', os.path.join(ROOT, 'store', 'test', 'desktop_test.js'), os.path.join(W, 'app'), home, key, P['name']], env=dict(os.environ, AFS_STORE_API='http://127.0.0.1:8794', SHOTS=shots, TOOL_ID=pid, MENU_MIN='3' if (pid == 'suite' or SYS) else '8', SUITE_HAS=_has if SYS else 'inv,cashbook,payroll' if pid == 'suite' else '', SUITE_NOT=_not if SYS else 'wo,shopfloor,fa,pos' if pid == 'suite' else '', HAS_PRACTICE='1' if pid in ('practice', 'practices', 'erp', 'clinic') else '0', ADDON_KEY=akey, ADDON_NAME=(AD or {}).get('name', ''), ADDON_MENU='|'.join(g['label'] for g in (AD or {}).get('menu', [])), TOOL_MENU='' if (pid in ('erp', 'suite') or SYS) else '|'.join(['Home'] + [g['label'] for g in P['menu']] + ['Customise']), TAX_PAGE={'invoicing': 'inv.new', 'cashbook': 'bank.new', 'purchases': 'sinv.new', 'jobs': 'inv.new'}.get(pid, '')), timeout=420).returncode
finally:
    srv.terminate(); mock.shutdown(); shutil.rmtree(T, ignore_errors=True)
sys.exit(rc)
