"""Builds store/trust_sample.json: the demo company of the Trust Accounting & Law Firms system ("Example Law Firm", a small generic law practice).
Starts from the engine's own sample structure (books/sample_books.json), trims the chart to a law firm's, and generates a year of matters, money received into and paid out of
trust, time and costs, fee notes, fee transfers against them, a saved three-way reconciliation, payroll and running costs. Generic: no country, rule book or tax.
Run: python3 store/tools/make_trust_sample.py"""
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
REN = {'IS-0105': 'Fees - Legal services', 'IS-0110': 'Fees - Conveyancing and transfers', 'IS-0115': 'Fees - Litigation and disputes', 'IS-0120': 'Fees - Estates and other',
       'IS-0205': 'Direct staff costs', 'IS-0210': 'Counsel and outsourced work', 'IS-0215': 'Disbursements recharged', 'IS-0299': 'Other direct costs', 'IS-0405': 'Salaries and wages - fee earners',
       'IS-0410': 'Salaries and wages - support staff', 'IS-0350': 'Rent of premises', 'BS-RTG': 'Accumulated profit', 'BS-2000': 'Owners capital', 'BS-RCG': 'Receivables control (clients)',
       'BS-BB1': 'AAA Bank Business Cheque', 'BS-BB2': 'AAA Bank Savings', 'IS-0330': 'Cleaning and consumables'}
sa = {a['acc']: a for a in src['accounts']}; scl = {c['code']: c for c in src['classes']}
accounts = []
for k in KEEP:
    a = copy.deepcopy(sa[k]);
    if k in REN: a['desc'] = REN[k]
    accounts.append(a)
classes = {}
for a in accounts: classes[a['cls']] = copy.deepcopy(scl[a['cls']])
for a in accounts:
    c = classes[a['cls']]
    if a['acc'] in ('IS-0105', 'IS-0110', 'IS-0115', 'IS-0120'): c['desc'] = REN[a['acc']]
classes['I-02G']['desc'] = 'Cost of sales'
# a write-off account for what the payers refuse and the patient cannot pay
accounts.append({'acc': 'IS-0820', 'desc': 'Fees and costs written off', 'cls': 'I-S0820G'})
accounts.append({'acc': 'BS-BT', 'desc': 'Trust bank account', 'cls': 'B-06G'})
accounts.append({'acc': 'BS-1340', 'desc': 'Money held for clients', 'cls': 'B-13TG'})
classes['B-13TG'] = {'code': 'B-13TG', 'desc': 'Money held for clients', 'role': 'pay', 'cat': 'bs', 'fn': '', 'nature': ''}
classes['I-S0820G'] = {'code': 'I-S0820G', 'desc': 'Fees and costs written off', 'role': 'opex', 'cat': 'operating', 'fn': 'admin', 'nature': ''}
classes = list(classes.values())

# ---------- opening position, 31 Dec previous year ----------
OPEN = {'BS-0010': 40000, 'BS-0110': -16000, 'BS-0015': 12000, 'BS-0115': -5000, 'BS-0020': 8000, 'BS-0120': -4000, 'BS-0025': 14000, 'BS-0125': -8000, 'BS-0030': 30000, 'BS-0130': -12000,
        'BS-0905': 900, 'BS-BB1': 21000, 'BS-BB2': 12000, 'BS-BPC': 300, 'BS-1300': -1400, 'BS-1305': -700, 'BS-2000': -50000}
PY = {'IS-0105': -61000, 'IS-0110': -38000, 'IS-0115': -21000, 'IS-0120': -9000, 'IS-0900': -1000, 'IS-0915': -800, 'IS-0210': 6000, 'IS-0405': 30000, 'IS-0410': 11500, 'IS-0415': 700,
      'IS-0305': 2800, 'IS-0310': 1800, 'IS-0315': 1100, 'IS-0325': 2400, 'IS-0330': 2200, 'IS-0340': 3400, 'IS-0345': 1200, 'IS-0350': 14400, 'IS-0355': 200, 'IS-0360': 1500, 'IS-0365': 900, 'IS-0370': 4800,
      'IS-0375': 2900, 'IS-0380': 2600, 'IS-0385': 600, 'IS-0390': 2800, 'IS-0505': 2700, 'IS-0820': 700, 'IS-0299': 3200}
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


# ---------- people ----------
CLIENTS = ['Amara Okafor', 'Daniel Mwansa', 'Sarah Whitfield', 'Kwame Asante', 'Joseph Phiri', 'Peter Hansen', 'Mary Tembo', 'Samuel Adeyemi', 'Esther Kamau', 'Brightline Logistics Ltd', 'Riverside Holdings Ltd', 'Naledi Sithole']
customers = []
for i, n in enumerate(CLIENTS):
    customers.append({'id': 'C%d' % (i + 1), 'code': 'CLI%03d' % (i + 1), 'name': n, 'contact': '', 'email': '', 'phone': '555 04%02d' % i, 'vatNo': '', 'address': '', 'terms': 30, 'creditLimit': 0, 'active': True, 'notes': ''})
suppliers = [{'id': 'S%d' % (i + 1), 'code': 'SUP%02d' % (i + 1), 'name': n, 'terms': 30, 'notes': '', 'contact': 'Accounts', 'email': 'accounts@%s.example.com' % n.split()[0].lower(), 'phone': '555 05%02d' % i,
              'vatNo': '', 'address': 'Riverside', 'active': True} for i, n in enumerate(['Legal Research Services', 'Lakeside Property Rentals', 'City Power and Water', 'SafeGuard Insurance', 'Chambers and Counsel', 'Office Supplies Ltd'])]
RATE = {'FE1': 220, 'FE2': 150, 'FE3': 80}
earners = [{'id': 'FE1', 'name': 'Naomi Banda', 'role': 'Partner', 'rate': 220, 'active': True, 'cf': {}}, {'id': 'FE2', 'name': 'Tariq Hassan', 'role': 'Associate', 'rate': 150, 'active': True, 'cf': {}},
           {'id': 'FE3', 'name': 'Lena Fischer', 'role': 'Paralegal', 'rate': 80, 'active': True, 'cf': {}}]
banks = [copy.deepcopy(b) for b in src['books']['banks'][:3]] + [copy.deepcopy(src['books']['banks'][3])]
for b in banks: b.pop('branch', None)
banks.append({'id': 'B5', 'name': 'Trust bank account', 'acc': 'BS-BT', 'bank': 'AAA Bank', 'number': '', 'type': 'bank'})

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

# ---------- matters, the trust ledger, time and fee notes ----------
mats, led, work, bal = [], [], [], {}
FEEACC = {'Conveyancing': 'IS-0110', 'Litigation': 'IS-0115', 'Family': 'IS-0115', 'Estates and wills': 'IS-0120'}
def mk(client, kind, title, fe, opened):
    n = len(mats) + 1; m = {'id': 'MT%d' % n, 'no': 'MAT%04d' % n, 'client': customers[client]['id'], 'title': title, 'kind': kind, 'earner': fe, 'opened': opened, 'status': 'open', 'notes': '', 'cf': {}}; mats.append(m); return m
def bankdoc(dr, date, amt, payee, ref):
    return add('bank', {'date': date, 'bank': 'B5', 'dir': dr, 'payee': payee, 'ref': ref, 'lines': [{'acc': 'BS-1340', 'desc': ref, 'amount': r2(amt), 'tax': 'N'}], 'trust': True})
def entry(t, date, m, amt, party, ref, **k):
    e = {'id': 'TL%d' % (len(led) + 1), 'no': 'TRN%04d' % (len(led) + 1), 'type': t, 'date': date, 'matter': m['id'], 'amount': r2(amt), 'party': party, 'ref': ref}; e.update(k); led.append(e); return e
def rcv(date, m, amt, party, ref):
    d = bankdoc('in', date, amt, party, m['no'] + ' ' + ref); bal[m['id']] = r2(bal.get(m['id'], 0) + amt); return entry('rcv', date, m, amt, party, ref, doc=d['id'])
def pay(date, m, amt, party, ref):
    assert amt <= bal.get(m['id'], 0) + 0.004, (m['no'], amt, bal.get(m['id'], 0)); d = bankdoc('out', date, amt, party, m['no'] + ' ' + ref); bal[m['id']] = r2(bal[m['id']] - amt); return entry('pay', date, m, amt, party, ref, doc=d['id'])
def tw(m, date, fe, hrs, desc): work.append({'id': 'WK%d' % (len(work) + 1), 'no': 'TIM%04d' % (len(work) + 1), 'matter': m['id'], 'type': 'time', 'date': date, 'desc': desc, 'earner': fe, 'hours': hrs, 'rate': RATE[fe]})
def cw(m, date, amt, desc): work.append({'id': 'WK%d' % (len(work) + 1), 'no': 'TIM%04d' % (len(work) + 1), 'matter': m['id'], 'type': 'cost', 'date': date, 'desc': desc, 'earner': m['earner'], 'amount': amt})
def times(m, d0, items):
    for off, fe, h, ds in items: tw(m, addd(d0, off), fe, h, ds)
def bill(m, date, terms=30):
    ws = [w for w in work if w['matter'] == m['id'] and not w.get('inv') and w['date'] <= date]; acc = FEEACC.get(m['kind'], 'IS-0105'); ls = []
    for w in ws:
        ls.append({'desc': '%s · %s · %s' % (w['date'], next(e['name'] for e in earners if e['id'] == w['earner']), w['desc']), 'qty': w['hours'], 'price': w['rate'], 'tax': 'N', 'acc': acc} if w['type'] == 'time' else {'desc': '%s · %s' % (w['date'], w['desc']), 'qty': 1, 'price': w['amount'], 'tax': 'N', 'acc': acc})
    inv = add('inv', {'date': date, 'cust': m['client'], 'lines': ls, 'due': addd(date, terms), 'ref': m['no'] + ' · ' + m['title'], 'matter': m['id'], 'fee': True})
    for w in ws: w['inv'] = inv['id']
    inv['_g'] = r2(sum(r2(l['qty'] * l['price']) for l in ls)); return inv
def fee(date, m, inv, amt=None):
    amt = r2(inv['_g'] if amt is None else amt); amt = min(amt, bal.get(m['id'], 0), r2(inv['_g'] - inv.get('_paid', 0))); d = bankdoc('out', date, amt, 'Own account: fees', m['no'] + ' fees ' + inv['no'])
    r = add('rcp', {'date': date, 'cust': inv['cust'], 'bank': 'B1', 'amount': amt, 'ref': 'From trust: ' + m['no'], 'alloc': [{'doc': inv['id'], 'amount': amt}], 'matter': m['id'], 'trust': True})
    bal[m['id']] = r2(bal[m['id']] - amt); inv['_paid'] = inv.get('_paid', 0) + amt; return entry('fee', date, m, amt, 'Own account', 'Fee note ' + inv['no'], doc=d['id'], rcp=r['id'], inv=inv['id'])
def direct(date, inv, amt=None):
    amt = r2(inv['_g'] - inv.get('_paid', 0) if amt is None else amt)
    if amt <= 0.004: return
    add('rcp', {'date': date, 'cust': inv['cust'], 'bank': 'B1', 'amount': amt, 'ref': 'Payment of ' + inv['no'], 'alloc': [{'doc': inv['id'], 'amount': amt}]}); inv['_paid'] = inv.get('_paid', 0) + amt
def finish(date, m, party):
    if bal.get(m['id'], 0) > 0.004: pay(date, m, bal[m['id']], party, 'Balance returned')
    m['status'] = 'closed'

m = mk(0, 'Conveyancing', 'Purchase of 14 Willow Lane', 'FE2', D(1, 12)); rcv(D(1, 12), m, 42000, 'Amara Okafor', 'Deposit and transfer costs')
times(m, D(1, 12), [(1, 'FE2', 1.5, 'Instructions and offer to purchase'), (5, 'FE3', 2.5, 'Title deed and rates clearance'), (14, 'FE2', 2.0, 'Draft transfer documents'), (30, 'FE3', 3.0, 'Lodgement and follow-up'), (41, 'FE2', 1.0, 'Registration and report')])
cw(m, D(2, 1), 1350, 'Deeds office registration fees'); cw(m, D(2, 6), 420, 'Rates clearance certificate'); pay(D(2, 21), m, 36500, "Seller's attorneys", 'Balance of purchase price')
i = bill(m, D(2, 26)); fee(D(2, 28), m, i); finish(D(3, 15), m, 'Amara Okafor')
m = mk(1, 'Conveyancing', 'Sale of 7 Station Road', 'FE2', D(2, 3))
times(m, D(2, 3), [(2, 'FE2', 1.0, 'Instructions and sale agreement'), (10, 'FE3', 2.0, 'Bond cancellation figures'), (25, 'FE2', 2.0, 'Transfer documents and signing'), (45, 'FE3', 2.5, 'Lodgement and registration')])
cw(m, D(3, 20), 780, 'Cancellation and registration fees'); rcv(D(3, 28), m, 65000, "Purchaser's attorneys", 'Proceeds of sale'); pay(D(3, 29), m, 38200, 'First Mortgage Co', 'Bond cancellation'); pay(D(3, 30), m, 3250, 'Harbour Estates', 'Agent commission')
i = bill(m, D(3, 31)); fee(D(4, 2), m, i); finish(D(4, 8), m, 'Daniel Mwansa')
m = mk(2, 'Estates and wills', 'Estate of the late R. Whitfield', 'FE1', D(2, 20))
times(m, D(2, 20), [(1, 'FE1', 2.0, 'First meeting and appointment as executor'), (7, 'FE3', 4.0, 'Notices and asset inventory'), (30, 'FE1', 2.5, 'Creditors and account of administration'), (60, 'FE3', 3.0, 'Distribution schedule'), (75, 'FE1', 1.5, 'Final account and sign-off')])
rcv(D(3, 16), m, 54000, 'AAA Bank', 'Closing balances of the deceased'); pay(D(3, 18), m, 3800, 'Memorial Services', 'Funeral costs'); cw(m, D(4, 5), 640, 'Advertisement to creditors')
for k, nme in enumerate(['A. Whitfield', 'B. Whitfield', 'C. Whitfield']): pay(D(5, 10 + k), m, 12000, nme, 'Part distribution')
i = bill(m, D(6, 2)); fee(D(6, 4), m, i); finish(D(6, 20), m, 'S. Whitfield (final distribution)')
m = mk(3, 'Litigation', 'Asante v Delta Supplies: contract dispute', 'FE1', D(3, 9)); rcv(D(3, 9), m, 8000, 'Kwame Asante', 'Retainer')
times(m, D(3, 9), [(3, 'FE1', 2.0, 'Opening consultation'), (12, 'FE2', 5.0, 'Pleadings'), (50, 'FE1', 2.5, 'Settlement correspondence'), (65, 'FE2', 6.0, 'Discovery'), (95, 'FE1', 3.0, 'Pre-trial conference'), (100, 'FE2', 4.0, 'Trial bundle')])
i1 = bill(m, D(3, 31)); fee(D(4, 2), m, i1); i2 = bill(m, D(5, 5)); fee(D(5, 8), m, i2, 300); direct(D(5, 28), i2); i3 = bill(m, D(6, 30)); direct(D(7, 24), i3)
rcv(D(8, 5), m, 5000, 'Kwame Asante', 'Top-up of retainer'); times(m, D(9, 1), [(2, 'FE1', 3.5, 'Court attendance'), (9, 'FE2', 4.0, 'Heads of argument'), (18, 'FE1', 2.0, 'Judgment and costs')]); i4 = bill(m, D(9, 30), 30)
m = mk(9, 'Commercial', 'Lease of warehouse unit', 'FE1', D(4, 14)); rcv(D(4, 14), m, 6000, 'Brightline Logistics Ltd', 'Retainer held pending lease signature')
times(m, D(4, 14), [(2, 'FE1', 2.0, 'Review of draft lease'), (8, 'FE2', 4.5, 'Negotiation points and mark-up'), (20, 'FE1', 1.5, 'Signing meeting')]); i = bill(m, D(5, 30)); direct(D(6, 18), i)
m = mk(4, 'Estates and wills', 'Will and family trust', 'FE2', D(5, 5)); times(m, D(5, 5), [(1, 'FE2', 1.5, 'Instructions'), (9, 'FE3', 2.0, 'Draft will and trust deed'), (20, 'FE2', 1.0, 'Signing')]); i = bill(m, D(6, 5)); direct(D(6, 25), i); m['status'] = 'closed'
m = mk(5, 'Conveyancing', 'Purchase of 3 Harbour View', 'FE2', D(6, 8)); rcv(D(6, 8), m, 78000, 'Peter Hansen', 'Deposit and transfer costs')
times(m, D(6, 8), [(2, 'FE2', 1.5, 'Instructions and offer'), (9, 'FE3', 3.0, 'Rates and levies clearance'), (20, 'FE2', 2.5, 'Transfer documents'), (40, 'FE3', 3.0, 'Lodgement'), (52, 'FE2', 1.0, 'Registration and report')])
cw(m, D(7, 12), 1980, 'Deeds office registration fees'); pay(D(7, 28), m, 70500, "Seller's attorneys", 'Balance of purchase price'); i = bill(m, D(8, 2)); fee(D(8, 4), m, i); finish(D(8, 18), m, 'Peter Hansen')
m = mk(6, 'Family', 'Divorce settlement', 'FE1', D(6, 22)); rcv(D(6, 22), m, 10000, 'Mary Tembo', 'Retainer')
times(m, D(6, 22), [(3, 'FE1', 2.0, 'Instructions and mediation brief'), (20, 'FE2', 4.0, 'Settlement agreement draft'), (40, 'FE1', 3.0, 'Mediation session'), (110, 'FE2', 2.5, 'Final settlement and order')])
i = bill(m, D(8, 31)); fee(D(9, 3), m, i); i = bill(m, D(10, 31)); fee(D(11, 3), m, i); times(m, D(11, 20), [(2, 'FE2', 1.5, 'Post-settlement transfers'), (8, 'FE3', 1.0, 'Change of title forms')])
m = mk(7, 'Conveyancing', 'Transfer of family farm', 'FE2', D(8, 11)); rcv(D(8, 11), m, 31000, 'Samuel Adeyemi', 'Deposit and transfer costs'); pay(D(9, 10), m, 4800, 'Revenue Authority', 'Transfer duty')
times(m, D(8, 11), [(3, 'FE2', 2.0, 'Instructions and deed of transfer'), (25, 'FE3', 3.5, 'Consents and clearance'), (60, 'FE2', 2.0, 'Lodgement')]); cw(m, D(10, 2), 1100, 'Deeds office registration fees')
m = mk(10, 'Commercial', 'Share purchase agreement', 'FE1', D(8, 25)); rcv(D(8, 25), m, 15000, 'Riverside Holdings Ltd', 'Retainer')
times(m, D(8, 25), [(3, 'FE1', 3.0, 'Due diligence review'), (14, 'FE2', 6.5, 'Draft agreement'), (30, 'FE1', 2.5, 'Negotiation'), (48, 'FE2', 5.0, 'Warranties schedule'), (70, 'FE1', 3.0, 'Completion meeting')]); i = bill(m, D(10, 31)); fee(D(11, 3), m, i, 1500); direct(D(11, 28), i)
times(m, D(11, 20), [(1, 'FE2', 4.0, 'Post-completion filings'), (6, 'FE1', 1.5, 'Closing report')])
m = mk(8, 'Conveyancing', 'Purchase of 21 Maple Court', 'FE2', D(10, 5)); rcv(D(10, 5), m, 24500, 'Esther Kamau', 'Deposit and transfer costs'); pay(D(10, 30), m, 12000, "Seller's attorneys", 'Deposit to seller')
times(m, D(10, 5), [(2, 'FE2', 1.5, 'Instructions and offer'), (14, 'FE3', 2.5, 'Rates and levies clearance'), (40, 'FE2', 2.0, 'Transfer documents')])
m = mk(11, 'Litigation', 'Sithole: employment claim', 'FE1', D(10, 19)); rcv(D(10, 19), m, 4000, 'Naledi Sithole', 'Retainer')
times(m, D(10, 19), [(2, 'FE1', 2.0, 'Consultation and referral'), (14, 'FE2', 5.5, 'Statement of claim'), (28, 'FE1', 2.0, 'Conciliation hearing')]); i = bill(m, D(11, 30))
m = mk(9, 'Commercial', 'Debt collection: Harlow Traders', 'FE2', D(10, 28)); times(m, D(10, 28), [(1, 'FE2', 2.0, 'Letter of demand'), (12, 'FE2', 2.5, 'Settlement and payment arrangement')])
rcv(D(11, 20), m, 18500, 'Harlow Traders', 'Collection of debt'); i = bill(m, D(11, 26)); fee(D(11, 27), m, i); pay(D(12, 2), m, bal[m['id']], 'Brightline Logistics Ltd', 'Amount collected, paid over'); m['status'] = 'closed'
m = mk(5, 'Conveyancing', 'Deposit held pending transfer', 'FE2', D(2, 2)); rcv(D(2, 2), m, 2000, 'Peter Hansen', 'Deposit held pending transfer')
# everyday fee notes that never touch trust: wills, letters, advice, small contracts, billed and paid directly
GEN = [('Will and testament', 'IS-0120', 1400), ('Contract review and advice', 'IS-0105', 2600), ('Letters of demand', 'IS-0105', 900), ('Lease advice', 'IS-0105', 2100), ('Company registration', 'IS-0105', 1700), ('Power of attorney', 'IS-0120', 800),
       ('Employment contract drafting', 'IS-0105', 1900), ('Opinion on a dispute', 'IS-0115', 3200), ('Settlement negotiation', 'IS-0115', 2800), ('Transfer paperwork', 'IS-0110', 2300)]
for mth in range(1, 13):
    for k in range(4 if mth not in (8, 12) else 3):
        ds, acc, amt = GEN[(mth * 3 + k * 7) % len(GEN)]; day = 4 + k * 6; amt = r2(amt * random.choice([0.9, 1, 1.1, 1.25])); c = customers[(mth * 5 + k * 3) % len(customers)]
        inv = add('inv', {'date': D(mth, day), 'cust': c['id'], 'lines': [{'desc': ds, 'qty': 1, 'price': amt, 'tax': 'N', 'acc': acc}], 'due': addd(D(mth, day), 30), 'ref': ds})
        if D(mth, day) <= addd(TODAY, -35) and not (mth == 11 and k == 3): add('rcp', {'date': addd(D(mth, day), random.choice([9, 14, 21, 26])), 'cust': c['id'], 'bank': 'B1', 'amount': amt, 'ref': 'Payment of ' + inv['no'], 'alloc': [{'doc': inv['id'], 'amount': amt}]})
for e in led: e['date'] <= TODAY or (_ for _ in ()).throw(AssertionError(e))
for w in work: assert w['date'] <= TODAY, w
for d in docs['inv']: d.pop('_g', None); d.pop('_paid', None)

# ---------- purchases, bank, payroll, depreciation ----------
def sinv(m, d, su, acc, a, ref, desc):
    return add('sinv', {'date': D(m, d), 'supp': su, 'ref': ref, 'due': addd(D(m, d), 30), 'lines': [{'desc': desc, 'qty': 1, 'price': r2(a), 'tax': 'N', 'acc': acc}]})
def spay(i, m, d):
    a = i['lines'][0]['price']; add('spay', {'date': D(m, d), 'supp': i['supp'], 'bank': 'B1', 'amount': a, 'ref': 'EFT ' + i['ref'], 'alloc': [{'doc': i['id'], 'amount': a}]})
def bank(m, d, dr, acc, a, payee, ref):
    return add('bank', {'date': D(m, d), 'bank': 'B1', 'dir': dr, 'payee': payee, 'ref': ref, 'lines': [{'acc': acc, 'desc': ref, 'amount': r2(a), 'tax': 'N'}]})
for m in range(1, 13):
    r = sinv(m, 2, 'S2', 'IS-0350', 1200, 'Rent %d' % m, 'Office rent'); spay(r, m, 27) if m < 12 else None
    u = sinv(m, 9, 'S3', 'IS-0390', 240 + (m % 3) * 20, 'Account %d' % m, 'Electricity and water'); spay(u, m, 28) if m < 12 else None
    f = sinv(m, 5, 'S1', 'IS-0299', 400 + (m % 4) * 50, 'Order %d' % m, 'Legal research and printing'); spay(f, m + 1 if m < 12 else 12, 20) if m < 11 else None
    if m % 2 == 0: l = sinv(m, 12, 'S5', 'IS-0210', 380 + m * 5, 'Counsel %d' % m, 'Counsel and agents'); spay(l, m, 28) if m < 12 else None
    bank(m, 29, 'out', 'IS-0315', 88 + m, 'AAA Bank', 'Bank charges'); bank(m, 20, 'out', 'IS-0375', 240, 'Telecoms', 'Telephone and internet')
    bank(m, 14, 'out', 'IS-0330', 240 + (m % 3) * 20, 'Cleaning supplies', 'Cleaning')
    bank(m, 28, 'in', 'IS-0915', 60 + m * 2, 'AAA Bank', 'Interest on savings')
sp = sinv(3, 15, 'S4', 'IS-0340', 3400, 'Policy 2026', 'Annual insurance'); spay(sp, 3, 30)
bank(4, 6, 'out', 'IS-0360', 1500, 'Legal adviser', 'Contracts review'); bank(5, 12, 'out', 'IS-0370', 1800, 'Law society', 'Professional subscriptions')
bank(8, 20, 'out', 'IS-0380', 1200, 'Training provider', 'Continuing professional development'); bank(9, 9, 'out', 'BS-0025', 3200, 'Computer shop', 'New office computers')
bank(6, 18, 'out', 'IS-0325', 1400, 'IT support', 'Practice system support'); bank(10, 4, 'out', 'IS-0310', 900, 'Local radio', 'Directory listing')
bank(2, 24, 'in', 'IS-0900', 600, 'Law society', 'Seminar fee')
employees = []
for i, (f, l, t, acc, bas) in enumerate([('Lena', 'Fischer', 'Paralegal', 'IS-0405', 1900), ('Ruth', 'Zulu', 'Legal secretary', 'IS-0410', 900)]):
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

# ---------- the saved three-way reconciliation as at 31 October ----------
def trust_bank_at(date): return r2(sum((1 if d['dir'] == 'in' else -1) * d['lines'][0]['amount'] for d in docs['bank'] if d.get('trust') and d['date'] <= date))
def clients_at(date): return r2(sum((1 if e['type'] == 'rcv' else -1) * e['amount'] for e in led if e['date'] <= date))
assert abs(trust_bank_at(TODAY) - clients_at(TODAY)) < 0.005 and abs(sum(bal.values()) - clients_at(TODAY)) < 0.005, (trust_bank_at(TODAY), clients_at(TODAY), sum(bal.values()))
rb = trust_bank_at(D(10, 31)); rc = {'id': 'RC1', 'no': 'REC0001', 'date': D(10, 31), 'saved': D(11, 3), 'stmt': r2(rb + 12000), 'adj': rb, 'bank': rb, 'owed': rb, 'clients': clients_at(D(10, 31)), 'ok': True, 'dep': [], 'out': [{'desc': "Seller's deposit, Maple Court (not yet cleared)", 'amount': 12000}], 'note': 'Agreed.'}
assert abs(rb - rc['clients']) < 0.005
feed = {'B1': [{'id': 'F%d' % (i + 1), 'date': '2026-12-%02d' % d, 'desc': t, 'amount': a, 'status': 'new'} for i, (d, t, a) in enumerate([
    (1, 'Receipt: Riverside Holdings Ltd', 1435.0), (2, 'Payment: Legal Research Services', -510.0), (3, 'Payment: Lakeside Property Rentals', -1200.0), (5, 'Receipt: Kwame Asante', 880.0),
    (8, 'Payment: City Power and Water', -260.0), (12, 'Bank charges', -108.0)])]}
cfg = {'client': 'Client', 'matter': 'Matter', 'earner': 'Fee earner', 'kinds': 'Conveyancing\nLitigation\nCommercial\nEstates and wills\nFamily\nOther', 'unit': 6, 'defRate': 150, 'dormant': 180,
       'bank': 'B1', 'trustBank': 'B5', 'trustAcc': 'BS-1340', 'feeAcc': 'IS-0105', 'feeTax': 'N', 'seq': {'mat': len(mats), 'trn': len(led), 'tim': len(work), 'rec': 1}}
books = copy.deepcopy(src['books'])
books.update({'customers': customers, 'suppliers': suppliers, 'items': [], 'banks': banks, 'employees': employees, 'docs': docs, 'feed': feed, 'rules': [{'contains': 'AAA Bank', 'acc': 'IS-0315', 'tax': 'N'}],
              'recs': [], 'vatRegistered': False, 'vatNo': '', 'seq': counter['n'] + 50, 'divisions': [], 'whs': [], 'whDefault': '', 'mfg': {}, 'audit': [],
              'trust': {'matters': mats, 'earners': earners, 'ledger': led, 'work': work, 'recons': [rc], 'cfg': cfg}})
books['controls'].update({'sales': 'IS-0105', 'cos': 'IS-0205', 'purchases': 'IS-0299', 'inventory': 'BS-STG', 'debtors': 'BS-RCG', 'creditors': 'BS-PAG', 'salaries': 'IS-0405', 'employerCosts': 'IS-0415', 'vat': 'BS-1700', 'stockAdj': 'IS-0290'})
books['numbering'] = {k: {'prefix': v['prefix'], 'next': seqn.get(k, 0) + 1} for k, v in src['books']['numbering'].items()}
books['invoiceTerms'] = 'Thank you for instructing us. Please quote the fee note number when you pay. Money held in trust is applied only as you have agreed.'
books['docTheme'] = {'accent': '#7A5A12', 'logo': ''}
co = copy.deepcopy(src['company'])
co.update({'name': 'Example Law Firm', 'regNo': 'REG 207 331', 'business': 'a small law practice: conveyancing, litigation, commercial work and estates, with a trust account for client money', 'entityType': 'pty', 'assurance': 'compilation',
           'vatNo': '', 'ops': ['svc'], 'directors': 'N. Banda (Partner)', 'signatory': 'N. Banda', 'accountants': 'AN Accountants Inc.', 'secretary': '', 'reviewer': '', 'reviewerAddress': '', 'reviewerDate': ''})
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
json.dump(out, open(os.path.join(R, 'store', 'trust_sample.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('trust_sample.json', os.path.getsize(os.path.join(R, 'store', 'trust_sample.json')), 'bytes;', len(mats), 'matters;', len(led), 'trust entries;', len(docs['inv']), 'invoices')
