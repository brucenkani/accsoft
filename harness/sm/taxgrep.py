import re,sys,glob
pat=re.compile(r"income tax (number|no\b|ref)|tax (reference |ref )?(numbers?|no\b|no\.)|tinLabel|'Tax '\s*\+|\bTIN\b|Tax ID|taxpayer (identification|number)",re.I)
files=sys.argv[1:]
for f in files:
    try: s=open(f,encoding='utf-8',errors='replace').read()
    except Exception: continue
    for i,line in enumerate(s.split('\n'),1):
        if i==1 and f.endswith('app.js') and len(line)>100000: continue
        for m in pat.finditer(line):
            a=max(0,m.start()-70); b=min(len(line),m.end()+70)
            print(f"{f}:{i}: {line[a:b]}")
