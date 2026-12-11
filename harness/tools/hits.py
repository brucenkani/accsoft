#!/usr/bin/env python3
# hits.py <regex> [width] [file]: every match in books/app.js with a little context (line numbers), skipping line 1 (demo data)
import re,sys
f=sys.argv[3] if len(sys.argv)>3 else '/home/claude/books/app.js'; w=int(sys.argv[2]) if len(sys.argv)>2 else 50
for n,l in enumerate(open(f,encoding='utf8').read().split('\n'),1):
    if n==1 and f.endswith('app.js'): continue
    for m in re.finditer(sys.argv[1],l): print(n,'|',l[max(0,m.start()-w):m.end()+w])
