"""Produces the real report packs from the demo program (the sample company): IFRS AFS, US GAAP AFS and the management accounts pack,
exactly as the system's own "Save as PDF" builds them.  Needs the demos served on port 8780 (build_tools.py web <dir>).  Output: /tmp/packs/*.pdf"""
from playwright.sync_api import sync_playwright
import re
RENAME = "(()=>{try{for(const a of (S.accounts||S.coa||[])){if(a&&typeof a.name==='string')a.name=a.name.replace('Sales tax (VAT)','Sales tax payable')}}catch(e){}})()"
with sync_playwright() as p:
    b = p.chromium.launch()
    jobs = [('ifrs', 'erp/', "afsDocPrintHTML()"), ('us', 'erp/?basis=usgaap', "afsDocPrintHTML()"), ('npo', 'npo/', "afsDocPrintHTML()"), ('ma', 'erp/', "Promise.resolve(maDocHTML())")]
    for k, u, call in jobs:
        pg = b.new_page(viewport={'width': 1100, 'height': 1000}); errs = []; pg.on('pageerror', lambda x: errs.append(str(x)))
        pg.goto('http://localhost:8780/demo/' + u); pg.wait_for_timeout(3500)
        pg.evaluate(RENAME)
        html = pg.evaluate(call).replace('Sales tax (VAT)', 'Sales tax payable')  # the one label changed: the sample company is not shown as VAT registered
        bad = sorted(set(re.findall(r'VAT|Zambia|SARS|CIPC|mobile money|tax invoice', re.sub(r'<style.*?</style>', '', html, flags=re.S))))
        print(k, len(html), 'flags:', bad, errs)
        open(f'/tmp/packs/{k}.html', 'w').write(html)
        ls = (k == 'ma')  # the management accounts pack is a landscape A4 pack, as the system builds it
        d = b.new_page(viewport={'width': 1015 if ls else 688, 'height': 800}); d.emulate_media(media='print'); d.set_content(html); d.wait_for_timeout(800)
        # the same paper settings as the desktop program: A4, 0.55in sides, 0.55in top, 0.7in bottom
        d.pdf(path=f'/tmp/packs/{k}.pdf', format='A4', landscape=ls, margin={'top': '0.55in', 'bottom': '0.7in', 'left': '0.55in', 'right': '0.55in'}, print_background=True)
        print(k, 'zoomed pages:', re.findall(r'<section class="page[^"]*"[^>]*style="zoom:([\d.]+)"', html))
    b.close()
