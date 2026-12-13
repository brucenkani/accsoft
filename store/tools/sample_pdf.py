"""Makes store/web/sample-reports.pdf, the PDF pack, from the REAL report images in store/web/real (captured from the program by capture_reports.py).
Each report is one page, as tall as the report is.  Run: python3 store/tools/sample_pdf.py   (needs Pillow)."""
import os, sys
from PIL import Image
ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sys.path.insert(0, ST)
import build_site as B
imgs = []
for k, tab, n, sub, sts in B.REAL:
    for t, f in sts:
        im = Image.open(os.path.join(ST, 'web', 'real', f + '.jpg')).convert('RGB')
        pad = Image.new('RGB', (im.width, im.height + 60), (255, 255, 255)); pad.paste(im, (0, 0))
        imgs.append(pad)
imgs[0].save(os.path.join(ST, 'web', 'sample-reports.pdf'), save_all=True, append_images=imgs[1:], resolution=130.0, title='Accounting Software: real reports from the system')
print(len(imgs), 'pages')
