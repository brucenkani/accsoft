/* Checks the "Find my system" search and the picker advice.   python3 store/test/finder_test.py   (it feeds this script the data) */
const Core = require('../web/finder.js');
const data = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const idx = Core.build(data); let bad = 0;
const fail = m => { bad++; console.log('  FAIL ' + m); };
const first = q => { const r = Core.search(idx, q, 6); return r[0] && r[0].t; };

// each query -> the system that must come first (and optionally the fit)
const ASK = [
 ['bakery', 'production'], ['I own a hair salon', 'services'], ['restaurant', 'trading', 'partial'], ['restraunt', 'trading'], ['attorney', 'trust', 'full'], ['law firm', 'trust'], ['letting agent', 'trust'], ['conveyancer', 'trust'], ['debt collector', 'trust'],
 ['we build houses', 'projects'], ['church', 'npo'], ['doctor', 'clinic'], ['chemist', 'clinic'], ['online store', 'trading'], ['farm', 'production'], ['accountant', 'practices'],
 ['holding company', 'group'], ['plumber', 'projects'], ['school', 'services', 'partial'], ['tuck shop', 'trading'], ['vet', 'clinic'], ['taxi', 'services', 'partial'],
 ['software developer', 'services'], ['gym', 'services'], ['hotel', 'services', 'partial'], ['sole trader', 'services'], ['NGO', 'npo'], ['factory', 'production'], ['wholesale', 'trading'],
 ['accounting software for shops', 'trading'], ['caterer', 'production'], ['dentist', 'clinic'], ['landlord', 'services'], ['stokvel', 'npo'], ['body corporate', 'npo'],
 ['photographer', 'projects'], ['mechanic', 'projects'], ['Bakeries', 'production'], ['pharmacies', 'clinic'], ['CAFE', 'trading'], ['b&b', 'services'], ['mining', 'projects|production'],
 ['auditor', 'practices'], ['bookkeeper', 'practices'], ['welding', 'production'], ['I run a spaza', 'trading'], ['tailor', 'production'], ['barber shop', 'services'],
 ['several companies', 'group'], ['we make furniture', 'production'], ['accounting software for a charity', 'npo'], ['everything in one', 'erp'],
];
ASK.forEach(([q, sys, fit]) => { const t = first(q); if (!t) return fail('"' + q + '" found nothing'); if (!sys.split('|').includes(t.system)) fail('"' + q + '" -> ' + t.name + ' (' + t.system + '), wanted ' + sys); else if (fit && t.fit !== fit) fail('"' + q + '" fit ' + t.fit + ', wanted ' + fit); });
['xyzzy', 'qqqq', 'a', '   ', '???'].forEach(q => { if (Core.search(idx, q, 6).length) fail('"' + q + '" should find nothing'); });

// every type is found by its own name, first; every tag finds something
let n = 0;
data.types.forEach(t => {
  const r = Core.search(idx, t.name, 6); n++;
  if (!r.length || r[0].t.name !== t.name) fail('own name: ' + t.name + ' -> ' + (r[0] && r[0].t.name));
  t.tags.forEach(g => { if (!Core.search(idx, g, 6).length) fail('tag finds nothing: ' + g + ' (' + t.name + ')'); });
});

// the picker
const A = Core.advise;
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(m + ': ' + JSON.stringify(a)); };
eq(A('trading', []).system, 'trading', 'one kind');
eq(A('trading', ['production']).system, 'erp', 'two kinds the All-in-One covers');
eq(A('services', ['trading', 'projects']).kind, 'erp', 'three kinds');
eq([A('clinic', ['trading']).system, A('clinic', ['trading']).kind, A('clinic', ['trading']).extra], ['clinic', 'addkinds', ['trading']], 'clinic plus trading');
eq([A('trading', ['clinic']).system, A('trading', ['clinic']).extra], ['clinic', ['trading']], 'trading plus clinic starts from clinic');
eq([A('npo', ['services']).system, A('npo', ['services']).extra], ['npo', ['services']], 'non-profit plus services');
eq(A('trading', ['trading']).kind, 'one', 'an extra equal to the main one is ignored');
eq(A('clinic', ['npo']).system, 'clinic', 'clinic and non-profit start from the main one');

console.log(n + ' types, ' + ASK.length + ' questions checked');
console.log(bad ? 'FAILED: ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
