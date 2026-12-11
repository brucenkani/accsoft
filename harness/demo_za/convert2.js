/* BizManager demo, stage 2: services and trading alongside manufacturing, divisions, warehouses, income tax at 27% and the group
 * (three subsidiaries with eliminations). Continues from the state left by convert1.js. All names are made up. */
(() => {
  const rep = []; const say = (...a) => rep.push(a.join(' '));
  const r2 = x => Math.round(x * 100) / 100; const r0 = x => Math.round(x);
  const B = S.books, c = S.company, C = B.controls;
  const clsOf = acc => (S.accounts.find(a => a.acc === acc) || {}).cls; const classBy = code => S.classes.find(k => k.code === code);
  const firstRole = role => (S.classes.find(k => k.role === role) || {}).code;
  const addClass = (code, desc, like) => { if (!classBy(code)) S.classes.push(Object.assign({}, classBy(like), { code, desc })); return code; };
  const addAcc = (acc, desc, cls) => { if (!S.accounts.some(a => a.acc === acc)) S.accounts.push({ acc, desc, cls }); return acc; };
  const post = (type, o) => { const d = newDoc(type, o); d.no = bkTakeNo(type); d.status = 'posted'; B.docs[type].push(d); return d; };

  /* ---------- group names on the parent's own records ---------- */
  const ren = (list, from, to) => { const x = list.find(q => q.name === from); if (x) { x.name = to; x.email = 'accounts@' + to.toLowerCase().replace(/[^a-z]/g, '') + '.example.co.za'; } return x; };
  const sFarm = ren(B.suppliers, 'Orchard Farms', 'Example Farms (Pty) Ltd'), sLog = ren(B.suppliers, 'CoolChain Logistics', 'Example Logistics (Pty) Ltd');
  B.docs.bank.forEach(d => { if (d.payee === 'Rosebank Office Parks') d.payee = 'Example Properties (Pty) Ltd'; if (/^Dividends received/.test(d.payee || '')) d.payee = 'Dividends received - Example Farms (Pty) Ltd'; });
  (B.feed.B1 || []).forEach(f => { f.desc = f.desc.replace('Orchard Farms', 'Example Farms (Pty) Ltd').replace('Rosebank Office Parks', 'Example Properties (Pty) Ltd').replace(/Dividends received - .*/, 'Dividends received - Example Farms (Pty) Ltd'); });
  { const a = S.accounts.find(x => x.acc === 'BS-0400'); a.desc = 'Investments in subsidiaries (at cost)'; classBy(a.cls).desc = 'Investments in subsidiaries'; }

  /* ---------- services and trading goods next to the manufactured juices ---------- */
  addClass('I-0103G', 'Rendering of services', 'I-0101G'); addClass('I-0104G', 'Sale of trading goods', 'I-0101G');
  addAcc('IS-0115', 'Sales - Contract bottling services', 'I-0103G'); addAcc('IS-0120', 'Sales - Trading goods', 'I-0104G'); addAcc('IS-0215', 'Cost of Sales - Trading goods', clsOf('IS-0210'));
  const iSvc = { id: 'I7', code: 'CB1', desc: 'Contract bottling (per 1,000 bottles)', type: 'service', unit: 'batch', salePrice: 1850, costPrice: 0, group: 'services', salesAcc: 'IS-0115', taxSale: 'S', taxPurch: 'S', active: true };
  const iTrd = { id: 'I8', code: 'DSP10', desc: 'Juice dispenser 10L', type: 'stock', kind: 'goods', unit: 'each', salePrice: 950, costPrice: 610, group: 'equipment', salesAcc: 'IS-0120', cosAcc: 'IS-0215', invAcc: C.inventory, taxSale: 'S', taxPurch: 'S', reorder: 10, openQty: 0, openCost: 610, active: true };
  B.items.push(iSvc, iTrd); c.ops = ['trade', 'mfg', 'svc'];
  const cDist = B.customers.find(x => x.name === 'Highveld Distributors').id, cHotel = B.customers.find(x => x.name === 'Jacaranda Hotels Group').id, cCafe = B.customers.find(x => x.name === 'Coastal Cafés').id, sEquip = B.suppliers.find(x => x.name === 'EquipCo Supplies').id;
  const svcInv = [7, 8, 9, 10, 11, 12].map(m => post('inv', { date: `2026-${String(m).padStart(2, '0')}-28`, due: addDays(`2026-${String(m).padStart(2, '0')}-28`, 30), cust: cDist, ref: 'Contract bottling ' + String(m).padStart(2, '0') + '/2026', lines: [{ item: 'I7', desc: iSvc.desc, qty: 40, price: 1850, tax: 'S' }] }));
  const buy = post('sinv', { date: '2026-08-05', due: '2026-09-04', supp: sEquip, ref: 'Inv EZ-2291', lines: [{ item: 'I8', desc: iTrd.desc, qty: 60, price: 610, tax: 'S' }] });
  const t1 = post('inv', { date: '2026-09-10', due: '2026-10-10', cust: cHotel, ref: 'Breakfast buffet dispensers', lines: [{ item: 'I8', desc: iTrd.desc, qty: 25, price: 950, tax: 'S' }] });
  const t2 = post('inv', { date: '2026-10-15', due: '2026-11-14', cust: cCafe, ref: 'Dispensers for new outlets', lines: [{ item: 'I8', desc: iTrd.desc, qty: 12, price: 950, tax: 'S' }] });
  const pay = (type, who, d, date, ref) => { const g = bkDocTotals(B, d).gross; const o = { date, bank: 'B1', amount: g, ref, alloc: [{ doc: d.id, amount: g }] }; o[type === 'rcp' ? 'cust' : 'supp'] = who; return post(type, o); };
  svcInv.slice(0, 4).forEach(d => pay('rcp', cDist, d, addDays(d.date, 30), 'EFT ' + d.no)); pay('rcp', cHotel, t1, '2026-10-12', 'EFT ' + t1.no); pay('spay', sEquip, buy, '2026-09-04', 'EFT ' + buy.ref);

  /* ---------- divisions ---------- */
  B.divisions = [{ id: 'DV1', code: 'MFG', name: 'Manufacturing', active: true }, { id: 'DV2', code: 'TRD', name: 'Trading and distribution', active: true }, { id: 'DV3', code: 'SVC', name: 'Services', active: true }];
  const mfgSupp = new Set(B.suppliers.filter(x => /Farms|Growers|PackRight/.test(x.name)).map(x => x.id));
  ['inv', 'crn', 'quote'].forEach(t => B.docs[t].forEach(d => { const ls = d.lines || []; d.div = ls.some(l => l.item === 'I7') ? 'DV3' : ls.some(l => l.item === 'I8') ? 'DV2' : 'DV1'; }));   // juices are sold by Manufacturing, dispensers by Trading, contract bottling by Services
  ['sinv', 'po'].forEach(t => B.docs[t].forEach(d => { if (mfgSupp.has(d.supp)) d.div = 'DV1'; else if (d.supp === (sLog || {}).id || d.supp === sEquip) d.div = 'DV2'; }));
  B.employees.forEach(e => { e.div = /Production|Bottling|Quality/.test(e.title) ? 'DV1' : /driver|Warehouse/i.test(e.title) ? 'DV2' : ''; });

  /* ---------- warehouses ---------- */
  B.whs = [{ id: 'MAIN', code: 'JHB', name: 'Johannesburg factory store', type: 'general', bins: [], active: true }, { id: 'WH2', code: 'DBN', name: 'Durban depot', type: 'general', bins: [], active: true }]; B.whDefault = 'MAIN';
  // no till is preloaded: Point of sale › Set up adds Till 1 with its own accounts in one click, and a new company's chart is copied from the demo's

  /* ---------- income tax at 27% ---------- */
  bkInvalidate(); let L = bkLedgerCached(S);
  const isRoles = new Set(IS_ROLES); const roleOfAcc = a => (classBy(a.cls) || {}).role;
  const pbt = col => { let s = 0; S.accounts.forEach(a => { const r = roleOfAcc(a); if (!isRoles.has(r) || r === 'tax' || r === 'divpaid') return; s += col === 'cy' ? bkAccBalance(L, a.acc, c.yearEnd) - bkAccBalance(L, a.acc, B.startDate < '2026-01-01' ? B.startDate : '2025-12-31') : bkNum((S.tb[a.acc] || {})[col]); }); return -r2(s); };
  S.supp.taxRate = [27, 27, 27]; const recSum = y => S.supp.taxRec.reduce((s, r) => s + bkNum(r.amt[y]), 0);
  const taxJ = B.docs.jnl.find(d => /Income tax expense/.test(d.ref)); const dtMove = taxJ.lines.find(l => l.acc === 'BS-2200').cr;
  const pCy = pbt('cy'), pPy = pbt('py'); const taxPyOld = S.tb['IS-0700'].py; const taxPy = r0(pPy * 0.27 + recSum(1)); const dPy = taxPy - taxPyOld;
  S.tb['IS-0700'].py = taxPy; S.tb['BS-1505'].py = r2(S.tb['BS-1505'].py - dPy);
  { const m = S.monthly['IS-0700']; if (m && m.py) m.py = m.py.map(v => r0(v * taxPy / taxPyOld)); const b = S.monthly['BS-1505']; if (b && b.py) b.py[b.py.length - 1] = r2(b.py[b.py.length - 1] - dPy); }
  const ob = B.docs.jnl.find(d => d.opening); ob.lines.find(l => l.acc === 'BS-1505').cr += dPy; ob.lines.find(l => l.acc === 'BS-RTG').cr -= dPy;
  B.docs.bank.filter(d => /Income tax \(provisional\)/.test(d.ref))[0].lines[0].amount += dPy;
  const taxCy = r0(pCy * 0.27 + recSum(0)); taxJ.lines.find(l => l.acc === 'IS-0700').dr = taxCy; taxJ.lines.find(l => l.acc === 'BS-1505').cr = taxCy - dtMove;
  { const m = S.monthly['IS-0700']; if (m && m.fc) { const o = m.fc[m.fc.length - 1] || 1; m.fc = m.fc.map(v => r0(v * taxCy / o)); } }
  say('tax', 'PBT', pCy, pPy, '| tax cy', taxCy, 'py', taxPyOld, '→', taxPy);

  /* ---------- the group: three subsidiaries, each with a trial balance by reporting class ---------- */
  bkInvalidate(); L = bkLedgerCached(S);
  const net = d => bkDocTotals(B, d).net, gross = d => bkDocTotals(B, d).gross;
  const bought = id => r0(B.docs.sinv.filter(d => d.supp === id).reduce((s, d) => s + net(d), 0));
  const owed = id => r0(B.docs.sinv.filter(d => d.supp === id).reduce((s, d) => s + gross(d), 0) + B.docs.obs.filter(d => d.supp === id).reduce((s, d) => s + d.amount, 0) - B.docs.spay.filter(d => d.supp === id).reduce((s, d) => s + d.amount, 0));
  const owedOpen = id => r0(B.docs.obs.filter(d => d.supp === id).reduce((s, d) => s + d.amount, 0));
  const lineAcc = id => { const d = B.docs.sinv.find(x => x.supp === id); return d.lines[0].acc || C.purchases; };
  const fruit = { cy: bought(sFarm.id), bal: owed(sFarm.id), balPy: owedOpen(sFarm.id), cls: clsOf(lineAcc(sFarm.id)) }, haul = { cy: bought(sLog.id), bal: owed(sLog.id), balPy: owedOpen(sLog.id), cls: clsOf(lineAcc(sLog.id)) };
  fruit.py = r0(fruit.cy * 0.9 / 1000) * 1000; haul.py = r0(haul.cy * 0.9 / 1000) * 1000;
  const rentCy = r0(bkAccBalance(L, 'IS-0350', c.yearEnd) - bkAccBalance(L, 'IS-0350', '2025-12-31')), rentPy = bkNum(S.tb['IS-0350'].py);
  const divCy = r0(-(bkAccBalance(L, 'IS-0905', c.yearEnd) - bkAccBalance(L, 'IS-0905', '2025-12-31'))), divPy = -bkNum((S.tb['IS-0905'] || {}).py);
  say('intra-group', JSON.stringify({ fruit, haul, rentCy, rentPy, divCy, divPy }));
  const K = { cos: clsOf('IS-0299'), opex: clsOf('IS-0345'), staff: clsOf('IS-0405'), tax: clsOf('IS-0700'), div: clsOf('IS-1000'), ppe: clsOf('BS-0005'), ad: clsOf('BS-0105'), mv: clsOf('BS-0030'), mvAd: clsOf('BS-0130'), rec: clsOf(C.debtors), pay: clsOf(C.creditors), bank: clsOf('BS-BB1'), dep: clsOf((S.accounts.find(a => /^IS-/.test(a.acc) && /Depreciation/i.test(a.desc)) || {}).acc), sc: clsOf('BS-2000'), re: clsOf('BS-RTG'), curtax: clsOf('BS-1505'), loan: clsOf('BS-1805') };
  const mkSub = (o) => { // o: revenue class, three years of trading (cy, py) and balances (cy, py, ppy); debits positive
    const tb = {}; const put = (cls, col, v) => { if (!v) return; (tb[cls] = tb[cls] || { cy: 0, py: 0, ppy: 0 })[col] = r2(tb[cls][col] + v); };
    const prof = {}, tax = {}; ['cy', 'py'].forEach(y => { const pb = o.rev[y] - o.cos[y] - o.opex[y] - o.staff[y]; tax[y] = r0(pb * 0.27); prof[y] = pb - tax[y]; });
    const reOpen = { ppy: o.rePpy, py: o.rePpy, cy: o.rePpy + prof.py - o.div.py };          // the ppy column holds closing balances; py and cy hold retained earnings before the year's profit
    ['cy', 'py', 'ppy'].forEach(y => { const is = y !== 'ppy';
      if (is) { put(o.revCls, y, -o.rev[y]); put(K.cos, y, o.cos[y]); const dep = o.ad[y] - o.ad[y === 'cy' ? 'py' : 'ppy']; put(K.dep, y, dep); put(K.opex, y, o.opex[y] - dep); put(K.staff, y, o.staff[y]); put(K.tax, y, tax[y]); put(K.div, y, o.div[y]); }
      put(o.assetCls || K.ppe, y, o.cost[y]); put(o.adCls || K.ad, y, -o.ad[y]); put(K.rec, y, o.rec[y]); put(K.pay, y, -o.pay[y]); put(K.curtax, y, -(is ? r0(tax[y] / 2) : o.taxPpy || 0)); if (o.loan) put(K.loan, y, -o.loan[y]);
      put(K.sc, y, -o.sc); put(K.re, y, -reOpen[y]);
      const s = Object.values(tb).reduce((q, r) => q + r[y], 0); put(K.bank, y, -r2(s)); });
    return { tb, prof, bank: tb[K.bank] }; };
  const ents = [
    { id: 'G1', name: 'Example Farms (Pty) Ltd', pct: 100, sc: 140000, cost: 140000, revCls: addClass('I-0105G', 'Sale of agricultural produce', 'I-0101G'),
      t: { rev: { cy: fruit.cy + 620000, py: fruit.py + 540000 }, cos: { cy: r0((fruit.cy + 620000) * 0.58), py: r0((fruit.py + 540000) * 0.59) }, opex: { cy: 310000, py: 285000 }, staff: { cy: 420000, py: 395000 }, div: { cy: divCy, py: divPy },
        rePpy: 1100000, cost: { cy: 2600000, py: 2450000, ppy: 2300000 }, ad: { cy: 640000, py: 520000, ppy: 410000 }, rec: { cy: fruit.bal + 96000, py: fruit.balPy + 88000, ppy: 300000 }, pay: { cy: 240000, py: 215000, ppy: 190000 }, loan: { cy: 600000, py: 700000, ppy: 800000 }, sc: 140000, taxPpy: 40000 } },
    { id: 'G2', name: 'Example Properties (Pty) Ltd', pct: 80, sc: 100000, cost: 80000, revCls: addClass('I-0106G', 'Rental income', 'I-0101G'),
      t: { rev: { cy: rentCy + 540000, py: rentPy + 500000 }, cos: { cy: 0, py: 0 }, opex: { cy: 180000, py: 170000 }, staff: { cy: 96000, py: 90000 }, div: { cy: 0, py: 0 },
        rePpy: 1150000, cost: { cy: 3200000, py: 3200000, ppy: 3200000 }, ad: { cy: 384000, py: 320000, ppy: 256000 }, rec: { cy: 62000, py: 55000, ppy: 48000 }, pay: { cy: 41000, py: 38000, ppy: 36000 }, loan: { cy: 1500000, py: 1700000, ppy: 1900000 }, sc: 100000, taxPpy: 22000 } },
    { id: 'G3', name: 'Example Logistics (Pty) Ltd', pct: 60, sc: 50000, cost: 30000, revCls: addClass('I-0107G', 'Transport services', 'I-0101G'), assetCls: K.mv, adCls: K.mvAd,
      t: { rev: { cy: haul.cy + 380000, py: haul.py + 340000 }, cos: { cy: r0((haul.cy + 380000) * 0.38), py: r0((haul.py + 340000) * 0.39) }, opex: { cy: 120010, py: 112000 }, staff: { cy: 150000, py: 142000 }, div: { cy: 0, py: 0 },
        rePpy: 520000, cost: { cy: 1150000, py: 980000, ppy: 980000 }, ad: { cy: 510000, py: 392000, ppy: 276000 }, rec: { cy: haul.bal + 44000, py: haul.balPy + 40000, ppy: 52000 }, pay: { cy: 87000, py: 79000, ppy: 70000 }, loan: { cy: 300000, py: 220000, ppy: 300000 }, sc: 50000, taxPpy: 12000 } }];
  const G = grpCfg(S); G.name = 'Example Group'; G.entities = ents.map(e => { const r = mkSub(Object.assign({ revCls: e.revCls, assetCls: e.assetCls, adCls: e.adCls }, e.t)); say(e.name, 'profit', r.prof.cy, r.prof.py, 'bank', JSON.stringify(r.bank));
    return { id: e.id, name: e.name, pct: e.pct, acqDate: '', cost: e.cost, invCls: clsOf('BS-0400'), scAcq: e.sc, reAcq: 0, resAcq: 0, currency: 'South African Rand', source: 'Trial balance by reporting class', importedAt: '2027-01-20T09:00:00.000Z', tb: r.tb, classes: [], supp: null, closing: [], average: [], gwImp: [] }; });
  const el = (desc, lines) => ({ id: 'I' + desc.length + lines.length, desc, lines: lines.map(([cls, a]) => ({ cls, amt: a })) });
  G.elims = [
    el('Fruit sold by Example Farms to Example Juices', [['I-0105G', [fruit.cy, fruit.py, 0]], [fruit.cls, [-fruit.cy, -fruit.py, 0]]]),
    el('Transport charged by Example Logistics to Example Juices', [['I-0107G', [haul.cy, haul.py, 0]], [haul.cls, [-haul.cy, -haul.py, 0]]]),
    el('Rent charged by Example Properties to Example Juices', [['I-0106G', [rentCy, rentPy, 0]], [clsOf('IS-0350'), [-rentCy, -rentPy, 0]]]),
    el('Amounts owing between group companies', [[K.pay, [fruit.bal + haul.bal, fruit.balPy + haul.balPy, 0]], [K.rec, [-(fruit.bal + haul.bal), -(fruit.balPy + haul.balPy), 0]]])];

  /* ---------- bank reconciliation again (new November items are ticked) and the checks ---------- */
  bkInvalidate(); L = bkLedgerCached(S);
  { const r = B.recs[0]; const prev = new Set(r.keys); const mine = new Set([...svcInv, t1, t2, buy].map(d => d.id)); const lines = L.lines.filter(l => l.acc === 'BS-BB1' && l.date <= r.date && (prev.has(l.k) || /^(rcp|spay)/.test(l.type || '') && B.docs[l.type].slice(-8).some(d => d.id === l.docId))); r.keys = lines.map(l => l.k); r.balance = r2(lines.reduce((s, l) => s + l.amt, 0)); }
  S.isSample = true; _M = null; let m = model(); say('dep class', K.dep); say('issues', JSON.stringify(m.issues.map(i => i.lvl + ': ' + i.msg.slice(0, 160))));
  const row = (mm, re) => { const r = (mm.sofp || []).find(x => re.test(x.label || '')); return r ? r.label + ' ' + JSON.stringify(r.v) : 'none'; };
  say('company', row(m, /^Total assets/i), '|', row(m, /^Total equity and liabilities/i));
  try { S.report = Object.assign({}, S.report || {}, { entity: 'group' }); _M = null; const g = model(); say('group', row(g, /^Total assets/i), '|', row(g, /^Total equity and liabilities/i), '|', row(g, /Non-controlling/i), '|', row(g, /Goodwill/i)); say('group issues', JSON.stringify(g.issues.map(i => i.lvl + ': ' + i.msg.slice(0, 160)))); } catch (e) { say('group model failed: ' + e.message); }
  delete S.report.entity; if (!Object.keys(S.report).length) delete S.report; _M = null; S.isSample = false;
  say('bank', bkAccBalance(L, 'BS-BB1'), 'debtors', bkAccBalance(L, C.debtors), 'creditors', bkAccBalance(L, C.creditors), 'stock', bkAccBalance(L, C.inventory), 'tax payable', bkAccBalance(L, 'BS-1505'));
  return { state: JSON.parse(JSON.stringify(S)), report: rep };
})()
