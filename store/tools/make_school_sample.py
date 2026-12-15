"""Builds store/school_sample.json: the demo company of the Schools & Nurseries system ("Example School", a small generic primary school and nursery).
Starts from the engine's own sample structure, trims the chart to a school's, and generates three terms of fees billed per parent, payments, running costs and payroll. Generic: no country or curriculum.
Run: python3 store/tools/make_school_sample.py"""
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
REN = {'IS-0105': 'School fees', 'IS-0110': 'Registration and sundry fees', 'IS-0115': 'Transport and meals', 'IS-0120': 'Hall hire and other income', 'IS-0205': 'Cost of meals and tuck shop',
       'IS-0210': 'Direct room costs', 'IS-0215': 'Cost of other services', 'IS-0299': 'Other direct costs', 'IS-0405': 'Salaries and wages - teaching staff', 'IS-0410': 'Salaries and wages - administration and support',
       'IS-0350': 'Rent of premises', 'BS-RTG': 'Accumulated profit', 'BS-2000': 'Owners capital', 'BS-RCG': 'Receivables control (guests and agents)', 'BS-BB1': 'AAA Bank Business Cheque', 'IS-0330': 'Cleaning and consumables'}
NEW = {'IS-0326': 'Teaching materials and books', 'IS-0327': 'Sports, trips and activities', 'IS-0328': 'Examination and registration fees', 'IS-0329': 'Bursaries and fee waivers'}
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
PY = {'IS-0105': -104000, 'IS-0110': -1200, 'IS-0120': -1500, 'IS-0900': -600, 'IS-0915': -500, 'IS-0205': 3300, 'IS-0405': 40000, 'IS-0410': 8400, 'IS-0415': 700, 'IS-0305': 1500, 'IS-0310': 1800, 'IS-0315': 1100,
      'IS-0325': 1400, 'IS-0330': 3200, 'IS-0340': 2800, 'IS-0350': 14400, 'IS-0375': 1700, 'IS-0390': 4200, 'IS-0505': 3400, 'IS-0326': 3600, 'IS-0327': 1900, 'IS-0328': 500, 'IS-0299': 900}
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



# ---------- people, classes, fees ----------
FIRST = ['Amara', 'Daniel', 'Sarah', 'Kwame', 'Joseph', 'Peter', 'Mary', 'Samuel', 'Esther', 'Naledi', 'Lucas', 'Fatima', 'Tendai', 'Olivia', 'Ibrahim', 'Grace', 'Thabo', 'Zanele', 'Chipo', 'Musa', 'Ayo', 'Lindiwe', 'Kofi', 'Nia']
FAMILY = ['Okafor', 'Mwansa', 'Whitfield', 'Asante', 'Phiri', 'Hansen', 'Tembo', 'Adeyemi', 'Kamau', 'Sithole', 'Meyer', 'Hassan', 'Moyo', 'Brandt', 'Sule', 'Chanda', 'Dube', 'Ncube', 'Banda', 'Mutasa', 'Osei', 'Nkosi', 'Zulu', 'Lungu', 'Mbeki', 'Daka', 'Kunda', 'Mulenga', 'Ndlovu', 'Bwalya', 'Simbeye', 'Katanga']
CLASSES = [('CLS1', 'Nursery', 520), ('CLS2', 'Reception', 560), ('CLS3', 'Grade 1', 650), ('CLS4', 'Grade 2', 650), ('CLS5', 'Grade 3', 700), ('CLS6', 'Grade 4', 720)]
TEACH = ['Ms Banda', 'Mr Phiri', 'Mrs Tembo', 'Ms Hassan', 'Mr Moyo', 'Mrs Dube']
sclasses = [{'id': c[0], 'name': c[1], 'teacher': TEACH[i], 'cf': {}} for i, c in enumerate(CLASSES)]
fees = [{'id': 'FEE%d' % (i + 1), 'name': 'Tuition - ' + c[1], 'amount': c[2], 'per': 'term', 'classes': [c[0]]} for i, c in enumerate(CLASSES)] + [{'id': 'FEE7', 'name': 'Meals', 'amount': 130, 'per': 'term', 'classes': []}, {'id': 'FEE8', 'name': 'Registration', 'amount': 150, 'per': 'once', 'classes': []}]
terms = [{'id': 'TRM1', 'name': 'Term 1 2026', 'from': D(1, 12), 'to': D(4, 10)}, {'id': 'TRM2', 'name': 'Term 2 2026', 'from': D(5, 4), 'to': D(8, 14)}, {'id': 'TRM3', 'name': 'Term 3 2026', 'from': D(9, 7), 'to': D(12, 11)}, {'id': 'TRM4', 'name': 'Term 1 2027', 'from': '2027-01-11', 'to': '2027-04-09'}]
customers = []; students = []
nfam = 30; sib = {}
for i in range(nfam):
    customers.append({'id': 'C%d' % (i + 1), 'code': 'PAR%03d' % (i + 1), 'name': '%s %s' % (random.choice(['Mr', 'Mrs', 'Ms']), FAMILY[i]), 'contact': '', 'email': '', 'phone': '555 04%02d' % i, 'vatNo': '', 'address': '', 'terms': 0, 'creditLimit': 0, 'active': True, 'notes': ''})
n = 0
for i in range(nfam):
    for k in range(random.choice([1, 1, 1, 2, 2, 3])):
        n += 1; cl = random.choice(CLASSES); joined = random.choice([D(1, 12)] * 5 + ['2025-01-13'] * 6 + [D(5, 4)])
        students.append({'id': 'STU%d' % n, 'adm': 'ADM%04d' % n, 'name': '%s %s' % (random.choice(FIRST), FAMILY[i]), 'cls': cl[0], 'parent': 'C%d' % (i + 1), 'dob': '20%02d-%02d-%02d' % (14 - CLASSES.index(cl) + 1 if False else 19 - CLASSES.index(cl), random.randint(1, 12), random.randint(1, 28)), 'joined': joined, 'disc': 0, 'status': 'active', 'terms': [], 'once': {}, 'notes': '', 'cf': {}})
for s in students[3:60:11]: s['disc'] = 25
for s in students[8:40:17]:
    s['status'] = 'left'; s['left'] = D(8, 14)
for s in students:
    if s['joined'] < D(1, 1): s['once']['FEE8'] = True
suppliers = [{'id': 'S%d' % (i + 1), 'code': 'SUP%02d' % (i + 1), 'name': nm_, 'terms': 30, 'notes': '', 'contact': 'Accounts', 'email': 'accounts@%s.example.com' % nm_.split()[0].lower(), 'phone': '555 05%02d' % i,
              'vatNo': '', 'address': 'Riverside', 'active': True} for i, nm_ in enumerate(['Stationery and Books Ltd', 'Lakeside Property Rentals', 'City Power and Water', 'SafeGuard Insurance', 'Fresh Produce Traders', 'Office Supplies Ltd'])]
banks = [copy.deepcopy(b) for b in src['books']['banks'][:3]] + [copy.deepcopy(src['books']['banks'][3])]
for b in banks: b.pop('branch', None)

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
    r = sinv(m, 2, 'S2', 'IS-0350', 1200, 'Rent %d' % m, 'Rent of the premises'); spay(r, m, 27) if m < 12 else None
    u = sinv(m, 9, 'S3', 'IS-0390', 300 + (m % 3) * 30, 'Account %d' % m, 'Electricity and water'); spay(u, m, 25) if m < 12 else None
    f = sinv(m, 6, 'S5', 'IS-0205', 280 + m * 6, 'Produce %d' % m, 'Meals supplies'); spay(f, m, 26) if m < 12 else None
    l = sinv(m, 12, 'S1', 'IS-0326', 320 + (m % 4) * 20, 'Stationery %d' % m, 'Teaching materials and books'); spay(l, m, 28) if m < 12 else None
    bank(m, 29, 'out', 'IS-0315', 88 + m, 'AAA Bank', 'Bank charges'); bank(m, 20, 'out', 'IS-0375', 150, 'Telecoms', 'Telephone and internet')
    bank(m, 14, 'out', 'IS-0330', 190 + (m % 3) * 20, 'Cleaning supplies', 'Cleaning'); bank(m, 16, 'out', 'IS-0327', 140 + (m % 4) * 15, 'Sports supplier', 'Sports and activities')
    bank(m, 28, 'in', 'IS-0915', 55 + m * 2, 'AAA Bank', 'Interest on savings')
sp = sinv(3, 15, 'S4', 'IS-0340', 2900, 'Policy 2026', 'Annual insurance'); spay(sp, 3, 30)
bank(4, 6, 'out', 'IS-0328', 500, 'Education authority', 'Registration and examination fees'); bank(5, 12, 'out', 'IS-0310', 600, 'Local radio', 'Advertising')
bank(8, 20, 'out', 'IS-0380', 500, 'Training provider', 'Teacher training'); bank(9, 9, 'out', 'BS-0025', 2400, 'Computer shop', 'New classroom computers')
bank(6, 18, 'out', 'IS-0325', 900, 'IT support', 'Fee system support')
bank(2, 24, 'in', 'IS-0900', 300, 'Parents association', 'Fundraising income')
employees = []
for i, (f, l, t, acc, bas) in enumerate([('Thandi', 'Moyo', 'Teacher', 'IS-0405', 1100), ('Joel', 'Banda', 'Teacher', 'IS-0405', 1000), ('Grace', 'Phiri', 'Teacher', 'IS-0405', 950), ('Esi', 'Osei', 'Nursery assistant', 'IS-0405', 900), ('Ruth', 'Zulu', 'Administrator', 'IS-0410', 700)]):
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



# ---------- three terms of fees ----------
SIB = 10
def bill_term(t, inv_date):
    by = {}; seen = {}
    for s in sorted([x for x in students if x['status'] != 'left' or x.get('left', '9') > inv_date], key=lambda x: x['joined']):
        if s['joined'] > t['to']: continue
        idx = seen[s['parent']] = seen.get(s['parent'], 0) + 1
        ls = []; sub = 0
        for f in fees:
            if f['classes'] and s['cls'] not in f['classes']: continue
            if f['per'] == 'once' and s['once'].get(f['id']): continue
            ls.append({'desc': '%s - %s (%s)' % (f['name'], s['name'], t['name']), 'qty': 1, 'price': f['amount'], 'tax': 'N', 'acc': 'IS-0105'}); sub += f['amount']
            if f['per'] == 'once': s['once'][f['id']] = True
        if not ls: continue
        for p, lbl in ([(s['disc'], 'Bursary')] if s['disc'] else []) + ([(SIB, 'Sibling discount')] if idx > 1 else []):
            ls.append({'desc': '%s %d%% - %s' % (lbl, p, s['name']), 'qty': 1, 'price': -r2(sub * p / 100), 'tax': 'N', 'acc': 'IS-0105'})
        s['terms'].append(t['id']); by.setdefault(s['parent'], []).extend(ls)
    for par, ls in by.items():
        inv = add('inv', {'date': inv_date, 'cust': par, 'lines': ls, 'due': addd(inv_date, 14), 'ref': t['name'] + ' fees', 'school': t['id']})
        tot = r2(sum(l['qty'] * l['price'] for l in ls)); roll = random.random()
        late = inv_date >= D(8, 31)
        if roll < (0.62 if late else 0.82): add('rcp', {'date': addd(inv_date, random.randint(3, 20)), 'cust': par, 'bank': 'B1', 'amount': tot, 'ref': 'Fees ' + t['name'], 'alloc': [{'doc': inv['id'], 'amount': tot}]})
        elif roll < (0.78 if late else 0.92): part = r2(round(tot * 0.5)); add('rcp', {'date': addd(inv_date, random.randint(5, 25)), 'cust': par, 'bank': 'B1', 'amount': part, 'ref': 'Part payment ' + t['name'], 'alloc': [{'doc': inv['id'], 'amount': part}]})
for t, d_ in zip(terms[:3], [D(1, 5), D(4, 27), D(8, 31)]): bill_term(t, d_)
print('students', len(students), 'invoices', len(docs['inv']))
feed = {'B1': [{'id': 'F%d' % (i + 1), 'date': '2026-12-%02d' % d, 'desc': t, 'amount': a, 'status': 'new'} for i, (d, t, a) in enumerate([
    (1, 'Receipt: Mr Okafor', 1230.0), (3, 'Payment: City Power and Water', -310.0), (6, 'Payment: Fresh Produce Traders', -420.0), (9, 'Receipt: Mrs Tembo', 640.0), (12, 'Bank charges', -108.0)])]}
cfg = {'student': 'Student', 'parent': 'Parent or guardian', 'cls': 'Class', 'term': 'Term', 'tax': '', 'bank': 'B1', 'feeAcc': 'IS-0105', 'sibling': 10, 'dueDays': 14, 'seq': {'adm': len(students)}}
books = copy.deepcopy(src['books'])
books.update({'customers': customers, 'suppliers': suppliers, 'items': [], 'banks': banks, 'employees': employees, 'docs': docs, 'feed': feed,
              'rules': [{'contains': 'AAA Bank', 'acc': 'IS-0315', 'tax': 'N'}], 'recs': [], 'vatRegistered': False, 'vatNo': '', 'seq': counter['n'] + 50, 'divisions': [], 'whs': [], 'whDefault': '', 'mfg': {}, 'audit': [],
              'school': {'classes': sclasses, 'terms': terms, 'fees': fees, 'students': students, 'cfg': cfg}})
books['controls'].update({'sales': 'IS-0105', 'cos': 'IS-0205', 'purchases': 'IS-0299', 'inventory': 'BS-STG', 'debtors': 'BS-RCG', 'creditors': 'BS-PAG', 'salaries': 'IS-0405', 'employerCosts': 'IS-0415', 'vat': 'BS-1700', 'stockAdj': 'IS-0290'})
books['numbering'] = {k: {'prefix': v['prefix'], 'next': seqn.get(k, 0) + 1} for k, v in src['books']['numbering'].items()}
books['invoiceTerms'] = 'Thank you. Please quote the invoice number when you pay the fees.'
books['docTheme'] = {'accent': '#2F5FA8', 'logo': ''}
co = copy.deepcopy(src['company'])
co.update({'name': 'Example School', 'regNo': 'REG 415 076', 'business': 'a small primary school with a nursery: tuition, meals and registration fees billed by the term', 'entityType': 'pty', 'assurance': 'compilation',
           'vatNo': '', 'ops': ['svc'], 'directors': 'R. Banda (Principal)', 'signatory': 'R. Banda', 'accountants': 'AN Accountants Inc.', 'secretary': '', 'reviewer': '', 'reviewerAddress': '', 'reviewerDate': ''})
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
json.dump(out, open(os.path.join(R, 'store', 'school_sample.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('school_sample.json', os.path.getsize(os.path.join(R, 'store', 'school_sample.json')), 'bytes;', len(students), 'students;', len(docs['inv']), 'invoices')
