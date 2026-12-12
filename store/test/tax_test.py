"""Tax Workbench test (live demo): the return designer, and an income tax computation with no country's rules built in.
   python3 store/test/tax_test.py http://localhost:8766 [shots]"""
import sys, re
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); shots = sys.argv[2] if len(sys.argv) > 2 else None; fails = 0
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
FIELDS = "(()=>{const P=bkVatPeriods()[0]; return bkVatReport(S,bkLedgerCached(S),P.from,P.to).fields.map(f=>[f[0],f[1],f[2]])})()"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 1000}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '/demo/erp/'); pg.wait_for_timeout(3500)
    std = pg.evaluate(FIELDS)
    ok([f[0] for f in std] == list('ABCDEFGH'), 'the standard return has boxes A to H')
    pg.evaluate("location.hash='vat'"); pg.wait_for_timeout(1200)
    ok(pg.locator('[data-rld]').count() == 1, 'the return page offers "Design this return"')
    pg.evaluate("location.hash='retdesign.vat'"); pg.wait_for_timeout(1000)
    ok(pg.locator('.rl-list li').count() == 8, 'the designer lists the eight boxes')
    pg.fill('input[data-rlf="code"][data-k="A"]', '101'); pg.locator('input[data-rlf="code"][data-k="A"]').dispatch_event('change')
    pg.fill('input[data-rlf="label"][data-k="A"]', 'Ventas gravadas'); pg.locator('input[data-rlf="label"][data-k="A"]').dispatch_event('change')
    pg.uncheck('input[data-rlshow="C"]'); pg.wait_for_timeout(400)
    pg.locator('.rl-list li[data-k="H"]').drag_to(pg.locator('.rl-list li[data-k="A"]'), source_position={'x': 12, 'y': 14}, target_position={'x': 12, 'y': 3}); pg.wait_for_timeout(600)
    f = pg.evaluate(FIELDS)
    codes = [x[0] for x in f]; by = {x[0]: x for x in f}
    ok('101' in by and by['101'][1] == 'Ventas gravadas' and 'C' not in codes and len(f) == 7 and codes.index('H') <= 1, 'own box number and wording, a hidden box and a dragged box all show in the return: ' + ' '.join(codes))
    ok(abs(by['101'][2] - std[0][2]) < 0.005 and abs(by['H'][2] - std[7][2]) < 0.005, 'the figures in the boxes are unchanged')
    pg.evaluate("location.hash='vat'"); pg.wait_for_timeout(1200)
    ok('Ventas gravadas' in pg.inner_text('#main') and '101' in pg.inner_text('#main'), 'the return page shows the new layout')
    if shots: pg.screenshot(path=shots + '/tax_return.png')
    pg.evaluate("location.hash='retdesign.vat'"); pg.wait_for_timeout(700); pg.click('[data-act="rl-reset"]'); pg.wait_for_timeout(500)
    ok(pg.evaluate(FIELDS) == std, 'back to the standard layout restores it')
    # income tax computation
    pg.evaluate("location.hash='taxc'"); pg.wait_for_timeout(1500); t = pg.inner_text('#main')
    bad = re.findall(r'\(s\d+|s18A|IRP6|VAT201|EMP501|R1 million|ITR14|IT14SD|assessed loss', t)
    ok(not bad, 'the computation carries no country\'s section numbers or form names' + (': ' + ', '.join(sorted(set(bad))) if bad else ''))
    R0 = pg.evaluate("(()=>{const R=tcCompute(); return {sub:R.sub,taxable:R.taxable,tax:R.tax,rate:R.rate}})()")
    R1 = pg.evaluate("(()=>{tcCfg().ov.fines=1000; const R=tcCompute(); return {sub:R.sub}})()")
    ok(abs(R1['sub'] - R0['sub'] - 1000) < 0.01, 'an adjustment of 1 000 changes taxable income by 1 000')
    pg.evaluate("location.hash='retdesign.taxc'"); pg.wait_for_timeout(900)
    pg.uncheck('input[data-rlshow="fines"]'); pg.wait_for_timeout(400)
    pg.fill('input[data-rlf="label"][data-k="ca"]', 'Capital cost allowance'); pg.locator('input[data-rlf="label"][data-k="ca"]').dispatch_event('change'); pg.wait_for_timeout(300)
    R2 = pg.evaluate("(()=>{const R=tcCompute(); return {sub:R.sub,labels:R.L.map(x=>x.label)}})()")
    ok(abs(R2['sub'] - R0['sub']) < 0.01 and 'Capital cost allowance' in R2['labels'] and 'Fines and penalties' not in R2['labels'], 'a line switched off leaves the computation, and a line takes the buyer\'s wording')
    R3 = pg.evaluate("(()=>{tcCfg().lossBf=99999999; const R=tcCompute(); return {taxable:R.taxable,tax:R.tax,cf:R.lossCf}})()")
    ok(R3['taxable'] == 0 and R3['tax'] == 0 and R3['cf'] > 0, 'a loss brought forward is set off in full: no country\'s limit is applied')
    pg.evaluate("tcCfg().lossBf=0; location.hash='taxc'"); pg.wait_for_timeout(1200)
    if shots: pg.screenshot(path=shots + '/tax_comp.png')
    ok(not errs, 'no script errors ' + ' | '.join(errs[:3])); b.close()
print('FAILED %d' % fails if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
