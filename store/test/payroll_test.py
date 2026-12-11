"""Payroll rule builder test (live demo of Payroll & Leave): own names, monthly and annual bands, extra contributions,
the arithmetic, the payslip and a balanced ledger posting.   python3 store/test/payroll_test.py http://localhost:8766 [shots]"""
import sys, json
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip('/'); shots = sys.argv[2] if len(sys.argv) > 2 else None; fails = 0
def ok(c, m):
    global fails; print(('  ok   ' if c else '  FAIL ') + m); fails += 0 if c else 1
CALC = """(()=>{const T=S.books.payroll.tables; const emp={id:'t1',first:'Test',last:'Person',basic:12000,start:'2020-01-01',allowances:[],deductions:[]};
  const c=bkPayCalc(T,emp,{},'2027-01'); const posts=[]; bkPostPayrun(S,{period:'2027-01',lines:[{emp:'t1',calc:c}]},(d,t,acc,amt)=>posts.push(+amt||0));
  return {paye:c.paye,ss:c.socialEe,net:c.net,er:c.employerCost,extra:c.extra||[],sum:Math.round(posts.reduce((a,b)=>a+b,0)*100)/100,n:posts.filter(x=>x).length}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 1000}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '/demo/payroll/'); pg.wait_for_timeout(3500)
    pg.evaluate("location.hash='payset'"); pg.wait_for_timeout(1200); t = pg.inner_text('#main')
    ok(pg.locator('#pb-names').count() == 1 and pg.locator('#pb-method').count() == 1 and pg.locator('#pb-rules').count() == 1, 'payroll settings show the names, the method and the other contributions')
    ok('Updated payroll tables' not in t and 'PAYE' not in t, 'no "updated tables" notice and no PAYE wording: the tables are the buyer\'s own')
    c = pg.evaluate(CALC)
    ok(c['paye'] == 1600 and c['ss'] == 600 and c['net'] == 9800 and c['sum'] == 0, 'monthly bands: 12 000 basic gives 1 600 tax, 600 social security, 9 800 net, and the posting balances')
    # an extra contribution
    pg.click('[data-act="pb-add"]'); pg.wait_for_timeout(400)
    row = pg.locator('#pb-rules tbody tr').first
    row.locator('input[data-pbx$=".label"]').fill('Health fund'); row.locator('input[data-pbx$=".label"]').dispatch_event('change'); pg.wait_for_timeout(300)
    row = pg.locator('#pb-rules tbody tr').first
    for k, v in (('ee', '1'), ('er', '2'), ('ceil', '10000')):
        row.locator(f'input[data-pbx$=".{k}"]').fill(v); row.locator(f'input[data-pbx$=".{k}"]').dispatch_event('change')
    pg.wait_for_timeout(300); c = pg.evaluate(CALC)
    ok(len(c['extra']) == 1 and c['extra'][0]['label'] == 'Health fund' and c['extra'][0]['ee'] == 100 and c['extra'][0]['er'] == 200 and c['net'] == 9700 and c['er'] == 800 and c['sum'] == 0,
       'a Health fund of 1% and 2% on pay up to 10 000: 100 from the employee, 200 from the employer, net 9 700, posting still balances')
    # names
    pg.fill('#pb-tax', 'Withholding tax'); pg.locator('#pb-tax').dispatch_event('change'); pg.wait_for_timeout(500)
    slip = pg.evaluate("(()=>{const T=S.books.payroll.tables; const e=S.books.employees[0]; const c=bkPayCalc(T,e,{},'2027-01'); return bkPayslipHTML({period:'2027-01',date:'2027-01-25',no:'PR-T',lines:[{emp:e.id,calc:c}]},[0])})()")
    ok('Withholding tax' in slip and 'Health fund' in slip and 'PAYE' not in slip, 'the payslip prints the buyer\'s own names')
    pg.evaluate("location.hash='payrun'"); pg.wait_for_timeout(1000); t = pg.inner_text('#main')
    ok('WITHHOLDING TAX' in t.upper() and 'PAYE' not in t, 'the pay run list says Withholding tax')
    # annual bands with a yearly credit
    pg.evaluate("location.hash='payset'"); pg.wait_for_timeout(900)
    pg.check('input[data-pbm="year"]'); pg.wait_for_timeout(500)
    pg.fill('#pb-credit', '1200'); pg.locator('#pb-credit').dispatch_event('change'); pg.wait_for_timeout(300)
    c = pg.evaluate(CALC); bands = pg.evaluate("S.books.payroll.tables.annualBrackets")
    ok(bands == [[0, 0], [60000, 0.2], [120000, 0.3]] and c['paye'] == 1500 and c['sum'] == 0, 'annual bands (monthly × 12) with a 1 200 yearly credit: tax 1 500 a month')
    if shots: pg.screenshot(path=shots + '/payroll_rules.png', full_page=True)
    pg.check('input[data-pbm="month"]'); pg.wait_for_timeout(400)
    ok(pg.evaluate("S.books.payroll.tables.monthlyBands") == [[0, 0], [5000, 0.2], [10000, 0.3]], 'and back to monthly bands')
    ok(not errs, 'no script errors ' + ' | '.join(errs[:3])); b.close()
print('FAILED %d' % fails if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
