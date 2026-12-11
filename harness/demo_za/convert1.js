/* BizManager demo, stage 1: every name in the demo company is made up. Real banks, shops, hotels, insurers and utilities are replaced
 * with invented ones. Evaluated in the test preview by harness/mkdemo_za.js; returns {state, report}. */
(() => {
  const rep = []; const say = (...a) => rep.push(a.join(' '));
  let t = JSON.stringify(SAMPLE);
  const R = [['First National Bank', 'AAA Bank Limited'], ['FNB Business Cheque', 'AAA Bank Business Cheque'], ['FNB Savings', 'AAA Bank Savings'], ['FNB Loans', 'AAA Bank Loans'], ['FNB', 'AAA Bank'],
    ['Kalahari Spar', 'Kalahari Corner Store'], ['Protea Hotels Group', 'Jacaranda Hotels Group'], ['Telkom Business', 'TalkMore Business'], ['City Power', 'Metro Power & Water'],
    ['Santam Business', 'SafeGuard Insurance'], ['Santam', 'SafeGuard'], ['Equip SA', 'EquipCo Supplies'], ['Makro', 'Bulk Cash & Carry'], ['PostNet', 'Courier counter'], ['CNA', 'Stationery store'],
    ['Discovery Health', 'Medical scheme']];
  R.forEach(([a, b]) => { const n = t.split(a).length - 1; if (n) say(a, '→', b, n); t = t.split(a).join(b); });
  S = bkNormalize(JSON.parse(t)); S.isSample = false; bkInvalidate();
  const c = S.company; c.business = 'the manufacture, distribution and sale of fruit and vegetable juices; its subsidiaries farm fruit and vegetables, let property and provide transport';
  return { state: JSON.parse(JSON.stringify(S)), report: rep };
})()
