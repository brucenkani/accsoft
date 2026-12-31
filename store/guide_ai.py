#!/usr/bin/env python3
"""The Assistant's copy of the user guide for Accounting Software: guide-index.json (31 Dec 2026).
Source: guide_src/new_sections.html (the Assistant, Automations, Connected apps and CRM), written country-neutral.
Written beside every demo and the web version by build_tools; the Assistant searches it on the device."""
import re, html, json, os
H = os.path.dirname(os.path.abspath(__file__))
NEUTRAL = [('BizFin ERP', 'Accounting Software'), ('BizFin', 'Accounting Software'), ('supplier, TPIN,', 'supplier, tax number,'), ('supplier TPIN', 'supplier tax number'), ('TPIN', 'tax number'), ('file the VAT return', 'file the tax return')]
def build():
    s = open(H + '/guide_src/new_sections.html', encoding='utf-8').read()
    for a, b in NEUTRAL: s = s.replace(a, b)
    txt = lambda h: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', h))).strip()
    out = []; chap = {'getting-started-assistant': 'The Assistant', 'company-setup-automations': 'Automations', 'company-setup-connect': 'Connected apps', 'sales-crm': 'CRM'}
    for sec in re.split(r'(?=<h2 id=)', s):
        m = re.match(r'<h2 id="([^"]+)">(.*?)</h2>', sec, re.S)
        if not m: continue
        cid, ctitle = m.group(1), chap.get(m.group(1), txt(m.group(2)))
        for p in re.split(r'(?=<h[23][ >])', sec):
            m2 = re.match(r'<h([23])([^>]*)>(.*?)</h\1>(.*)', p, re.S)
            if not m2: continue
            lvl, attrs, title, rest = m2.group(1), m2.group(2), txt(m2.group(3)), m2.group(4)
            idm = re.search(r'id="([^"]+)"', attrs); anchor = idm.group(1) if idm else cid
            steps = [txt(x)[:400] for x in re.findall(r'<li>(.*?)</li>', ''.join(re.findall(r'<ol class="steps">(.*?)</ol>', rest, re.S)), re.S)][:12]
            paths = list(dict.fromkeys(txt(x) for x in re.findall(r'<span class="path">(.*?)</span>', rest, re.S)))[:6]
            lead = ' '.join(txt(x) for x in re.findall(r'<p[^>]*>(.*?)</p>', rest, re.S))[:700]
            words = sorted(set(re.findall(r'[a-z][a-z0-9]{2,}', txt(rest).lower())))
            if not (lead or steps): continue
            out.append({'a': anchor, 't': title, 'p2': ctitle if lvl == '3' else '', 'c': ctitle, 'x': lead, 's': steps, 'm': paths, 'w': ' '.join(words)})
    return json.dumps(out, ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__': j = build(); print(len(json.loads(j)), 'entries,', len(j) // 1024, 'KB')
