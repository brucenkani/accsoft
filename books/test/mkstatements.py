# Generates realistic test bank statements in several bank-style layouts (fictional data) for the PDF import tests.
import random, datetime as dt, os, sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/claude-0/stm'
os.makedirs(OUT, exist_ok=True)
W, H = A4
DESCS_IN = ['Deposit - Customer payment ABC Traders', 'EFT credit Mwale Holdings', 'Cash deposit branch 250655', 'Payment received INV0045', 'Transfer from savings', 'Interest received']
DESCS_OUT = ['POS purchase Engen Rosebank', 'Debit order Telkom', 'EFT payment Supplier Juices SA', 'Salary payment staff', 'Card purchase Makro Woodmead', 'Rent payment Orchard Properties', 'SARS VAT payment', 'Insurance premium Santam']
LONG = 'Internet payment to Supplier Juices SA reference invoice number SJ-000123 for the month'

def txns(start, end, opening, seed, n=None, overdraft=False):
    r = random.Random(seed); days = (end - start).days + 1
    n = n or r.randint(28, 40); out = []; bal = opening
    dates = sorted(start + dt.timedelta(days=r.randrange(days)) for _ in range(n))
    for i, d in enumerate(dates):
        if r.random() < 0.38: amt = round(r.uniform(200, 25000), 2); desc = r.choice(DESCS_IN)
        else: amt = -round(r.uniform(20, 9000 if not overdraft else 30000), 2); desc = r.choice(DESCS_OUT)
        if i % 9 == 4: desc = LONG
        if i == 3: amt = -1234567.89 if overdraft else amt
        bal = round(bal + amt, 2); out.append(dict(date=d, desc=desc, amt=amt, bal=bal))
    return out

def fmt(x, th=',', dec='.'):
    s = f'{abs(x):,.2f}'.replace(',', '\x00').replace('.', dec).replace('\x00', th); return s

def sfmt(x, th=','):
    return ('-' if x < 0 else '') + fmt(x, th)

def pages(rows, per):
    return [rows[i:i + per] for i in range(0, len(rows), per)] or [[]]

def wrap(desc, n):
    words = desc.split(); lines = ['']
    for w in words:
        if len(lines[-1]) + len(w) + 1 > n: lines.append(w)
        else: lines[-1] = (lines[-1] + ' ' + w).strip()
    return lines

# ---------------------------------------------------------------- FNB-like: Cr suffix on credits and balances, dates without year, charges column
def fnb(name, start, end, opening, seed, corrupt=False, n=None):
    rows = txns(start, end, opening, seed, n)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); P = pages(rows, 18)
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 14); c.drawString(20*mm, H-20*mm, 'First National Bank')
        c.setFont('Helvetica', 8); c.drawString(20*mm, H-25*mm, 'FNB Business Cheque Account   Account Number : 62000000001   Branch Code : 250655')
        c.drawString(20*mm, H-29*mm, f'Statement Period : {start.day:02d} {start:%B %Y} to {end.day:02d} {end:%B %Y}')
        c.drawString(130*mm, H-29*mm, f'Statement Date : {end.day:02d} {end:%B %Y}')
        y = H-40*mm
        if pi == 0:
            c.setFont('Helvetica-Bold', 9); c.drawString(20*mm, y, 'Opening Balance'); c.drawRightString(150*mm, y, fmt(opening) + 'Cr'); y -= 8*mm
        c.setFont('Helvetica-Bold', 8)
        for x, t, al in [(20, 'Date', 'l'), (38, 'Description', 'l'), (130, 'Amount', 'r'), (160, 'Balance', 'r'), (190, 'Accrued Bank Charges', 'r')]:
            (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
        y -= 6*mm; c.setFont('Helvetica', 8)
        for ri, t in enumerate(pr):
            amt = t['amt']
            if corrupt and pi == 1 and ri == 2: amt = round(amt + 90, 2)   # a line the bank's own figures do not support
            c.drawString(20*mm, y, f"{t['date'].day:02d} {t['date']:%b}")
            lines = wrap(t['desc'], 48); c.drawString(38*mm, y, lines[0])
            c.drawRightString(130*mm, y, fmt(amt) + ('Cr' if amt > 0 else ''))
            c.drawRightString(160*mm, y, fmt(t['bal']) + ('Cr' if t['bal'] >= 0 else 'Dr'))
            if ri % 5 == 1: c.drawRightString(190*mm, y, '5.50')
            for l in lines[1:]: y -= 4*mm; c.drawString(38*mm, y, l)
            y -= 6*mm
        if pi == len(P)-1:
            y -= 4*mm; c.setFont('Helvetica-Bold', 9); c.drawString(20*mm, y, 'Closing Balance'); c.drawRightString(160*mm, y, fmt(rows[-1]['bal']) + ('Cr' if rows[-1]['bal'] >= 0 else 'Dr'))
        c.setFont('Helvetica', 6.5); c.drawString(20*mm, 12*mm, 'First National Bank - a division of FirstRand Bank Limited. An Authorised Financial Services and Credit Provider (NCRCP20).')
        c.drawRightString(190*mm, 12*mm, f'Page {pi+1} of {len(P)}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- Standard Bank-like: debits with trailing minus, date "MM DD" on the right, service fee column, overdraft
def stdbank(name, start, end, opening, seed):
    rows = txns(start, end, opening, seed, overdraft=True)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); P = pages(rows, 22)
    sgn = lambda v: fmt(v) + ('-' if v < 0 else '')
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 13); c.drawString(15*mm, H-18*mm, 'Standard Bank')
        c.setFont('Helvetica', 8); c.drawString(15*mm, H-24*mm, f'Statement from {start.day} {start:%B %Y} to {end.day} {end:%B %Y}')
        c.drawString(15*mm, H-28*mm, 'BUSINESS CURRENT ACCOUNT   Account Number 0012 345 678')
        y = H-40*mm; c.setFont('Helvetica-Bold', 7.5)
        for x, t in [(15, 'Details'), (105, 'Service'), (132, 'Debits'), (157, 'Credits'), (170, 'Date'), (197, 'Balance')]:
            (c.drawString if x in (15, 170) else c.drawRightString)(x*mm, y, t)
        c.drawRightString(105*mm, y-3*mm, 'Fee'); y -= 9*mm; c.setFont('Helvetica', 7.5)
        if pi == 0:
            c.drawString(15*mm, y, 'BALANCE BROUGHT FORWARD'); c.drawString(170*mm, y, f'{start.month:02d} {start.day:02d}'); c.drawRightString(197*mm, y, sgn(opening)); y -= 5*mm
        for t in pr:
            c.drawString(15*mm, y, t['desc'].upper()[:52])
            if t['amt'] < 0: c.drawRightString(132*mm, y, sgn(t['amt']))
            else: c.drawRightString(157*mm, y, fmt(t['amt']))
            c.drawString(170*mm, y, f"{t['date'].month:02d} {t['date'].day:02d}"); c.drawRightString(197*mm, y, sgn(t['bal'])); y -= 5*mm
        c.setFont('Helvetica', 6.5); c.drawString(15*mm, 10*mm, 'The Standard Bank of South Africa Limited (Reg. No. 1962/000738/06).'); c.drawRightString(195*mm, 10*mm, f'Page {pi+1}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- Absa-like: space thousands, separate debit and credit columns, charge column, brought forward row, wrapped descriptions
def absa(name, start, end, opening, seed, password=None):
    rows = txns(start, end, opening, seed)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4, encrypt=password); P = pages(rows, 20)
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 13); c.drawString(15*mm, H-18*mm, 'ABSA Bank')
        c.setFont('Helvetica', 8); c.drawString(15*mm, H-24*mm, 'Cheque Account Number: 40-5566-7788'); c.drawString(120*mm, H-24*mm, f'Issued on: {end:%d/%m/%Y}')
        y = H-36*mm; c.setFont('Helvetica-Bold', 7.5)
        for x, t, al in [(15, 'Date', 'l'), (35, 'Transaction Description', 'l'), (120, 'Charge', 'r'), (145, 'Debit Amount', 'r'), (170, 'Credit Amount', 'r'), (197, 'Balance', 'r')]:
            (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
        y -= 6*mm; c.setFont('Helvetica', 7.5)
        if pi == 0:
            c.drawString(15*mm, y, f'{start.day}/{start.month:02d}/{start.year}'); c.drawString(35*mm, y, 'Bal Brought Forward'); c.drawRightString(197*mm, y, fmt(opening, ' ')); y -= 5*mm
        for t in pr:
            c.drawString(15*mm, y, f"{t['date'].day}/{t['date'].month:02d}/{t['date'].year}")
            lines = wrap(t['desc'], 42); c.drawString(35*mm, y, lines[0])
            if t['amt'] < 0: c.drawRightString(145*mm, y, fmt(t['amt'], ' '))
            else: c.drawRightString(170*mm, y, fmt(t['amt'], ' '))
            c.drawRightString(197*mm, y, sfmt(t['bal'], ' '))
            for l in lines[1:]: y -= 3.8*mm; c.drawString(35*mm, y, l)
            y -= 5*mm
        c.setFont('Helvetica', 6.5); c.drawString(15*mm, 10*mm, 'Absa Bank Limited, Reg No 1986/004794/06. Authorised Financial Services Provider.'); c.drawRightString(197*mm, 10*mm, f'{pi+1}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- Capitec-like: money in / money out (negative) / fee (negative) all in the balance
def capitec(name, start, end, opening, seed):
    r = random.Random(seed+7); rows = txns(start, end, opening, seed); bal = opening
    for t in rows:
        t['fee'] = -round(r.choice([0, 0, 1.0, 2.5, 3.5]), 2) if t['amt'] < 0 else 0.0
        bal = round(bal + t['amt'] + t['fee'], 2); t['bal'] = bal
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); P = pages(rows, 24)
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 13); c.drawString(15*mm, H-18*mm, 'Capitec Business'); c.setFont('Helvetica', 8)
        c.drawString(15*mm, H-24*mm, f'Account 1234567890   From Date: {start:%d/%m/%Y}   To Date: {end:%d/%m/%Y}')
        if pi == 0: c.drawString(15*mm, H-28*mm, f'Opening Balance: R{fmt(opening, " ")}'); c.drawString(90*mm, H-28*mm, f'Closing Balance: R{sfmt(bal, " ")}')
        y = H-38*mm; c.setFont('Helvetica-Bold', 7.5)
        for x, t, al in [(15, 'Date', 'l'), (38, 'Description', 'l'), (130, 'Money In', 'r'), (152, 'Money Out', 'r'), (172, 'Fee*', 'r'), (197, 'Balance', 'r')]:
            (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
        y -= 6*mm; c.setFont('Helvetica', 7.5)
        for t in pr:
            c.drawString(15*mm, y, f"{t['date']:%d/%m/%Y}"); c.drawString(38*mm, y, t['desc'][:50])
            if t['amt'] > 0: c.drawRightString(130*mm, y, fmt(t['amt'], ' '))
            else: c.drawRightString(152*mm, y, '-' + fmt(t['amt'], ' '))
            if t['fee']: c.drawRightString(172*mm, y, '-' + fmt(t['fee'], ' '))
            c.drawRightString(197*mm, y, sfmt(t['bal'], ' ')); y -= 5.2*mm
        c.setFont('Helvetica', 6.5); c.drawString(15*mm, 10*mm, '* Includes VAT at 15%'); c.drawRightString(197*mm, 10*mm, f'Page {pi+1} of {len(P)}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- Zambian-bank-like: newest first, DD-MON-YY, value date and reference columns
def zanaco(name, start, end, opening, seed):
    rows = txns(start, end, opening, seed)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); P = pages(list(reversed(rows)), 26)
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 12); c.drawString(12*mm, H-16*mm, 'ZANACO - Zambia National Commercial Bank Plc'); c.setFont('Helvetica', 8)
        c.drawString(12*mm, H-22*mm, f'Account No: 0123456789012   Currency: ZMW   Period: {start:%d-%b-%Y} to {end:%d-%b-%Y}'.upper())
        if pi == 0: c.drawString(12*mm, H-27*mm, f'Opening Balance: ZMW {fmt(opening)}'); c.drawString(80*mm, H-27*mm, f'Closing Balance: ZMW {sfmt(rows[-1]["bal"])}')
        y = H-36*mm; c.setFont('Helvetica-Bold', 7)
        for x, t, al in [(12, 'Post Date', 'l'), (30, 'Value Date', 'l'), (48, 'Reference', 'l'), (72, 'Description', 'l'), (150, 'Debit', 'r'), (172, 'Credit', 'r'), (198, 'Balance', 'r')]:
            (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
        y -= 6*mm; c.setFont('Helvetica', 7)
        for i, t in enumerate(pr):
            d = t['date'].strftime('%d-%b-%y').upper(); c.drawString(12*mm, y, d); c.drawString(30*mm, y, d); c.drawString(48*mm, y, f'FT26{seed:03d}{i:04d}')
            c.drawString(72*mm, y, t['desc'][:40])
            c.drawRightString((150 if t['amt'] < 0 else 172)*mm, y, fmt(t['amt'])); c.drawRightString(198*mm, y, sfmt(t['bal'])); y -= 5*mm
        c.drawRightString(198*mm, 10*mm, f'Page {pi+1} of {len(P)}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- balance only at the end of each day, signed amounts, ISO dates, totals on the statement
def daily(name, start, end, opening, seed):
    rows = txns(start, end, opening, seed, n=45)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); P = pages(rows, 25)
    tin = sum(t['amt'] for t in rows if t['amt'] > 0); tout = -sum(t['amt'] for t in rows if t['amt'] < 0)
    for pi, pr in enumerate(P):
        c.setFont('Helvetica-Bold', 12); c.drawString(15*mm, H-16*mm, 'Stanbic Bank'); c.setFont('Helvetica', 8)
        c.drawString(15*mm, H-22*mm, f'Account number 9130000123456   {start:%Y-%m-%d} to {end:%Y-%m-%d}')
        y = H-32*mm
        if pi == 0:
            c.drawString(15*mm, y, f'Balance at start {fmt(opening)}'); c.drawString(70*mm, y, f'Total credits {fmt(tin)}'); c.drawString(120*mm, y, f'Total debits {fmt(tout)}'); y -= 4*mm
            c.drawString(15*mm, y, f'Balance at end {sfmt(rows[-1]["bal"])}'); y -= 8*mm
        c.setFont('Helvetica-Bold', 8)
        for x, t, al in [(15, 'Date', 'l'), (40, 'Narrative', 'l'), (160, 'Amount', 'r'), (195, 'Balance', 'r')]: (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
        y -= 6*mm; c.setFont('Helvetica', 8)
        for i, t in enumerate(pr):
            c.drawString(15*mm, y, f"{t['date']:%Y-%m-%d}"); c.drawString(40*mm, y, t['desc'][:60]); c.drawRightString(160*mm, y, ('-' if t['amt'] < 0 else '') + fmt(t['amt']))
            last = (i == len(pr)-1 and pi == len(P)-1) or (rows.index(t)+1 < len(rows) and rows[rows.index(t)+1]['date'] != t['date'])
            if last: c.drawRightString(195*mm, y, ('-' if t['bal'] < 0 else '') + fmt(t['bal']))
            y -= 5*mm
        c.drawRightString(195*mm, 10*mm, f'Page {pi+1}'); c.showPage()
    c.save(); return rows

# ---------------------------------------------------------------- no balance column at all
def nobal(name, start, end, opening, seed):
    rows = txns(start, end, opening, seed, n=20)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    c.setFont('Helvetica-Bold', 12); c.drawString(15*mm, H-16*mm, 'Nedbank'); c.setFont('Helvetica', 8)
    c.drawString(15*mm, H-22*mm, f'Account 1122334455   Statement period {start:%d %b %Y} - {end:%d %b %Y}')
    c.drawString(15*mm, H-27*mm, f'Opening balance R {fmt(opening)}'); c.drawString(80*mm, H-27*mm, f'Closing balance R {"-" if rows[-1]["bal"]<0 else ""}{fmt(rows[-1]["bal"])}')
    y = H-38*mm; c.setFont('Helvetica-Bold', 8)
    for x, t, al in [(15, 'Tran date', 'l'), (40, 'Description', 'l'), (170, 'Amount (R)', 'r')]: (c.drawString if al == 'l' else c.drawRightString)(x*mm, y, t)
    y -= 6*mm; c.setFont('Helvetica', 8)
    for t in rows:
        c.drawString(15*mm, y, f"{t['date']:%d %b %Y}"); c.drawString(40*mm, y, t['desc'][:60]); c.drawRightString(170*mm, y, ('-' if t['amt'] < 0 else '') + fmt(t['amt'])); y -= 5*mm
    c.showPage(); c.save(); return rows

# ---------------------------------------------------------------- a scanned statement: an image with no text
def scanned(name):
    from reportlab.lib.utils import ImageReader
    from PIL import Image, ImageDraw
    im = Image.new('L', (1240, 1754), 255); d = ImageDraw.Draw(im)
    for i in range(30): d.text((80, 120 + i*40), f'2026-03-{i+1:02d}   Some transaction          {100+i*7}.00     {5000+i*50}.00', fill=0)
    p = f'{OUT}/_scan.png'; im.save(p)
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); c.drawImage(ImageReader(p), 0, 0, W, H); c.showPage(); c.save(); os.remove(p)

D = dt.date
man = {}
r_feb = fnb('fnb_2026_02', D(2026, 2, 1), D(2026, 2, 28), 45210.30, 11)
r_mar = fnb('fnb_2026_03', D(2026, 3, 1), D(2026, 3, 31), r_feb[-1]['bal'], 12)
r_apr = fnb('fnb_2026_04', D(2026, 4, 1), D(2026, 4, 30), r_mar[-1]['bal'], 13)
fnb('fnb_2026_06_gap', D(2026, 6, 1), D(2026, 6, 30), 88000.00, 16)
fnb('fnb_corrupt', D(2026, 5, 1), D(2026, 5, 31), 10000.00, 14, corrupt=True)
man['stdbank'] = stdbank('stdbank_2026_02', D(2026, 2, 1), D(2026, 2, 28), 12000.00, 21)
man['absa'] = absa('absa_2026_03', D(2026, 3, 1), D(2026, 3, 31), 150321.44, 31)
absa('absa_protected', D(2026, 3, 1), D(2026, 3, 31), 150321.44, 31, password='8001015009087')
man['capitec'] = capitec('capitec_2026_03', D(2026, 3, 1), D(2026, 3, 31), 8123.10, 41)
man['zanaco'] = zanaco('zanaco_2026_03', D(2026, 3, 1), D(2026, 3, 31), 64000.00, 51)
man['daily'] = daily('stanbic_daily_2026_03', D(2026, 3, 1), D(2026, 3, 31), 20500.00, 61)
man['nobal'] = nobal('nedbank_nobalance_2026_03', D(2026, 3, 1), D(2026, 3, 31), 3000.00, 71)
scanned('scanned_statement')
import json
exp = {k: dict(n=len(v) + (sum(1 for t in v if t.get('fee')) if k == 'capitec' else 0), net=round(sum(t['amt'] + t.get('fee', 0) for t in v), 2), closing=v[-1]['bal']) for k, v in man.items()}
exp['fnb_2026_02'] = dict(n=len(r_feb), net=round(sum(t['amt'] for t in r_feb), 2), closing=r_feb[-1]['bal'])
exp['fnb_2026_03'] = dict(n=len(r_mar), net=round(sum(t['amt'] for t in r_mar), 2), closing=r_mar[-1]['bal'])
exp['fnb_2026_04'] = dict(n=len(r_apr), net=round(sum(t['amt'] for t in r_apr), 2), closing=r_apr[-1]['bal'])
def lines(v, fees=False):
    out = []
    for t in v:
        out.append([t['date'].isoformat(), round(t['amt'], 2), t['desc']])
        if fees and t.get('fee'): out.append([t['date'].isoformat(), round(t['fee'], 2), 'Bank fee: ' + t['desc']])
    return out
for k, v in man.items(): exp[k]['rows'] = lines(v, k == 'capitec')
exp['fnb_2026_03']['rows'] = lines(r_mar)
json.dump(exp, open(f'{OUT}/expected.json', 'w'), indent=1)
print('written', sorted(os.listdir(OUT)))
