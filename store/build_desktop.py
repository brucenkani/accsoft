"""Builds one tool as a Windows program and its installer.

  python3 store/build_desktop.py <id> <workdir> [--installer]

Writes <workdir>/app (the program's files; the tests run it from here with Electron) and, with --installer,
<workdir>/out/<Name>-Setup.exe plus update.json (unsigned until the update key signs it at release).
Needs Python with Pillow. --installer also needs Go, desk/dl/ew.zip (Electron 44.5.1 for Windows) and the Go modules
in /tmp/gtest (see HANDOVER.md section 9; .github/workflows/store.yml fetches them).

Build settings (environment):
  LICENCE_PUBLIC_KEY  public half of the key the order service signs licences with (store/api/tools/newkeys.php)
  UPDATE_PUBLIC_KEY   public half of the key that signs installers for the in-app update
  STORE_API           the order service, default https://accsoft.store/api"""
import os, sys, re, json, shutil, subprocess, hashlib, struct, io, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
import catalog, build_tools
CAT = catalog.build(); ST = CAT['store']
NAME_RE = re.compile(r"(?<![/A-Za-z.])BizManager(?!-Setup|\.apk|\.exe|\.ico|[A-Za-z])")
rd = lambda p: open(p, encoding='utf-8').read()
def wr(p, s): open(p, 'w', encoding='utf-8').write(s)

def icon_png(size, accent):
    """The store's mark (a ledger page with its red margin rule) on the product's colour."""
    from PIL import Image, ImageDraw
    S = size * 4; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([S * .04, S * .04, S * .96, S * .96], radius=S * .22, fill=accent)
    w = max(2, int(S * .055))
    for y in (.36, .5, .64): d.line([S * .28, S * y, S * .74, S * y], fill='#EEF4EF', width=w)
    d.line([S * .28, S * .24, S * .28, S * .76], fill='#EEF4EF', width=w)
    d.line([S * .40, S * .24, S * .40, S * .76], fill='#FF8A7E', width=w)
    b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, 'PNG'); return b.getvalue()

def icons(dst_ico, dst_png, accent):
    sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]; png = {s: icon_png(s, accent) for s in sizes}
    head = struct.pack('<HHH', 0, 1, len(sizes)); off = 6 + 16 * len(sizes); dirs = b''; body = b''
    for s in sizes:
        dirs += struct.pack('<BBBBHHII', 0 if s >= 256 else s, 0 if s >= 256 else s, 0, 0, 1, 32, len(png[s]), off); off += len(png[s]); body += png[s]
    open(dst_ico, 'wb').write(head + dirs + body); open(dst_png, 'wb').write(icon_png(512, accent))

def split_key(b64):
    """A public key as two byte lists that only give the key when combined, so it is not one string to find and replace."""
    import base64, secrets
    k = base64.b64decode(b64) if b64 else b''
    if len(k) != 32: return None, None
    a = [secrets.randbelow(256) for _ in range(32)]; return a, [k[i] ^ a[i] ^ ((i * 37 + 11) & 255) for i in range(32)]

def js_key(b64):
    a, b = split_key(b64)
    return "''" if a is None else "Buffer.from(%s.map((x, i) => x ^ %s[i] ^ ((i * 37 + 11) & 255))).toString('base64')" % (json.dumps(a), json.dumps(b))

def seal(A):
    """List every file of the program with its fingerprint; sign the list when the build has the sealing key."""
    files = {}
    for dp, _, fs in os.walk(A):
        for f in sorted(fs):
            rel = os.path.relpath(os.path.join(dp, f), A).replace(os.sep, '/')
            if rel != 'seal.json': files[rel] = hashlib.sha256(open(os.path.join(dp, f), 'rb').read()).hexdigest()
    files = dict(sorted(files.items())); out = {'files': files}
    sk = os.environ.get('SEAL_PRIVATE_KEY', '')
    if sk:   # an Ed25519 private key (PKCS8, base64); node signs so the build needs nothing extra
        body = json.dumps(files, separators=(',', ':'))
        out['sig'] = subprocess.run(['node', '-e', "const c=require('crypto');const k=c.createPrivateKey({key:Buffer.from(process.env.SEAL_PRIVATE_KEY,'base64'),format:'der',type:'pkcs8'});process.stdout.write(c.sign(null,Buffer.from(require('fs').readFileSync(0,'utf8')),k).toString('base64url'))"], input=body, capture_output=True, text=True, check=True).stdout
    wr(os.path.join(A, 'seal.json'), json.dumps(out, separators=(',', ':')))
    return len(files), bool(sk)

FUSE_SENTINEL = b'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'
def fuses(exe):
    """Switch off the ways of running other code through the program (as plain Node, through NODE_OPTIONS, with a debugger
    attached) and make it load only its own packed app. These are Electron's own switches, set in the exe."""
    b = bytearray(open(exe, 'rb').read()); i = b.find(FUSE_SENTINEL)
    if i < 0: raise SystemExit('fuses: the marker was not found in ' + exe)
    i += len(FUSE_SENTINEL); n = b[i + 1]; want = {0: b'0', 2: b'0', 3: b'0', 5: b'1'}   # RunAsNode, NODE_OPTIONS, --inspect, OnlyLoadAppFromAsar
    for k, v in want.items():
        if k < n and b[i + 2 + k] in (48, 49): b[i + 2 + k] = v[0]
    open(exe, 'wb').write(b); return bytes(b[i + 2:i + 2 + n]).decode('latin1')

def app(p, W):
    A = os.path.join(W, 'app')
    if os.path.exists(A): shutil.rmtree(A)
    shutil.copytree(os.path.join(ROOT, 'desk', 'app'), A)
    safe = p['appName']
    # the window and the company-server pages: the engine scoped to this product
    lk = os.environ.get('LICENCE_PUBLIC_KEY', ''); k1, k2 = split_key(lk)
    eng = build_tools.engine(p, k1=k1, k2=k2)   # the window carries its own copy of the key
    wr(os.path.join(A, 'renderer', 'app.js'), eng)
    wr(os.path.join(A, 'renderer', 'index.html'), rd(os.path.join(ROOT, 'books', 'templates', 'desk.html')).replace('{{CSS}}', rd(os.path.join(ROOT, 'books', 'styles.css'))).replace('<title>BizManager</title>', '<title>' + p['name'].replace('&', '&amp;') + '</title>'))
    web = os.path.join(A, 'server', 'web')
    wr(os.path.join(web, 'assets', 'app.js'), "window.AFS_ASSETS='assets/';window.AFS_API='/api/';window.AFS_SELFHOST=true;\n" + eng)
    wr(os.path.join(web, 'index.html'), rd(os.path.join(ROOT, 'books', 'templates', 'server.html')).replace('{{CSS}}', rd(os.path.join(ROOT, 'books', 'styles.css'))).replace('<title>BizManager</title>', '<title>' + p['name'].replace('&', '&amp;') + '</title>'))
    import guide_ai; gj = guide_ai.build()   # the Assistant's copy of the guide: in the window and in the company server's pages
    for gd in (os.path.join(A, 'renderer', 'lib'), os.path.join(web, 'assets')): os.makedirs(gd, exist_ok=True); wr(os.path.join(gd, 'guide-index.json'), gj)
    # the program itself: its own name (so it installs beside the other tools, with its own settings folder)
    for dp, _, fs in os.walk(A):
        if os.sep + 'renderer' in dp or os.sep + 'web' in dp: continue
        for f in fs:
            if not f.endswith('.js'): continue
            fp = os.path.join(dp, f); s = rd(fp)
            s = s.replace('BizManager-Setup.exe', p['setup']).replace('\\nBizManager', '\\n' + safe)
            s = NAME_RE.sub(safe, s).replace('hello@bizmanager.co.za', ST['email'])
            s = re.sub(r"(?<![@/.A-Za-z])bizmanager\.co\.za(?![/A-Za-z])", ST['domain'], s).replace('https://bizmanager.co.za', ST['url'])
            if f == 'main.js': s = s.replace("const TITLE = '" + safe + "';", 'const TITLE = ' + json.dumps(p['name']) + ';')
            wr(fp, s)
    pk = json.loads(rd(os.path.join(A, 'package.json')))
    pk.update(name='accsoft-' + p['id'], productName=safe, version=p['version'], description=p['tagline'], author=ST['name'])
    wr(os.path.join(A, 'package.json'), json.dumps(pk, indent=2))
    wr(os.path.join(A, 'edition.json'), json.dumps({'id': p['id'], 'name': p['name'], 'appName': safe, 'version': p['version'], 'addons': list(p.get('addons', [])) + ([t['id'] for t in CAT.get('types', []) if p['id'] in t['addonOf']] if p.get('includes') else []), 'system': bool(p.get('includes')),
        'store': {'name': ST['name'], 'url': ST['url'], 'domain': ST['domain'], 'api': os.environ.get('STORE_API', ST['url'] + '/api')},
        }, indent=1))
    # the keys are part of the code, not of a settings file that could be swapped
    L = os.path.join(A, 'licence.js'); s = rd(L)
    for a, b in (("(ED && ED.licenceKey)", "(ED && " + js_key(lk) + ")"), ("(ED && ED.updateKey)", "(ED && " + js_key(os.environ.get('UPDATE_PUBLIC_KEY', '')) + ")"), ("const __SEALKEY__ = '';", "const __SEALKEY__ = " + js_key(os.environ.get('SEAL_PUBLIC_KEY', '')) + ";")):
        assert a in s, a; s = s.replace(a, b)
    wr(L, s)
    if not os.environ.get('LICENCE_PUBLIC_KEY'): print('WARNING: LICENCE_PUBLIC_KEY is not set: this build cannot be activated with a store licence.')
    icons(os.path.join(W, 'icon.ico'), os.path.join(A, 'renderer', 'icon.png'), p['accent']); shutil.copy(os.path.join(W, 'icon.ico'), os.path.join(A, 'renderer', 'icon.ico'))
    for f in ('main.js', 'licence.js', 'auth.js', 'preload.js'): subprocess.run(['node', '--check', os.path.join(A, f)], check=True)
    left = [f for f in ('main.js', 'auth.js', 'licence.js') if re.search(r'BizManager(?!\.ico)', rd(os.path.join(A, f)))]
    if os.environ.get('AS_PACK'):   # the program's own code is packed too
        for f in ('main.js', 'licence.js', 'auth.js', 'preload.js'):
            subprocess.run(['node', os.path.join(ROOT, 'store', 'node_modules', '.bin', 'terser'), os.path.join(A, f), '-c', 'passes=2', '-m', '--ecma', '2020', '--format', 'ascii_only=true', '-o', os.path.join(A, f)], check=True)
            subprocess.run(['node', '--check', os.path.join(A, f)], check=True)
    n, signed = seal(A)
    print('app:', p['id'], p['version'], '| old name left in:', left or 'none', '| sealed', n, 'files', '(signed)' if signed else '(not signed: no SEAL_PRIVATE_KEY)')
    return A

def installer(p, W):
    D = os.path.join(ROOT, 'desk'); I = os.path.join(W, 'installer'); safe = p['appName']; ver = p['version']
    if os.path.exists(I): shutil.rmtree(I)
    shutil.copytree(os.path.join(D, 'installer'), I, ignore=shutil.ignore_patterns('payload.zip', '*.syso'))
    for dp, _, fs in os.walk(I):
        for f in fs:
            if f.endswith('.go'): fp = os.path.join(dp, f); wr(fp, NAME_RE.sub(safe, rd(fp)).replace('bizmanager.co.za', ST['domain']))
    c = rd(os.path.join(I, 'common', 'common.go'))
    c = re.sub(r'Version\s+= "[^"]+"', 'Version     = "%s"' % ver, c); c = re.sub(r'ExeName\s+= "[^"]+"', 'ExeName     = "%s"' % p['exe'], c)
    c = re.sub(r'Publisher\s+= "[^"]+"', 'Publisher   = "%s (%s)"' % (ST['name'], ST['domain']), c); c = re.sub(r'Description = "[^"]+"', 'Description = %s' % json.dumps(p['tagline']), c)
    wr(os.path.join(I, 'common', 'common.go'), c)
    env = dict(os.environ, GOFLAGS='-mod=mod', GOPROXY='off', GOSUMDB='off'); win = dict(env, GOOS='windows', GOARCH='amd64')
    run = lambda a, **k: subprocess.run(a, check=True, cwd=k.pop('cwd', I), **k)
    ico = os.path.join(W, 'icon.ico'); v4 = ver + '.0'
    run(['go', 'build', '-o', os.path.join(W, 'mksyso'), './tools/mksyso'], env=env)
    run([os.path.join(W, 'mksyso'), ico, 'setup/rsrc_windows_amd64.syso', safe + ' Setup', p['setup'], v4])
    run([os.path.join(W, 'mksyso'), ico, 'uninstall/rsrc_windows_amd64.syso', 'Uninstall ' + safe, 'Uninstall ' + safe + '.exe', v4])
    run(['go', 'build', '-trimpath', '-ldflags', '-H=windowsgui -s -w', '-o', os.path.join(W, 'uninstall.exe'), './uninstall'], env=win)
    P = os.path.join(W, 'payload')
    if os.path.exists(P): shutil.rmtree(P)
    os.makedirs(P); run(['unzip', '-q', os.path.join(D, 'dl', 'ew.zip')], cwd=P)
    os.remove(os.path.join(P, 'electron.exe')); os.remove(os.path.join(P, 'resources', 'default_app.asar'))
    for f in os.listdir(os.path.join(P, 'locales')):
        if f not in ('en-US.pak', 'en-GB.pak'): os.remove(os.path.join(P, 'locales', f))
    run([sys.executable, os.path.join(D, 'tools', 'asar.py'), os.path.join(W, 'app'), os.path.join(P, 'resources', 'app.asar')])
    X = os.path.join(W, 'wx'); os.makedirs(X, exist_ok=True); run(['unzip', '-q', '-o', os.path.join(D, 'dl', 'ew.zip'), 'electron.exe', '-d', X])
    brand = os.path.join(W, 'brand'); run(['go', 'build', '-o', brand, '.'], cwd=os.path.join(D, 'tools', 'brand'), env=env)
    run([brand, os.path.join(X, 'electron.exe'), ico, os.path.join(P, p['exe']), safe, safe, ST['name'], v4, p['exe']])
    print('fuses:', fuses(os.path.join(P, p['exe'])))
    shutil.copy(os.path.join(W, 'uninstall.exe'), os.path.join(P, 'Uninstall ' + safe + '.exe'))
    pz = os.path.join(I, 'setup', 'payload.zip'); run(['zip', '-q', '-r', '-9', pz, '.'], cwd=P)
    out = os.path.join(W, 'out'); os.makedirs(out, exist_ok=True); exe = os.path.join(out, p['setup'])
    run(['go', 'build', '-trimpath', '-ldflags', '-H=windowsgui -s -w', '-o', exe, './setup'], env=win)
    b = open(exe, 'rb').read()
    wr(os.path.join(out, 'update.json'), json.dumps({'version': ver, 'file': p['setup'], 'size': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'released': int(time.time()), 'notes': os.environ.get('AS_NOTES') or 'Improvements and fixes.'}, indent=1))
    print('installer:', exe, '%.1f MB' % (len(b) / 1e6))

if __name__ == '__main__':
    if len(sys.argv) < 3: print(__doc__); sys.exit(1)
    p = next(x for x in CAT['products'] if x['id'] == sys.argv[1])
    if p.get('addonOf'): sys.exit(p['name'] + ' is an add-on: it has no program of its own. Build ' + ', '.join(p['addonOf']) + '.')
    W = os.path.abspath(sys.argv[2]); os.makedirs(W, exist_ok=True)
    app(p, W)
    if '--installer' in sys.argv: installer(p, W)
