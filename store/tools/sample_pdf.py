"""Makes store/web/sample-reports.pdf, the PDF pack of sample reports, from the sample-reports page.
Run it again after changing store/samples.py:  python3 store/tools/sample_pdf.py   (needs Playwright and Chromium)."""
import os, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); ST = os.path.dirname(HERE)
from playwright.sync_api import sync_playwright
out = tempfile.mkdtemp()
subprocess.check_call([sys.executable, os.path.join(ST, 'build_site.py'), out, os.path.join(ST, 'shots_src')], stdout=subprocess.DEVNULL)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8791', '-d', out], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); pg.goto('http://localhost:8791/sample-reports.html'); pg.wait_for_timeout(800)
        pg.pdf(path=os.path.join(ST, 'web', 'sample-reports.pdf'), format='A4', print_background=True, margin={'top': '14mm', 'bottom': '14mm', 'left': '14mm', 'right': '14mm'})
        b.close()
finally: srv.terminate()
print('written')
