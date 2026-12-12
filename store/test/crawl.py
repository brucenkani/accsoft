"""Opens every page of every available tool's live demo and fails on a script error or a page that could not be drawn.
   python3 store/test/crawl.py http://localhost:8766 [shots-dir]"""
import sys, json, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import catalog
base = sys.argv[1].rstrip('/'); shots = sys.argv[2] if len(sys.argv) > 2 else None
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for prod in catalog.build()['products']:
        if prod['status'] != 'available' or not prod.get('demo', True) or not prod.get('sold'): continue   # only the systems on sale have a live demo
        pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"{base}/demo/{prod['id']}/"); pg.wait_for_timeout(3500)
        pages = ['dash'] + pg.evaluate("[].concat(...menuModel().map(g=>g.link?[g.link]:[].concat(...g.cols.map(c=>c.items.map(i=>i[0])))))")
        pages += [q[0] for q in prod['quick']] + ['region', 'handover', 'companies']
        seen = []; n = 0
        for h in pages:
            if h in seen: continue
            seen.append(h); pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(450)
            t = pg.evaluate("document.getElementById('main')?document.getElementById('main').innerText:''")
            if 'could not be drawn' in t or 'could not be prepared' in t or len(t.strip()) < 20 or 'is part of' in t or 'is not part of' in t: print('  FAIL', prod['id'], h, t[:90].replace('\n', ' ')); bad += 1
            n += 1
            if shots and h in ('dash', 'inv', 'recon', 'registers', 'region', 'handover', 'reports'): pg.screenshot(path=os.path.join(shots, f"{prod['id']}_{h}.png"))
        # a page of another product explains where it lives
        if prod['id'] == 'erp': print(f"{prod['id']}: {n} pages opened"); pg.close(); continue   # the All-in-One carries every page
        other = 'wp' if prod['id'] == 'production' else 'mfg'   # a page that belongs to another system (Manufacturing; the engagement file of the practices system)
        pg.evaluate(f"location.hash='{other}'"); pg.wait_for_timeout(450); t = pg.evaluate("document.getElementById('main').innerText")
        if 'is part of' not in t: print('  FAIL', prod['id'], 'other-product page shown:', t[:80].replace('\n', ' ')); bad += 1
        if shots: pg.screenshot(path=os.path.join(shots, f"{prod['id']}_other.png"))
        body = pg.evaluate("document.body.innerText")
        for w in ('BizManager', 'bizmanager.co.za', 'Virtual Business'):
            if w in body: print('  FAIL', prod['id'], 'old name on screen:', w); bad += 1
        if errs: print('  FAIL', prod['id'], 'script errors:', errs[:3]); bad += len(errs)
        print(f"{prod['id']}: {n} pages opened")
        pg.close()
    b.close()
print('FAILED' if bad else 'ALL OK'); sys.exit(1 if bad else 0)
