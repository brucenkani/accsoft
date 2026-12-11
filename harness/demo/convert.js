/* Builds the Zambian demo company "Example Limited" from the 1.29.6 demo data, inside the running app so that the app's own
 * VAT, payroll and ledger code produce every figure. Evaluated in the test preview by harness/mkdemo.js; returns {state, report}. */
(() => {
  const rep = []; const say = (...a) => rep.push(a.join(' '));
  const r2 = x => Math.round(x * 100) / 100;
  S = bkNormalize(clone(SAMPLE)); S.isSample = false; bkInvalidate();
  const B = S.books, c = S.company;
  const before = { issues: model().issues.map(i => i.msg) };
  const oldTot = {}; ['inv', 'sinv', 'crn'].forEach(t => B.docs[t].forEach(d => { oldTot[d.id] = bkDocTotals(B, d).gross; }));
  { const L0 = bkLedgerCached(S); const r = B.recs[0]; const ks = new Set(r.keys); before.recSum = r2(L0.lines.filter(l => ks.has(l.k)).reduce((s, l) => s + l.amt, 0)); before.recBal = r.balance;
    before.outstanding = L0.lines.filter(l => l.acc === 'BS-BB1' && l.date <= r.date && !ks.has(l.k)).map(l => l.k); }

  /* ---------- A. who the company is ---------- */
  Object.assign(c, { name: 'Example Limited', regNo: '120150000000', country: 'Zambia', currencyName: 'Zambian Kwacha', symbol: 'K', vatNo: '1000000000',
    business: 'the manufacture, distribution and retail of fruit and vegetable juices; its subsidiaries farm fruit and vegetables, let property and provide transport',
    registeredOffice: 'Plot 1234 Lumumba Road\nIndustrial Area\nLusaka', businessAddress: 'Plot 1234 Lumumba Road\nIndustrial Area\nLusaka', postalAddress: 'PO Box 30000\nLusaka',
    bankers: 'AAA Bank Zambia Limited', accountants: 'AN Accountants', secretary: 'XYZ Secretarial Services Limited', directors: 'T. Mwale (Chairperson)\nN. Banda\nR. Patel', signatory: 'T. Mwale',
    reviewer: 'AN Reviewers\nChartered Accountants', reviewerAddress: '45 Cairo Road, Lusaka' });
  c.tpin = '1000000000';
  B.country = 'ZM'; B.vatNo = '1000000000'; B.vatPeriod = 1;
  const CUST = { C1: ['FreshMart Stores', '12 Cairo Road\nLusaka'], C2: ['Green Valley Grocers', '8 Kafue Road\nChilanga'], C3: ['Sunrise Supermarkets', '45 Mosi-oa-Tunya Road\nLivingstone'], C4: ['Metro Wholesale', '3 Industrial Avenue\nKitwe'],
    C5: ['Kalundu Minimart', '77 Great East Road\nChipata'], C6: ['Lakeside Cafés', '1 Lakeshore Drive\nSiavonga'], C7: ['Zambezi Hotels Group', '20 Addis Ababa Drive\nLusaka'], C8: ['City Gym Chain', '5 Thabo Mbeki Road\nLusaka'],
    C9: ['Urban Deli Co', '9 Kabulonga Road\nLusaka'], C10: ['Copperbelt Distributors', '14 Depot Road\nNdola'] };
  const SUPP = { S1: ['Orchard Farms', 'Mkushi'], S2: ['Veggie Growers Co-op', 'Chongwe'], S3: ['PackRight Packaging', 'Lusaka'], S4: ['CoolChain Logistics', 'Lusaka'], S5: ['TechServ IT', 'Lusaka'], S6: ['BrightAds Marketing', 'Lusaka'],
    S7: ['Mulenga & Partners', 'Lusaka'], S8: ['Legal Eagles Advocates', 'Lusaka'], S9: ['ZamTalk Business', 'Lusaka'], S10: ['Lusaka Power & Water', 'Lusaka'], S11: ['Mosi Insurance', 'Lusaka'], S12: ['Sales Agents Network', 'Kitwe'],
    S13: ['Equip Zambia', 'Ndola'], S14: ['OfficeWorld', 'Lusaka'], S15: ['AutoMax Motors', 'Lusaka'], S16: ['SoftCorp', 'Lusaka'] };
  const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
  const people = ['Mwansa Chileshe', 'Bupe Mulenga', 'Tionge Phiri', 'Kasonde Mwape', 'Luyando Hamoonga', 'Mubita Sitali', 'Chipo Daka', 'Wezi Nyirenda', 'Thandiwe Sakala', 'Kunda Mutale'];
  const rename = {};
  B.customers.forEach((x, i) => { const [n, a] = CUST[x.id]; rename[x.name] = n; Object.assign(x, { name: n, address: a, contact: people[i], email: 'accounts@' + slug(n).replace(/\./g, '') + '.example.co.zm', phone: '0211 555 ' + (100 + i), vatNo: '10020000' + String(10 + i) }); x.tin = x.vatNo; });
  B.suppliers.forEach((x, i) => { const [n, a] = SUPP[x.id]; rename[x.name] = n; Object.assign(x, { name: n, address: a, email: 'accounts@' + slug(n).replace(/\./g, '') + '.example.co.zm', phone: '0211 666 ' + (200 + i), vatNo: '10030000' + String(10 + i) }); x.tin = x.vatNo; });
  const EMP = { E1: ['Chanda', 'Mwila'], E2: ['Mutale', 'Bwalya'], E3: ['Joseph', 'Phiri'], E4: ['Natasha', 'Zulu'], E5: ['David', 'Tembo'], E6: ['Sarah', 'Lungu'], E7: ['Peter', 'Mumba'], E8: ['Tendai', 'Mwale'], E9: ['Namwinga', 'Banda'] };
  const ebanks = ['Zanaco', 'Stanbic', 'Indo Zambia Bank', 'Access Bank', 'ZICB'];
  B.employees.forEach((e, i) => { const [f, l] = EMP[e.id]; Object.assign(e, { first: f, last: l, idNo: String(123450 + i * 1111) + '/10/1', taxNo: '10040000' + String(10 + i), ssNo: '9000' + String(10000 + i * 137), medicalMembers: 0, medicalEe: 0, medicalEr: 0,
    pensionEe: /director|manager/i.test(e.title) ? 5 : 0, pensionEr: /director|manager/i.test(e.title) ? 5 : 0, bank: { name: ebanks[i % ebanks.length], account: '10' + String(40001000 + i * 1111) } }); });
  const bankNames = { B1: ['Zanaco Business Current', 'Zanaco', '5712345600117', 'Cairo Road'], B2: ['Zanaco Savings', 'Zanaco', '5712345600225', 'Cairo Road'], B3: ['Credit card', 'Zanaco', '4000 **** **** 1234', ''] };
  B.banks.forEach(b => { const n = bankNames[b.id]; if (!n) return; Object.assign(b, { name: n[0], bank: n[1], number: n[2] }); if (n[3]) b.branch = n[3]; else delete b.branch; const a = S.accounts.find(x => x.acc === b.acc); if (a) a.desc = n[0]; });
  const PAYEE = { 'FNB': 'Zanaco', 'Makro': 'Kamwala Cash & Carry', 'Rosebank Office Parks': 'Cairo Road Office Park', 'PostNet': 'Zampost', 'CNA': 'Book World', 'FNB Loans': 'Zanaco Loans', 'Retirement fund': 'Example Pension Scheme' };
  B.docs.bank.forEach(d => { if (PAYEE[d.payee]) d.payee = PAYEE[d.payee]; });
  const swapText = t => { if (typeof t !== 'string') return t; Object.entries(Object.assign({}, rename, PAYEE)).forEach(([a, b]) => { if (a !== b) t = t.split(a).join(b); }); return t; };
  (B.feed.B1 || []).forEach(f => { f.desc = swapText(f.desc); });
  B.rules = [{ contains: 'Zanaco', acc: 'IS-0315', tax: 'S' }, { contains: 'Kamwala', acc: 'IS-0330', tax: 'S' }];
  Object.values(B.docs).forEach(ds => ds.forEach(d => { ['ref', 'notes', 'reason', 'payee'].forEach(k => { if (d[k]) d[k] = swapText(d[k]); }); }));

  /* ---------- B. VAT at 16%, monthly ZRA returns; receipts and payments follow the invoices ---------- */
  const used = new Set(); Object.values(B.docs).forEach(ds => ds.forEach(d => (d.lines || []).forEach(l => { if (l && l.tax) used.add(l.tax); }))); B.items.forEach(i => { used.add(i.taxSale); used.add(i.taxPurch); });
  B.taxCodes = bkTaxCodes('ZM'); const miss = [...used].filter(k => k && !B.taxCodes.some(t => t.code === k)); if (miss.length) throw new Error('tax codes not in the Zambian list: ' + miss);
  bkInvalidate();
  const newTot = {}; ['inv', 'sinv', 'crn'].forEach(t => B.docs[t].forEach(d => { newTot[d.id] = bkDocTotals(B, d).gross; }));
  const scale = d => { let al = 0, alOld = 0; (d.alloc || []).forEach(a => { alOld = r2(alOld + a.amount); if (oldTot[a.doc]) a.amount = Math.abs(a.amount - oldTot[a.doc]) < 0.005 ? newTot[a.doc] : r2(a.amount * newTot[a.doc] / oldTot[a.doc]); al = r2(al + a.amount); }); d.amount = r2(al + (d.amount - alOld)); };
  B.docs.rcp.forEach(scale); B.docs.spay.forEach(scale);
  // VAT payments: one for each month, paid on the 18th of the next month (the opening VAT balance is December 2025's)
  const vatDocs = B.docs.bank.filter(d => (d.lines || []).some(l => l.acc === B.controls.vat)); const vatIds = vatDocs.map(d => d.id); B.docs.bank = B.docs.bank.filter(d => !vatIds.includes(d.id)); bkInvalidate();
  const mEnd = (y, m) => monthEnd(y, m); const pad = n => String(n).padStart(2, '0'); const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const obVat = -bkAccBalance(bkLedgerCached(S), B.controls.vat, '2025-12-31');
  const mkBank = (id, date, dir, payee, ref, lines) => { const d = { date, bank: 'B1', dir, payee, ref, lines, id: id || bkNewId('bank'), no: bkTakeNo('bank'), status: 'posted' }; B.docs.bank.push(d); return d; };
  mkBank(vatIds[0], '2026-01-18', 'out', 'ZRA', 'VAT return December 2025', [{ acc: B.controls.vat, desc: 'VAT paid to ZRA', amount: r2(obVat), tax: 'N' }]);
  for (let m = 1; m <= 11; m++) { bkInvalidate(); const v = bkVatReport(S, bkLedgerCached(S), `2026-${pad(m)}-01`, mEnd(2026, m)); const net = r2(v.net);
    if (Math.abs(net) > 0.004) mkBank(vatIds[m] || null, m === 12 ? '2027-01-18' : `2026-${pad(m + 1)}-18`, net > 0 ? 'out' : 'in', 'ZRA', 'VAT return ' + MN[m - 1] + ' 2026', [{ acc: B.controls.vat, desc: net > 0 ? 'VAT paid to ZRA' : 'VAT refund from ZRA', amount: Math.abs(net), tax: 'N' }]); }

  /* ---------- C. payroll on ZRA bands with NAPSA, NHIMA and the skills development levy ---------- */
  const z = bkNewCompanyState({ name: 'Z', regNo: '', country: 'ZM', vatReg: true, vatNo: '', currencyName: 'Zambian Kwacha', symbol: 'K', yeMonth: 12, yearEnd: '2026-12-31', start: '2026-01-01', mode: 'books', etype: 'pty' });
  B.payroll.tables = bkPayrollTables('ZM'); const T = B.payroll.tables;
  Object.keys(z.books.controls).forEach(k => { if (B.controls[k] === undefined) B.controls[k] = z.books.controls[k]; });
  z.accounts.filter(a => /^BS-13(3|2)/.test(a.acc)).forEach(a => { const mine = S.accounts.find(x => x.acc === a.acc); if (mine) mine.desc = a.desc; else S.accounts.push(clone(a)); });
  B.docs.payrun.forEach(d => d.lines.forEach(l => { const e = B.employees.find(x => x.id === l.emp); const o = l.calc || {}; l.calc = bkPayCalc(T, e, { overtime: o.overtime || 0, commission: o.commission || 0, bonus: o.bonus || 0 }, d.period); }));
  const C = B.controls; const stat = B.docs.bank.filter(d => (d.lines || []).some(l => [C.paye, C.uif, C.sdl, C.pension, C.medical].includes(l.acc)));
  const sum = (per, f) => r2(B.docs.payrun.find(d => d.period === per).lines.reduce((s, l) => s + f(l.calc), 0));
  const fundSum = per => r2(B.docs.payrun.find(d => d.period === per).lines.reduce((s, l) => s + (l.calc.funds && l.calc.funds.length ? l.calc.funds.reduce((q, x) => q + x.ee + x.er, 0) : (l.calc.pensionEe || 0) + (l.calc.pensionEr || 0)), 0));
  const drop = [];
  stat.forEach(d => { const per = (/(\d{4}-\d{2})/.exec(d.ref) || [])[1]; if (!per) throw new Error('no period on ' + d.ref);
    if (d.lines.some(l => l.acc === C.medical)) { drop.push(d.id); return; }
    if (d.lines.some(l => l.acc === C.pension)) { const v = fundSum(per); if (!v) { drop.push(d.id); return; } d.ref = 'Pension contributions ' + per; d.lines = [{ acc: C.pension, desc: 'Pension contributions ' + per, amount: v, tax: 'N' }]; return; }
    d.payee = 'ZRA'; d.ref = 'PAYE and SDL ' + per; d.date = d.date.slice(0, 8) + '10';
    d.lines = [{ acc: C.paye, desc: 'PAYE ' + per, amount: sum(per, x => x.paye), tax: 'N' }, { acc: C.sdl, desc: 'Skills development levy ' + per, amount: sum(per, x => x.sdl + (x.levy || 0)), tax: 'N' }];
    mkBank(null, d.date, 'out', 'NAPSA', 'NAPSA contributions ' + per, [{ acc: C.napsa, desc: 'NAPSA ' + per, amount: sum(per, x => x.napsaEe + x.napsaEr), tax: 'N' }]);
    mkBank(null, d.date, 'out', 'NHIMA', 'NHIMA contributions ' + per, [{ acc: C.nhima, desc: 'NHIMA ' + per, amount: sum(per, x => x.nhimaEe + x.nhimaEr), tax: 'N' }]); });
  B.docs.bank = B.docs.bank.filter(d => !drop.includes(d.id));
  B.docs.bank.forEach(d => { if (d.payee === 'SARS') { d.payee = 'ZRA'; } });
  (B.feed.B1 || []).forEach(f => { if (f.desc === 'SARS') f.desc = 'ZRA'; if (/Discovery/.test(f.desc)) f.desc = 'NAPSA'; });
  bkInvalidate(); let L = bkLedgerCached(S);
  // the UIF account leaves the chart (the medical aid account stays where it is: a new company's chart is copied from the demo's, in this order)
  ['BS-1331'].forEach(a => { if (a && !L.lines.some(l => l.acc === a) && !(S.tb[a] && (S.tb[a].py || S.tb[a].ppy))) { S.accounts = S.accounts.filter(x => x.acc !== a); delete S.tb[a]; delete S.monthly[a]; } });

  /* ---------- the bank reconciliation at 30 November: the same items stay outstanding ---------- */
  { const r = B.recs[0]; const out = new Set(before.outstanding); const lines = L.lines.filter(l => l.acc === 'BS-BB1' && l.date <= r.date && !out.has(l.k)); r.keys = lines.map(l => l.k); r.balance = r2(lines.reduce((s, l) => s + l.amt, 0) * (before.recSum && before.recBal / before.recSum < 0 ? -1 : 1)); }

  say('bank', ['BS-BB1', 'BS-BB2', 'BS-BB3', 'BS-BPC'].map(a => a + ' ' + bkAccBalance(L, a)).join(' | '));
  say('controls', ['debtors', 'creditors', 'vat', 'paye', 'sdl', 'napsa', 'nhima', 'pension', 'netWages'].map(k => k + ' ' + bkAccBalance(L, C[k])).join(' | '));
  say('rec', JSON.stringify(before.recSum), before.recBal, '→', B.recs[0].balance, B.recs[0].keys.length, 'keys');
  say('unallocated', JSON.stringify(bkOpenItems(S, L, 'c', '2026-12-31').filter(o => Math.abs(o.open || o.balance || 0) > 0 && Math.abs(o.open || o.balance || 0) < 5).slice(0, 5)));
  _M = null; const m = model(); say('issues before', JSON.stringify(before.issues)); say('issues after', JSON.stringify(m.issues.map(i => i.lvl + ': ' + i.msg)));
  return { state: JSON.parse(JSON.stringify(S)), report: rep };
})()
