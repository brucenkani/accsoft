"""Makes store/web/og.png (1200 x 630), the picture shown when a page is shared. Needs a built site in /tmp/site (fonts) and Playwright.
Run: python3 store/tools/og_image.py"""
import os
from playwright.sync_api import sync_playwright
ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
html = f"""<!doctype html><link rel=stylesheet href="file:///tmp/site/style.css"><body style="margin:0;width:1200px;height:630px;background:#0F3D33;color:#F2F7F3;position:relative;overflow:hidden;font-family:inherit">
<div style="position:absolute;left:64px;top:70px;width:560px"><div style="font-weight:700;font-size:26px;color:#9AD6B5">Accounting Software</div>
<div style="font:700 68px/1.02 var(--disp,inherit);margin-top:22px">Offline accounting software. Yours, forever.</div>
<div style="font-size:27px;margin-top:26px;color:#D5E6DB;line-height:1.3">Own it once, or rent it from $7 a month. IFRS and US GAAP reports built in.</div></div>
<div style="position:absolute;left:700px;top:50px;width:440px;height:600px;background:#fff;border-radius:12px;box-shadow:0 30px 60px rgba(0,0,0,.5);overflow:hidden;transform:rotate(3deg)"><img src="file://{ST}/web/real/ifrs-pl.jpg" style="width:100%;display:block"></div>
</body>"""
open('/tmp/og.html', 'w').write(html)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1200, 'height': 630}); pg.goto('file:///tmp/og.html'); pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(ST, 'web', 'og.png')); b.close()
