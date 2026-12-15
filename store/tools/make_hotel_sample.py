"""Builds store/hotel_sample.json: the demo company of the Hotels & Guest Houses system ("Example Guest House", a small generic guest house).
Starts from the engine's own sample structure (books/sample_books.json), trims the chart to a guest house's, and generates a year of bookings, folios, invoices, deposits,
payments, commissions, payroll and running costs. Generic: no country, grading scheme or levy.
Run: python3 store/tools/make_hotel_sample.py"""
import json, os, copy, random, datetime
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..')
src = json.load(open(os.path.join(R, 'books', 'sample_books.json')))
random.seed(23)
r2 = lambda x: round(x + 1e-9, 2)
YEAR = 2026
def D(m, d): return '%d-%02d-%02d' % (YEAR, m, d)
def addd(iso, n): return (datetime.date.fromisoformat(iso) + datetime.timedelta(days=n)).isoformat()
def eom(m): return D(m, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])
TODAY = D(12, 15)
# ---------- chart ----------
KEEP = ['BS-0010', 'BS-0015', 'BS-0020', 'BS-0025', 'BS-0030', 'BS-0110', 'BS-0115', 'BS-0120', 'BS-0125', 'BS-0130', 'BS-0215', 'BS-0315', 'BS-0900', 'BS-0905', 'BS-1100', 'BS-1300', 'BS-1305',
        'BS-1700', 'BS-1805', 'BS-2000', 'BS-BB1', 'BS-BB2', 'BS-BB3', 'BS-BPC', 'BS-BJC', 'BS-STG', 'BS-RCG', 'BS-PAG', 'BS-RTG', 'BS-1320', 'BS-1330', 'BS-1331', 'BS-1332', 'BS-1335', 'BS-1336', 'BS-9990', 'BS-9999',
        'IS-0105', 'IS-0110', 'IS-0115', 'IS-0120', 'IS-0205', 'IS-0210', 'IS-0215', 'IS-0290', 'IS-0299', 'IS-0305', 'IS-0310', 'IS-0315', 'IS-0325', 'IS-0330', 'IS-0340', 'IS-0345', 'IS-0350', 'IS-0355', 'IS-0360', 'IS-0365',
        'IS-0370', 'IS-0375', 'IS-0380', 'IS-0385', 'IS-0390', 'IS-0405', 'IS-0410', 'IS-0415', 'IS-0505', 'IS-0605', 'IS-0700', 'IS-0800', 'IS-0900', 'IS-0915']
REN = {'IS-0105': 'Room revenue', 'IS-0110': 'Food and beverages', 'IS-0115': 'Laundry, transfers and other services', 'IS-0120': 'Conferences and events', 'IS-0205': 'Cost of food and beverages',
       'IS-0210': 'Direct room costs', 'IS-0215': 'Cost of other services', 'IS-0299': 'Other direct costs', 'IS-0405': 'Salaries and wages - housekeeping and kitchen', 'IS-0410': 'Salaries and wages - front desk and management',
       'IS-0350': 'Rent of premises', 'BS-RTG': 'Accumulated profit', 'BS-2000': 'Owners capital', 'BS-RCG': 'Receivables control (guests and agents)', 'BS-BB1': 'AAA Bank Business Cheque', 'IS-0330': 'Cleaning and consumables'}
NEW = {'IS-0326': 'Linen, laundry and housekeeping supplies', 'IS-0327': 'Booking platform commissions', 'IS-0328': 'Tourism levies and licences', 'IS-0329': 'Guest amenities and breakfast supplies'}
sa = {a['acc']: a for a in src['accounts']}; scl = {c['code']: c for c in src['classes']}
accounts = []
for k in KEEP:
    a = copy.deepcopy(sa[k]);
    if k in REN: a['desc'] = REN[k]
    accounts.append(a)
for k, d in NEW.items(): accounts.append({'acc': k, 'desc': d, 'cls': 'I-S' + k[3:] + 'G'})
classes = {}
for a in accounts:
    if a['acc'] in NEW: classes[a['cls']] = {'code': a['cls'], 'desc': a['desc'], 'role': 'opex', 'cat': 'operating', 'fn': 'admin', 'nature': ''}
    else: classes[a['cls']] = copy.deepcopy(scl[a['cls']])
for a in accounts:
    c = classes[a['cls']]
    if a['acc'] in ('IS-0105', 'IS-0110', 'IS-0115', 'IS-0120'): c['desc'] = REN[a['acc']]
classes['I-02G']['desc'] = 'Cost of sales'
# a write-off account for what the payers refuse and the patient cannot pay
accounts.append({'acc': 'IS-0820', 'desc': 'Commissions and refunds written off', 'cls': 'I-S0820G'})
classes['I-S0820G'] = {'code': 'I-S0820G', 'desc': 'Commissions and refunds written off', 'role': 'opex', 'cat': 'operating', 'fn': 'admin', 'nature': ''}
classes = list(classes.values())

# ---------- opening position, 31 Dec previous year ----------
OPEN = {'BS-0010': 40000, 'BS-0110': -16000, 'BS-0015': 12000, 'BS-0115': -5000, 'BS-0020': 8000, 'BS-0120': -4000, 'BS-0025': 14000, 'BS-0125': -8000, 'BS-0030': 30000, 'BS-0130': -12000,
        'BS-0905': 900, 'BS-BB1': 21000, 'BS-BB2': 12000, 'BS-BPC': 300, 'BS-1300': -1400, 'BS-1305': -700, 'BS-2000': -50000}
PY = {'IS-0105': -112000, 'IS-0110': -19000, 'IS-0115': -4200, 'IS-0120': -3000, 'IS-0900': -900, 'IS-0915': -700, 'IS-0205': 8200, 'IS-0215': 1100, 'IS-0405': 18500, 'IS-0410': 13500, 'IS-0415': 900,
      'IS-0305': 2600, 'IS-0310': 6200, 'IS-0315': 1200, 'IS-0325': 2200, 'IS-0330': 5200, 'IS-0340': 3600, 'IS-0345': 1200, 'IS-0350': 16800, 'IS-0355': 200, 'IS-0360': 800, 'IS-0365': 900, 'IS-0370': 1100,
      'IS-0375': 2900, 'IS-0380': 700, 'IS-0385': 600, 'IS-0390': 6800, 'IS-0505': 3200, 'IS-0820': 500, 'IS-0299': 2800, 'IS-0326': 3400, 'IS-0327': 9800, 'IS-0328': 1500, 'IS-0329': 4200}
bs_py = dict(OPEN); bs_py['BS-RCG'] = 1650; bs_py['BS-PAG'] = -900
profit_py = -sum(PY.values())
rt_open = -sum(bs_py.values())
tb = {}
for k, v in bs_py.items(): tb[k] = {'cy': 0, 'py': v, 'ppy': round(v * 0.94)}
tb['BS-RTG'] = {'cy': 0, 'py': round(rt_open + profit_py, 2), 'ppy': 0}
for k, v in PY.items(): tb[k] = {'cy': 0, 'py': v, 'ppy': round(v * 0.9)}
ppy_profit = -sum(v['ppy'] for k, v in tb.items() if k.startswith('IS'))
tb['BS-RTG']['ppy'] = round(-((-rt_open) - profit_py - ppy_profit), 2)
tb['BS-BB2']['ppy'] = round(-sum(v['ppy'] for k, v in tb.items() if k != 'BS-BB2'), 2)
for a in accounts: tb.setdefault(a['acc'], {'cy': 0, 'py': 0, 'ppy': 0})



# ---------- people, rooms ----------
GUESTS = ['Amara Okafor', 'Daniel Mwansa', 'Sarah Whitfield', 'Kwame Asante', 'Joseph Phiri', 'Peter Hansen', 'Mary Tembo', 'Samuel Adeyemi', 'Esther Kamau', 'Brightline Travel Ltd', 'Riverside Safaris Ltd', 'Naledi Sithole',
          'Lucas Meyer', 'Fatima Hassan', 'Tendai Moyo', 'Olivia Brandt', 'Ibrahim Sule', 'Grace Chanda']
customers = [{'id': 'C%d' % (i + 1), 'code': 'GST%03d' % (i + 1), 'name': n, 'contact': '', 'email': '', 'phone': '555 04%02d' % i, 'vatNo': '', 'address': '', 'terms': 0, 'creditLimit': 0, 'active': True, 'notes': ''} for i, n in enumerate(GUESTS)]
suppliers = [{'id': 'S%d' % (i + 1), 'code': 'SUP%02d' % (i + 1), 'name': n, 'terms': 30, 'notes': '', 'contact': 'Accounts', 'email': 'accounts@%s.example.com' % n.split()[0].lower(), 'phone': '555 05%02d' % i,
              'vatNo': '', 'address': 'Riverside', 'active': True} for i, n in enumerate(['Linen and Laundry Supplies', 'Lakeside Property Rentals', 'City Power and Water', 'SafeGuard Insurance', 'Fresh Produce Traders', 'Office Supplies Ltd'])]
banks = [copy.deepcopy(b) for b in src['books']['banks'][:3]] + [copy.deepcopy(src['books']['banks'][3])]
for b in banks: b.pop('branch', None)
TYPES = [{'id': 'RT1', 'name': 'Standard room', 'rate': 70, 'sleeps': 2, 'notes': 'Garden view'}, {'id': 'RT2', 'name': 'Deluxe room', 'rate': 95, 'sleeps': 2, 'notes': 'Balcony and kitchenette'}, {'id': 'RT3', 'name': 'Family suite', 'rate': 140, 'sleeps': 4, 'notes': 'Two bedrooms'}]
ROOMS = []
for i, (no, t) in enumerate([('1', 'RT1'), ('2', 'RT1'), ('3', 'RT1'), ('4', 'RT1'), ('5', 'RT1'), ('6', 'RT2'), ('7', 'RT2'), ('8', 'RT2'), ('9', 'RT2'), ('10', 'RT3'), ('11', 'RT3'), ('12', 'RT3')]):
    ROOMS.append({'id': 'RM%d' % (i + 1), 'no': no, 'type': t, 'oos': False, 'hk': 'clean', 'cf': {}})
RATE = {t['id']: t['rate'] for t in TYPES}
ROOMTYPE = {r['id']: r['type'] for r in ROOMS}
counter = {'n': 100}
def nid(p): counter['n'] += 1; return p + str(counter['n'])
docs = {k: [] for k in src['books']['docs']}
seqn = {}
PRE = {'quote': 'QUO', 'inv': 'INV', 'rcp': 'RCP', 'sinv': 'SIN', 'spay': 'PAY', 'bank': 'BNK', 'trf': 'TRF', 'jnl': 'JNL', 'payrun': 'PR', 'obc': 'OBC', 'obs': 'OBS', 'adj': 'ADJ', 'crn': 'CRN'}
def add(kind, d):
    seqn[kind] = seqn.get(kind, 0) + 1; d.setdefault('id', nid(kind)); d['no'] = PRE[kind] + '%04d' % seqn[kind]; d.setdefault('status', 'posted'); docs[kind].append(d); return d

# opening journal; receivables and payables are carried by opening documents
lines = [{'acc': k, 'dr': v if v > 0 else 0, 'cr': -v if v < 0 else 0} for k, v in OPEN.items()]
rest = sum(l['dr'] - l['cr'] for l in lines)
lines.append({'acc': 'BS-9990', 'dr': 750, 'cr': 0})
need = rest + 750
lines.append({'acc': 'BS-RTG', 'dr': 0, 'cr': need})
add('jnl', {'date': addd(D(1, 1), -1), 'ref': 'Opening balances', 'opening': True, 'lines': lines})
docs['obc'] = [{'date': addd(D(1, 1), -1), 'due': D(1, 30), 'cust': 'C1', 'amount': 1650, 'ref': 'Balance brought forward', 'id': 'obc1', 'no': 'OBC0001', 'status': 'posted'}]
docs['obs'] = [{'date': addd(D(1, 1), -1), 'due': D(1, 30), 'supp': 'S1', 'amount': 900, 'ref': 'Balance brought forward', 'id': 'obs1', 'no': 'OBS0001', 'status': 'posted'}]
seqn['obc'] = 1; seqn['obs'] = 1
add('rcp', {'date': D(2, 12), 'cust': 'C1', 'bank': 'B1', 'amount': 1650, 'ref': 'Payment of balance brought forward', 'alloc': [{'doc': 'obc1', 'amount': 1650}]})
add('spay', {'date': D(1, 28), 'supp': 'S1', 'bank': 'B1', 'amount': 900, 'ref': 'EFT balance brought forward', 'alloc': [{'doc': 'obs1', 'amount': 900}]})


# ---------- purchases, bank, payroll, depreciation ----------
def sinv(m, d, su, acc, a, ref, desc):
    return add('sinv', {'date': D(m, d), 'supp': su, 'ref': ref, 'due': addd(D(m, d), 30), 'lines': [{'desc': desc, 'qty': 1, 'price': r2(a), 'tax': 'N', 'acc': acc}]})
def spay(i, m, d):
    a = i['lines'][0]['price']; add('spay', {'date': D(m, d), 'supp': i['supp'], 'bank': 'B1', 'amount': a, 'ref': 'EFT ' + i['ref'], 'alloc': [{'doc': i['id'], 'amount': a}]})
def bank(m, d, dr, acc, a, payee, ref):
    return add('bank', {'date': D(m, d), 'bank': 'B1', 'dir': dr, 'payee': payee, 'ref': ref, 'lines': [{'acc': acc, 'desc': ref, 'amount': r2(a), 'tax': 'N'}]})
for m in range(1, 13):
    r = sinv(m, 2, 'S2', 'IS-0350', 1400, 'Rent %d' % m, 'Rent of the premises'); spay(r, m, 27) if m < 12 else None
    u = sinv(m, 9, 'S3', 'IS-0390', 420 + (m % 3) * 30, 'Account %d' % m, 'Electricity and water'); spay(u, m, 25) if m < 12 else None
    f = sinv(m, 6, 'S5', 'IS-0205', 650 + m * 12, 'Produce %d' % m, 'Food and breakfast supplies'); spay(f, m, 26) if m < 12 else None
    l = sinv(m, 12, 'S1', 'IS-0326', 260 + (m % 4) * 20, 'Linen %d' % m, 'Linen, laundry and housekeeping supplies'); spay(l, m, 28) if m < 12 else None
    bank(m, 29, 'out', 'IS-0315', 88 + m, 'AAA Bank', 'Bank charges'); bank(m, 20, 'out', 'IS-0375', 150, 'Telecoms', 'Telephone and internet')
    bank(m, 14, 'out', 'IS-0330', 190 + (m % 3) * 20, 'Cleaning supplies', 'Cleaning'); bank(m, 16, 'out', 'IS-0329', 120 + (m % 4) * 15, 'Wholesaler', 'Guest amenities')
    bank(m, 28, 'in', 'IS-0915', 55 + m * 2, 'AAA Bank', 'Interest on savings')
sp = sinv(3, 15, 'S4', 'IS-0340', 2900, 'Policy 2026', 'Annual insurance'); spay(sp, 3, 30)
bank(4, 6, 'out', 'IS-0328', 600, 'Tourism board', 'Annual licence and levy'); bank(5, 12, 'out', 'IS-0310', 700, 'Online directory', 'Advertising')
bank(8, 20, 'out', 'IS-0380', 500, 'Training provider', 'Hospitality training'); bank(9, 9, 'out', 'BS-0025', 2400, 'Computer shop', 'New front desk computer')
bank(6, 18, 'out', 'IS-0325', 900, 'IT support', 'Booking system support')
bank(2, 24, 'in', 'IS-0900', 300, 'Tour operator', 'Sundry income')
employees = []
for i, (f, l, t, acc, bas) in enumerate([('Thandi', 'Moyo', 'Housekeeper', 'IS-0405', 1100), ('Joel', 'Banda', 'Cook', 'IS-0405', 1000), ('Grace', 'Phiri', 'Front desk and manager', 'IS-0410', 1700)]):
    employees.append({'id': 'E%d' % (i + 1), 'code': 'EMP%02d' % (i + 1), 'first': f, 'last': l, 'title': t, 'dob': '198%d-0%d-15' % (i, i + 1), 'idNo': '', 'taxNo': '', 'start': '202%d-03-01' % (i % 4), 'costAcc': acc,
                      'pensionEe': 0, 'pensionEr': 0, 'medicalMembers': 0, 'medicalEe': 0, 'medicalEr': 0, 'bank': {'name': 'AAA Bank', 'account': '1400010%02d' % i}, 'active': True, 'basic': bas})
def calc(b):
    g = float(b); pa = round(g * 0.1, 2); u = round(g * 0.01, 2)
    return {'basic': g, 'allowances': [], 'overtime': 0, 'commission': 0, 'bonus': 0, 'gross': g, 'pensionEe': 0, 'pensionEr': 0, 'medicalEe': 0, 'medicalEr': 0, 'deductions': [], 'paye': pa, 'uifEe': u, 'uifEr': u,
            'sdl': 0, 'napsaEe': 0, 'napsaEr': 0, 'nhimaEe': 0, 'nhimaEr': 0, 'socialEe': 0, 'socialEr': 0, 'levy': 0, 'taxable': g, 'totalDeductions': round(pa + u, 2), 'net': round(g - pa - u, 2), 'employerCost': u}
for m in range(1, 13):
    add('payrun', {'date': D(m, 25), 'period': '%d-%02d' % (YEAR, m), 'status': 'paid', 'paid': {'bank': 'B1', 'date': D(m, 25)}, 'lines': [{'emp': e['id'], 'calc': calc(e['basic'])} for e in employees]})
tot = sum(e['basic'] for e in employees)
for m in range(1, 12):
    add('bank', {'date': D(m + 1, 7), 'bank': 'B1', 'dir': 'out', 'payee': 'Tax authority', 'ref': 'Income tax on pay %d' % m, 'lines': [{'acc': 'BS-1330', 'desc': 'Income tax on pay', 'amount': r2(tot * 0.1), 'tax': 'N'}, {'acc': 'BS-1331', 'desc': 'Social security', 'amount': r2(tot * 0.02), 'tax': 'N'}]})
DEP = {'BS-0110': 70, 'BS-0115': 25, 'BS-0120': 17, 'BS-0125': 60, 'BS-0130': 120}
for m in range(1, 13):
    ls = []
    for a, v in DEP.items(): ls += [{'acc': 'IS-0505', 'dr': v, 'desc': 'Depreciation'}, {'acc': a, 'cr': v}]
    add('jnl', {'date': eom(m), 'ref': 'Depreciation %d' % m, 'lines': ls})
add('jnl', {'date': eom(12), 'ref': 'Year-end accruals and prepayments', 'lines': [{'acc': 'IS-0305', 'dr': 700, 'desc': 'Accounting fees'}, {'acc': 'BS-1300', 'cr': 700}, {'acc': 'BS-0905', 'dr': 900}, {'acc': 'IS-0340', 'cr': 900, 'desc': 'Insurance prepaid'}]})


# ---------- a year of stays ----------
SRCS = ['Direct', 'Phone', 'Website', 'Booking platform', 'Walk-in']
res = []; occupied = {}   # room -> list of (in,out)
def free(room, i, o): return all(o <= a or i >= b for a, b in occupied.get(room, []))
def stay(room, i, o, guest, how, status, extras=None, dep=0, rate=None):
    rate = rate if rate is not None else RATE[ROOMTYPE[room]]
    occupied.setdefault(room, []).append((i, o))
    r = {'id': 'RV%d' % (len(res) + 1), 'no': 'RES%04d' % (len(res) + 1), 'guest': guest, 'room': room, 'in': i, 'out': o, 'adults': 2, 'status': status, 'rate': rate, 'source': how, 'notes': '', 'x': extras or [], 'deps': [], 'cf': {}}
    res.append(r); return r
def nights(r): return (datetime.date.fromisoformat(r['out']) - datetime.date.fromisoformat(r['in'])).days
BUSY = [0.40, 0.42, 0.50, 0.55, 0.50, 0.45, 0.55, 0.60, 0.58, 0.65, 0.70, 0.75]
start = datetime.date(YEAR, 1, 1); end = datetime.date.fromisoformat(TODAY)
gi = 0
for room in [r['id'] for r in ROOMS]:
    day = start
    while day < end:
        m = day.month
        if random.random() < BUSY[m - 1] * 0.55:
            n = random.choice([1, 2, 2, 3, 3, 4, 5]); i = day.isoformat(); o = (day + datetime.timedelta(days=n)).isoformat()
            if free(room, i, o):
                g = random.choice(range(1, len(GUESTS) + 1)); how = random.choices(SRCS, [3, 2, 3, 4, 1])[0]
                ex = []
                if random.random() < 0.45: ex.append({'desc': 'Breakfast', 'qty': n * 2, 'price': 6, 'tax': 'N', 'acc': 'IS-0110'})
                if random.random() < 0.15: ex.append({'desc': 'Laundry', 'qty': 1, 'price': 12, 'tax': 'N', 'acc': 'IS-0115'})
                if random.random() < 0.10: ex.append({'desc': 'Airport transfer', 'qty': 1, 'price': 35, 'tax': 'N', 'acc': 'IS-0115'})
                if random.random() < 0.06: ex.append({'desc': 'Dinner', 'qty': 2, 'price': 18, 'tax': 'N', 'acc': 'IS-0110'})
                st = 'out' if o <= TODAY else ('in' if i <= TODAY else 'booked')
                stay(room, i, o, 'C%d' % g, how, st, ex)
                day += datetime.timedelta(days=n + random.choice([0, 0, 1, 2])); continue
        day += datetime.timedelta(days=1)
# a few future bookings and one cancellation / no-show
for (room, i, o, g, how, st) in [('RM6', D(12, 20), D(12, 24), 'C16', 'Website', 'booked'), ('RM10', D(12, 22), D(12, 29), 'C13', 'Direct', 'booked'), ('RM3', D(12, 18), D(12, 20), 'C14', 'Phone', 'booked')]:
    if free(room, i, o): stay(room, i, o, g, how, st)
for (room, i, o, g, how, st) in [('RM2', D(12, 10), D(12, 12), 'C15', 'Booking platform', 'cancelled'), ('RM7', D(12, 5), D(12, 7), 'C17', 'Phone', 'noshow')]:
    stay(room, i, o, g, how, st) if True else None
    occupied[room].pop()
# the stays that are in the house on TODAY: any stay straddling TODAY is 'in'
for r in res:
    if r['status'] == 'out' and r['out'] > TODAY: r['status'] = 'in'
# deposits on some future and in-house bookings
def lines_for(r):
    n = nights(r)
    return [{'desc': 'Room %s - %s to %s (%d night%s)' % (next(x['no'] for x in ROOMS if x['id'] == r['room']), r['in'], r['out'], n, '' if n == 1 else 's'), 'qty': n, 'price': r['rate'], 'tax': 'N', 'acc': 'IS-0105'}] + [dict(x) for x in r['x']]
def total(r): return r2(sum(l['qty'] * l['price'] for l in lines_for(r)))
for r in res:
    if r['status'] in ('booked', 'in') and random.random() < 0.7:
        a = r2(round(total(r) * 0.3 / 5) * 5) or 20
        rc = add('rcp', {'date': addd(r['in'], -random.randint(3, 14)) if r['in'] > D(1, 15) else r['in'], 'cust': r['guest'], 'bank': 'B1', 'amount': a, 'ref': 'Deposit ' + r['no'], 'alloc': [], 'hotel': r['id']}); r['deps'].append({'rcp': rc['id'], 'amount': a})
# bill the stays that are checked out
for r in sorted([x for x in res if x['status'] == 'out'], key=lambda x: x['out']):
    inv = add('inv', {'date': r['out'], 'cust': r['guest'], 'lines': lines_for(r), 'due': r['out'], 'ref': 'Stay %s' % r['no'], 'hotel': r['id']}); r['inv'] = inv['id']
    amt = total(r)
    if r['out'] > addd(TODAY, -6) and random.random() < 0.25: continue     # a couple of unpaid recent bills
    add('rcp', {'date': r['out'], 'cust': r['guest'], 'bank': 'B1', 'amount': amt, 'ref': 'Stay %s' % r['no'], 'alloc': [{'doc': inv['id'], 'amount': amt}], 'hotel': r['id']})
    r['out_hk'] = True
# booking-platform commissions paid every month
for m in range(1, 13):
    tot = sum(total(r) for r in res if r['status'] == 'out' and r['source'] == 'Booking platform' and r['out'][5:7] == '%02d' % m)
    if tot and D(m, 28) <= TODAY: bank(m, 28, 'out', 'IS-0327', tot * 0.15, 'Booking platform', 'Commission for the month')
# housekeeping: rooms freshly checked out today or yesterday need cleaning
for r in res:
    if r['status'] == 'out' and r['out'] == TODAY:
        for x in ROOMS:
            if x['id'] == r['room']: x['hk'] = 'dirty'
inv_total = sum(total(r) for r in res if r['status'] == 'out')
print('stays', len(res), 'billed', len(docs['inv']), 'invoiced', r2(inv_total))

feed = {'B1': [{'id': 'F%d' % (i + 1), 'date': '2026-12-%02d' % d, 'desc': t, 'amount': a, 'status': 'new'} for i, (d, t, a) in enumerate([
    (1, 'Receipt: Booking platform payout', 840.0), (3, 'Payment: City Power and Water', -310.0), (6, 'Payment: Fresh Produce Traders', -420.0), (9, 'Receipt: Amara Okafor', 285.0), (12, 'Bank charges', -108.0)])]}
cfg = {'guest': 'Guest', 'room': 'Room', 'sources': '\n'.join(SRCS), 'tax': '', 'inTime': '14:00', 'outTime': '10:00', 'bank': 'B1', 'roomAcc': 'IS-0105', 'extraAcc': 'IS-0115', 'seq': {'res': len(res)}}
books = copy.deepcopy(src['books'])
books.update({'customers': customers, 'suppliers': suppliers, 'items': [{'id': 'IT1', 'code': 'BRK', 'desc': 'Breakfast', 'type': 'service', 'salePrice': 6, 'taxSale': 'N', 'salesAcc': 'IS-0110', 'active': True}, {'id': 'IT2', 'code': 'LND', 'desc': 'Laundry', 'type': 'service', 'salePrice': 12, 'taxSale': 'N', 'salesAcc': 'IS-0115', 'active': True}, {'id': 'IT3', 'code': 'TRF', 'desc': 'Airport transfer', 'type': 'service', 'salePrice': 35, 'taxSale': 'N', 'salesAcc': 'IS-0115', 'active': True}], 'banks': banks, 'employees': employees, 'docs': docs, 'feed': feed,
              'rules': [{'contains': 'AAA Bank', 'acc': 'IS-0315', 'tax': 'N'}], 'recs': [], 'vatRegistered': False, 'vatNo': '', 'seq': counter['n'] + 50, 'divisions': [], 'whs': [], 'whDefault': '', 'mfg': {}, 'audit': [],
              'hotel': {'types': TYPES, 'rooms': ROOMS, 'res': res, 'cfg': cfg}})
books['controls'].update({'sales': 'IS-0105', 'cos': 'IS-0205', 'purchases': 'IS-0299', 'inventory': 'BS-STG', 'debtors': 'BS-RCG', 'creditors': 'BS-PAG', 'salaries': 'IS-0405', 'employerCosts': 'IS-0415', 'vat': 'BS-1700', 'stockAdj': 'IS-0290'})
books['numbering'] = {k: {'prefix': v['prefix'], 'next': seqn.get(k, 0) + 1} for k, v in src['books']['numbering'].items()}
books['invoiceTerms'] = 'Thank you for staying with us. Please quote the invoice number when you pay. Check-out is by 10:00.'
books['docTheme'] = {'accent': '#B4532A', 'logo': ''}
co = copy.deepcopy(src['company'])
co.update({'name': 'Example Guest House', 'regNo': 'REG 330 912', 'business': 'a small guest house with twelve rooms: bed and breakfast, laundry and airport transfers', 'entityType': 'pty', 'assurance': 'compilation',
           'vatNo': '', 'ops': ['svc', 'trade'], 'directors': 'G. Phiri (Owner)', 'signatory': 'G. Phiri', 'accountants': 'AN Accountants Inc.', 'secretary': '', 'reviewer': '', 'reviewerAddress': '', 'reviewerDate': ''})
supp = {'assets': {}, 'reclass': [], 'provisions': [], 'deftax': [], 'taxRate': [0, 0, 0], 'taxRec': [], 'newLeases': [0, 0, 0], 'newLoans': [0, 0, 0], 'rou': [0, 0, 0],
        'leaseMat': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'loanMat': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'stLeaseExp': [0, 0, 0],
        'stCommit': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'leasePeriod': 1, 'par': 1, 'authorised': [0, 0, 0], 'remun': [0, 0, 0], 'contingent': [0, 0, 0], 'eventAmt': 0, 'eventDate': '', 'mpms': []}
season = [0.075, 0.07, 0.08, 0.075, 0.085, 0.08, 0.08, 0.08, 0.085, 0.095, 0.095, 0.1]
monthly = {}
for a in accounts:
    k = a['acc']
    if not k.startswith('IS'): continue
    py = PY.get(k, 0); bud = round(py * 1.06) if py else 0
    cum = lambda t: [round(sum(t * s for s in season[:i + 1])) for i in range(12)]
    monthly[k] = {'py': cum(py), 'fc': cum(bud)}; monthly[k]['py'][-1] = py; monthly[k]['fc'][-1] = bud
out = {'v': 2, 'company': co, 'settings': {'method': 'function', 'ociStyle': 'separate', 'thirdSofp': False, 'hideEmpty': True}, 'classes': classes, 'accounts': accounts, 'tb': tb, 'monthly': monthly,
       'supp': supp, 'narr': {}, 'books': books, 'group': {'entities': [], 'elims': [], 'name': 'Example Group'}, 'rp': src['rp']}
json.dump(out, open(os.path.join(R, 'store', 'hotel_sample.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('hotel_sample.json', os.path.getsize(os.path.join(R, 'store', 'hotel_sample.json')), 'bytes;', len(res), 'bookings;', len(docs['inv']), 'invoices')
