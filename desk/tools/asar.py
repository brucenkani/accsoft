# Minimal asar packer (Electron archive format)
import os, sys, json, struct
def pack(src, dst):
    files=[]; 
    def node(d):
        out={}
        for n in sorted(os.listdir(d)):
            p=os.path.join(d,n)
            if os.path.isdir(p): out[n]={'files':node(p)}
            else:
                sz=os.path.getsize(p); out[n]={'size':sz,'offset':str(sum(f[1] for f in files))}; files.append((p,sz))
        return out
    header=json.dumps({'files':node(src)},separators=(',',':')).encode()
    hl=len(header); pad=(4-hl%4)%4
    header_pickle=struct.pack('<II',4+hl+pad,hl)+header+b'\0'*pad
    size_pickle=struct.pack('<II',4,len(header_pickle))
    with open(dst,'wb') as o:
        o.write(size_pickle); o.write(header_pickle)
        for p,_ in files:
            with open(p,'rb') as f: o.write(f.read())
pack(sys.argv[1],sys.argv[2]); print('asar',os.path.getsize(sys.argv[2]))
