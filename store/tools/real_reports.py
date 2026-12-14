"""Turns the real pack PDFs (from capture_packs.py, in /tmp/packs) into what the site serves:
web/real/<pack>-NN.jpg (page images), web/real/t/<pack>-NN.jpg (thumbnails), web/real/<pack>.pdf, web/sample-reports.pdf (all three packs) and web/real/pages.json (which page each statement starts on)."""
import os, subprocess, json, glob, re
from pypdf import PdfWriter, PdfReader
ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); R = os.path.join(ST, 'web', 'real'); os.makedirs(R + '/t', exist_ok=True)
for f in glob.glob(R + '/*.jpg') + glob.glob(R + '/t/*.jpg'): os.remove(f)
FIND = {'npo': [('Cover', r'Annual financial statements'), ('Committee report', r"Committee's report\n|Report of the committee|Committee's responsibilities"), ('Income and expenditure', r'Statement of income and expenditure\n'), ('Financial position', r'Statement of financial position\n'), ('Funds', r'Statement of changes in funds\n'), ('Cash flows', r'Statement of cash flows\n'), ('Notes', r'Notes to the financial statements\n')],
        'ifrs': [('Cover', r'Annual financial statements'), ('Directors report', r"Directors' report\n"), ('Profit or loss', r'Statement of profit or loss\n'), ('Financial position', r'Statement of financial position\n'), ('Cash flows', r'Statement of cash flows\n'), ('Notes', r'Notes to the financial statements\n')],
        'us': [('Cover', r'Annual financial statements'), ('Review report', r"Independent accountant's review report"), ('Income statement', r'Statement of (income|operations)\n|Income statement\n'), ('Balance sheet', r'Balance sheet\n|Statement of financial position\n'), ('Cash flows', r'Statement of cash flows\n'), ('Notes', r'Notes to the financial statements\n')],
        'ma': [('Dashboard', r'.'), ('Income statement', r'Income statement'), ('Balance sheet', r'Balance sheet'), ('Cash flow', r'Statement of cash flows'), ('Monthly', r'Monthly income statement')]}
meta = {}; w = PdfWriter()
for k in ('ifrs', 'us', 'npo', 'ma'):
    src = f'/tmp/packs/{k}.pdf'; n = len(PdfReader(src).pages)
    subprocess.run(['pdftoppm', '-r', '95', '-jpeg', '-jpegopt', 'quality=78', src, f'{R}/{k}'], check=True)
    subprocess.run(['pdftoppm', '-r', '34', '-jpeg', '-jpegopt', 'quality=70', src, f'{R}/t/{k}'], check=True)
    for f in glob.glob(f'{R}/{k}-*.jpg') + glob.glob(f'{R}/t/{k}-*.jpg'):
        d, b = os.path.split(f); m = re.match(rf'{k}-0*(\d+)\.jpg', b); os.rename(f, f'{d}/{k}-{int(m.group(1)):02d}.jpg')
    texts = [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', src, '-'], capture_output=True, text=True).stdout for i in range(1, n + 1)]
    marks = []
    for label, pat in FIND[k]:
        pg = next((i + 1 for i, t in enumerate(texts) if re.search(pat, t) and (k not in ('ifrs', 'us', 'npo') or label in ('Cover',) or 'Contents' not in t[:200])), 1)
        marks.append([label, pg])
    from PIL import Image
    meta[k] = {'pages': n, 'marks': marks, 'size': list(Image.open(f'{R}/{k}-01.jpg').size), 'tsize': list(Image.open(f'{R}/t/{k}-01.jpg').size)}
    subprocess.run(['cp', src, f'{R}/{k}.pdf']); [w.add_page(p) for p in PdfReader(src).pages]
w.write(os.path.join(ST, 'web', 'sample-reports.pdf'))
json.dump(meta, open(R + '/pages.json', 'w'), indent=1); print(json.dumps(meta))
