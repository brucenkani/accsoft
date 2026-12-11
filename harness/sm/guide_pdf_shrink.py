import sys, io, pikepdf, zlib
from pikepdf import PdfImage, Name
from PIL import Image
src,dst=sys.argv[1:3]; pdf=pikepdf.open(src); seen=set(); n=0
for page in pdf.pages:
    for name,raw in list(page.images.items()):
        if raw.objgen in seen: continue
        seen.add(raw.objgen)
        try:
            if raw.get('/SMask') is not None: smask=True
            else: smask=False
            im=PdfImage(raw).as_pil_image()
            if im.mode not in ('RGB','L'): im=im.convert('RGB')
            w,h=im.size
            if w>1400: im=im.resize((1400,int(h*1400/w)),Image.LANCZOS)
            b=io.BytesIO(); im.save(b,'JPEG',quality=70,optimize=True)
            if len(b.getvalue())>=len(raw.read_raw_bytes()): continue
            raw.write(b.getvalue(),filter=Name.DCTDecode)
            raw.ColorSpace=Name.DeviceRGB if im.mode=='RGB' else Name.DeviceGray
            raw.Width,raw.Height=im.size; raw.BitsPerComponent=8
            for k in ('/DecodeParms','/Decode'):
                if k in raw: del raw[k]
            n+=1
        except Exception as e: print('skip',e)
pdf.save(dst,compress_streams=True,object_stream_mode=pikepdf.ObjectStreamMode.generate); print('images',n)
