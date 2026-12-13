"""Produces the real report packs from the demo program (the sample company): IFRS AFS, US GAAP AFS and the management accounts pack,
exactly as the system's own "Save as PDF" builds them.  Needs the demos served on port 8780 (build_tools.py web <dir>).  Output: /tmp/packs/*.pdf"""
from playwright.sync_api import sync_playwright
import re
RENAME = "(()=>{try{for(const a of (S.accounts||S.coa||[])){if(a&&typeof a.name==='string')a.name=a.name.replace('Sales tax (VAT)','Sales tax payable')}}catch(e){}})()"
with sync_playwright() as p:
    b = p.chromium.launch()
    jobs = [('ifrs', 'erp/', "afsDocPrintHTML()"), ('us', 'erp/?basis=usgaap', "afsDocPrintHTML()"), ('ma', 'erp/', "Promise.resolve(maDocHTML())")]
    for k, u, call in jobs:
        pg = b.new_page(viewport={'width': 1100, 'height': 1000}); errs = []; pg.on('pageerror', lambda x: errs.append(str(x)))
        pg.goto('http://localhost:8780/demo/' + u); pg.wait_for_timeout(3500)
        pg.evaluate(RENAME)
        html = pg.evaluate(call).replace('Sales tax (VAT)', 'Sales tax payable')  # the one label changed: the sample company is not shown as VAT registered
        bad = sorted(set(re.findall(r'VAT|Zambia|SARS|CIPC|mobile money|tax invoice', re.sub(r'<style.*?</style>', '', html, flags=re.S))))
        print(k, len(html), 'flags:', bad, errs)
        open(f'/tmp/packs/{k}.html', 'w').write(html)
        d = b.new_page(viewport={'width': 673, 'height': 1000}); d.emulate_media(media='print'); d.set_content(html); d.wait_for_timeout(800)
        # every statement must sit whole on one A4 page: shrink a section that is taller than the page body (A4 less 16 mm margins) until it fits
        fit = d.evaluate('''() => { const H = 262 / 25.4 * 96, out = [];
          for (const s of document.querySelectorAll('section.page')) { if (s.id === 'afs-notes') continue; s.style.zoom = 1;
            for (let i = 0; i < 4; i++) { const h = s.getBoundingClientRect().height; if (h <= H) break; s.style.zoom = (parseFloat(s.style.zoom) * H / h * 0.995).toFixed(4); }
            out.push([s.id, s.style.zoom, Math.round(s.getBoundingClientRect().height)]); }
          return out; }''')
        print(k, fit)
        d.pdf(path=f'/tmp/packs/{k}.pdf', format='A4', margin={'top': '16mm', 'bottom': '16mm', 'left': '16mm', 'right': '16mm'}, print_background=True)
    b.close()
