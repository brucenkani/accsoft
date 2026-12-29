"""Accounting Software catalogue: the single list of products that the store pages, the tool builds and the installers
all read. Run `python3 store/catalog.py` to write store/catalog.json.

Each product is one "edition" of the same engine (books/app.js): the edition says which pages it carries.
Prices are in US dollars (PRICES below), set so that the All-in-One ERP ($495) costs 30% less than the 18 tools bought
one by one ($710 together); no product is below $15; the dearer tools are the more complex ones."""
import json, os

STORE = {'name': 'Accounting Software', 'domain': 'accsoft.store', 'url': 'https://accsoft.store', 'currency': 'USD', 'symbol': '$',
         'owner': 'Nkani Business Solutions (Pty) Ltd', 'email': 'hello@accsoft.store',
         'reg': '2012/132914/07', 'address': 'The Oaks Office Park, 368 Oak Ave, Ferndale, Randburg, 2194, South Africa'}   # company registration number and registered address: shown on the legal pages; fill in before launch

# pages every tool carries (set-up and customisation)
COMMON = ['setup', 'cfields', 'rbuild']

def P(id, name, tagline, blurb, features, audience, stage, price, icon, pages, menu=None, reports=None, quick=None, also=None, accent='#1B4DB1', ops=None, mode='', addon_of=None, demo=True, available=False, includes=None):
    return dict(id=id, name=name, tagline=tagline, blurb=blurb, features=features, audience=audience, stage=stage, price=price, icon=icon,
                pages=pages, menu=menu or [], reports=reports or [], quick=quick or [], also=also or [], accent=accent, ops=ops or [], mode=mode, addonOf=addon_of or [], demo=demo, includes=includes or [], status='available' if (menu or available) else 'coming')

PRODUCTS = [
 P('invoicing', 'Invoicing & Quotes', 'Quote, invoice and get paid.',
   'Professional quotes, sales orders, delivery notes, invoices and credit notes, with customer statements and a collections list that shows who to chase today.',
   ['Quotes that convert to orders and invoices in one click', 'Delivery notes, credit notes and customer receipts', 'Customer statements, aged debtors and collections', 'Your own document layout, numbering, taxes and currency', 'Price list of products and services', 'Hand-over file for your accountant', 'Recurring invoices, as many per customer as you need', 'Import customers, suppliers and items from Excel or CSV'],
   'Any business that bills customers', 1, 990, 'doc',
   ['quote', 'so', 'dn', 'inv', 'crn', 'rcp', 'batchrcp', 'customers', 'collect'],
   menu=[{'label': 'Sales', 'cols': [{'h': 'Documents', 'items': ['quote', 'so', 'dn', 'inv', 'crn']}, {'h': 'Money in', 'items': ['rcp', 'batchrcp', 'collect', 'banks']}]},
         {'label': 'Customers & items', 'cols': [{'h': 'Lists', 'items': ['customers', 'items']}]},
         {'label': 'Reports', 'cols': [{'h': 'Sales reports', 'items': ['reports.aged-debtors', 'reports.salescust', 'reports.salesitem', 'reports.dni', 'reports']}]}],
   reports=['aged-debtors', 'salescust', 'salesitem', 'dni'], quick=[['inv.new', 'New invoice'], ['quote.new', 'New quote'], ['rcp.new', 'Receive payment']], also=['items', 'banks'], accent='#1B4DB1'),
 P('cashbook', 'Cashbook & Bank Reconciliation', 'Know your cash, to the cent.',
   'Bank, card and cash accounts in one cashbook. Import statements as PDF, CSV, Excel or OFX, let the rules code them, and reconcile to the statement balance.',
   ['Statement import from PDF, CSV, Excel and OFX', 'Rules that remember how you code each payee', 'Reconciliation with a signed-off report', 'Transfers and petty cash with vouchers', 'Your own categories, taxes and currency', 'Hand-over file for your accountant'],
   'Businesses, treasurers and bookkeepers', 1, 990, 'bank',
   ['banks', 'bank', 'trf', 'feed', 'recon', 'petty'],
   menu=[{'label': 'Banking', 'cols': [{'h': 'Accounts and money', 'items': ['banks', 'bank', 'trf', 'petty']}, {'h': 'Statements', 'items': ['feed', 'recon']}]},
         {'label': 'Categories', 'link': 'accounts'},
         {'label': 'Reports', 'cols': [{'h': 'Banking reports', 'items': ['reports.cashbook', 'reports.bankrec', 'reports.cash13', 'reports']}]}],
   reports=['cashbook', 'bankrec', 'cash13'], quick=[['bank.new', 'Spend money', 'bank-new', 'out'], ['bank.new', 'Receive money', 'bank-new', 'in'], ['trf.new', 'Transfer']], also=['accounts', 'stmtimport'], accent='#0E7C66'),
 P('registers', 'Contracts, Insurance & Licences Register', 'Nothing lapses unnoticed.',
   'One list of every policy, contract, lease and licence, with its renewal date and a warning before each one falls due.',
   ['Insurance policies, contracts, leases and licences', 'Warnings before every expiry and renewal', 'Your own fields and categories', 'Shared with colleagues on your office network', 'Excel and PDF lists'],
   'Office managers, compliance and finance teams', 1, 390, 'archive',
   ['registers'],
   menu=[{'label': 'Register', 'link': 'registers'}],
   reports=[], quick=[['registers', 'Open the register']], accent='#8A4B08'),
 P('purchases', 'Purchases & Suppliers', 'Control what you buy and what you owe.', 'Requisitions, purchase orders, goods received, three-way invoice matching, payment runs and supplier statement reconciliation.',
   ['Requisitions approved before ordering', 'Purchase orders and goods received notes', 'Three-way invoice matching and landed costs', 'Payment runs and supplier statement reconciliation', 'Import supplier invoices from Excel or CSV, with unknown suppliers parked on a suspense supplier until you allocate them'], 'Businesses with buying controls', 2, 1490, 'cart',
   ['po', 'grn', 'lcv', 'match', 'sinv', 'sret', 'spay', 'reqs', 'paysupp', 'batchbill', 'suprec', 'suppliers'],
   menu=[{'label': 'Buying', 'cols': [{'h': 'Order and receive', 'items': ['reqs', 'po', 'grn', 'lcv']}, {'h': 'Bills', 'items': ['sinv', 'batchbill', 'match', 'sret', 'snap']}]},
         {'label': 'Paying', 'cols': [{'h': 'Payments', 'items': ['spay', 'paysupp', 'suprec', 'banks']}]},
         {'label': 'Suppliers & items', 'cols': [{'h': 'Lists', 'items': ['suppliers', 'items']}]},
         {'label': 'Reports', 'cols': [{'h': 'Purchases reports', 'items': ['reports.aged-creditors', 'reports.purchsupp', 'reports.grni', 'reports.match', 'reports.lcv', 'reports']}]}],
   reports=['aged-creditors', 'purchsupp', 'grni', 'match', 'lcv'], quick=[['sinv.new', 'New supplier invoice'], ['po.new', 'New purchase order'], ['spay.new', 'Pay a supplier']], also=['items', 'snap', 'banks']),
 P('stock', 'Stock & Warehouse', 'Every item, every bin, every count.', 'Items, costing and pricing, stock counts, warehouses and bins, and transfers between them.',
   ['Warehouses and bins', 'Stock counts and adjustments', 'Costing and pricing', 'Valuation and turnover reports'], 'Traders and distributors', 2, 1490, 'box', ['items', 'adj', 'whs', 'stt', 'costing'],
   menu=[{'label': 'Stock', 'cols': [{'h': 'Items and movements', 'items': ['items', 'adj', 'stt']}, {'h': 'Where and what it costs', 'items': ['whs', 'costing']}]},
         {'label': 'Reports', 'cols': [{'h': 'Stock reports', 'items': ['reports.stock', 'reports.stock-loc', 'reports.costing', 'reports.stock-turn', 'reports']}]}],
   reports=['stock', 'stock-loc', 'costing', 'stock-turn'], quick=[['items.new', 'New item'], ['adj.new', 'Adjust stock'], ['stt.new', 'Transfer stock']]),
 P('pos', 'Point of Sale', 'A till that keeps selling offline.', 'Tills, shifts, cash-up and till slips, with a customer display and tills that work without a connection.',
   ['Fast till with barcode scanning', 'Shifts and cash-up', 'Till slips and customer display', 'Works without a connection'], 'Shops, kiosks and hospitality', 2, 1990, 'cash', ['pos', 'pos-shifts', 'pos-setup'],
   menu=[{'label': 'Till', 'cols': [{'h': 'Selling', 'items': ['pos', 'pos-shifts', 'pos-setup']}]},
         {'label': 'Items & customers', 'cols': [{'h': 'Lists', 'items': ['items', 'customers', 'adj']}, {'h': 'Cash and card accounts', 'items': ['banks']}]},
         {'label': 'Reports', 'cols': [{'h': 'Sales and stock', 'items': ['reports.salesitem', 'reports.salescust', 'reports.stock', 'reports']}]}],
   reports=['salesitem', 'salescust', 'stock'], quick=[['pos', 'Open the till'], ['pos-shifts', 'Shifts and till slips'], ['items.new', 'New item']], also=['items', 'customers', 'adj', 'banks']),
 P('manufacturing', 'Manufacturing', 'From bill of materials to finished goods.', 'Bills of materials, work orders, shop floor, planning and capacity, quality control and production costing.',
   ['Bills of materials and work centres', 'Work orders and shop floor', 'Planning, calendar and capacity', 'Quality control and non-conformances'], 'Small and mid-sized factories', 2, 3490, 'gear',
   ['mfg', 'wo', 'shopfloor', 'mplan', 'mcal', 'mi', 'prd', 'qc', 'ncr', 'bom', 'wcentres'],
   menu=[{'label': 'Production', 'cols': [{'h': 'Run the floor', 'items': ['mfg', 'wo', 'shopfloor', 'mplan', 'mcal']}, {'h': 'Records', 'items': ['mi', 'prd', 'qc', 'ncr']}]},
         {'label': 'Set-up', 'cols': [{'h': 'What you make and where', 'items': ['bom', 'wcentres', 'items', 'whs', 'adj']}]},
         {'label': 'Reports', 'cols': [{'h': 'Manufacturing reports', 'items': ['reports.mfg-cost', 'reports.mfg-wip', 'reports.mfg-var', 'reports.mfg-usage', 'reports.mfg-yield', 'reports.mfg-batch', 'reports.mfg-cop', 'reports.stock', 'reports']}]}],
   reports=['mfg-cost', 'mfg-wip', 'mfg-var', 'mfg-usage', 'mfg-yield', 'mfg-batch', 'mfg-cop', 'stock', 'stock-kind'], quick=[['wo.new', 'New work order'], ['shopfloor', 'Shop floor'], ['bom.new', 'New bill of materials']], also=['items', 'whs', 'adj'], ops=['mfg', 'trade']),
 P('payroll', 'Payroll & Leave', 'Pay people right, in any country.', 'Employees, pay runs, payslips and leave, with a rule builder for your own taxes, contributions and deductions.',
   ['Pay runs and payslips', 'Your own tax bands and deductions', 'Leave, staff loans and gratuity', 'Bank payment file and emailed payslips'], 'Any employer', 3, 1990, 'person',
   ['employees', 'payrun', 'leave', 'staffloans', 'gratuity', 'emp501', 'payset'],
   menu=[{'label': 'People', 'cols': [{'h': 'Employees', 'items': ['employees', 'leave', 'staffloans', 'gratuity']}]},
         {'label': 'Pay', 'cols': [{'h': 'Pay runs', 'items': ['payrun', 'payset', 'banks']}]},
         {'label': 'Reports', 'cols': [{'h': 'Payroll reports', 'items': ['reports.payreg', 'reports.paydept', 'reports']}]}],
   reports=['payreg', 'paydept'], quick=[['payrun', 'New pay run', 'pr-new'], ['employees.new', 'New employee']], also=['banks']),
 P('claims', 'Expense Claims & Approvals', 'Claims in, approvals out.', 'Staff submit expenses with a photo of the receipt; managers approve; finance repays.',
   ['Receipt photos read automatically', 'Approval steps you design', 'Works on the phone', 'Repayment list for finance'], 'Teams of any size', 3, 690, 'receipt', ['claims', 'approvals', 'snap', 'flows'],
   menu=[{'label': 'Claims', 'cols': [{'h': 'Expenses', 'items': ['claims', 'snap']}, {'h': 'Approving', 'items': ['approvals', 'flows']}]},
         {'label': 'People & accounts', 'cols': [{'h': 'Lists', 'items': ['employees', 'banks', 'accounts']}]}],
   reports=[], quick=[['claims', 'Expense claims'], ['snap', 'Receipts inbox']], also=['employees', 'banks', 'accounts']),
 P('assets', 'Asset Register', 'Every asset, depreciated and verified.', 'Fixed assets with depreciation, revaluation and disposals, physical verification, leases and loan facilities.',
   ['Depreciation by any method', 'Additions, disposals and revaluations', 'Physical verification counts', 'Leases, loans and covenants'], 'Finance teams, schools and non-profits', 3, 1490, 'box',
   ['fa', 'faverify', 'leases', 'lessor', 'loans', 'facilities', 'imptest'],
   menu=[{'label': 'Assets', 'cols': [{'h': 'Register', 'items': ['fa', 'faverify', 'imptest']}, {'h': 'Period end', 'items': ['ifrs']}]},
         {'label': 'Leases & loans', 'cols': [{'h': 'Leases', 'items': ['leases', 'lessor']}, {'h': 'Borrowing', 'items': ['loans', 'facilities']}]},
         {'label': 'Categories', 'link': 'accounts'}],
   reports=[], quick=[['fa.new', 'New asset'], ['leases.new', 'New lease'], ['ifrs', 'Run depreciation']], also=['ifrs', 'accounts']),
 P('jobs', 'Job Costing', 'Know which jobs make money.', 'Costs and billing per job, unbilled work and job profitability.',
   ['Costs and revenue per job', 'Unbilled work', 'Job profitability'], 'Contractors and service firms', 3, 990, 'trend', ['jobs'],
   menu=[{'label': 'Jobs', 'link': 'jobs'},
         {'label': 'Costs & billing', 'cols': [{'h': 'What the job earns', 'items': ['quote', 'inv', 'crn', 'customers']}, {'h': 'What the job costs', 'items': ['sinv', 'bank', 'suppliers', 'items']}]},
         {'label': 'Reports', 'cols': [{'h': 'Job reports', 'items': ['reports.job-prof', 'reports.job-unbilled', 'reports']}]}],
   reports=['job-prof', 'job-unbilled'], quick=[['jobs', 'Jobs'], ['inv.new', 'New invoice'], ['sinv.new', 'New supplier invoice']], also=['quote', 'inv', 'crn', 'customers', 'sinv', 'bank', 'suppliers', 'items', 'banks']),
 P('statements', 'Financial Statements Builder', 'Trial balance in, financial statements out.', 'Import a trial balance, map it once, and produce complete financial statements with notes and policies, in a framework you can edit line by line.',
   ['Trial balance import and mapping', 'IFRS 18, IFRS for SMEs and US GAAP statements', 'Editable framework, notes and policies', 'PDF, Word and Excel'], 'Accountants and finance managers', 4, 4990, 'book',
   ['home', 'tb', 'coa', 'supp', 'relparties', 'narr', 'afs', 'xbrl', 'yearend'],
   menu=[{'label': 'Prepare', 'cols': [{'h': 'Figures', 'items': ['home', 'tb', 'coa']}, {'h': 'Notes and wording', 'items': ['supp', 'relparties', 'narr']}]},
         {'label': 'Statements', 'cols': [{'h': 'Produce', 'items': ['afs', 'archive', 'yearend']}]}],
   reports=[], quick=[['tb', 'Trial balance'], ['coa', 'Mapping'], ['afs', 'Financial statements']], also=['tbimport', 'tbj', 'archive', 'accounts', 'jnl'], mode='report'),
 P('consolidation', 'Group Consolidation', 'One set of statements for the group.', 'Subsidiaries, intra-group eliminations, goodwill, non-controlling interests and translation.',
   ['Subsidiaries and associates', 'Intra-group eliminations', 'Goodwill and non-controlling interests', 'Foreign currency translation'], 'Groups and their accountants', 4, 2990, 'building', ['group', 'assocs'],
   menu=[{'label': 'Group', 'cols': [{'h': 'Who is in the group', 'items': ['group', 'assocs']}]}],
   reports=[], quick=[['group', 'Group consolidation']], also=[], addon_of=['statements']),
 P('management', 'Management Accounts & Planning', 'Month-end reporting people read.', 'Management accounts, budgets and forecasts, what-if and break-even, and a drag-and-drop report designer.',
   ['Monthly management packs', 'Budgets, versions and forecasts', 'What-if and break-even', 'Report designer'], 'Finance managers and accountants', 4, 2490, 'chart',
   ['ma-dash', 'ma-is', 'ma-div', 'ma-bs', 'ma-cf', 'ma-month', 'ma-budget', 'ma-bv', 'ma-data', 'ma-check', 'whatif'],
   menu=[{'label': 'Reports', 'cols': [{'h': 'Management accounts', 'items': ['ma-dash', 'ma-is', 'ma-bs', 'ma-cf', 'ma-month', 'ma-div']}]},
         {'label': 'Plan', 'cols': [{'h': 'Budgets and scenarios', 'items': ['ma-budget', 'ma-bv', 'whatif']}]},
         {'label': 'Data', 'cols': [{'h': 'Figures behind the reports', 'items': ['ma-data', 'ma-check', 'coa']}]}],
   reports=[], quick=[['ma-data', 'Load monthly data'], ['ma-dash', 'Dashboard'], ['ma-budget', 'Budgets']], also=['coa', 'tb', 'tbimport', 'archive'], mode='report'),
 P('tax', 'Tax Workbench', 'Your returns, your layout.', 'Indirect tax returns, income tax computation, withholding tax and deferred tax, with return layouts you define for your authority.',
   ['Return layouts you design', 'Income and deferred tax computation', 'Withholding tax', 'Reconciliations to the ledger'], 'Accountants and tax practitioners', 4, 1990, 'pct', ['vat', 'taxc', 'wht', 'dts', 'tax'],
   menu=[{'label': 'Tax', 'cols': [{'h': 'Sales tax', 'items': ['vat', 'reports.vatdetail', 'reports.taxrecon']}, {'h': 'Income tax', 'items': ['taxc', 'tax', 'dts', 'wht']}, {'h': 'Adjustments', 'items': ['jnl', 'accounts', 'reports.tb']}]}],
   reports=['vatdetail', 'taxrecon', 'tb'], quick=[['vat', 'Tax returns'], ['taxc', 'Income tax computation']], also=['jnl', 'accounts'], addon_of=['invoicing', 'purchases', 'cashbook']),
 P('audit', 'Review & Audit File', 'The file that builds itself.', 'Automatic analytical procedures, working papers, materiality, lead schedules and the assurance report.',
   ['Automatic analytical review', 'Working papers and sign-offs', 'Materiality and risk', 'Assurance report on your letterhead'], 'Reviewers and auditors', 5, 3490, 'check', ['areview', 'wp', 'assure'],
   menu=[{'label': 'Review & audit', 'cols': [{'h': 'The engagement', 'items': ['areview', 'wp', 'assure']}]}],
   reports=[], quick=[['areview', 'Analytical review'], ['wp', 'Engagement file']], addon_of=['statements']),
 P('secretarial', 'Company Secretarial', 'Registers and resolutions in order.', 'Statutory registers, resolutions, share certificates and filing reminders.',
   ['Statutory registers', 'Resolutions and minutes', 'Share certificates', 'Filing reminders'], 'Firms and company secretaries', 5, 1490, 'building', ['cosec'],
   menu=[{'label': 'Company records', 'link': 'cosec'}],
   reports=[], quick=[['cosec', 'Company records']], mode='report'),
 P('practice', 'Practice Manager', 'Every client, task and deadline.', 'Clients, tasks and deadlines for an accounting practice, with requests to clients.',
   ['Client list and engagements', 'Tasks and deadlines', 'Requests to clients', 'Team workload'], 'Accounting and bookkeeping firms', 5, 1490, 'users', ['practice', 'tasks', 'pclient'],
   menu=[{'label': 'Fees', 'cols': [{'h': 'Billing your clients', 'items': ['quote', 'inv', 'crn', 'rcp']}, {'h': 'Lists', 'items': ['customers', 'items', 'banks']}]},
         {'label': 'Tasks', 'link': 'tasks'},
         {'label': 'Reports', 'cols': [{'h': 'Fee reports', 'items': ['reports.aged-debtors', 'reports.salescust', 'reports']}]}],
   reports=['aged-debtors', 'salescust'], quick=[['inv.new', 'New invoice'], ['tasks', 'Tasks']], also=['quote', 'inv', 'crn', 'rcp', 'customers', 'items', 'banks'], demo=False),
 P('erp', 'All-in-One ERP', 'Everything, on one ledger.', 'Every tool in the store working together on one set of books: sales, purchases, banking, stock, manufacturing, payroll, assets, tax, financial statements and more. Healthcare, Trust accounting, Hotels, Schools and Non-profit screens switch on per company.',
   ['Every tool in the store, specialist modules included', 'One ledger, one company file', 'Opens files from any single tool', 'Offline, or shared on your office network'], 'Businesses that want it all', 5, 14900, 'book', [], available=True),
 # One program that holds whichever tools and add-ons the buyer picked in the builder: the licence lists the modules.
 P('suite', 'Accounting Software Suite', 'Your own system, from the tools you choose.', 'Pick the tools and add-ons you want and get them as one program on one set of books. Add more whenever you need them.',
   ['Only the tools you choose', 'One program, one ledger, one company file', 'Add more tools later without reinstalling', 'Offline, or shared on your office network'], 'Businesses that want their own mix', 5, 0, 'book', [], demo=False, available=True),
]

VERSION = '1.0.' + (os.environ.get('AS_BUILD') or '0')   # major.minor is set here; the last number is the build number GitHub gives each release, so every release is newer than the last and installed apps offer it
ACCENT = {'invoicing': '#1B4DB1', 'cashbook': '#0E7C66', 'registers': '#8A4B08', 'purchases': '#6B3FA0', 'stock': '#B3541E', 'pos': '#B4322A', 'manufacturing': '#37474F',
          'payroll': '#0B6E8E', 'claims': '#9A4A22', 'assets': '#4E6B1F', 'jobs': '#7A5C00', 'statements': '#0F3D33', 'consolidation': '#2F4A7A', 'management': '#8E2F5C',
          'tax': '#5B4B8A', 'audit': '#1F5F5B', 'secretarial': '#6D4C41', 'practice': '#2E5E8C', 'erp': '#2E9E78', 'suite': '#0F3D33', 'trading': '#0F5C4A', 'production': '#8A4B14', 'projects': '#1F4E8C', 'services': '#5B3A8C', 'practices': '#8A2346', 'group': '#2F4A7A', 'npo': '#2E6B4F', 'clinic': '#0E7C86', 'trust': '#7A5A12', 'hotel': '#B4532A', 'school': '#2F5FA8'}
# ---- The business systems: what is sold. A system is the set of tools a kind of business really uses, delivered as one program on one
# set of books. The tools above are its building blocks and are not sold one by one. A system's price is the bundle price of its tools:
# 30% less than the same tools bought separately, then the launch offer on top.
SYSTEMS = [
 P('trading', 'Trading & Retail', 'The whole system for a shop, wholesaler or distributor.',
   'Quotes and invoices, purchases and suppliers, stock in every warehouse, a till that works offline, cash and bank, payroll and expense claims, assets, tax and financial statements, all on one set of books.',
   ['Sell by invoice or at the till, online or offline', 'Buy, receive and pay suppliers; stock by warehouse and bin', 'Cashbook, bank reconciliation, payroll and expense claims', 'Fixed assets, tax returns and financial statements', 'Management accounts, budgets and forecasts', 'Opens in one program, one company file'],
   'Shops, wholesalers, distributors and importers', 5, 0, 'cash', [], available=True,
   includes=['invoicing', 'purchases', 'stock', 'pos', 'cashbook', 'payroll', 'claims', 'assets', 'tax', 'statements', 'management']),
 P('production', 'Manufacturing', 'The whole system for a business that makes things.',
   'Bills of materials, work orders and the shop floor, with the stock, purchasing, sales, payroll, cash, assets, tax and financial statements around them, costed on one set of books.',
   ['Bills of materials, work orders, planning and quality control', 'Raw materials, finished goods and production costing', 'Quotes, invoices, purchases and suppliers', 'Cashbook, payroll, expense claims and fixed assets', 'Tax returns and financial statements', 'Management accounts, budgets and forecasts'],
   'Factories, workshops, food producers and fabricators', 5, 0, 'gear', [], available=True,
   includes=['invoicing', 'purchases', 'stock', 'manufacturing', 'cashbook', 'payroll', 'claims', 'assets', 'tax', 'statements', 'management']),
 P('projects', 'Contractors & Projects', 'The whole system for a business that is paid job by job.',
   'Quotes and job costing, purchases and materials, subcontractors and payroll, retentions-style billing, and the cash, assets, tax and financial statements behind them.',
   ['Quote, win and cost every job', 'Materials, suppliers and stock for site and store', 'Invoices, customer receipts and unbilled work', 'Payroll, expense claims and cashbook', 'Contracts, insurance and licence register', 'Tax, fixed assets, statements and management accounts'],
   'Builders, engineers, installers, mining and field-services contractors', 5, 0, 'trend', [], available=True,
   includes=['invoicing', 'purchases', 'jobs', 'stock', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('services', 'Services & Professional Firms', 'The whole system for a business that sells time and expertise.',
   'Invoicing and quotes, job and project costing, purchases, payroll, expense claims, cash and bank, and the contracts register, with tax, financial statements and management accounts.',
   ['Quotes, invoices and collections', 'Cost and bill projects and engagements', 'Payroll, leave and expense claims', 'Cashbook and bank reconciliation', 'Contracts, insurance and licence register', 'Tax, financial statements and management accounts'],
   'Consultants, agencies, clinics, schools, law and engineering firms', 5, 0, 'person', [], available=True,
   includes=['invoicing', 'purchases', 'jobs', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('clinic', 'Healthcare & Clinics', 'The whole system for a clinic, practice or pharmacy.',
   'Patients and appointments, visits that become invoices, claims to medical aids and insurers with what they pay and refuse, practitioners and their fee shares, medicines with expiry, and the payroll, cash, tax and statements behind them, all on one set of books.',
   ['Patients, appointments and visits, billed in one click', 'Claims to medical aids and insurers: sent, paid, refused, moved to the patient', 'Practitioner fee shares worked out and raised as a bill', 'Medicines by batch, first expired first out, with expiry warnings', 'Daily takings, income by practitioner and claims ageing', 'Your own words, code lists, fees, taxes and extra fields'],
   'Clinics, doctors, dentists, physiotherapists and pharmacies', 5, 0, 'person', [], available=True,
   includes=['invoicing', 'purchases', 'stock', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('trust', 'Trust Accounting & Law Firms', 'The whole system for a law firm or anyone who holds client money.',
   'A trust ledger for every client and matter, money received and paid out of trust that can never overdraw a client, fees moved out against a fee note, time and costs billed in one step, the monthly three-way reconciliation, and the payroll, cash, tax and statements behind them, all on one set of books.',
   ['A trust ledger for every client and matter, kept apart from the firm\'s own money', 'Payments that can never take a client below nil', 'Time and costs recorded, then billed as a fee note in one step', 'Fees moved from trust against a fee note, with both bank accounts updated', 'Three-way reconciliation of bank, books and clients, saved every month', 'Your own words, kinds of matter, rates, taxes and extra fields'],
   'Law firms, attorneys, conveyancers, notaries, estate and letting agents and escrow agents', 5, 0, 'bank', [], available=True,
   includes=['invoicing', 'purchases', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('hotel', 'Hotels & Guest Houses', 'The whole system for a hotel, guest house, lodge or B&B.',
   'Rooms and rates, a calendar that stops double bookings, check-in and check-out with the guest\'s folio, deposits, housekeeping, occupancy and revenue per room, and the payroll, stock, cash, tax and statements behind them, all on one set of books.',
   ['A room calendar that stops double bookings', 'Check-in, the guest\'s folio and check-out billed in one step', 'Deposits taken at booking and taken off the final bill', 'Housekeeping list and today\'s arrivals and departures', 'Occupancy, average daily rate and revenue per available room', 'Your own words, room types, rates, sources of bookings, taxes and extra fields'],
   'Hotels, guest houses, lodges, B&Bs, self-catering units and backpackers', 5, 0, 'building', [], available=True,
   includes=['invoicing', 'purchases', 'stock', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('school', 'Schools & Nurseries', 'The whole system for a school, nursery or training centre.',
   'Students in classes, the parents who pay, a fee schedule for each class, one click to bill a whole term with sibling and bursary discounts, payments that settle the oldest fee first, and the payroll, stock, cash, tax and statements behind them, all on one set of books.',
   ['Students, classes and the parent who pays for each', 'A fee schedule for every class, billed a whole term in one click', 'One invoice for each parent, with sibling and bursary discounts', 'Payments that settle the oldest fee first, and a list of fees owed', 'Roll by class and fee collection by term', 'Your own words, terms, fees, taxes and extra fields'],
   'Schools, colleges, nurseries and crèches, tutoring and training centres', 5, 0, 'book', [], available=True,
   includes=['invoicing', 'purchases', 'stock', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'tax', 'statements', 'management']),
 P('npo', 'Non-profit & NGO Accounting', 'The whole system for a non-profit organisation.',
   'Donations, grants and memberships, restricted and accumulated funds, programme costing, payroll and expense claims, cash and bank, and the statements and reports a committee, a funder and an examiner expect, all on one set of books.',
   ['Donations, grants, memberships and sponsorships', 'Restricted and accumulated funds, with the statement of changes in funds', 'Programme costs and budget against actual', 'Cashbook, bank reconciliation, payroll and expense claims', 'Financial statements with committee report and notes'],
   'Charities, NGOs, associations, churches, clubs, schools and body corporates', 5, 0, 'users', [], available=True,
   includes=['invoicing', 'purchases', 'cashbook', 'payroll', 'claims', 'assets', 'registers', 'statements', 'management']),
 P('group', 'Group Accounting', 'The whole system for a group of companies.',
   'Subsidiaries, associates and joint ventures brought into one set of consolidated statements, with eliminations, goodwill, non-controlling interests and currency translation, and the group\'s own statements, notes, management accounts, tax and company secretarial records beside them.',
   ['Subsidiaries, associates and joint ventures in one group', 'Intra-group eliminations, goodwill and non-controlling interests', 'Foreign subsidiaries translated at the right rates', 'Consolidated statements with notes, IFRS or US GAAP', 'Group management accounts, budgets and review files', 'Tax and company secretarial records for the holding company'],
   'Holding companies, owner-managed groups and the accountants who consolidate them', 5, 0, 'building', [], available=True,
   includes=['statements', 'consolidation', 'management', 'audit', 'tax', 'secretarial']),
 P('practices', 'Accounting & Audit Practices', 'The whole system for a firm that keeps other people\'s books.',
   'Your clients, tasks and deadlines, your own fees and cash, and the tools you prepare client work with: financial statements, group consolidation, review and audit files, tax, company secretarial and management accounts.',
   ['Clients, engagements, tasks and deadlines', 'Fee quotes, invoices and collections', 'Trial balance to financial statements, with notes and policies', 'Group consolidation, review and audit files', 'Tax workbench and company secretarial', 'Management accounts, budgets and forecasts'],
   'Accounting, bookkeeping, audit and tax practices', 5, 0, 'users', [], available=True,
   includes=['practice', 'invoicing', 'cashbook', 'payroll', 'claims', 'statements', 'consolidation', 'audit', 'tax', 'secretarial', 'registers', 'management']),
]
SOLD_ORDER = ['trading', 'production', 'projects', 'services', 'clinic', 'trust', 'hotel', 'school', 'npo', 'practices', 'group', 'erp']   # the shop shelf, in this order

PRICES = {'statements': 75, 'payroll': 60, 'manufacturing': 60, 'audit': 50, 'pos': 45, 'management': 45, 'purchases': 40, 'stock': 40, 'consolidation': 40, 'tax': 40,
          'invoicing': 35, 'assets': 35, 'secretarial': 30, 'practice': 30, 'cashbook': 25, 'jobs': 25, 'claims': 20, 'registers': 15, 'erp': 495, 'suite': 0, 'trading': 0, 'production': 0, 'projects': 0, 'services': 0, 'npo': 0, 'clinic': 0, 'trust': 0, 'hotel': 0, 'school': 0, 'practices': 0, 'group': 0, 'npo': 0}
def safe(name): return name.replace('&', 'and').replace(',', '').strip()

# The promotion. 'pct' is the discount on every list price in PRICES; set it to 0 to end the promotion. Nothing else changes.
PROMO = {'pct': 89, 'name': 'Launch promotion'}
FEATURED = ['trading', 'services', 'projects']   # the three on the home page until an admin ticks others (admin area, Products)
# Build your own system: the discount on the chosen modules grows with how many there are. [at least this many, percent off]
# The basis of the books a buyer chooses at checkout. 'ifrs' covers full IFRS and IFRS for SMEs; 'usgaap' is built in
# books/edition.js ("US GAAP as the basis of the books"). US_GAAP_ON_SALE takes it off the checkout if ever needed:
# off sale, the checkout shows it as not available and an admin can still set it on an order by hand.
BASES = [('ifrs', 'IFRS', 'Full IFRS or IFRS for SMEs'), ('usgaap', 'US GAAP', 'United States generally accepted accounting principles')]
US_GAAP_ON_SALE = True
US_DEMOS = None   # which live demos can be opened under US GAAP: None means every demo

# Renting: the same programs, offline, paid monthly. One flat price for every system. 'grace' is the days of use after a monthly
# payment is missed; after that the program is view only (nothing is deleted) until the next payment.
RENT = {'price': 7, 'list': 15, 'grace': 7, 'days': 30, 'by': {'erp': {'price': 10, 'list': 20}}}   # 'by': a system with a monthly rent of its own
SUITE = {'min': 2, 'tiers': [[2, 10], [3, 15], [5, 20]]}
BUNDLE_SAVING = 0.30    # the All-in-One always costs this much less than the tools bought one by one, at today's prices

# Kinds of business. Each system is one kind; a company works in one kind. The operations a kind turns on in a company:
TYPE_OPS = {'trading': ['trade'], 'production': ['mfg', 'trade'], 'projects': ['svc', 'trade'], 'services': ['svc'], 'npo': ['svc'], 'clinic': ['svc', 'trade'], 'trust': ['svc'], 'hotel': ['svc', 'trade'], 'school': ['svc'], 'practices': ['svc'], 'group': ['svc'], 'erp': ['trade', 'mfg', 'svc']}
SYSTEM_LIST = 149; ERP_LIST = 199; LAUNCH_SYSTEM = 15; LAUNCH_ERP = 20   # the regular price of every system, and of the All-in-One. The promotion (PROMO) takes its percentage off these.
FIXED_PRICE = {k: (SYSTEM_LIST, LAUNCH_SYSTEM) for k in ('trading', 'production', 'projects', 'services', 'clinic', 'trust', 'hotel', 'school', 'npo', 'practices', 'group')}
FIXED_PRICE['erp'] = (ERP_LIST, LAUNCH_ERP)
TYPE_DISCOUNT = 30   # a system's owner adds another kind of business for this much less than that system costs

def build():
    if not any(x['id']=='trading' for x in PRODUCTS): PRODUCTS.extend(SYSTEMS)
    pct = max(0, min(90, PROMO.get('pct') or 0))
    for p in PRODUCTS:
        p['list'] = PRICES[p['id']]; p['accent'] = ACCENT[p['id']]
        p['price'] = p['list'] * (100 - pct) // 100              # whole dollars, rounded down: the buyer never gets less than the discount
        p['appName'] = safe(p['name'])                       # folder, shortcut and program name on Windows
        p['exe'] = 'AS-' + p['id'].capitalize() + '.exe'
        p['setup'] = safe(p['name']).replace(' ', '-') + '-Setup.exe'
        p['version'] = VERSION
        p['kind'] = 'suite' if p['id'] == 'suite' else 'system' if p.get('includes') else 'addon' if p['addonOf'] else 'tool'
    by = {p['id']: p for p in PRODUCTS}
    for p in PRODUCTS:   # a system costs 30% less than the tools it holds, bought one by one
        if p.get('includes'):
            p['list'] = int(sum(by[i]['list'] for i in p['includes']) * (1 - BUNDLE_SAVING)); p['price'] = max(15, int(sum(by[i]['price'] for i in p['includes']) * (1 - BUNDLE_SAVING)))
            p['pages'] = []; p['modules'] = list(p['includes'])
    for p in PRODUCTS:   # a system sold at a price of its own, set by the shop rather than worked out from its tools: [list price, price now]
        if p['id'] in FIXED_PRICE: p['list'], p['price'] = FIXED_PRICE[p['id']]
    TOOLS = [p for p in PRODUCTS if not p.get('includes') and p['id'] not in ('erp', 'suite')]
    tools = sum(p['price'] for p in TOOLS); tools_list = sum(p['list'] for p in TOOLS)
    erp = next(p for p in PRODUCTS if p['id'] == 'erp')
    if 'erp' not in FIXED_PRICE: erp['price'] = min(erp['list'], int(tools * (1 - BUNDLE_SAVING)))   # follows the tools: whatever they cost today, the All-in-One is 30% less
    assert erp['list'] <= (1 - BUNDLE_SAVING) * tools_list + 0.01 and erp['price'] <= (1 - BUNDLE_SAVING) * tools + 0.01, 'the All-in-One must save 30% on the tools'
    STORE['featured'] = FEATURED; STORE['bases'] = [{'id': b, 'name': n, 'hint': h, 'onSale': b != 'usgaap' or US_GAAP_ON_SALE} for b, n, h in BASES]
    STORE['featured'] = FEATURED; STORE['suite'] = SUITE; STORE['rent'] = RENT
    STORE['promo'] = {'pct': pct, 'name': PROMO.get('name') or 'Offer'} if pct else None
    owners = {}
    for p in PRODUCTS:
        for pg in p['pages']: owners.setdefault(pg, []).append(p['name'])
    for p in PRODUCTS: p['addons'] = [a['id'] for a in PRODUCTS if p['id'] in a['addonOf'] and a['status'] == 'available']
    # the Suite can hold every tool and add-on; which ones a buyer has is in their licence
    next(p for p in PRODUCTS if p['id'] == 'suite')['addons'] = [a['id'] for a in TOOLS if a['status'] == 'available']
    for p in PRODUCTS:
        if p.get('includes'): p['addons'] = list(p['includes'])
    for p in PRODUCTS:   # tools are building blocks now, not products on the shelf
        p['sold'] = p['id'] in SOLD_ORDER
    # extra kinds of business: an add-on licence, one per system, that lets a system's owner open companies of that kind too
    types = []
    for sid in SOLD_ORDER:
        sysp = by[sid]
        if sid == 'erp': continue
        types.append(dict(id='type-' + sid, name='Another kind of business: ' + sysp['name'], tagline='Open ' + sysp['name'] + ' companies in the system you already own.',
                          kind='type', typeOf=sid, ops=TYPE_OPS[sid], addonOf=[x for x in SOLD_ORDER if x not in ('erp', sid)], status='available', sold=True, includes=[], pages=[], menu=[], reports=[], quick=[], also=[],
                          list=int(sysp['list'] * (100 - TYPE_DISCOUNT) / 100), price=int(sysp['price'] * (100 - TYPE_DISCOUNT) / 100), accent=sysp['accent'], icon=sysp['icon'], stage=0, mode='', demo=False, version=VERSION, setup='', blurb=''))
    for p in PRODUCTS:
        if p['id'] in TYPE_OPS and p['id'] != 'erp': p['ops'] = TYPE_OPS[p['id']]
        if p['id'] == 'erp': p['ops'] = TYPE_OPS['erp']
    STORE['typeDiscount'] = TYPE_DISCOUNT
    return {'store': STORE, 'common': COMMON, 'products': PRODUCTS, 'types': types, 'owners': owners, 'sold': SOLD_ORDER, 'toolsTotal': tools, 'toolsList': erp['list'] if 'erp' in FIXED_PRICE else tools_list}

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'catalog.json')
    cat = build()
    json.dump(cat, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    # the order service and the admin panel read their own copy, so it is written every time and cannot fall behind
    json.dump(cat, open(os.path.join(os.path.dirname(out), 'api', 'catalog.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print('catalog:', len(PRODUCTS), 'products,', sum(1 for p in PRODUCTS if p['status'] == 'available'), 'available')
