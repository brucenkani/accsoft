"""Document designer test (live demo of Invoicing): the blocks and columns can be dragged, hidden and renamed, titles
changed and own text added, and the printed document follows.   python3 store/test/designer_test.py http://localhost:8766 [shots]"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); shots = sys.argv[2] if len(sys.argv) > 2 else None; fails = 0
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
DOC = "(()=>{const d=S.books.docs.inv.filter(x=>x.status!=='void').slice(-1)[0];const h=bkDocHTML('inv',d);const t=document.createElement('div');t.innerHTML=h;const pd=t.querySelector('.pdoc');return {blocks:[...pd.children].map(c=>c.className||c.tagName),cols:[...pd.querySelectorAll('table.it thead th')].map(x=>x.textContent.trim()),title:pd.querySelector('.ttl h1').textContent,cells:pd.querySelector('table.it tbody tr').children.length,text:pd.innerText||pd.textContent}})()"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 1000}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '/demo/invoicing/'); pg.wait_for_timeout(3500)
    std = pg.evaluate(DOC)
    ok(std['blocks'][:4] == ['top', 'two', 'it', 'sum'], 'with no design the document is the standard one')
    pg.evaluate("location.hash='docdesign'"); pg.wait_for_timeout(1200)
    ok(pg.locator('#dd-prev .pdoc').count() == 1 and pg.locator('.dd-list[data-dd=b] li').count() == 8 and pg.locator('.dd-list[data-dd=c] li').count() == 6, 'the designer shows the blocks, the columns and a live preview')
    # drag "Totals" above "Lines"
    pg.drag_to = None
    src = pg.locator('.dd-list[data-dd=b] li[data-k=sum]'); dst = pg.locator('.dd-list[data-dd=b] li[data-k=it]')
    sb = src.bounding_box(); db = dst.bounding_box()
    src.drag_to(dst, target_position={'x': 40, 'y': 4}); pg.wait_for_timeout(700)
    d = pg.evaluate(DOC); ok(d['blocks'].index('sum') < d['blocks'].index('it'), 'dragging Totals above Lines moves it on the document')
    # move a column with the arrow button (keyboard and touch route), hide one, rename one
    pg.click('[data-act="dd-move"][data-kind="c"][data-k="amount"][data-d="-1"]'); pg.wait_for_timeout(300)
    pg.uncheck('input[data-ddshow="c"][data-k="qty"]'); pg.wait_for_timeout(300)
    pg.fill('input[data-ddlab="desc"]', 'Service rendered'); pg.wait_for_timeout(300)
    d = pg.evaluate(DOC)
    ok(d['cols'][0] == 'Service rendered' and not any(c.startswith('Qty') for c in d['cols']) and d['cells'] == len(d['cols']), 'a column is renamed and another hidden, in the heading and in every line: ' + ' | '.join(d['cols']))
    ok(d['cols'].index([c for c in d['cols'] if c.startswith('Amount')][0]) < len(d['cols']) - 1, 'the arrow buttons reorder columns')
    pg.fill('input[data-ddtitle="inv"]', 'Factura'); pg.fill('#dd-msg', 'Pay within 7 days, please.'); pg.check('input[data-ddshow="b"][data-k="msg"]'); pg.wait_for_timeout(300); pg.check('input[data-ddshow="b"][data-k="sign"]'); pg.wait_for_timeout(400)
    d = pg.evaluate(DOC)
    ok(d['title'] == 'Factura' and 'Pay within 7 days, please.' in d['text'] and 'Authorised by' in d['text'], 'own title, message and signature lines print')
    pv = pg.inner_text('#dd-prev').lower(); ok('factura' in pv and 'service rendered' in pv, 'the preview shows the same')
    if shots: pg.screenshot(path=shots + '/designer.png')
    pg.click('[data-act="dd-reset"]'); pg.wait_for_timeout(500); d = pg.evaluate(DOC)
    ok(d['blocks'] == std['blocks'] and d['cols'] == std['cols'] and d['title'] == std['title'], 'back to the standard layout restores the document exactly')
    # report builder: drag a heading to reorder, drop on Group by, add a column from the chips, remove by dragging off
    pg.evaluate("location.hash='rbuild'"); pg.wait_for_timeout(1200)
    heads = lambda: pg.evaluate("[...document.querySelectorAll('th.rb-th')].map(t=>t.textContent.trim())")
    h0 = heads(); pg.locator('th.rb-th').nth(2).drag_to(pg.locator('th.rb-th').nth(0), target_position={'x': 3, 'y': 5}); pg.wait_for_timeout(600); h1 = heads()
    ok(len(h0) >= 4 and h1[0] == h0[2] and h1[1] == h0[0], 'report builder: dragging a heading moves the column: ' + ' | '.join(h1[:4]))
    pg.locator('th.rb-th').nth(1).drag_to(pg.locator('[data-rbzone=group]')); pg.wait_for_timeout(600)
    ok(pg.evaluate('RB.group') != '' and pg.locator('[data-rbzone=group] .rb-chip.on').count() == 1, 'dropping a heading on Group by groups the report')
    n = len(heads()); chip = pg.locator('.rb-more .rb-chip').first; name = chip.inner_text(); chip.click(); pg.wait_for_timeout(500)
    ok(len(heads()) == n + 1 and heads()[-1] == name, 'a column chip adds the column')
    pg.locator('th.rb-th').nth(0).drag_to(pg.locator('[data-rbzone=bin]')); pg.wait_for_timeout(600)
    ok(len(heads()) == n and h1[0] not in heads(), 'dragging a heading to the bin removes the column')
    if shots: pg.screenshot(path=shots + '/rbuild.png')
    ok(not errs, 'no script errors ' + ' | '.join(errs[:3])); b.close()
print('FAILED %d' % fails if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
