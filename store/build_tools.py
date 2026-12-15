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

def engine(p, **extra):
    app = rd('books/app.js')
    # Stock costing: the store's tools can cost stock last in, first out under US GAAP. The firm's engine file is not edited;
    # this copy of it gets three hooks where the stock ledger values a movement (books/edition.js supplies AFS_LIFO).
    # Each replacement must match exactly once, so a change to the engine's costing stops the build instead of passing unnoticed.
    for old, new in LIFO_HOOKS:
        assert app.count(old) == 1, 'stock costing in books/app.js has changed: update LIFO_HOOKS in store/build_tools.py (' + old[:50] + ')'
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
    return pack('window.AFS_EDITION=' + json.dumps(edition(p, **extra), ensure_ascii=False) + ';\n' + app + '\n' + rd('books/edition.js') + ''.join('\n' + rd('books/' + v + '.js') for v in ('clinic', 'trust', 'hotel', 'school') if p['id'] in (v, 'erp')) + ('\n' + rd('books/verticals.js') if p['id'] == 'erp' else ''))   # the All-in-One carries every specialist layer, switched on company by company

def web(out):
    css = rd('books/styles.css'); A = os.path.join(ROOT, 'site_static', 'assets')
    lib = os.path.join(out, 'demo', '_lib'); os.makedirs(lib, exist_ok=True)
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

if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'web': web(sys.argv[2])
    elif len(sys.argv) >= 4 and sys.argv[1] == 'app':
        p = next(x for x in CAT['products'] if x['id'] == sys.argv[2] and not x.get('addonOf')); R = os.path.join(sys.argv[3], 'renderer')
        open(os.path.join(R, 'app.js'), 'w', encoding='utf-8').write(engine(p))
        open(os.path.join(R, 'index.html'), 'w', encoding='utf-8').write(rd('books/templates/desk.html').replace('{{CSS}}', rd('books/styles.css')).replace('<title>BizManager</title>', '<title>' + p['name'] + '</title>'))
        print('app window:', p['id'])
    else: print(__doc__)
