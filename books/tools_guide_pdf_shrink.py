#!/usr/bin/env python3
"""Shrinks the user-guide PDF from tools_guide_pdf.js: every screenshot is re-encoded as JPEG (quality 72, at most
1400 px wide). Text stays as text, so search and copy still work.   usage: tools_guide_pdf_shrink.py in.pdf out.pdf"""
import sys, io, zlib
import pikepdf
from PIL import Image
from pikepdf import PdfImage, Name

src, out = sys.argv[1], sys.argv[2]
pdf = pikepdf.open(src)
seen, n = set(), 0
for page in pdf.pages:
    for name, raw in page.images.items():
        if raw.objgen in seen: continue
        seen.add(raw.objgen)
        if raw.get('/SMask') is not None or raw.get('/ImageMask', False): continue   # keep images with transparency as they are
        try:
            im = PdfImage(raw).as_pil_image()
        except Exception:
            continue
        if im.width < 200: continue
        im = im.convert('RGB')
        if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=72, optimize=True, progressive=False)
        if len(buf.getvalue()) >= len(raw.read_raw_bytes()): continue
        raw.write(buf.getvalue(), filter=Name.DCTDecode)
        raw.Width, raw.Height = im.width, im.height
        raw.ColorSpace = Name.DeviceRGB; raw.BitsPerComponent = 8
        for k in ('/DecodeParms', '/Decode'):
            if k in raw: del raw[k]
        n += 1
pdf.save(out, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
print('re-encoded', n, 'images')
