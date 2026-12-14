"""Builds store/npo_sample.json: the sample company of the Non-profit system ("Example Non-profit", a community care organisation).
Starts from the engine's own sample structure (books/sample_books.json + the non-profit chart in tools/npo_base.json) and replaces the
company, chart, balances, bookkeeping and budget with a non-profit's. Run: python3 store/tools/make_npo_sample.py"""
import json, os, copy, random
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..')
base = json.load(open(os.path.join(H, 'npo_base.json'))); src = json.load(open(os.path.join(R, 'books', 'sample_books.json')))
random.seed(7)
r2 = lambda x: round(x + 1e-9, 2)

# ---------- chart: only what a non-profit uses ----------
KEEP_BS = {'BS-0005': 'Community hall and land - Cost', 'BS-0015': None, 'BS-0020': None, 'BS-0025': None, 'BS-0030': None, 'BS-0105': 'Community hall and land - Accumulated depreciation',
           'BS-0115': None, 'BS-0120': None, 'BS-0125': None, 'BS-0130': None, 'BS-0405': 'Fixed deposit - Bank One', 'BS-0900': None, 'BS-0905': None, 'BS-1300': None,
           'BS-1305': None, 'BS-1700': 'Sales tax payable', 'BS-2000': 'Restricted funds', 'BS-BB1': 'AAA Bank Business Cheque', 'BS-BB2': 'AAA Bank Savings', 'BS-BB3': None,
           'BS-BPC': None, 'BS-BJC': None, 'BS-STG': 'Inventory - food and supplies', 'BS-RCG': 'Receivables control', 'BS-PAG': 'Payables control', 'BS-RTG': 'Accumulated funds',
           'BS-1320': None, 'BS-1330': None, 'BS-1331': None, 'BS-1332': None, 'BS-1335': None, 'BS-1336': None, 'BS-9990': None, 'BS-9999': None, 'BS-E301': None, 'BS-E302': None}
KEEP_IS = {'IS-0305': 'Independent examination fees', 'IS-0310': 'Advertising and awareness', 'IS-0315': None, 'IS-0325': None, 'IS-0330': None, 'IS-0340': None, 'IS-0345': None, 'IS-0350': 'Rent of offices',
           'IS-0355': None, 'IS-0360': None, 'IS-0365': None, 'IS-0370': None, 'IS-0375': None, 'IS-0380': None, 'IS-0385': None, 'IS-0390': None, 'IS-0405': 'Salaries and wages - programme staff',
           'IS-0410': 'Salaries and wages - management and administration', 'IS-0415': None, 'IS-0505': None, 'IS-0700': None, 'IS-0800': None, 'IS-0900': 'Other income', 'IS-0915': None,
           'IS-E301': None, 'IS-E302': None, 'IS-E303': None, 'IS-E304': None, 'IS-E305': 'Corporate sponsorships', 'IS-E306': None, 'IS-E310': None, 'IS-E311': None, 'IS-E312': None,
           'IS-E313': None, 'IS-E314': None, 'IS-0205': 'Cost of food and supplies distributed', 'IS-0290': 'Stock adjustments and write-downs', 'IS-0299': 'Direct costs - purchases'}
oldacc = {a['acc']: a for a in base['accounts']}; srcacc = {a['acc']: a for a in src['accounts']}
accounts = []
for k, nm in {**KEEP_BS, **KEEP_IS}.items():
    a = copy.deepcopy(oldacc.get(k) or srcacc[k])
    if nm: a['desc'] = nm
    accounts.append(a)
classes = [c for c in base['classes'] if c['code'] not in ('I-0101G', 'I-0102G', 'I-0103G', 'I-0104G')]
for c in classes:
    if c['code'] == 'I-02G': c['desc'] = 'Cost of food and supplies distributed'
    if c['code'] == 'B-0001G': c['desc'] = 'Community hall and land'

# ---------- opening position, 31 December 2025 ----------
OPEN = {'BS-0005': 600000, 'BS-0105': -96000, 'BS-0015': 40000, 'BS-0115': -22000, 'BS-0020': 28000, 'BS-0120': -18000, 'BS-0025': 36000, 'BS-0125': -26000, 'BS-0030': 85000, 'BS-0130': -51000,
        'BS-0405': 120000, 'BS-0900': 2000, 'BS-0905': 3500, 'BS-BB1': 62000, 'BS-BB2': 80000, 'BS-BPC': 500, 'BS-STG': 6500,
        'BS-1300': -6000, 'BS-1305': -2000, 'BS-E301': -30000, 'BS-2000': -95000}
OBC = {'C3': 8000}; OBS = {'S1': 9000}
# comparative year (2025) income and expenses, and the one before, for the comparative columns
PY = {'IS-E301': -205000, 'IS-E302': -150000, 'IS-E303': -17500, 'IS-E304': -41000, 'IS-E305': -52000, 'IS-0915': -5200, 'IS-0900': -3800,
      'IS-E310': 96000, 'IS-E311': 25000, 'IS-E312': 42000, 'IS-E313': 14500, 'IS-E314': 6900, 'IS-0405': 118000, 'IS-0410': 61000, 'IS-0415': 1700, 'IS-0305': 4000,
      'IS-0310': 6200, 'IS-0315': 1900, 'IS-0325': 3400, 'IS-0330': 2800, 'IS-0340': 5600, 'IS-0345': 2400, 'IS-0350': 24000, 'IS-0355': 700, 'IS-0360': 3000, 'IS-0365': 2300,
      'IS-0370': 1500, 'IS-0375': 4600, 'IS-0380': 3200, 'IS-0385': 9400, 'IS-0390': 8200, 'IS-0505': 14800}
bs_py = {k: v for k, v in OPEN.items()}
bs_py['BS-RCG'] = 8000; bs_py['BS-PAG'] = -9000
profit_py = -sum(PY.values())
rt_open = -(sum(v for v in bs_py.values()))            # accumulated funds after closing the comparative year (credit negative)
tb = {}
for k, v in bs_py.items(): tb[k] = {'cy': 0, 'py': v, 'ppy': round(v * 0.93, 0)}
tb['BS-RTG'] = {'cy': 0, 'py': round(rt_open + profit_py, 2), 'ppy': 0}
for k, v in PY.items(): tb[k] = {'cy': 0, 'py': v, 'ppy': round(v * 0.9, 0)}
ppy_profit = -sum(v['ppy'] for k, v in tb.items() if k.startswith('IS'))
tb['BS-RTG']['ppy'] = -(-rt_open - profit_py + 0) + 0 if False else round(rt_open + profit_py - 0, 2)   # accumulated funds before the comparative year's surplus
# the year before the comparative year: accumulated funds at its end = the opening position less the comparative year's surplus
tb['BS-RTG']['ppy'] = round(-((-rt_open) - profit_py - ppy_profit), 2)
plug = -sum(v['ppy'] for k, v in tb.items() if k != 'BS-BB2')
tb['BS-BB2']['ppy'] = round(plug, 2)
for a in accounts: tb.setdefault(a['acc'], {'cy': None, 'py': None, 'ppy': None} if False else {'cy': 0, 'py': 0, 'ppy': 0})

# ---------- the books ----------
cust = [('Harbour Bakery Ltd', 'Corporate sponsor'), ('Hillcrest Community Club', 'Group members'), ('Greenfield Foundation', 'Grant funder'), ('Riverside Hardware', 'Corporate sponsor'),
        ('Lakeview Bank', 'Corporate sponsor'), ('Sunrise Church Group', 'Group members')]
customers = [{'id': 'C%d' % (i + 1), 'code': 'DON%02d' % (i + 1), 'name': n, 'terms': 30, 'contact': 'Accounts', 'email': 'accounts@%s.example.com' % n.split()[0].lower(), 'phone': '555 01%02d' % i,
              'vatNo': '', 'address': 'Riverside', 'creditLimit': 0, 'active': True, 'notes': t} for i, (n, t) in enumerate(cust)]
sup = ['Fresh Produce Wholesalers', 'Lakeside Property Rentals', 'School Supplies Depot', 'City Power and Water', 'SafeGuard Insurance', 'Print and Copy Centre', 'Community Transport Services', 'Office Supplies Ltd']
suppliers = [{'id': 'S%d' % (i + 1), 'code': 'SUP%02d' % (i + 1), 'name': n, 'terms': 30, 'notes': '', 'contact': 'Accounts department', 'email': 'accounts@%s.example.com' % n.split()[0].lower(),
              'phone': '555 02%02d' % i, 'vatNo': '', 'address': 'Riverside', 'active': True} for i, n in enumerate(sup)]
items = [{'id': 'I1', 'code': 'MEM', 'desc': 'Annual membership', 'type': 'service', 'unit': 'each', 'salePrice': 40, 'costPrice': 0, 'group': 'income', 'salesAcc': 'IS-E303', 'taxSale': 'N', 'taxPurch': 'N', 'active': True},
         {'id': 'I2', 'code': 'SPN', 'desc': 'Corporate sponsorship package', 'type': 'service', 'unit': 'each', 'salePrice': 4000, 'costPrice': 0, 'group': 'income', 'salesAcc': 'IS-E305', 'taxSale': 'N', 'taxPurch': 'N', 'active': True},
         {'id': 'I3', 'code': 'GRP', 'desc': 'Group membership', 'type': 'service', 'unit': 'each', 'salePrice': 600, 'costPrice': 0, 'group': 'income', 'salesAcc': 'IS-E303', 'taxSale': 'N', 'taxPurch': 'N', 'active': True},
         {'id': 'I4', 'code': 'HAL', 'desc': 'Hall hire (per day)', 'type': 'service', 'unit': 'each', 'salePrice': 250, 'costPrice': 0, 'group': 'income', 'salesAcc': 'IS-0900', 'taxSale': 'N', 'taxPurch': 'N', 'active': True}]
employees = []
staff = [('Naomi', 'Adeyemi', 'Executive director', 'IS-0410', 4200), ('Samuel', 'Okoye', 'Programme manager', 'IS-0405', 3100), ('Grace', 'Mensah', 'Finance and administration officer', 'IS-0410', 2500),
         ('David', 'Kamau', 'Social worker', 'IS-0405', 2300), ('Ruth', 'Banda', 'Community coordinator', 'IS-0405', 2000), ('Peter', 'Osei', 'Driver and logistics', 'IS-0405', 1500)]
for i, (f, l, t, acc, bas) in enumerate(staff):
    employees.append({'id': 'E%d' % (i + 1), 'code': 'EMP%02d' % (i + 1), 'first': f, 'last': l, 'title': t, 'dob': '198%d-0%d-15' % (i, i + 1), 'idNo': '', 'taxNo': '', 'start': '202%d-03-01' % (i % 4), 'costAcc': acc,
                      'pensionEe': 0, 'pensionEr': 0, 'medicalMembers': 0, 'medicalEe': 0, 'medicalEr': 0, 'bank': {'name': 'AAA Bank', 'account': '1400010%02d' % i}, 'active': True, 'basic': bas, 'div': 'DV4'})
banks = copy.deepcopy(src['books']['banks'])
counter = {'n': 100}
def nid(p): counter['n'] += 1; return p + str(counter['n'])
docs = {k: [] for k in src['books']['docs']}
seqn = {}
def num(kind):
    seqn[kind] = seqn.get(kind, 0) + 1
    return {'quote': 'QUO', 'inv': 'INV', 'rcp': 'RCP', 'sinv': 'SIN', 'spay': 'PAY', 'bank': 'BNK', 'trf': 'TRF', 'jnl': 'JNL', 'payrun': 'PR', 'obc': 'OBC', 'obs': 'OBS', 'adj': 'ADJ'}[kind] + '%04d' % seqn[kind]
def add(kind, d):
    d.setdefault('id', nid(kind)); d['no'] = num(kind); d.setdefault('status', 'posted'); docs[kind].append(d); return d
def D(m, d): return '2026-%02d-%02d' % (m, d)
def eom(m): return '2026-%02d-%02d' % (m, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])
def pdate(m, d, add_days=30):
    import datetime; x = datetime.date(2026, m, d) + datetime.timedelta(days=add_days); return x.isoformat()
# opening journal and the open items
lines = [{'acc': k, 'dr': v if v > 0 else 0, 'cr': -v if v < 0 else 0} for k, v in OPEN.items()]
lines.append({'acc': 'BS-RCG', 'dr': 8000, 'cr': 0}) if False else None
rest = sum(l['dr'] - l['cr'] for l in lines)
# the open items (receivables 8,000 and payables 9,000) are carried by the opening balance documents; the journal holds the rest
lines.append({'acc': 'BS-RTG', 'dr': 0, 'cr': rt_open + 0 if False else 0}); lines.pop()
need = rest - 1000     # credit to accumulated funds so the opening journal and the open-item documents (8,000 owed to us, 9,000 owed by us) balance together
lines.append({'acc': 'BS-RTG', 'dr': 0 if need > 0 else -need, 'cr': need if need > 0 else 0})
lines.append({'acc': 'BS-9990', 'dr': 0, 'cr': 1000})   # the opening receivable and payable documents post against this clearing account; it nets to nil with the journal
# the comparative-year accumulated funds figure: closing opening position = rt_open
add('jnl', {'date': '2025-12-31', 'ref': 'Opening balances at 31 December 2025', 'opening': True, 'lines': lines})
docs['obc'] = [{'date': '2025-12-31', 'due': '2026-01-30', 'cust': 'C3', 'amount': 8000, 'ref': 'Balance brought forward', 'id': 'obc1', 'no': 'OBC0001', 'status': 'posted'}]
docs['obs'] = [{'date': '2025-12-31', 'due': '2026-01-30', 'supp': 'S1', 'amount': 9000, 'ref': 'Balance brought forward', 'id': 'obs1', 'no': 'OBS0001', 'status': 'posted'}]
seqn['obc'] = 1; seqn['obs'] = 1
# receipts / payments of the open items
add('rcp', {'date': D(1, 22), 'cust': 'C3', 'bank': 'B1', 'amount': 8000, 'ref': 'EFT grant instalment', 'alloc': [{'doc': 'obc1', 'amount': 8000}]})
add('spay', {'date': D(1, 25), 'supp': 'S1', 'bank': 'B1', 'amount': 9000, 'ref': 'EFT balance brought forward', 'alloc': [{'doc': 'obs1', 'amount': 9000}]})
def bank(m, d, dr, acc, amt, payee, ref, tax='N', div='DV4'):
    return add('bank', {'date': D(m, d), 'bank': 'B1', 'dir': dr, 'payee': payee, 'ref': ref, 'div': div, 'lines': [{'acc': acc, 'desc': ref, 'amount': r2(amt), 'tax': tax}]})
don = [19400, 17800, 21400, 18400, 22000, 19300, 18800, 20600, 20200, 23300, 25800, 63000]
for m in range(1, 13):
    bank(m, 12, 'in', 'IS-E301', don[m - 1], 'Individual donors', 'Donations received ' + str(m) + '/2026')
    bank(m, 28, 'in', 'IS-0915', 330 + m * 6, 'AAA Bank', 'Interest on savings')
bank(2, 18, 'in', 'IS-E302', 60000, 'Greenfield Foundation', 'Grant: food relief programme (restricted)', div='DV1')
bank(6, 20, 'in', 'IS-E302', 70000, 'Regional Education Department', 'Grant: education support (restricted)', div='DV2')
bank(9, 15, 'in', 'IS-E302', 50000, 'Skills Development Trust', 'Grant: skills training (restricted)', div='DV3')
bank(5, 24, 'in', 'IS-E304', 12400, 'Charity fun run', 'Fundraising: charity fun run')
bank(10, 23, 'in', 'IS-E304', 39800, 'Annual gala dinner', 'Fundraising: annual gala dinner')
bank(3, 10, 'in', 'IS-E306', 0.01, 'x', 'x') if False else None
bank(7, 16, 'in', 'IS-0900', 1500, 'Hall hire', 'Hall hire: community events')
bank(11, 8, 'in', 'IS-0900', 1250, 'Hall hire', 'Hall hire: community events')
# membership and sponsorship invoices, receipts
def inv(m, d, cu, item, qty, price, ref, div):
    it = next(i for i in items if i['id'] == item)
    return add('inv', {'date': D(m, d), 'cust': cu, 'lines': [{'item': item, 'desc': it['desc'], 'qty': qty, 'price': price, 'tax': 'N'}], 'due': pdate(m, d), 'ref': ref, 'div': div})
def rcp(i, m, d, amt=None):
    amt = amt or sum(l['qty'] * l['price'] for l in i['lines']); add('rcp', {'date': D(m, d), 'cust': i['cust'], 'bank': 'B1', 'amount': amt, 'ref': 'EFT ' + i['no'], 'alloc': [{'doc': i['id'], 'amount': amt}]})
i1 = inv(1, 8, 'C2', 'I3', 1, 600, 'Group membership 2026', 'DV4'); rcp(i1, 2, 3)
i2 = inv(1, 8, 'C6', 'I3', 1, 600, 'Group membership 2026', 'DV4'); rcp(i2, 2, 11)
for k, (m, cu, q, dv) in enumerate([(2, 'C1', 1, 'DV1'), (4, 'C4', 1, 'DV2'), (6, 'C5', 1, 'DV3'), (9, 'C1', 1, 'DV1'), (11, 'C5', 1, 'DV3')]):
    ii = inv(m, 5, cu, 'I2', q, 4000, 'Sponsorship ' + ('Q%d' % ((m - 1) // 3 + 1)), 'DV4')
    if m < 11: rcp(ii, m + 1, 9)
for k, m in enumerate([1, 3, 5, 7, 9, 11]):
    ii = inv(m, 14, 'C2' if k % 2 == 0 else 'C6', 'I1', 24 + k * 3, 40, 'Individual memberships', 'DV4'); rcp(ii, m + 1, 6)
# paid by a funder outstanding at year end
add('quote', {'date': D(12, 10), 'expiry': '2027-01-09', 'cust': 'C1', 'ref': 'Sponsorship 2027', 'status': 'sent', 'lines': [{'item': 'I2', 'desc': 'Corporate sponsorship package', 'qty': 2, 'price': 4000, 'tax': 'N'}]})
# purchases
def sinv(m, d, su, acc, amt, ref, desc, div=None):
    x = {'date': D(m, d), 'supp': su, 'ref': ref, 'due': pdate(m, d), 'lines': [{'desc': desc, 'qty': 1, 'price': r2(amt), 'tax': 'N', 'acc': acc}]}
    if div: x['div'] = div
    return add('sinv', x)
def spay(i, m, d):
    amt = i['lines'][0]['price']; add('spay', {'date': D(m, d), 'supp': i['supp'], 'bank': 'B1', 'amount': amt, 'ref': 'EFT ' + i['ref'], 'alloc': [{'doc': i['id'], 'amount': amt}]})
for m in range(1, 13):
    f = sinv(m, 4, 'S1', 'IS-E310', 9600 + (m % 4) * 450 + (2400 if m == 12 else 0), 'Inv F%d' % (7000 + m), 'Food for relief parcels', 'DV1' if m <= 5 else 'DV4'); spay(f, m + 1 if m < 12 else 12, 20 if m < 12 else 29)
    r = sinv(m, 2, 'S2', 'IS-0350', 2000, 'Rent %d/2026' % m, 'Office and store rent'); spay(r, m, 27) if m < 12 else None
    u = sinv(m, 9, 'S4', 'IS-0390', 560 + (m % 3) * 40, 'Account %d' % m, 'Electricity and water'); spay(u, m, 28) if m < 12 else None
for m, a in [(2, 5200), (7, 5800)]:
    x = sinv(m, 12, 'S3', 'IS-E310', a, 'School packs %d' % m, 'School stationery and uniforms', 'DV2'); spay(x, m + 1, 18)
x = sinv(3, 15, 'S5', 'IS-0340', 5600, 'Policy 2026', 'Annual insurance'); spay(x, 3, 30)
x = sinv(4, 6, 'S8', 'IS-0345', 2800, 'Office supplies', 'Office supplies'); spay(x, 4, 28)
x = sinv(5, 8, 'S6', 'IS-E313', 3400, 'Run posters and race numbers', 'Fun run printing and race numbers', 'DV4'); spay(x, 5, 28)
x = sinv(10, 8, 'S6', 'IS-E313', 9800, 'Gala dinner costs', 'Gala dinner venue, printing and catering', 'DV4'); spay(x, 11, 12)
for m in range(1, 13):
    sinv(m, 16, 'S7', 'IS-0385', 700 + (m % 5) * 90, 'Transport %d' % m, 'Programme transport and travel', 'DV4')
for m in range(1, 12): spay(docs['sinv'][-12 + m - 1], m + 1, 24)
# cash payments
for m in range(1, 13):
    bank(m, 14, 'out', 'IS-E312', 3400 + (m % 3) * 150, 'Beneficiary families', 'Emergency assistance to families')
    bank(m, 17, 'out', 'IS-E314', 560 + (m % 4) * 30, 'Volunteers', 'Volunteer meals and transport')
    bank(m, 29, 'out', 'IS-0315', 96 + m, 'AAA Bank', 'Bank charges')
    bank(m, 20, 'out', 'IS-0375', 360, 'Telecoms', 'Telephone and internet')
bank(1, 19, 'out', 'IS-E312', 7500, 'School bursaries', 'Bursaries: first term', div='DV4')
bank(7, 19, 'out', 'IS-E312', 7500, 'School bursaries', 'Bursaries: second semester', div='DV2')
bank(4, 25, 'out', 'IS-E311', 15000, 'Partner clinic', 'Donation to partner clinic: child health project')
bank(10, 25, 'out', 'IS-E311', 9000, 'Reading circle', 'Grant to partner organisation: reading circle')
bank(11, 3, 'out', 'IS-0305', 4500, 'Independent examiner', 'Independent examination fee')
bank(3, 20, 'out', 'IS-0380', 2900, 'Training provider', 'Staff and volunteer training', div='DV4')
bank(8, 20, 'out', 'IS-0380', 1100, 'Training provider', 'First aid course', div='DV3')
bank(2, 22, 'out', 'IS-0365', 1450, 'Stationery shop', 'Stationery')
bank(8, 22, 'out', 'IS-0365', 1100, 'Stationery shop', 'Stationery')
bank(5, 5, 'out', 'IS-0310', 2400, 'Local radio', 'Awareness campaign')
bank(10, 5, 'out', 'IS-0310', 3300, 'Local radio', 'Year-end appeal advertising')
bank(6, 18, 'out', 'IS-0325', 2100, 'IT support', 'Computer support')
bank(9, 18, 'out', 'IS-0325', 1800, 'IT support', 'Computer support')
bank(4, 22, 'out', 'IS-0330', 1300, 'Cleaning supplies', 'Cleaning supplies')
bank(10, 22, 'out', 'IS-0330', 1500, 'Cleaning supplies', 'Cleaning supplies')
bank(5, 14, 'out', 'IS-0360', 2600, 'Legal adviser', 'Constitution and policy review')
bank(2, 10, 'out', 'IS-0355', 640, 'Post office', 'Postage')
bank(3, 12, 'out', 'IS-0370', 1500, 'Association of NPOs', 'Annual subscription')
bank(3, 26, 'out', 'BS-0025', 6200, 'Computer shop', 'Two laptops')
bank(9, 26, 'out', 'BS-0015', 3800, 'Furniture shop', 'Tables and chairs for the hall')
bank(10, 12, 'out', 'IS-E310', 6200, 'Workshop suppliers', 'Skills workshop materials', div='DV3')
bank(11, 16, 'out', 'IS-E310', 3800, 'Trainers', 'Skills workshop facilitators', div='DV3')
# stock of food parcels: counted at year end
add('adj', {'date': eom(12), 'ref': 'Year-end count of food and supplies', 'lines': []}) if False else None
# payroll: monthly pay runs
def calc(b):
    g = float(b); pa = round(g * 0.1, 2); u = round(g * 0.01, 2); td = round(pa + u, 2)
    return {'basic': g, 'allowances': [], 'overtime': 0, 'commission': 0, 'bonus': 0, 'gross': g, 'pensionEe': 0, 'pensionEr': 0, 'medicalEe': 0, 'medicalEr': 0, 'deductions': [], 'paye': pa, 'uifEe': u, 'uifEr': u,
            'sdl': 0, 'napsaEe': 0, 'napsaEr': 0, 'nhimaEe': 0, 'nhimaEr': 0, 'socialEe': 0, 'socialEr': 0, 'levy': 0, 'taxable': g, 'totalDeductions': td, 'net': round(g - td, 2), 'employerCost': u}
for m in range(1, 13):
    add('payrun', {'date': D(m, 25), 'period': '2026-%02d' % m, 'status': 'paid', 'paid': {'bank': 'B1', 'date': D(m, 25)}, 'lines': [{'emp': e['id'], 'calc': calc(e['basic'])} for e in employees]})
tot = sum(e['basic'] for e in employees)
for m in range(1, 12):
    add('bank', {'date': D(m + 1, 7), 'bank': 'B1', 'dir': 'out', 'payee': 'Tax authority', 'ref': 'Income tax on pay %d/2026' % m, 'lines': [{'acc': 'BS-1330', 'desc': 'Income tax on pay', 'amount': r2(tot * 0.1), 'tax': 'N'}, {'acc': 'BS-1331', 'desc': 'Social security', 'amount': r2(tot * 0.02), 'tax': 'N'}]})
# depreciation, monthly
DEP = {'BS-0105': 1000, 'BS-0115': 330, 'BS-0120': 250, 'BS-0125': 760, 'BS-0130': 1150}
for m in range(1, 13):
    ls = []
    for a, v in DEP.items(): ls += [{'acc': 'IS-0505', 'dr': v, 'desc': 'Depreciation'}, {'acc': a, 'cr': v}]
    add('jnl', {'date': eom(m), 'ref': 'Depreciation %d/2026' % m, 'lines': ls})
# year end: accruals, grants received in advance, transfers between funds
add('jnl', {'date': eom(12), 'ref': 'Year-end accruals and prepayments', 'lines': [{'acc': 'IS-0305', 'dr': 1500, 'desc': 'Independent examination'}, {'acc': 'BS-1300', 'cr': 1500},
                                                                                    {'acc': 'BS-0905', 'dr': 3900}, {'acc': 'IS-0340', 'cr': 3900, 'desc': 'Insurance prepaid'}]})
add('jnl', {'date': eom(12), 'ref': 'Grant income released: restricted grants spent in the year', 'lines': [{'acc': 'BS-E301', 'dr': 30000}, {'acc': 'IS-E302', 'cr': 30000, 'desc': 'Grants received in advance released'}]})
add('jnl', {'date': eom(12), 'ref': 'Grants received for a later year', 'lines': [{'acc': 'IS-E302', 'dr': 24000, 'desc': 'Grant for 2027 deferred'}, {'acc': 'BS-E301', 'cr': 24000}]})
bank(10, 30, 'in', 'BS-2000', 9000, 'Hillcrest Community Club', 'Restricted gift: hall repair fund')
add('jnl', {'date': eom(12), 'ref': 'Fund transfer: unspent skills training grant moved to restricted funds', 'fundTransfer': True, 'div': 'DV3', 'lines': [{'acc': 'BS-RTG', 'dr': 38000, 'desc': 'Unspent grant'}, {'acc': 'BS-2000', 'cr': 38000}]})
add('jnl', {'date': eom(12), 'ref': 'Fund transfer: hall repair fund spent, released to accumulated funds', 'fundTransfer': True, 'div': 'DV4', 'lines': [{'acc': 'BS-2000', 'dr': 12000, 'desc': 'Released'}, {'acc': 'BS-RTG', 'cr': 12000}]})
# bank feed for reconciliation
feed = {'B1': [{'id': 'F%d' % (i + 1), 'date': '2026-12-%02d' % d, 'desc': t, 'amount': a, 'status': 'new'} for i, (d, t, a) in enumerate([
    (1, 'Receipt: Hillcrest Community Club', 600.0), (2, 'Payment: Fresh Produce Wholesalers', -9800.0), (3, 'Payment: Lakeside Property Rentals', -2000.0), (5, 'Receipt: Individual donors', 8200.0),
    (8, 'Payment: City Power and Water', -600.0), (10, 'Receipt: Gala dinner pledges', 3100.0), (12, 'Payment: Community Transport Services', -820.0), (15, 'Bank charges', -108.0),
    (17, 'Receipt: Year-end appeal', 14600.0), (19, 'Payment: Volunteer meals', -590.0)])]}
books = copy.deepcopy(src['books'])
books.update({'customers': customers, 'suppliers': suppliers, 'items': items, 'banks': banks, 'employees': employees, 'docs': docs, 'feed': feed, 'rules': [{'contains': 'AAA Bank', 'acc': 'IS-0315', 'tax': 'N'}],
              'recs': [], 'vatRegistered': False, 'vatNo': '', 'seq': counter['n'] + 50,
              'divisions': [{'id': 'DV1', 'code': 'FOOD', 'name': 'Food relief', 'active': True, 'kind': 'grant', 'funder': 'Greenfield Foundation', 'restricted': True, 'award': 60000, 'start': '2026-02-01', 'end': '2026-12-31'},
                            {'id': 'DV2', 'code': 'EDU', 'name': 'Education support', 'active': True, 'kind': 'grant', 'funder': 'Regional Education Department', 'restricted': True, 'award': 70000, 'start': '2026-06-01', 'end': '2027-05-31'},
                            {'id': 'DV3', 'code': 'SKL', 'name': 'Skills training', 'active': True, 'kind': 'grant', 'funder': 'Skills Development Trust', 'restricted': True, 'award': 50000, 'start': '2026-09-01', 'end': '2027-08-31'},
                            {'id': 'DV4', 'code': 'GEN', 'name': 'General programmes and administration', 'active': True, 'kind': 'programme', 'funder': '', 'restricted': False, 'award': 0, 'start': '', 'end': ''}],
              'whs': [], 'whDefault': '', 'mfg': {}})
books['controls'].update({'sales': 'IS-E301', 'cos': 'IS-0205', 'purchases': 'IS-0299', 'inventory': 'BS-STG', 'debtors': 'BS-RCG', 'creditors': 'BS-PAG', 'salaries': 'IS-0405', 'employerCosts': 'IS-0415', 'vat': 'BS-1700'})
books['numbering'] = {k: {'prefix': v['prefix'], 'next': seqn.get(k, 0) + 1} for k, v in src['books']['numbering'].items()}
books['ifrs'] = copy.deepcopy(src['books']['ifrs'])
books['invoiceTerms'] = 'Thank you for supporting our work. Please use the invoice number as your payment reference.'
books['docTheme'] = {'accent': '#2E6B4F', 'logo': ''}
# ---------- the company file ----------
co = copy.deepcopy(src['company'])
co.update({'name': 'Example Non-profit', 'regNo': 'NPO 204 118', 'business': 'community care: food relief, education support and skills training for families in need',
           'entityType': 'npo', 'assurance': 'compilation', 'vatNo': '', 'ops': ['svc'], 'directors': 'N. Adeyemi (Chairperson)\nS. Okoye\nG. Mensah',
           'signatory': 'N. Adeyemi', 'accountants': 'AN Accountants Inc.', 'secretary': 'G. Mensah', 'reviewer': '', 'reviewerAddress': '', 'reviewerDate': ''})
supp = {'assets': {}, 'reclass': [], 'provisions': [], 'deftax': [], 'taxRate': [0, 0, 0], 'taxRec': [], 'newLeases': [0, 0, 0], 'newLoans': [0, 0, 0], 'rou': [0, 0, 0],
        'leaseMat': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'loanMat': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'stLeaseExp': [0, 0, 0],
        'stCommit': {'lt1': [0, 0, 0], 'y1to5': [0, 0, 0], 'gt5': [0, 0, 0]}, 'leasePeriod': 1, 'par': 1, 'authorised': [0, 0, 0], 'remun': [0, 0, 0], 'contingent': [0, 0, 0],
        'eventAmt': 0, 'eventDate': '', 'mpms': []}
for c in classes:
    if c['role'] in ('ppe_cost', 'int_cost'): supp['assets'][c['code']] = {'rate': {'B-0001G': 'Land: not depreciated; buildings 2%', 'B-0003G': '10%', 'B-0004G': '10%', 'B-0005G': '33.33%', 'B-0006G': '20%'}.get(c['code'], ''), 'disp': [0, 0, 0], 'dispAD': [0, 0, 0], 'imp': [0, 0, 0], 'impAD': [0, 0, 0]}
# budget and prior-year monthly shape for management accounts
season = [0.075, 0.07, 0.08, 0.075, 0.085, 0.08, 0.08, 0.08, 0.085, 0.095, 0.095, 0.1]
monthly = {}
for a in accounts:
    k = a['acc']
    if not k.startswith('IS'): continue
    py = PY.get(k, 0); bud = round(py * 1.06) if py else 0
    cum = lambda tot: [round(sum(tot * s for s in season[:i + 1])) for i in range(12)]
    monthly[k] = {'py': cum(py), 'fc': cum(bud)}
    monthly[k]['py'][-1] = py; monthly[k]['fc'][-1] = bud
out = {'v': 2, 'company': co, 'settings': {'method': 'nature', 'ociStyle': 'separate', 'thirdSofp': False, 'hideEmpty': True}, 'classes': classes, 'accounts': accounts, 'tb': tb, 'monthly': monthly,
       'supp': supp, 'narr': {}, 'books': books, 'group': {'entities': [], 'elims': [], 'name': 'Example Group'}, 'rp': src['rp']}
json.dump(out, open(os.path.join(R, 'store', 'npo_sample.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('npo_sample.json', os.path.getsize(os.path.join(R, 'store', 'npo_sample.json')), 'bytes;', len(docs['bank']), 'bank docs;', 'py surplus', profit_py)
