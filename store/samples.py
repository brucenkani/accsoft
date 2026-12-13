"""Sample reports for the home page, the sample-reports page and the PDF pack: one made-up company, figures that agree with each other.
Example Juices Ltd, year ended 31 December 2026. Nothing here is a real business, and no tax wording of any country is used."""
CO = 'Example Juices Ltd'
YE = 'For the year ended 31 December 2026'
AT = 'As at 31 December 2026'

def tbl(rows):
    o = []
    for r in rows:
        l, v, c = (r + ('',))[:3] if len(r) == 2 else r
        if c == 'h': o.append(f'<tr class="h"><td colspan="2">{l}</td></tr>')
        else: o.append(f'<tr class="{c}"><td>{l}</td><td>{v}</td></tr>')
    return '<table>' + ''.join(o) + '</table>'

IFRS_PL = [('Revenue', '1,341,200'), ('Cost of sales', '(802,300)'), ('Gross profit', '538,900', 't'),
           ('Operating category', '', 'h'), ('Salaries and wages', '(150,000)'), ('Rent and utilities', '(54,000)'), ('Marketing', '(21,500)'), ('Depreciation', '(48,000)'), ('Other operating expenses', '(28,800)'), ('Operating profit', '236,600', 't'),
           ('Investing category', '', 'h'), ('Investment income', '0'),
           ('Financing category', '', 'h'), ('Interest on the loan', '(22,000)'), ('Profit for the year', '214,600', 't g')]
IFRS_FP = [('Non-current assets', '', 'h'), ('Property and equipment', '412,000'), ('Current assets', '', 'h'), ('Inventories', '96,540'), ('Trade receivables', '61,480'), ('Cash and cash equivalents', '187,925'), ('Total assets', '757,945', 't'),
           ('Equity', '', 'h'), ('Share capital', '100,000'), ('Retained earnings', '403,645'), ('Total equity', '503,645', 't'),
           ('Liabilities', '', 'h'), ('Loan (non-current)', '180,000'), ('Trade payables', '74,300'), ('Total liabilities', '254,300', 't'), ('Total equity and liabilities', '757,945', 't g')]
IFRS_CF = [('Profit for the year', '214,600'), ('Add back interest on the loan', '22,000'), ('Depreciation', '48,000'), ('Increase in inventories', '(20,000)'), ('Increase in trade receivables', '(12,000)'), ('Increase in trade payables', '9,000'), ('Cash from operating activities', '261,600', 't'),
           ('Purchase of equipment', '(95,000)'), ('Cash used in investing activities', '(95,000)', 't'),
           ('Loan repaid', '(40,000)'), ('Interest paid', '(22,000)'), ('Dividends paid', '(50,000)'), ('Cash used in financing activities', '(112,000)', 't'),
           ('Net increase in cash', '54,600', 't'), ('Cash at the start of the year', '133,325'), ('Cash at the end of the year', '187,925', 't g')]
IFRS_EQ = [('Share capital', '', 'h'), ('At the start and end of the year', '100,000', 't'), ('Retained earnings', '', 'h'), ('At the start of the year', '239,045'), ('Profit for the year', '214,600'), ('Dividends paid', '(50,000)'), ('At the end of the year', '403,645', 't'), ('Total equity at the end of the year', '503,645', 't g')]

US_IS = [('Net sales', '1,341,200'), ('Cost of goods sold', '(802,300)'), ('Gross profit', '538,900', 't'), ('Operating expenses', '', 'h'), ('Salaries and wages', '(150,000)'), ('Rent and utilities', '(54,000)'), ('Marketing', '(21,500)'), ('Depreciation', '(48,000)'), ('Other expenses', '(28,800)'), ('Total operating expenses', '(302,300)', 't'),
         ('Income from operations', '236,600', 't'), ('Interest expense', '(22,000)'), ('Net income', '214,600', 't g')]
US_BS = [('Current assets', '', 'h'), ('Cash', '187,925'), ('Accounts receivable', '61,480'), ('Inventory', '96,540'), ('Total current assets', '345,945', 't'), ('Property and equipment, net', '412,000'), ('Total assets', '757,945', 't'),
         ('Liabilities', '', 'h'), ('Accounts payable', '74,300'), ('Long-term debt', '180,000'), ('Total liabilities', '254,300', 't'),
         ("Stockholders' equity", '', 'h'), ('Common stock', '100,000'), ('Retained earnings', '403,645'), ("Total stockholders' equity", '503,645', 't'), ("Total liabilities and stockholders' equity", '757,945', 't g')]
US_CF = [('Net income', '214,600'), ('Depreciation', '48,000'), ('Increase in inventory', '(20,000)'), ('Increase in accounts receivable', '(12,000)'), ('Increase in accounts payable', '9,000'), ('Net cash provided by operating activities', '239,600', 't'),
         ('Purchase of equipment', '(95,000)'), ('Net cash used in investing activities', '(95,000)', 't'),
         ('Repayment of long-term debt', '(40,000)'), ('Dividends paid', '(50,000)'), ('Net cash used in financing activities', '(90,000)', 't'),
         ('Net increase in cash', '54,600', 't'), ('Cash at the beginning of the year', '133,325'), ('Cash at the end of the year', '187,925', 't g')]
US_RE = [('Common stock', '', 'h'), ('Balance at the start and end of the year', '100,000', 't'), ('Retained earnings', '', 'h'), ('Balance at the start of the year', '239,045'), ('Net income', '214,600'), ('Dividends', '(50,000)'), ('Balance at the end of the year', '403,645', 't'), ("Total stockholders' equity", '503,645', 't g')]

MA_KPI = [('Revenue', '1,341,200'), ('Gross margin', '40.2%'), ('Net margin', '16.0%'), ('Cash', '187,925')]
MA_VAR = [('', 'Actual / Budget / Variance', 'h'), ('Revenue', '1,341,200 / 1,290,000 / +51,200'), ('Gross profit', '538,900 / 516,000 / +22,900'), ('Operating expenses', '302,300 / 310,000 / 7,700 under'), ('Net profit', '214,600 / 184,000 / +30,600', 't g')]
MA_AGE = [('Current', '38,200'), ('31 to 60 days', '14,800'), ('61 to 90 days', '5,480'), ('Over 90 days', '3,000'), ('Customers owe you', '61,480', 't g')]
MA_MONTH = [88, 92, 96, 101, 104, 108, 112, 118, 121, 126, 131, 144.2]

def variance_table():
    rows = [('Revenue', 1341200, 1290000, False), ('Gross profit', 538900, 516000, False), ('Operating expenses', 302300, 310000, True), ('Net profit', 214600, 184000, False)]
    o = '<table class="v"><tr class="h"><td></td><td>Actual</td><td>Budget</td><td>Variance</td></tr>'
    for n, a, b, cost in rows:
        d = (b - a) if cost else (a - b)
        o += f'<tr class="{"t g" if n == "Net profit" else ""}"><td>{n}</td><td>{a:,}</td><td>{b:,}</td><td class="f">{d:,} better</td></tr>'
    return o + '</table>'

def bars():
    months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    b = ''.join(f'<rect class="rp-bar" x="{i*22+4}" y="{70-v*0.45:.1f}" width="15" height="{v*0.45:.1f}" rx="2" tabindex="0" data-t="{m}: {v*1000:,.0f}"/>' for i, (m, v) in enumerate(zip(months, MA_MONTH)))
    return f'<svg class="rp-chart" viewBox="0 0 268 74" role="img" aria-label="Revenue by month, rising from 88 thousand in January to 144 thousand in December">{b}</svg><div class="rp-cap" aria-live="polite">Point at a bar to read the month.</div>'

def kpis():
    return '<div class="rp-kpis">' + ''.join(f'<div><small>{k}</small><b>{v}</b></div>' for k, v in MA_KPI) + '</div>'

# the three packs: id, tab name, headline statement (shown on the home page), every statement (shown on the sample-reports page and in the PDF)
PACKS = [
 ('ifrs', 'IFRS financial statements', 'IFRS Accounting Standards, with the IFRS 18 categories', [
    ('Statement of profit or loss', YE, tbl(IFRS_PL)), ('Statement of financial position', AT, tbl(IFRS_FP)), ('Statement of cash flows', YE, tbl(IFRS_CF)), ('Statement of changes in equity', YE, tbl(IFRS_EQ))]),
 ('us', 'US GAAP financial statements', 'US GAAP, in the terms American readers expect', [
    ('Income statement', YE, tbl(US_IS)), ('Balance sheet', AT, tbl(US_BS)), ('Statement of cash flows', YE, tbl(US_CF)), ("Statement of stockholders' equity", YE, tbl(US_RE))]),
 ('ma', 'Management accounts pack', 'For the owner, the manager and the bank', [
    ('Management summary', YE, kpis() + '<div class="rp-sub">Revenue by month</div>' + bars()), ('Actual against budget', YE, variance_table() + '<div class="rp-note">Every line is better than budget.</div>'), ('Customers owe you, by age', AT, tbl(MA_AGE))]),
]
