"""Builds store/clinic_sample.json: the demo company of the Healthcare & Clinics system ("Example Clinic", a generic family clinic).
Starts from the engine's own sample structure (books/sample_books.json), trims the chart to a clinic's, and generates a year of visits,
claims, payments, stock, payroll and fee shares. Generic: no country, scheme or code list.   Run: python3 store/tools/make_clinic_sample.py"""
import json, os, copy, random, datetime
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..')
src = json.load(open(os.path.join(R, 'books', 'sample_books.json')))
random.seed(11)
r2 = lambda x: round(x + 1e-9, 2)
YEAR = 2026
def D(m, d): return '%d-%02d-%02d' % (YEAR, m, d)
def addd(iso, n): return (datetime.date.fromisoformat(iso) + datetime.timedelta(days=n)).isoformat()
def eom(m): return D(m, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])

# ---------- chart ----------
KEEP = ['BS-0010', 'BS-0015', 'BS-0020', 'BS-0025', 'BS-0030', 'BS-0110', 'BS-0115', 'BS-0120', 'BS-0125', 'BS-0130', 'BS-0215', 'BS-0315', 'BS-0900', 'BS-0905', 'BS-1100', 'BS-1300', 'BS-1305',
        'BS-1700', 'BS-1805', 'BS-2000', 'BS-BB1', 'BS-BB2', 'BS-BB3', 'BS-BPC', 'BS-BJC', 'BS-STG', 'BS-RCG', 'BS-PAG', 'BS-RTG', 'BS-1320', 'BS-1330', 'BS-1331', 'BS-1332', 'BS-1335', 'BS-1336', 'BS-9990', 'BS-9999',
        'IS-0105', 'IS-0110', 'IS-0115', 'IS-0120', 'IS-0205', 'IS-0210', 'IS-0215', 'IS-0290', 'IS-0299', 'IS-0305', 'IS-0310', 'IS-0315', 'IS-0325', 'IS-0330', 'IS-0340', 'IS-0345', 'IS-0350', 'IS-0355', 'IS-0360', 'IS-0365',
        'IS-0370', 'IS-0375', 'IS-0380', 'IS-0385', 'IS-0390', 'IS-0405', 'IS-0410', 'IS-0415', 'IS-0505', 'IS-0605', 'IS-0700', 'IS-0800', 'IS-0900', 'IS-0915']
REN = {'IS-0105': 'Fees - Consultations', 'IS-0110': 'Fees - Procedures and vaccinations', 'IS-0115': 'Fees - Laboratory and diagnostics', 'IS-0120': 'Sales - Medicines and supplies',
       'IS-0205': 'Cost of medicines and supplies', 'IS-0210': 'Practitioner fee shares', 'IS-0215': 'Cost of medicines sold', 'IS-0299': 'Direct costs - Purchases', 'IS-0405': 'Salaries and wages - clinical staff',
       'IS-0410': 'Salaries and wages - reception and management', 'IS-0350': 'Rent of premises', 'BS-STG': 'Inventory - medicines and supplies', 'BS-RTG': 'Accumulated profit', 'BS-2000': 'Owners capital',
       'BS-RCG': 'Receivables control (patients and payers)', 'BS-BB1': 'AAA Bank Business Cheque', 'IS-0330': 'Consumables and cleaning'}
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
accounts.append({'acc': 'IS-0820', 'desc': 'Claims and fees written off', 'cls': 'I-S0820G'})
classes['I-S0820G'] = {'code': 'I-S0820G', 'desc': 'Claims and fees written off', 'role': 'opex', 'cat': 'operating', 'fn': 'admin', 'nature': ''}
classes = list(classes.values())

# ---------- opening position, 31 Dec previous year ----------
OPEN = {'BS-0010': 40000, 'BS-0110': -16000, 'BS-0015': 12000, 'BS-0115': -5000, 'BS-0020': 8000, 'BS-0120': -4000, 'BS-0025': 14000, 'BS-0125': -8000, 'BS-0030': 30000, 'BS-0130': -12000,
        'BS-0905': 900, 'BS-BB1': 21000, 'BS-BB2': 12000, 'BS-BPC': 300, 'BS-STG': 2660, 'BS-1300': -1400, 'BS-1305': -700, 'BS-2000': -50000}
PY = {'IS-0105': -52000, 'IS-0110': -22000, 'IS-0115': -9000, 'IS-0120': -14000, 'IS-0900': -1000, 'IS-0915': -800, 'IS-0215': 3500, 'IS-0210': 8500, 'IS-0405': 24000, 'IS-0410': 9500, 'IS-0415': 600,
      'IS-0305': 2800, 'IS-0310': 1800, 'IS-0315': 1100, 'IS-0325': 2400, 'IS-0330': 3200, 'IS-0340': 3400, 'IS-0345': 1200, 'IS-0350': 13200, 'IS-0355': 200, 'IS-0360': 1500, 'IS-0365': 900, 'IS-0370': 1800,
      'IS-0375': 2900, 'IS-0380': 1200, 'IS-0385': 600, 'IS-0390': 2800, 'IS-0505': 2700, 'IS-0820': 900, 'IS-0299': 5400}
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
PAYERS = [('P1', 'Unity Health Cover', 80, 30), ('P2', 'Careplus Insurance', 70, 45), ('P3', 'Staff Wellness Scheme', 90, 30)]
customers, clinic_payers = [], []
for i, (pid, n, pct, days) in enumerate(PAYERS):
    customers.append({'id': pid, 'code': 'PAY%03d' % (i + 1), 'name': n, 'contact': 'Claims desk', 'email': 'claims@%s.example.com' % n.split()[0].lower(), 'phone': '555 03%02d' % i, 'vatNo': '', 'address': 'Riverside',
                      'terms': days, 'creditLimit': 0, 'active': True, 'notes': '', 'clinicPayer': True})
    clinic_payers.append({'id': pid, 'pct': pct, 'days': days, 'instr': 'Send claims by the 5th of the month. Quote the member number.' if i == 0 else ''})
PAT = [('Amara Okafor', '1988-04-12', 'F', 'P1'), ('Daniel Mwansa', '1975-09-30', 'M', 'P1'), ('Chipo Banda', '1992-01-22', 'F', 'P2'), ('Tendai Moyo', '2016-06-05', 'M', 'P1'), ('Sarah Whitfield', '1964-11-08', 'F', 'P2'),
       ('Kwame Asante', '1981-07-19', 'M', 'P3'), ('Lindiwe Dube', '1999-03-02', 'F', ''), ('Joseph Phiri', '1957-12-14', 'M', 'P2'), ('Grace Nyirenda', '2019-02-17', 'F', 'P1'), ('Peter Hansen', '1970-05-26', 'M', ''),
       ('Mary Tembo', '1985-08-09', 'F', 'P3'), ('Samuel Adeyemi', '1996-10-31', 'M', ''), ('Esther Kamau', '1978-02-14', 'F', 'P1'), ('Ibrahim Yusuf', '2012-09-21', 'M', 'P3'), ('Naledi Sithole', '1990-06-18', 'F', '')]
patients = []
for i, (n, dob, sx, py) in enumerate(PAT):
    cid = 'C%d' % (i + 1)
    customers.append({'id': cid, 'code': 'PAT%03d' % (i + 1), 'name': n, 'contact': '', 'email': '', 'phone': '555 04%02d' % i, 'vatNo': '', 'address': '', 'terms': 0, 'creditLimit': 0, 'active': True, 'notes': ''})
    p = {'id': cid, 'cf': {}, 'dob': dob, 'sex': sx, 'idNo': '', 'payer': py, 'memberNo': ('M%07d' % (4410000 + i * 137)) if py else '', 'plan': ('Standard' if i % 2 else 'Comprehensive') if py else '', 'pct': None,
         'nokName': '', 'nokPhone': '', 'alerts': '', 'notes': '', 'consent': D(1, 5)}
    patients.append(p)
patients[2]['alerts'] = 'Allergic to penicillin'; patients[4]['alerts'] = 'Takes blood pressure medicine'; patients[7]['alerts'] = 'Hearing difficulty: speak clearly'
patients[0]['nokName'] = 'Obi Okafor'; patients[0]['nokPhone'] = '555 0199'; patients[3]['nokName'] = 'Mother: Ruth Moyo'; patients[3]['nokPhone'] = '555 0188'
patients[6]['pct'] = None
practitioners = [{'id': 'PR1', 'name': 'Dr Helen Carter', 'regNo': 'REG-10442', 'speciality': 'Family medicine (owner)', 'kind': 'owner', 'share': 0, 'active': True, 'cf': {}},
                 {'id': 'PR2', 'name': 'Dr Michael Banda', 'regNo': 'REG-20817', 'speciality': 'General practice (contractor)', 'kind': 'contractor', 'share': 70, 'active': True, 'cf': {}},
                 {'id': 'PR3', 'name': 'Nurse Agnes Phiri', 'regNo': 'REG-33058', 'speciality': 'Nursing sister', 'kind': 'employee', 'share': 0, 'active': True, 'cf': {}}]
suppliers = [{'id': 'S%d' % (i + 1), 'code': 'SUP%02d' % (i + 1), 'name': n, 'terms': 30, 'notes': '', 'contact': 'Accounts', 'email': 'accounts@%s.example.com' % n.split()[0].lower(), 'phone': '555 05%02d' % i,
              'vatNo': '', 'address': 'Riverside', 'active': True} for i, n in enumerate(['MediSupply Wholesale', 'Lakeside Property Rentals', 'City Power and Water', 'SafeGuard Insurance', 'LabLink Diagnostics', 'Office Supplies Ltd'])]
suppliers.append({'id': 'S7', 'code': 'DOC001', 'name': 'Dr Michael Banda', 'terms': 30, 'notes': 'Fee share', 'contact': '', 'email': '', 'phone': '', 'vatNo': '', 'address': '', 'active': True})

def svc(i, c, d, p, acc, g): return {'id': i, 'code': c, 'desc': d, 'type': 'service', 'unit': 'each', 'salePrice': p, 'costPrice': 0, 'group': g, 'salesAcc': acc, 'taxSale': 'N', 'taxPurch': 'N', 'active': True}
def stk(i, c, d, p, cost, q, g): return {'id': i, 'code': c, 'desc': d, 'type': 'stock', 'unit': 'each', 'salePrice': p, 'costPrice': cost, 'group': g, 'salesAcc': 'IS-0120', 'cosAcc': 'IS-0215', 'invAcc': 'BS-STG',
                                       'taxSale': 'N', 'taxPurch': 'N', 'reorder': 40, 'openQty': q, 'openCost': cost, 'active': True}
items = [svc('I1', 'CON', 'Consultation', 80, 'IS-0105', 'fees'), svc('I2', 'CON2', 'Extended consultation', 130, 'IS-0105', 'fees'), svc('I3', 'PRC', 'Minor procedure', 220, 'IS-0110', 'fees'),
         svc('I4', 'LAB', 'Laboratory test', 55, 'IS-0115', 'fees'), svc('I5', 'VAC', 'Vaccination', 45, 'IS-0110', 'fees'),
         stk('I6', 'MED1', 'Pain relief tablets (pack)', 8, 3.2, 200, 'medicine'), stk('I7', 'MED2', 'Antibiotic course', 22, 9, 120, 'medicine'),
         stk('I8', 'MED3', 'Oral rehydration sachets', 5, 1.8, 300, 'medicine'), stk('I9', 'DRS', 'Wound dressing kit', 12, 5, 80, 'supplies')]
IT = {i['id']: i for i in items}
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
# the open receivable (1,650) and payable (900) post against the clearing account, which the journal must net to nil
lines.append({'acc': 'BS-9990', 'dr': 750, 'cr': 0})
need = rest + 750
lines.append({'acc': 'BS-RTG', 'dr': 0, 'cr': need})
add('jnl', {'date': addd(D(1, 1), -1), 'ref': 'Opening balances', 'opening': True, 'lines': lines})
docs['obc'] = [{'date': addd(D(1, 1), -1), 'due': D(1, 30), 'cust': 'P2', 'amount': 1650, 'ref': 'Balance brought forward', 'id': 'obc1', 'no': 'OBC0001', 'status': 'posted'}]
docs['obs'] = [{'date': addd(D(1, 1), -1), 'due': D(1, 30), 'supp': 'S1', 'amount': 900, 'ref': 'Balance brought forward', 'id': 'obs1', 'no': 'OBS0001', 'status': 'posted'}]
seqn['obc'] = 1; seqn['obs'] = 1
add('rcp', {'date': D(2, 12), 'cust': 'P2', 'bank': 'B1', 'amount': 1650, 'ref': 'Payment of balance brought forward', 'alloc': [{'doc': 'obc1', 'amount': 1650}]})
add('spay', {'date': D(1, 28), 'supp': 'S1', 'bank': 'B1', 'amount': 900, 'ref': 'EFT balance brought forward', 'alloc': [{'doc': 'obs1', 'amount': 900}]})

# ---------- visits, billing and claims ----------
stock_left = {i['id']: i['openQty'] for i in items if i['type'] == 'stock'}
visits, claims, apptlist = [], [], []
clseq = {'vis': 0, 'clm': 0, 'stm': 0}
def bt(lines):
    t = 0
    for l in lines: t += r2(l['qty'] * l['price'])
    return r2(t)
def mkinv(date, cust, lines, ref, vid, prac, terms):
    return add('inv', {'date': date, 'cust': cust, 'lines': lines, 'due': addd(date, terms), 'ref': ref, 'visit': vid, 'prac': prac})
VPLAN = [('CON',), ('CON', 'MED1'), ('CON2', 'LAB'), ('CON', 'PRC', 'DRS'), ('CON', 'MED2', 'MED3'), ('CON', 'VAC'), ('CON', 'LAB', 'MED1'), ('CON2', 'MED2'), ('VAC',), ('CON', 'LAB', 'MED2')]
REASON = {'CON': 'Check-up', 'MED1': 'Pain and discomfort', 'LAB': 'Tests and results', 'DRS': 'Wound care', 'MED3': 'Stomach upset', 'VAC': 'Vaccination', 'MED2': 'Infection'}
DXV = {('CON',): ['REV Review'], ('CON', 'MED2', 'MED3'): ['INF Infection'], ('CON2', 'MED2'): ['INF Infection'], ('CON', 'LAB', 'MED2'): ['INF Infection'], ('CON', 'PRC', 'DRS'): ['INJ Injury'], ('VAC',): ['PRV Preventive care'], ('CON', 'VAC'): ['PRV Preventive care']}
day = datetime.date(YEAR, 1, 6)
bill_dates = []
while day <= datetime.date(YEAR, 12, 11):
    if day.weekday() < 5:
        for _ in range(random.choice([2, 3, 3, 4])): bill_dates.append(day.isoformat())
    day += datetime.timedelta(days=1)
batches_claims = {}
for k, iso in enumerate(bill_dates):
    p = patients[(k * 7 + random.randint(0, 3)) % len(patients)]
    pr = ['PR1', 'PR2', 'PR2', 'PR3'][k % 4]
    plan = VPLAN[(k * 3 + random.randint(0, 4)) % len(VPLAN)]
    vl = []
    for code in plan:
        it = next(x for x in items if x['code'] == code)
        q = 1
        if it['type'] == 'stock':
            if stock_left[it['id']] < 30: continue
            stock_left[it['id']] -= q
        vl.append({'item': it['id'], 'desc': it['desc'], 'qty': q, 'price': it['salePrice'], 'tax': 'N'})
    if not vl: continue
    clseq['vis'] += 1
    vid = 'V%d' % clseq['vis']; vno = 'VIS%04d' % clseq['vis']
    visit = {'id': vid, 'no': vno, 'date': iso, 'time': '%02d:%02d' % (8 + k % 9, (k * 15) % 60), 'patient': p['id'], 'prac': pr, 'reason': REASON.get(plan[-1] if plan[0]!='VAC' else 'VAC', 'Consultation'), 'dx': DXV.get(plan, []), 'lines': [dict(l) for l in vl], 'notes': '',
             'payer': p['payer'], 'appt': '', 'status': 'billed', 'cf': {}}
    for l in visit['lines']: l['prac'] = pr
    total = bt(vl)
    payer = p['payer']; pct = 0
    if payer: pct = next(x for x in clinic_payers if x['id'] == payer)['pct']
    docs_ids, claim, patinv = [], None, None
    if payer and pct > 0:
        cl_lines, pt_lines = [], []
        for l in vl:
            it = IT[l['item']]; cu = r2(round(l['price'] * pct) / 100); pu = r2(l['price'] - cu)
            cl_lines.append(dict(l, price=cu, prac=pr)); pt_lines.append({'desc': l['desc'], 'qty': l['qty'], 'price': pu, 'tax': 'N', 'acc': it['salesAcc'], 'prac': pr})
        ci = mkinv(iso, payer, cl_lines, 'Visit %s · %s' % (vno, p and next(c['name'] for c in customers if c['id'] == p['id'])), vid, pr, next(c['terms'] for c in customers if c['id'] == payer)); docs_ids.append(ci['id'])
        clseq['clm'] += 1
        claim = {'id': 'CM%d' % clseq['clm'], 'no': 'CLM%04d' % clseq['clm'], 'date': iso, 'visit': vid, 'patient': p['id'], 'payer': payer, 'inv': ci['id'], 'amount': bt(cl_lines), 'memberNo': p['memberNo'], 'dx': [], 'events': [], 'pct': pct}
        claims.append(claim)
        pg = bt(pt_lines)
        if pg > 0:
            patinv = mkinv(iso, p['id'], pt_lines, 'Visit ' + vno, vid, pr, 0); docs_ids.append(patinv['id'])
    else:
        patinv = mkinv(iso, p['id'], [dict(l, prac=pr) for l in vl], 'Visit ' + vno, vid, pr, 0); docs_ids.append(patinv['id']); pg = total
    if patinv:
        pay = pg if random.random() < 0.97 else 0
        if pay > 0:
            rc = add('rcp', {'date': iso, 'cust': p['id'], 'bank': 'B1' if k % 3 else 'B4', 'amount': pay, 'ref': 'Visit ' + vno, 'alloc': [{'doc': patinv['id'], 'amount': pay}], 'visit': vid}); docs_ids.append(rc['id'])
    visit['bill'] = {'docs': docs_ids, 'claim': claim['id'] if claim else '', 'patInv': patinv['id'] if patinv else '', 'pct': pct, 'date': iso}
    visit['dispensed'] = []; visit['shared'] = 0
    visits.append(visit)
# payers pay a month or two after the claim; some are refused in part, a few stay unpaid
by_payer = {}
for c in claims: by_payer.setdefault(c['payer'], []).append(c)
for pid, cl in by_payer.items():
    delay = {'P1': 30, 'P2': 48, 'P3': 28}[pid]
    groups = {}
    for c in cl:
        pd = addd(c['date'], delay + 3)
        mkey = pd[:7]
        groups.setdefault(mkey, []).append(c)
    for mk, grp in sorted(groups.items()):
        pdate = max(addd(c['date'], delay + 3) for c in grp)
        if pdate > D(12, 11): continue
        alloc = []; tot = 0
        for c in grp:
            amt = c['amount']; refuse = 0
            if random.random() < 0.03: refuse = r2(round(amt * 0.5, 2))
            if random.random() < 0.015 and not refuse:
                c['events'].append({'date': pdate, 'type': 'rejected', 'amount': amt, 'text': 'Refused %.2f: member number not matched.' % amt}); continue
            pay = r2(amt - refuse)
            alloc.append({'doc': c['inv'], 'amount': pay}); tot += pay
            c['events'].append({'date': pdate, 'type': 'paid', 'amount': pay, 'text': 'Paid %.2f.' % pay})
            if refuse: c['events'].append({'date': pdate, 'type': 'rejected', 'amount': refuse, 'text': 'Refused %.2f: item not covered by the plan.' % refuse})
        if alloc: add('rcp', {'date': pdate, 'cust': pid, 'bank': 'B1', 'amount': r2(tot), 'ref': 'Claims payment ' + mk, 'alloc': alloc})
# refusals older than two months are dealt with: written off against the claim's own invoice
for c in claims:
    rj = [e for e in c['events'] if e['type'] == 'rejected']
    if rj and c['date'] < D(9, 1):
        amt = r2(sum(e['amount'] for e in rj))
        add('crn', {'date': addd(c['date'], 70), 'cust': c['payer'], 'ref': 'Written off: ' + c['no'], 'reason': 'Claim written off', 'visit': c['visit'], 'alloc': [{'doc': c['inv'], 'amount': amt}],
                    'lines': [{'desc': 'Claim %s written off' % c['no'], 'qty': 1, 'price': amt, 'tax': 'N', 'acc': 'IS-0820'}]})
        c['events'].append({'date': addd(c['date'], 70), 'type': 'note', 'amount': amt, 'text': 'Written off.'}); c['events'].append({'date': addd(c['date'], 70), 'type': 'resolved', 'amount': amt, 'text': 'Dealt with.'})
# the Dec visits are recent; the "today" list of appointments sits just after the last billed day
for i, (pt, tm, pr, rs, st) in enumerate([(0, '08:30', 'PR1', 'Review', 'booked'), (3, '09:00', 'PR2', 'Child check-up', 'booked'), (6, '09:30', 'PR1', 'Test results', 'booked'), (9, '10:15', 'PR3', 'Wound dressing', 'booked'),
                                           (12, '11:00', 'PR2', 'Follow-up', 'booked'), (4, '14:00', 'PR1', 'Blood pressure review', 'booked')]):
    apptlist.append({'id': 'AP%d' % (i + 1), 'status': st, 'patient': patients[pt]['id'], 'date': D(12, 15), 'time': tm, 'prac': pr, 'reason': rs, 'dur': 30})
for i, (pt, d, tm, pr) in enumerate([(1, 16, '09:00', 'PR1'), (5, 17, '10:30', 'PR2'), (7, 18, '08:45', 'PR1'), (10, 21, '15:00', 'PR3')]):
    apptlist.append({'id': 'AP%d' % (i + 7), 'status': 'booked', 'patient': patients[pt]['id'], 'date': D(12, d), 'time': tm, 'prac': pr, 'reason': 'Follow-up', 'dur': 30})

# fee share statement: the contractor's share of the first half of the year, raised as a bill from the contractor
net_to = lambda v: bt(v['lines'])
half = [v for v in visits if v['prac'] == 'PR2' and v['date'] <= D(6, 30)]
base = r2(sum(net_to(v) for v in half)); amt = r2(base * 0.7)
sb = add('sinv', {'date': D(7, 3), 'supp': 'S7', 'ref': 'Fee share to 30 Jun', 'due': D(8, 2), 'lines': [{'desc': 'Fee share to 30 Jun: 70% of fees', 'qty': 1, 'price': amt, 'tax': 'N', 'acc': 'IS-0210'}]})
add('spay', {'date': D(7, 20), 'supp': 'S7', 'bank': 'B1', 'amount': amt, 'ref': 'EFT fee share', 'alloc': [{'doc': sb['id'], 'amount': amt}]})
for v in half: v['shared'] = net_to(v)
clseq['stm'] += 1
statements = [{'id': 'ST1', 'no': 'STM0001', 'prac': 'PR2', 'date': D(7, 3), 'to': D(6, 30), 'base': base, 'pct': 70, 'amount': amt, 'sinv': sb['id']}]

# ---------- purchases, bank, payroll, depreciation ----------
def sinv(m, d, su, acc, a, ref, desc):
    return add('sinv', {'date': D(m, d), 'supp': su, 'ref': ref, 'due': addd(D(m, d), 30), 'lines': [{'desc': desc, 'qty': 1, 'price': r2(a), 'tax': 'N', 'acc': acc}]})
def spay(i, m, d):
    a = i['lines'][0]['price']; add('spay', {'date': D(m, d), 'supp': i['supp'], 'bank': 'B1', 'amount': a, 'ref': 'EFT ' + i['ref'], 'alloc': [{'doc': i['id'], 'amount': a}]})
def bank(m, d, dr, acc, a, payee, ref):
    return add('bank', {'date': D(m, d), 'bank': 'B1', 'dir': dr, 'payee': payee, 'ref': ref, 'lines': [{'acc': acc, 'desc': ref, 'amount': r2(a), 'tax': 'N'}]})
for m in range(1, 13):
    r = sinv(m, 2, 'S2', 'IS-0350', 1200, 'Rent %d' % m, 'Clinic rent'); spay(r, m, 27) if m < 12 else None
    u = sinv(m, 9, 'S3', 'IS-0390', 240 + (m % 3) * 20, 'Account %d' % m, 'Electricity and water'); spay(u, m, 28) if m < 12 else None
    f = sinv(m, 5, 'S1', 'IS-0299', 400 + (m % 4) * 50, 'Order %d' % m, 'Clinical consumables'); spay(f, m + 1 if m < 12 else 12, 20) if m < 11 else None
    if m % 2 == 0: l = sinv(m, 12, 'S5', 'IS-0299', 380 + m * 5, 'LabLink %d' % m, 'Outsourced laboratory tests'); spay(l, m, 28) if m < 12 else None
    bank(m, 29, 'out', 'IS-0315', 88 + m, 'AAA Bank', 'Bank charges'); bank(m, 20, 'out', 'IS-0375', 240, 'Telecoms', 'Telephone and internet')
    bank(m, 14, 'out', 'IS-0330', 240 + (m % 3) * 20, 'Cleaning supplies', 'Cleaning and waste disposal')
    bank(m, 28, 'in', 'IS-0915', 60 + m * 2, 'AAA Bank', 'Interest on savings')
sp = sinv(3, 15, 'S4', 'IS-0340', 3400, 'Policy 2026', 'Annual insurance'); spay(sp, 3, 30)
bank(4, 6, 'out', 'IS-0360', 1500, 'Legal adviser', 'Contracts review'); bank(5, 12, 'out', 'IS-0370', 1800, 'Medical association', 'Professional subscriptions')
bank(8, 20, 'out', 'IS-0380', 1200, 'Training provider', 'First aid and infection control training'); bank(9, 9, 'out', 'BS-0025', 3200, 'Computer shop', 'New reception computers')
bank(6, 18, 'out', 'IS-0325', 1400, 'IT support', 'Practice system support'); bank(10, 4, 'out', 'IS-0310', 900, 'Local radio', 'Health day advertising')
bank(2, 24, 'in', 'IS-0900', 600, 'Nearby school', 'Health talk fee')
employees = []
for i, (f, l, t, acc, bas) in enumerate([('Agnes', 'Phiri', 'Nursing sister', 'IS-0405', 1900), ('Ruth', 'Zulu', 'Receptionist', 'IS-0410', 900)]):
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
feed = {'B1': [{'id': 'F%d' % (i + 1), 'date': '2026-12-%02d' % d, 'desc': t, 'amount': a, 'status': 'new'} for i, (d, t, a) in enumerate([
    (1, 'Receipt: Unity Health Cover', 1480.0), (2, 'Payment: MediSupply Wholesale', -510.0), (3, 'Payment: Lakeside Property Rentals', -1200.0), (5, 'Receipt: Careplus Insurance', 895.0),
    (8, 'Payment: City Power and Water', -260.0), (10, 'Receipt: Staff Wellness Scheme', 1240.0), (12, 'Bank charges', -108.0)])]}

# ---------- medicine batches and codes ----------
batches = [{'id': 'BT1', 'item': 'I6', 'batch': 'PR-2406', 'expiry': '2027-09-30', 'qty': 90, 'received': 100}, {'id': 'BT2', 'item': 'I6', 'batch': 'PR-2501', 'expiry': '2027-01-20', 'qty': 40, 'received': 100},
           {'id': 'BT3', 'item': 'I7', 'batch': 'AB-2407', 'expiry': '2027-11-15', 'qty': 60, 'received': 100}, {'id': 'BT4', 'item': 'I8', 'batch': 'RH-2502', 'expiry': '2026-11-30', 'qty': 25, 'received': 100},
           {'id': 'BT5', 'item': 'I8', 'batch': 'RH-2609', 'expiry': '2028-03-31', 'qty': 150, 'received': 100}, {'id': 'BT6', 'item': 'I9', 'batch': 'DK-2608', 'expiry': '2029-06-30', 'qty': 45, 'received': 100}]
codes = [{'id': 'CD1', 'kind': 'dx', 'code': 'REV', 'desc': 'Review', 'item': ''}, {'id': 'CD2', 'kind': 'dx', 'code': 'INF', 'desc': 'Infection', 'item': ''}, {'id': 'CD3', 'kind': 'dx', 'code': 'INJ', 'desc': 'Injury', 'item': ''},
         {'id': 'CD4', 'kind': 'dx', 'code': 'PRV', 'desc': 'Preventive care', 'item': ''}, {'id': 'CD5', 'kind': 'proc', 'code': 'P-CON', 'desc': 'Consultation', 'item': 'I1'}, {'id': 'CD6', 'kind': 'proc', 'code': 'P-MIN', 'desc': 'Minor procedure', 'item': 'I3'},
         {'id': 'CD7', 'kind': 'proc', 'code': 'P-LAB', 'desc': 'Laboratory test', 'item': 'I4'}]
cfg = {'payer': 'Medical aid or insurer', 'payers': 'Medical aids and insurers', 'prac': 'Practitioner', 'pracs': 'Practitioners', 'reg': 'Registration number', 'dxl': 'Diagnosis', 'defPct': 80, 'expiryDays': 90,
       'basis': 'collected', 'shareAcc': 'IS-0210', 'woAcc': 'IS-0820', 'bank': 'B1', 'seq': clseq}

books = copy.deepcopy(src['books'])
books.update({'customers': customers, 'suppliers': suppliers, 'items': items, 'banks': banks, 'employees': employees, 'docs': docs, 'feed': feed, 'rules': [{'contains': 'AAA Bank', 'acc': 'IS-0315', 'tax': 'N'}],
              'recs': [], 'vatRegistered': False, 'vatNo': '', 'seq': counter['n'] + 50, 'divisions': [], 'whs': [], 'whDefault': '', 'mfg': {}, 'audit': [],
              'clinic': {'patients': patients, 'practitioners': practitioners, 'visits': visits, 'claims': claims, 'appts': apptlist, 'batches': batches, 'codes': codes, 'payers': clinic_payers, 'statements': statements, 'cfg': cfg}})
books['controls'].update({'sales': 'IS-0105', 'cos': 'IS-0205', 'purchases': 'IS-0299', 'inventory': 'BS-STG', 'debtors': 'BS-RCG', 'creditors': 'BS-PAG', 'salaries': 'IS-0405', 'employerCosts': 'IS-0415', 'vat': 'BS-1700', 'stockAdj': 'IS-0290'})
books['numbering'] = {k: {'prefix': v['prefix'], 'next': seqn.get(k, 0) + 1} for k, v in src['books']['numbering'].items()}
books['invoiceTerms'] = 'Thank you for choosing us. Please keep this invoice for your records and quote the number when you pay.'
books['docTheme'] = {'accent': '#0E7C86', 'logo': ''}
co = copy.deepcopy(src['company'])
co.update({'name': 'Example Clinic', 'regNo': 'REG 118 204', 'business': 'a family clinic: consultations, minor procedures, laboratory tests, vaccinations and a small dispensary', 'entityType': 'pty', 'assurance': 'compilation',
           'vatNo': '', 'ops': ['svc', 'trade'], 'directors': 'Dr H. Carter (Owner)', 'signatory': 'Dr H. Carter', 'accountants': 'AN Accountants Inc.', 'secretary': '', 'reviewer': '', 'reviewerAddress': '', 'reviewerDate': ''})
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
json.dump(out, open(os.path.join(R, 'store', 'clinic_sample.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('clinic_sample.json', os.path.getsize(os.path.join(R, 'store', 'clinic_sample.json')), 'bytes;', len(visits), 'visits;', len(claims), 'claims;', len(docs['inv']), 'invoices')
