#!/usr/bin/env python3
"""Makes the bank-statement test files (all made up, no real customer data) in /tmp/claude-0/stm:
PDF statements in the layouts Zambian banks use, plus expected.json with what the reader must find.
Run:  python3 -I /home/claude/harness/mkstm.py     (same output every time: fixed seed)"""
import json, os, random, io
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

OUT = '/tmp/claude-0/stm'
os.makedirs(OUT, exist_ok=True)
W, H = A4
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
DAYS = {2: 28, 3: 31, 4: 30}
fmt = lambda v: f'{abs(v):,.2f}'

OUTGO = ['ZESCO prepaid units', 'ZRA VAT payment', 'NAPSA contributions', 'NHIMA contributions', 'Salaries transfer', 'Airtel Money cash out',
         'POS purchase Manda Hill', 'Lusaka Water bill', 'Fuel Kafue Road', 'Office rent Cairo Road', 'Internet subscription', 'Supplier payment Chilanga Packaging',
         'Monthly service fee', 'Cheque 000', 'Insurance premium', 'Supplier payment Copperbelt Bottlers']
INCOME = ['Deposit Kabwe Wholesalers', 'Transfer from Ndola Fresh Mart', 'MTN MoMo collection', 'Cash deposit Kamwala branch', 'Deposit Chipata Traders',
          'Transfer from Kitwe Supermarket', 'Card settlement', 'Deposit Livingstone Lodge']


def month(seed, y, m, opening, n):
    """n made-up transactions for one month: [date, signed amount, description, running balance]"""
    r = random.Random(seed)
    days = sorted(r.randint(1, DAYS[m]) for _ in range(n))
    rows, bal = [], opening
    for i, d in enumerate(days):
        if r.random() < 0.38 or bal < 20000:
            amt = round(r.uniform(1500, 48000), 2); desc = r.choice(INCOME)
        else:
            amt = -round(r.uniform(120, 15000), 2); desc = r.choice(OUTGO)
            if desc == 'Cheque 000': desc += str(r.randint(100, 999))
        bal = round(bal + amt, 2)
        rows.append([f'{y}-{m:02d}-{d:02d}', amt, f'{desc} {y % 100}{m:02d}{i + 1:02d}', bal])
    return rows


def head(c, bank, lines):
    c.setFont('Helvetica-Bold', 15); c.drawString(40, H - 50, bank)
    c.setFont('Helvetica', 9); y = H - 70
    for t in lines: c.drawString(40, y, t); y -= 13
    return y - 12


def table(c, y, cols, hdr, data, bank=None, lines=None, foot=None):
    """cols: [(x, 'l'|'r')] · hdr: header words · data: rows of cell texts"""
    def header(y):
        c.setFont('Helvetica-Bold', 8.5)
        for (x, al), t in zip(cols, hdr): (c.drawRightString if al == 'r' else c.drawString)(x, y, t)
        c.line(40, y - 4, W - 40, y - 4); c.setFont('Helvetica', 8.5); return y - 17
    y = header(y)
    for row in data:
        if y < 70:
            c.showPage(); y = header(H - 60)
        for (x, al), t in zip(cols, row):
            if t: (c.drawRightString if al == 'r' else c.drawString)(x, y, t)
        y -= 14
    if foot:
        y -= 6; c.setFont('Helvetica-Bold', 8.5)
        for label, val in foot: c.drawString(40, y, label); c.drawRightString(W - 45, y, val); y -= 14
    c.showPage(); c.save()


EXP = {}


def expect(key, rows, opening, extra=None):
    EXP[key] = dict(n=len(rows), net=round(sum(r[1] for r in rows), 2), opening=opening, closing=rows[-1][3], rows=[[r[0], r[1], r[2]] for r in rows], **(extra or {}))


def dmy(iso): return f'{iso[8:10]}/{iso[5:7]}/{iso[0:4]}'
def dmon(iso, year=True): return f'{iso[8:10]} {MON[int(iso[5:7]) - 1]}' + (f' {iso[0:4]}' if year else '')


def zanaco(name, y, m, opening, rows, acc, corrupt=None):
    """Debit, credit and balance columns; dd/mm/yyyy dates"""
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    yy = head(c, 'Zanaco', ['Zambia National Commercial Bank Plc', 'Business Current Account', f'Account number: {acc}', 'Account name: Example Limited',
                            f'Statement period: 01 {MON[m - 1]} {y} to {DAYS[m]} {MON[m - 1]} {y}', 'Currency: ZMW'])
    data = [['', 'Opening balance', '', '', fmt(opening)]]
    for i, (d, a, t, b) in enumerate(rows):
        shown = a + 90 if corrupt == i else a          # the corrupted file prints one payment K90 too small
        data.append([dmy(d), t, fmt(shown) if a < 0 else '', fmt(shown) if a > 0 else '', fmt(b)])
    data.append(['', 'Closing balance', '', '', fmt(rows[-1][3])])
    table(c, yy, [(40, 'l'), (105, 'l'), (385, 'r'), (465, 'r'), (550, 'r')], ['Date', 'Description', 'Debit', 'Credit', 'Balance'], data)


def stanbic(name, y, m, opening, rows, acc):
    """One amount column: payments carry a minus sign; dd Mon yyyy dates"""
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    yy = head(c, 'Stanbic Bank Zambia Limited', ['Business Current Account statement', f'Account number: {acc}', 'Example Limited',
                                                  f'Statement from 01 {MON[m - 1]} {y} to {DAYS[m]} {MON[m - 1]} {y}'])
    data = [['', 'Balance brought forward', '', fmt(opening)]] + [[dmon(d), t, ('-' if a < 0 else '') + fmt(a), fmt(b)] for d, a, t, b in rows] + [['', 'Balance carried forward', '', fmt(rows[-1][3])]]
    table(c, yy, [(40, 'l'), (115, 'l'), (455, 'r'), (550, 'r')], ['Date', 'Transaction details', 'Amount', 'Balance'], data)


def stanbic_daily(name, y, m, opening, rows, acc):
    """Debit and credit columns; the balance is printed once a day, on the day's last line"""
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    yy = head(c, 'Stanbic Bank Zambia Limited', ['Enterprise Account', f'Account number: {acc}', f'Statement from 01 {MON[m - 1]} {y} to {DAYS[m]} {MON[m - 1]} {y}'])
    data = [['', 'Opening balance', '', '', fmt(opening)]]
    for i, (d, a, t, b) in enumerate(rows):
        last = i == len(rows) - 1 or rows[i + 1][0] != d
        data.append([dmon(d), t, fmt(a) if a < 0 else '', fmt(a) if a > 0 else '', fmt(b) if last else ''])
    data.append(['', 'Closing balance', '', '', fmt(rows[-1][3])])
    table(c, yy, [(40, 'l'), (115, 'l'), (385, 'r'), (465, 'r'), (550, 'r')], ['Date', 'Transaction details', 'Withdrawals', 'Deposits', 'Balance'], data)


def indo_nobalance(name, y, m, opening, rows, acc):
    """Money out and money in, no balance column: only the totals can be checked"""
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    yy = head(c, 'Indo Zambia Bank Limited', ['Transaction list', f'Account number: {acc}', f'Period: 01/{m:02d}/{y} to {DAYS[m]}/{m:02d}/{y}'])
    data = [[dmy(d), t, fmt(a) if a < 0 else '', fmt(a) if a > 0 else ''] for d, a, t, b in rows]
    foot = [('Opening balance', fmt(opening)), ('Total debits', fmt(sum(-r[1] for r in rows if r[1] < 0))), ('Total credits', fmt(sum(r[1] for r in rows if r[1] > 0))), ('Closing balance', fmt(rows[-1][3]))]
    table(c, yy, [(40, 'l'), (105, 'l'), (455, 'r'), (550, 'r')], ['Date', 'Narration', 'Money out', 'Money in'], data, foot=foot)


def access_newest_first(name, y, m, opening, rows, acc):
    """Newest transaction first; amounts marked DR or CR"""
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4)
    yy = head(c, 'Access Bank Zambia', ['Account statement', f'Account No: {acc}', f'Period: 01-{MON[m - 1]}-{y} to {DAYS[m]}-{MON[m - 1]}-{y}',
                                         f'Opening balance: {fmt(opening)}', f'Closing balance: {fmt(rows[-1][3])}'])
    data = [[f'{d[8:10]}-{MON[int(d[5:7]) - 1]}-{d[0:4]}', t, fmt(a) + (' DR' if a < 0 else ' CR'), fmt(b)] for d, a, t, b in reversed(rows)]
    table(c, yy, [(40, 'l'), (115, 'l'), (455, 'r'), (550, 'r')], ['Date', 'Particulars', 'Amount', 'Balance'], data)


def scanned(name):
    """A picture of a statement: no text in the PDF at all"""
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1240, 1754), 'white'); d = ImageDraw.Draw(im)
    d.text((80, 80), 'Zanaco  statement (photographed)', fill='black')
    for i in range(30): d.line((80, 200 + i * 40, 1160, 200 + i * 40), fill=(170, 170, 170))
    buf = io.BytesIO(); im.save(buf, 'PNG'); buf.seek(0)
    from reportlab.lib.utils import ImageReader
    c = canvas.Canvas(f'{OUT}/{name}.pdf', pagesize=A4); c.drawImage(ImageReader(buf), 0, 0, W, H); c.showPage(); c.save()


ZAN, STB = '5712345600117', '9130004455667'
# three months that follow on from each other
o = 152340.55
for m, n in ((2, 29), (3, 31), (4, 27)):
    rows = month(100 + m, 2026, m, o, n); zanaco(f'zanaco_2026_{m:02d}', 2026, m, o, rows, ZAN); expect(f'zanaco_2026_{m:02d}', rows, o, dict(account=ZAN))
    if m == 3:
        k = next(i for i, r in enumerate(rows) if r[1] < -200); zanaco('zanaco_corrupt', 2026, 3, o, rows, ZAN, corrupt=k); EXP['zanaco_corrupt'] = dict(line=k)
    o = rows[-1][3]
rows = month(201, 2026, 3, 48210.10, 24); stanbic('stanbic_2026_03', 2026, 3, 48210.10, rows, STB); expect('stanbic_2026_03', rows, 48210.10, dict(account=STB))
rows = month(202, 2026, 3, 9900.00, 28); stanbic('_plain', 2026, 3, 9900.00, rows, '9130009988776'); expect('stanbic_protected', rows, 9900.00, dict(password='kwacha-2026'))
import pikepdf
with pikepdf.open(f'{OUT}/_plain.pdf') as pdf: pdf.save(f'{OUT}/stanbic_protected.pdf', encryption=pikepdf.Encryption(user='kwacha-2026', owner='owner-kwacha-2026', R=4))
os.remove(f'{OUT}/_plain.pdf')
rows = month(203, 2026, 3, 30500.25, 33); stanbic_daily('stanbic_daily_2026_03', 2026, 3, 30500.25, rows, '9130002211334'); expect('stanbic_daily_2026_03', rows, 30500.25)
rows = month(204, 2026, 3, 71200.00, 22); indo_nobalance('indo_nobalance_2026_03', 2026, 3, 71200.00, rows, '0092100456781'); expect('indo_nobalance_2026_03', rows, 71200.00, dict(status='totals'))
rows = month(205, 2026, 3, 15875.40, 26); access_newest_first('access_2026_03', 2026, 3, 15875.40, rows, '0040123456789'); expect('access_2026_03', rows, 15875.40)
scanned('scanned_statement')
json.dump(EXP, open(f'{OUT}/expected.json', 'w'), indent=1)
print('made', len([f for f in os.listdir(OUT) if f.endswith('.pdf')]), 'statements in', OUT)
