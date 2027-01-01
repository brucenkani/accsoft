"""Builds each available tool from the one engine.

  python3 store/build_tools.py web  <outdir>      live demos for the store:  <outdir>/demo/<id>/
  python3 store/build_tools.py app  <id> <appdir> the desktop window for one tool, written into a copy of desk/app

The engine is books/app.js; books/edition.js scopes it to one product; store/catalog.py says which pages each carries."""
import os, sys, json, shutil, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import catalog
CAT = catalog.build()
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

def money(n): return CAT['store']['symbol'] + format(int(n), ',')

def edition(p, **extra):
    e = {k: p[k] for k in ('id', 'name', 'tagline', 'pages', 'menu', 'reports', 'quick', 'also', 'accent', 'icon', 'price', 'ops', 'mode', 'version')}
    e['short'] = p['name'].split(',')[0] if len(p['name']) > 26 else p['name']
    e['common'] = CAT['common']; e['owners'] = CAT['owners']; e['priceText'] = money(p['price'])
    e['store'] = {k: CAT['store'][k] for k in ('name', 'url', 'domain')}
    e['addonDefs'] = [{k: a[k] for k in ('id', 'name', 'pages', 'menu', 'reports', 'also', 'quick')} for a in CAT['products'] if p['id'] in a.get('addonOf', []) and a['status'] == 'available']
    if p['id'] == 'suite' or p.get('includes'):   # the tools it holds are modules the licence switches on (a system: its own fixed list)
        e['suite'] = True
        mods = [a for a in CAT['products'] if a['status'] == 'available' and ((a['id'] in p['includes']) if p.get('includes') else (a['id'] not in ('erp', 'suite') and not a.get('includes')))]
        e['addonDefs'] = [{k: a[k] for k in ('id', 'name', 'pages', 'menu', 'reports', 'also', 'quick')} for a in mods]
        e['ops'] = sorted({o for a in mods for o in (a.get('ops') or [])}) or p['ops']
        if p.get('includes'): e['system'] = True
    if p.get('includes'):   # the kinds of business a licence opens companies for, and the others on offer as an extra licence
        e['typeOps'] = {t['typeOf']: t['ops'] for t in CAT.get('types', [])}; e['typeOps'].setdefault(p['id'], p.get('ops') or [])
        e['kinds'] = [{'id': t['typeOf'], 'name': t['name'].split(': ', 1)[1], 'ops': t['ops'], 'price': t['price'], 'key': t['id']} for t in CAT.get('types', [])]
        e['own'] = p['id'] if p['id'] != 'erp' else ''
    if p['id'] == 'clinic': e['sample'] = json.load(open(os.path.join(HERE, 'clinic_sample.json'), encoding='utf-8'))   # its demo company: a family clinic
    if p['id'] == 'trust': e['sample'] = json.load(open(os.path.join(HERE, 'trust_sample.json'), encoding='utf-8'))   # its demo company: a small law firm
    if p['id'] == 'hotel': e['sample'] = json.load(open(os.path.join(HERE, 'hotel_sample.json'), encoding='utf-8'))   # its demo company: a guest house
    if p['id'] == 'school': e['sample'] = json.load(open(os.path.join(HERE, 'school_sample.json'), encoding='utf-8'))   # its demo company: a small primary school and nursery
    if p['id'] == 'npo': e['sample'] = json.load(open(os.path.join(HERE, 'npo_sample.json'), encoding='utf-8'))   # its demo company: a community care organisation
    e.update(extra); return e

def pack(js):
    """Release builds (AS_PACK=1) ship the engine packed: no comments, short internal names (store/min.js, needs `npm install` in store/)."""
    if os.environ.get('AS_PACK') != '1': return js
    import tempfile, subprocess
    d = tempfile.mkdtemp(); i = os.path.join(d, 'in.js'); o = os.path.join(d, 'out.js'); open(i, 'w', encoding='utf-8').write(js)
    subprocess.run(['node', os.path.join(HERE, 'min.js'), i, o], check=True, stdout=subprocess.DEVNULL)
    out = open(o, encoding='utf-8').read(); shutil.rmtree(d, ignore_errors=True); return out

LIFO_HOOKS = [
 ("const stock={}, cost={}, stockFix=[]; const lastAvg={};",
  "const stock={}, cost={}, stockFix=[]; const lastAvg={}; const _lifo=(typeof window!=='undefined'&&typeof window.AFS_LIFO==='function')?window.AFS_LIFO(S,B):null;"),
 ("if(v===null){ v=r2(m.qty*avg);",
  "if(_lifo&&_lifo.first(m.item)) _lifo.open(m.item,s,avg); if(v===null){ v=_lifo&&m.qty<0?_lifo.issue(m.item,-m.qty,avg):r2(m.qty*avg);"),
 ("s.qty=q4(s.qty+m.qty); s.value=r2(s.value+v-fix);",
  "s.qty=q4(s.qty+m.qty); s.value=r2(s.value+v-fix); if(_lifo) _lifo.after(m.item,m,s,m.qty>1e-9?(v-fix)/m.qty:avg);"),
]


# The web version: the same engine, but a company's books are kept on the server instead of in the browser, and the
# company is chosen (or created) on the page before the engine starts (store/web/app). Each replacement must match once.
WEB_HOOKS = [
 ("async function bkBoot(){\nif(DESKTOP){",
  "async function bkBoot(){\nif(window.AFS_WEB){ const W=window.AFS_WEB; if(W.data){ S=bkNormalize(JSON.parse(W.data)); CO_ID=W.id; return; } S=sampleBooksState(); CO_ID=null; return; }\nif(DESKTOP){"),
 ("else if(IDB){ if(!CO_ID) return; await idbPut('companies'",
  "else if(window.AFS_WEB){ if(!CO_ID||!S||S.isSample) return; const okw=await window.AFS_WEB.save(companyText(),S.company&&S.company.name); if(ss) ss.textContent=okw?('Saved to your account · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})):('Not saved yet: '+window.AFS_WEB.err); }\nelse if(IDB){ if(!CO_ID) return; await idbPut('companies'"),
 ("async function coList(){\nif(DESKTOP)",
  "async function coList(){\nif(window.AFS_WEB) return [{key:CO_ID,name:S.company.name,current:true,updated:Date.now()}];\nif(DESKTOP)"),
 ("async function coOpen(key){\nawait saveNow();",
  "async function coOpen(key){\nif(window.AFS_WEB){ await saveNow(); window.AFS_WEB.home(); return; }\nawait saveNow();"),
 ("async function coCreate(state){\nawait saveNow();",
  "async function coCreate(state){\nif(window.AFS_WEB){ await webCreate(state); return; }\nawait saveNow();"),
 ("function licEditable(){\nif(DESKTOP)",
  "function licEditable(){\nif(window.AFS_WEB&&window.AFS_WEB.live===false&&S&&!S.isSample) return false;\nif(DESKTOP)"),
 ("if(!LIC||LIC.ok!==false||licEditable()) return '';",
  "if(window.AFS_WEB&&window.AFS_WEB.live===false&&S&&!S.isSample) return '<div class=\"lic-bar bad\" role=\"status\"><span><b>View only.</b> This rental has ended, so nothing more can be saved. Your records are all kept and can be downloaded from Companies. Rent the system again to carry on.</span></div>';\nif(!LIC||LIC.ok!==false||licEditable()) return '';"),
]

# layers every tool takes (they only act where the page they wrap exists): import from Excel/CSV, and recurring invoices.
# They load BEFORE books/edition.js so the edition's menu filter sees their menu entry.
LAYERS = ('imports', 'billimp', 'histimp', 'recurinv')
NEWLAYERS = ('automate', 'connect', 'crm', 'sidenav', 'assistant', 'home', 'mfgplus', 'tradeplus', 'trace', 'moreplus', 'rates')

def engine(p, **extra):
    app = rd('books/app.js')
    # Stock costing: the store's tools can cost stock last in, first out under US GAAP. The firm's engine file is not edited;
    # this copy of it gets three hooks where the stock ledger values a movement (books/edition.js supplies AFS_LIFO).
    # Each replacement must match exactly once, so a change to the engine's costing stops the build instead of passing unnoticed.
    for old, new in LIFO_HOOKS:
        assert app.count(old) == 1, 'stock costing in books/app.js has changed: update LIFO_HOOKS in store/build_tools.py (' + old[:50] + ')'
        app = app.replace(old, new)
    if extra.get('web'):
        for old, new in WEB_HOOKS:
            assert app.count(old) == 1, 'the engine has changed where the web version hooks in: update WEB_HOOKS in store/build_tools.py (' + old[:50] + ')'
            app = app.replace(old, new)
    # the product's own name and the store's address in place of the firm's (file names and the company-file type stay as they are)
    app = re.sub(r"(?<![/A-Za-z.])BizManager(?!-Setup|\.apk|\.exe|\.ico|[A-Za-z])", p['name'], app)
    app = app.replace("version:'" + re.search(r"version:'([0-9.]+)'", app).group(1) + "'", "version:'" + p.get('version', '1.0.0') + "'", 1)   # the tool's own version
    app = app.replace('BizManager-Setup.exe', p.get('setup', 'Setup.exe'))
    short = (p['name'].split(',')[0] if len(p['name']) > 26 else p['name']).replace('&', '&amp;')
    app = app.replace('Biz<b>Manager</b>', short)   # the name where the pages draw it as a wordmark
    for old, new in (("'UIF/NAPSA employee'", "'Social security employee'"), ("'UIF/NAPSA employer'", "'Social security employer'"), ("'NHIMA','SDL/levy'", "'Health fund','Levy'")): app = app.replace(old, new)   # Excel headings
    app = app.replace('hello@bizmanager.co.za', CAT['store']['email']).replace('Virtual Business Managers', CAT['store']['name'])
    app = re.sub(r"(?<![@/.A-Za-z])bizmanager\.co\.za(?![/A-Za-z])", CAT['store']['domain'], app)
    webjs = ("if(window.AFS_WEB&&window.AFS_WEB.basis) window.AFS_EDITION.basis=window.AFS_WEB.basis;\n" if extra.get('web') else '')
    return pack('window.AFS_EDITION=' + json.dumps(edition(p, **extra), ensure_ascii=False) + ';\n' + webjs + app + ''.join('\n' + rd('books/' + v + '.js') for v in LAYERS) + '\n' + rd('books/edition.js') + ''.join('\n' + rd('books/' + v + '.js') for v in ('clinic', 'trust', 'hotel', 'school') if p['id'] in (v, 'erp')) + ('\n' + rd('books/verticals.js') if p['id'] == 'erp' else '') + ''.join('\n' + rd('books/' + v + '.js') for v in NEWLAYERS) + ('\n' + rd('books/web.js') if extra.get('web') else ''))   # the All-in-One carries every specialist layer, switched on company by company

def web(out):
    css = rd('books/styles.css'); A = os.path.join(ROOT, 'site_static', 'assets')
    lib = os.path.join(out, 'demo', '_lib'); os.makedirs(lib, exist_ok=True)
    import guide_ai; open(os.path.join(lib, 'guide-index.json'), 'w', encoding='utf-8').write(guide_ai.build())   # the Assistant's copy of the guide
    for f in ('xlsx.full.min.js', 'chart.umd.js', 'jspdf.umd.min.js', 'html2canvas.min.js'): shutil.copy(os.path.join(A, f), lib)
    if os.path.isdir(os.path.join(A, 'fonts')): shutil.copytree(os.path.join(A, 'fonts'), os.path.join(lib, 'fonts'), dirs_exist_ok=True)
    fonts = re.search(r'<style>(@font-face.*?)</style>', rd('books/templates/desk.html'), re.S)
    fontcss = fonts.group(1).replace('url("fonts/', 'url("../_lib/fonts/') if fonts else ''
    done = []
    for p in CAT['products']:
        if p['status'] != 'available' or not p.get('demo', True) or p['id'] == 'suite' or p['id'] not in CAT['sold']: continue
        d = os.path.join(out, 'demo', p['id']); os.makedirs(d, exist_ok=True)
        if p.get('addonOf'):   # an add-on is shown inside the first tool it works with
            host = next(x for x in CAT['products'] if x['id'] == p['addonOf'][0])
            js = 'window.AFS_PREVIEW=true;window.AFS_ASSETS="../_lib/";\n' + engine(host, demo=True, addonsOn=[p['id']], demoName=host['name'] + ' with ' + p['name'], price=p['price'], priceText=money(p['price']), back='../../product/' + p['id'] + '.html', buy='../../product/' + p['id'] + '.html#buy')
        else:
            js = 'window.AFS_PREVIEW=true;window.AFS_ASSETS="../_lib/";\n' + engine(p, demo=True, **({'addonsOn': p['includes']} if p.get('includes') else {}), back='../../product/' + p['id'] + '.html', buy='../../product/' + p['id'] + '.html#buy')
        open(os.path.join(d, 'app.js'), 'w', encoding='utf-8').write(js)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>' + p['name'] + ' · live demo</title><style>' + fontcss + '</style><style id="app-css">' + css + '</style></head><body><div id="root"></div>\n'
            '<script src="../_lib/xlsx.full.min.js"></script><script src="../_lib/chart.umd.js"></script><script src="app.js"></script></body></html>\n')
        done.append(p['id'])
    print('demos:', ', '.join(done))


def webapp(out):
    """The web version: the sign-in page, the All-in-One engine with server storage, and the small files it needs, in <out>/web/."""
    css = rd('books/styles.css'); A = os.path.join(ROOT, 'site_static', 'assets'); d = os.path.join(out, 'web'); lib = os.path.join(d, '_lib'); os.makedirs(lib, exist_ok=True)
    import guide_ai; open(os.path.join(lib, 'guide-index.json'), 'w', encoding='utf-8').write(guide_ai.build())
    for f in ('xlsx.full.min.js', 'chart.umd.js', 'jspdf.umd.min.js', 'html2canvas.min.js'): shutil.copy(os.path.join(A, f), lib)
    if os.path.isdir(os.path.join(A, 'fonts')): shutil.copytree(os.path.join(A, 'fonts'), os.path.join(lib, 'fonts'), dirs_exist_ok=True)
    shutil.copytree(os.path.join(HERE, 'web', 'fonts'), os.path.join(d, 'fonts'), dirs_exist_ok=True); shutil.copy(os.path.join(HERE, 'web', 'logo.png'), d)
    fonts = re.search(r'<style>(@font-face.*?)</style>', rd('books/templates/desk.html'), re.S)
    open(os.path.join(d, 'engine.css'), 'w', encoding='utf-8').write((fonts.group(1).replace('url("fonts/', 'url("_lib/fonts/') if fonts else '') + '\n' + css)
    os.makedirs(os.path.join(d, 'e'), exist_ok=True); size = 0
    for p in CAT['products']:   # one engine per system, so a company opens with the menus of the system rented (the All-in-One has them all)
        if p['id'] not in CAT['sold'] or p['id'] == 'suite' or p.get('addonOf'): continue
        if p.get('includes') and 'group' not in p['includes']: p = dict(p, includes=list(p['includes']) + ['group'])   # companies in a group need the group accounts; the menu shows it only for a company that is part of a group
        js = engine(p, web=True, **({'addonsOn': p['includes']} if p.get('includes') else {}), back=CAT['store']['url'] + '/', buy=CAT['store']['url'] + '/shop')   # a system's own tools are all on, as in its demo
        open(os.path.join(d, 'e', p['id'] + '.js'), 'w', encoding='utf-8').write(js); size += len(js)
    VERT = {'clinic': ['clinic'], 'trust': ['trust'], 'hotel': ['hotel'], 'school': ['school']}
    types = {p['id']: {'name': p['name'], 'ops': p.get('ops') or [], 'verticals': VERT.get(p['id'], [])} for p in CAT['products'] if p['id'] in CAT['sold'] and p['id'] != 'suite'}
    types['erp'] = {'name': 'More than one kind of business', 'ops': ['trade', 'mfg', 'svc'], 'verticals': []}
    html = open(os.path.join(HERE, 'web', 'app.html'), encoding='utf-8').read()
    html = html.replace('/*TYPES*/{}', json.dumps(types, ensure_ascii=False)).replace('__STORE__', CAT['store']['url']).replace('__V__', str(int(__import__('time').time())))
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(html)
    shutil.copytree(os.path.join(HERE, 'web', 'icons'), os.path.join(d, 'icons'), dirs_exist_ok=True); shutil.copy(os.path.join(HERE, 'web', 'manifest.webmanifest'), d)   # installable: the web version can be put on a home screen or desktop
    open(os.path.join(d, 'sw.js'), 'w').write(open(os.path.join(HERE, 'web', 'sw.js')).read().replace('__V__', str(int(__import__('time').time()))))
    os.makedirs(os.path.join(d, 'api'), exist_ok=True)   # the web version reaches the store's service through this one small file, so it works on the subdomain (web.accsoft.store, whose folder is public_html/web) and anywhere else under the site
    open(os.path.join(d, 'api', 'web.php'), 'w').write("<?php\n/* The web version's way in to the store's service (api/web.php, one folder above the app's own). */\nrequire __DIR__ . '/../../api/web.php';\n")
    open(os.path.join(d, '.htaccess'), 'w').write('Options -Indexes\n# this folder is its own site (accsoft.store/web): it keeps its own rules and does not use the main site\'s\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{HTTPS} !=on\nRewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n</IfModule>\n<FilesMatch "\\.(js|css|html|webmanifest)$">\nHeader set Cache-Control "no-cache"\n</FilesMatch>\n')
    print('web app: web/ (%d systems, %d MB of engines)' % (len(os.listdir(os.path.join(d, 'e'))), size // 1048576))

if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'web': web(sys.argv[2])
    elif len(sys.argv) >= 3 and sys.argv[1] == 'webapp': webapp(sys.argv[2])
    elif len(sys.argv) >= 4 and sys.argv[1] == 'app':
        p = next(x for x in CAT['products'] if x['id'] == sys.argv[2] and not x.get('addonOf')); R = os.path.join(sys.argv[3], 'renderer')
        open(os.path.join(R, 'app.js'), 'w', encoding='utf-8').write(engine(p))
        open(os.path.join(R, 'index.html'), 'w', encoding='utf-8').write(rd('books/templates/desk.html').replace('{{CSS}}', rd('books/styles.css')).replace('<title>BizManager</title>', '<title>' + p['name'] + '</title>'))
        print('app window:', p['id'])
    else: print(__doc__)
