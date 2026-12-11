import re,os,json,sys
from PIL import Image
G='/tmp/claude-0/gshots'
ALT=json.load(open('/tmp/claude-0/gs/alts.json'))
names=open('harness/guide/shots_by_hand.txt').read().split()
dims={n:Image.open(f'{G}/{n}.png').size for n in names}
for p in ['server/api/guide-page.txt','guide/guide-page.txt']:
    s=open(p,encoding='utf-8').read()
    s,k=re.subn(r'<figure class="shot"><img alt="Returns window for a UK company[^>]*/><figcaption>[^<]*</figcaption></figure>\n?','',s)
    def fix(m):
        tag=m.group(0); mm=re.search(r'/guide/img/([^"]+)\.webp',tag)
        if not mm or mm.group(1) not in dims: return tag
        n=mm.group(1); w,h=dims[n]; cw=1280 if w>=1500 else w; ch=round(h*cw/w)
        tag=re.sub(r'height="\d+"',f'height="{ch}"',tag); tag=re.sub(r'width="\d+"',f'width="{cw}"',tag)
        if n in ALT: tag=re.sub(r'alt="[^"]*"','alt="'+ALT[n].replace('&','&amp;')+'"',tag)
        return tag
    s=re.sub(r'<img [^>]*>',fix,s); open(p,'w',encoding='utf-8').write(s)
s=open('server/api/guide-page.txt',encoding='utf-8').read()
used=set(re.findall(r'/guide/img/([^"]+)\.webp',s)); have={f[:-5] for f in os.listdir('site_static/guide/img')}
print('used',len(used),'missing files',used-have,'unused files',have-used)
print({n:d for n,d in dims.items() if d[0]<1500 or d[1]!=1000})
