"""Any-country check: opens every page of every tool's demo (and the settings tabs) and lists words that belong to one
country. Fails when any are on screen.   python3 store/test/wording.py http://localhost:8766"""
import sys, os, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import catalog
base = sys.argv[1].rstrip('/')
WORDS = re.compile(r'SARS|CIPC|VAT201|EMP201|EMP501|IRP5|IT3|\bPAYE\b|\bUIF\b|\bSDL\b|South Africa|\bRand\b|POPIA|B-BBEE|\(Pty\)|ZRA|NAPSA|NHIMA|eFiling|ITR14|\bCC\b|Companies Act|bizmanager|BizManager|AFSDraft|PayFast')
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for prod in catalog.build()['products']:
        if prod['status'] != 'available' or not prod.get('demo', True) or not prod.get('sold'): continue   # only the systems on sale have a demo
        pg = b.new_page(viewport={'width': 1400, 'height': 900}); pg.goto(f"{base}/demo/{prod['id']}/"); pg.wait_for_timeout(3500)
        pages = ['dash'] + pg.evaluate("[].concat(...menuModel().map(g=>g.link?[g.link]:[].concat(...g.cols.map(c=>c.items.map(i=>i[0])))))") + [q[0] for q in prod['quick']]
        pages += ['region', 'handover', 'companies', 'setup.company', 'setup.operations', 'setup.accounting', 'setup.documents', 'setup.more', 'account', 'download', 'archive']
        seen = set(); found = {}
        for h in pages:
            if h in seen: continue
            seen.add(h); pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(450)
            t = pg.evaluate("document.body.innerText")
            for m in WORDS.finditer(t):
                ctx = t[max(0, m.start() - 45):m.end() + 45].replace('\n', ' ')
                found.setdefault(h, {}).setdefault(m.group(0), ctx)
        for h, ws in found.items():
            for w, ctx in ws.items(): print(f"  {prod['id']:10} {h:18} {w:14} …{ctx}…"); bad += 1
        print(f"{prod['id']}: {len(seen)} pages read")
        pg.close()
    b.close()
print('FAILED: %d country-specific words on screen' % bad if bad else 'ALL OK'); sys.exit(1 if bad else 0)
