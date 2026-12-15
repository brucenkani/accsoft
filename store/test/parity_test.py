"""The All-in-One ERP must carry every screen of every stand-alone system, with the same words.
   For each specialist system (Healthcare, Trust, Hotels, Schools, Non-profit): the ERP hides its screens until the module is switched on
   for a company, then shows the same menu entries with the same labels, every page opens without a script error, and switching the module
   off hides it again.   python3 store/test/parity_test.py http://localhost:8766"""
import sys
from playwright.sync_api import sync_playwright
base = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766').rstrip('/')
SPECIAL = {'clinic': 'clinic-', 'trust': 'trust-', 'hotel': 'hotel-', 'school': 'school-', 'npo': 'funds'}
bad = 0
def ok(c, m):
    global bad
    print(('  ok   ' if c else '  FAIL ') + m)
    if not c: bad += 1
MENU = "(()=>{const o={};menuModel().forEach(g=>{ if(g.link) o[g.link]=g.label; (g.cols||[]).forEach(c=>c.items.forEach(i=>{ o[i[0]]=i[1]; })); }); return o; })()"
def mine(menu, pref): return {k: v for k, v in menu.items() if k.startswith(pref)}
with sync_playwright() as p:
    b = p.chromium.launch()
    def open_demo(pid):
        pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"{base}/demo/{pid}/"); pg.wait_for_timeout(3500)
        return pg, errs
    sys_menu = {}
    for v, pref in SPECIAL.items():
        pg, errs = open_demo(v)
        sys_menu[v] = mine(pg.evaluate(MENU), pref)
        ok(len(sys_menu[v]) > 0, f"{v}: the system has its own screens ({len(sys_menu[v])})")
        ok(not errs, f"{v}: the stand-alone demo opens without script errors")
        pg.close()
    erp, errs = open_demo('erp')
    base_menu = erp.evaluate(MENU)
    ok('verticals' in base_menu, 'ERP: a Specialist entry is in the menu')
    for v, pref in SPECIAL.items():
        if v == 'npo': continue   # the sample company is not a non-profit: Grants & funds stays off until it is switched on
        ok(not mine(base_menu, pref), f"ERP: {v} screens are hidden until switched on")
    ok('funds' not in base_menu, 'ERP: Grants & funds is hidden for a business that is not a non-profit')
    erp.evaluate("location.hash='verticals'"); erp.wait_for_timeout(500)
    t = erp.evaluate("document.getElementById('main').innerText")
    ok(all(n in t for n in ('Healthcare & Clinics', 'Trust Accounting & Law Firms', 'Hotels & Guest Houses', 'Schools & Nurseries', 'Non-profit & NGO')), 'ERP: the Specialist page lists all five modules')
    for v, pref in SPECIAL.items():
        erp.evaluate(f"ACTS['vt-on']({{dataset:{{v:'{v}'}}}})"); erp.wait_for_timeout(300)
        m = mine(erp.evaluate(MENU), pref)
        ok(m == sys_menu[v], f"ERP: {v} switched on shows the same {len(sys_menu[v])} entries with the same labels as the system" + ('' if m == sys_menu[v] else f" (missing {sorted(set(sys_menu[v]) - set(m))}, different {sorted(k for k in m if k in sys_menu[v] and m[k] != sys_menu[v][k])})"))
        for page in sys_menu[v]:
            erp.evaluate(f"location.hash='{page}'"); erp.wait_for_timeout(350)
            t = erp.evaluate("document.getElementById('main')?document.getElementById('main').innerText:''")
            if 'could not be drawn' in t or 'could not be prepared' in t or len(t.strip()) < 20 or 'is part of' in t or 'is not part of' in t:
                ok(False, f"ERP: {v}: {page} did not draw: {t[:80]!r}")
        erp.evaluate(f"ACTS['vt-off']({{dataset:{{v:'{v}'}}}})"); erp.wait_for_timeout(200)
        ok(not mine(erp.evaluate(MENU), pref), f"ERP: {v} switched off is hidden again")
    ok(not errs, f"ERP: no script errors ({errs[:2]})")
    b.close()
print('FAILED' if bad else 'ALL OK'); sys.exit(1 if bad else 0)
