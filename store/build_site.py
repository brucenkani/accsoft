"""Writes the Accounting Software website (static pages) from the catalogue.
   python3 store/build_site.py <outdir> [shots-dir]
The pages are plain HTML, CSS and one small script, so they can be hosted anywhere. Payment is Paystack; the key and the
order service address are in config.js. Until a key is set the checkout says so and takes no money."""
import cardart
import os, sys, json, shutil, html
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import catalog
CAT = catalog.build(); ST = CAT['store']; WEBURL = ST['url'] + '/web'; ALL = [p for p in CAT['products'] if p['kind'] != 'suite']; PR = [next(x for x in ALL if x['id'] == i) for i in CAT['sold']]; SUITE = next(p for p in CAT['products'] if p['kind'] == 'suite')
e = html.escape
money = lambda n: ST['symbol'] + format(int(n), ',')
PROMO = ST.get('promo')
# What a price is compared with. A tool: its list price, during a promotion. The All-in-One: always the original (list) prices of
# the tools and add-ons added together, so its saving is worked out from the individual prices and moves with them.
BUNDLE = lambda p: p['id'] == 'erp'
ref = lambda p: CAT['toolsList'] if BUNDLE(p) else p['list']
# Every price on a page is wrapped in a tag that names it (data-pr), so prices.js can swap in the figures an admin sets under Products.
# What is written here is only what shows until those figures arrive, and if they never do.
pnow = lambda p: f'<span data-pr="{p["id"]}:now">{money(p["price"])}</span>'
_sale = lambda p: ref(p) > p['price']
was = lambda p: f'<s data-pr="{p["id"]}:list"{"" if _sale(p) else " hidden"}>{money(ref(p))}</s>'
off = lambda p: f'<em class="off" data-pr="{p["id"]}:off"{"" if _sale(p) else " hidden"}>' + f'{(ref(p) - p["price"]) * 100 // max(1, ref(p))}% off' + '</em>'
FONTS = ''   # fonts are served from the site itself (web/fonts, @font-face in style.css): nothing is fetched from a font host
LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="7" fill="#0F3D33"/><path d="M9 8v16M9 12h14M9 16h14M9 20h14" stroke="#E6F1E8" stroke-width="1.6" stroke-linecap="round"/><path d="M13 8v16" stroke="#F0766B" stroke-width="1.6" stroke-linecap="round"/></svg>'

# cover colour and picture for every product card
ACC = {p['id']: p['accent'] for p in ALL}
IC = {'doc': '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>', 'bank': '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
      'archive': '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>', 'cart': '<path d="M3 4h2l2.5 11h10L20 7H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/>',
      'box': '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>', 'cash': '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
      'gear': '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
      'person': '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', 'receipt': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
      'trend': '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', 'book': '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
      'building': '<path d="M4 21V5l8-2v18M12 9l8 2v10M3 21h18M7.5 8v0M7.5 12v0M7.5 16v0M16 14v0M16 17.5v0"/>', 'chart': '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
      'pct': '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>', 'check': '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
      'users': '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 5a3.5 3.5 0 0 1 0 7M18 14.5c2.200.8 3.5 2.800 3.5 5.5"/>'}
IC['users'] = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 5a3.5 3.5 0 0 1 0 7M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/>'
GROUPS = [(1, 'everyday', 'Everyday'), (2, 'trading', 'Trading'), (3, 'people', 'People and assets'), (4, 'reporting', 'Reporting'), (5, 'practice', 'Practice')]
FEATURED = ST['featured']
SHOTS = set()   # products with a screenshot (filled in main)
HAS_DESIGNER = False
DESIGN = set()  # products with a designer screenshot (filled in main)
icon = lambda k: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC.get(k, IC['doc']) + '</svg>'

# Light / dark switch. The choice is remembered in the browser; until the visitor picks one, the site follows the device.
THEME_INIT = ("<script>(function(){var t;try{t=localStorage.getItem('accsoft-theme')}catch(e){}"
              "if(t!=='light'&&t!=='dark'){t=window.matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}"
              "document.documentElement.setAttribute('data-theme',t)})()</script>")
# The shop can sell every system or just the All-in-One; an admin switches it under Products and the pages read it from the order service (prices.php).
# This runs before the page is drawn: it remembers the last answer (so a returning visitor never sees the wrong layout), hides what the layout does not use,
# and sends a visitor on from the pages that do not exist in one-system mode (the shop, Help me choose, the other systems' pages) to the All-in-One.
LAYOUT_DEFAULT = ST.get('layout', 'all')
LAY_INIT = ("<script>(function(){var l='" + LAYOUT_DEFAULT + "',d=document.documentElement,p=location.pathname;try{l=localStorage.getItem('accsoft-lay')||l}catch(e){}"
            "d.setAttribute('data-lay',l);if(l==='one'){if(/^\\/(shop|find)(\\.html)?\\/?$/.test(p)||/^\\/product\\/(?!erp(\\.html)?\\/?$)/.test(p))location.replace('/product/erp');"
            "else if(/^\\/checkout/.test(p)&&location.hash!=='#erp')location.hash='#erp'}})()</script>")
THEME_BTN = ('<button type="button" class="theme-t" aria-label="Switch to dark mode" title="Switch to dark mode">'
             '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/>'
             '<path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>'
             '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2z"/></svg></button>')

NAV_JS = ("<script>(function(){var h=document.querySelector('header.top'),n=h&&h.querySelector('nav');if(!n)return;"
 "var bt=document.createElement('button');bt.type='button';bt.className='burger';bt.setAttribute('aria-label','Open the menu');bt.setAttribute('aria-expanded','false');"
 "bt.innerHTML='<span></span><span></span><span></span>';var p=document.createElement('div');p.className='mnav';p.hidden=true;"
 "[].forEach.call(n.querySelectorAll('a'),function(a){var c=document.createElement('a');c.href=a.getAttribute('href');c.textContent=a.textContent.trim();c.className=(a.className.match(/lay-(all|one)/)||[''])[0];p.appendChild(c)});"
 "n.appendChild(bt);h.appendChild(p);function set(o){p.hidden=!o;bt.setAttribute('aria-expanded',o);bt.setAttribute('aria-label',o?'Close the menu':'Open the menu')}"
 "bt.addEventListener('click',function(e){e.stopPropagation();set(p.hidden)});document.addEventListener('click',function(e){if(!p.hidden&&!p.contains(e.target))set(false)});"
 "document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false)})})();</script>")
THEME_JS = ("<script>(function(){var r=document.documentElement,b=document.querySelector('.theme-t');if(!b)return;"
            "function set(t,save){r.setAttribute('data-theme',t);if(save){try{localStorage.setItem('accsoft-theme',t)}catch(e){}}"
            "var d=t==='dark',l=d?'Switch to light mode':'Switch to dark mode';b.setAttribute('aria-label',l);b.setAttribute('title',l)}"
            "set(r.getAttribute('data-theme')||'light',false);"
            "b.addEventListener('click',function(){set(r.getAttribute('data-theme')==='dark'?'light':'dark',true)});"
            "try{matchMedia('(prefers-color-scheme:dark)').addEventListener('change',function(e){var s;try{s=localStorage.getItem('accsoft-theme')}catch(x){}if(s!=='light'&&s!=='dark')set(e.matches?'dark':'light',false)})}catch(e){}})()</script>")

LEANNAV = lambda r: f'<a class="lay-all" href="{r}shop.html">Shop</a><a class="lay-one" href="{r}product/erp.html">Buy</a><a class="lay-all" href="{r}find.html">Help me choose</a><a href="{r}learn.html">Learn</a><a class="btn sm navweb" href="{r}online.html">Use it online</a><a href="{r}support.html">Support</a>'

def page(title, desc, body, root='', script='', here='', lean=True):
    PBAR = f'<a class="pbar" data-pr="promo" href="{root}shop.html"{"" if PROMO else " hidden"}><b>{e((PROMO or {"name": "Offer"})["name"])}</b> {(PROMO or {"pct": 0})["pct"]}% off every product.<span class="cd" data-cd hidden></span></a>'
    nav = lambda k, href, label: f'<a href="{root}{href}"{" aria-current=\"page\"" if here == k else ""}>{label}</a>'
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
{THEME_INIT}{LAY_INIT}{FONTS}<link rel="stylesheet" href="{root}style.css"></head>
<body><div class="sheet{" h2s" if here in ("home2", "shop") else ""}">
{PBAR}<header class="top"><div class="wrap"><a class="logo" href="{root}index.html">{LOGO}{e(ST['name'])}</a>
<nav aria-label="Main">{LEANNAV(root) if lean else ''}{'' if lean else nav('shop', 'shop.html', 'Shop')}{'' if lean else '<a class="fm-nav" href="' + root + 'find.html"' + (' aria-current="page"' if here == 'find' else '') + '>Which system?</a>' + nav('features', 'features.html', 'Features') + nav('learn', 'learn.html', 'Learn') + nav('applied', 'applied.html', 'IFRS &amp; US GAAP')}<a class="btn sm" href="{root}portal.html"{' aria-current="page"' if here == 'portal' else ''}>Portal</a>{THEME_BTN}</nav></div></header>
{body}
<footer><div class="wrap"><div class="f-brand"><a class="logo" href="{root}index.html">{LOGO}{e(ST['name'])}</a><p>Accounting software to own for good on Windows, or to use in your browser by the month.</p></div>
<div><b>Store</b><a href="{root}shop.html">Shop all products</a><a href="{root}find.html">Find my system</a><a href="{root}product/erp.html">All-in-One ERP</a><a href="{root}features.html">Features</a><a href="{root}applied.html">IFRS &amp; US GAAP</a><a href="{root}learn.html">Learn</a><a href="{root}online.html">Web version</a><a href="{WEBURL}/">Sign in to the web version</a></div>
<div><b>Buying</b><a href="{root}features.html#how">How buying works</a><a href="{root}features.html#faq">Questions</a><a href="{root}portal.html">Portal</a><a href="{root}support.html">Support</a><a href="{root}developers.html">Connect other programs</a><a href="{root}refunds.html">Refund policy</a></div>
<div><b>Contact</b><a href="mailto:{e(ST['email'])}">{e(ST['email'])}</a><span>A store of {e(ST['owner'])}</span></div></div>
<div class="wrap f-low"><span>Prices are in US dollars: pay once to own the Windows program, or rent the web version by the month. Payments are handled by Paystack.</span><span class="f-legal"><a href="{root}terms.html">Terms of use</a><a href="{root}licence.html">Licence terms</a><a href="{root}privacy.html">Privacy policy</a><a href="{root}cookies.html">Cookie policy</a></span></div></footer>
</div><script src="{root}config.js"></script><script src="{root}prices.js"></script><script src="{root}track.js" defer></script>{THEME_JS}{NAV_JS}{script}</body></html>
"""

def _join(L): return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' or ' + L[-1]

def card_old(p, root='', big=False):
    """One product, as it sits on the shelf: a cover in the product's colour, then name, what it does, price and the way in."""
    live = p['status'] == 'available'; acc = ACC.get(p['id'], '#0F3D33'); grp = next((g[1] for g in GROUPS if g[0] == p['stage']), 'everyday')
    art = (f'<img src="{root}shots/{p["id"]}.jpg" alt="" loading="lazy" width="1400" height="900">' if p['id'] in SHOTS else '<span class="glyph">' + icon(p['icon']) + '</span>')
    href = f'{root}product/{p["id"]}.html' if live else ''
    addon = bool(p.get('addonOf')); hosts = [next(x['name'] for x in ALL if x['id'] == h) for h in p.get('addonOf', [])]
    label = ('Add-on' if addon else 'Everything included' if p['id'] == 'erp' else '') if live else 'Coming soon'
    cover = (f'<span class="tag">{label}</span>' if label else '') + f'<span class="cico">{icon(p["icon"])}</span>{art}'
    foot = (f'<a class="btn sm" href="{root}checkout.html#{p["id"]}">Buy</a>' + (f'<a class="btn sm ghost" href="{root}demo/{p["id"]}/">Live demo</a>' if p.get('demo', True) else f'<a class="btn sm ghost" href="{href}">Details</a>') if live
            else f'<span class="soon">In the works</span>')
    works = f'<p class="works">Works inside {e(_join(hosts))}</p>' if addon else ''
    name = f'<a href="{href}">{e(p["name"])}</a>' if live else e(p['name'])
    return (f'<article class="pc{" live" if live else " wait"}{" shot" if p["id"] in SHOTS else ""}" data-id="{p["id"]}" data-g="{grp}" data-live="{1 if live else 0}" data-addon="{1 if p.get("addonOf") else 0}" style="--acc:{acc}">'
            + (f'<a class="cover" href="{href}" aria-label="{e(p["name"])}">{cover}</a>' if live else f'<div class="cover">{cover}</div>')
            + f'<div class="pc-b"><h3>{name}</h3>{works}<p>{e(p["tagline"])} {e(p["features"][0])}.</p>'
            + f'<div class="pc-f"><div class="pc-p">{("<i>" + was(p) + off(p) + "</i>") if was(p) else ""}<b>{pnow(p)}</b><span>once-off</span></div><div class="pc-a">{foot}</div></div></div></article>')


SHORT = {'invoicing': 'Invoicing', 'cashbook': 'Cashbook & bank', 'purchases': 'Purchases', 'stock': 'Stock', 'pos': 'Point of sale', 'payroll': 'Payroll', 'claims': 'Expense claims', 'assets': 'Fixed assets',
         'tax': 'Tax', 'statements': 'Financial statements', 'management': 'Management accounts', 'manufacturing': 'Production', 'jobs': 'Job costing', 'registers': 'Registers', 'practice': 'Practice manager',
         'consolidation': 'Consolidation', 'audit': 'Audit files', 'secretarial': 'Company secretarial'}
def mini(acc, ico):
    """A small drawing of an accounting system on screen: sidebar, figures, a chart and ledger lines, in the system's colour."""
    bars = ''.join(f'<rect x="{150 + i * 15}" y="{96 - h}" width="9" height="{h}" rx="2" fill="{acc}" opacity="{.35 + .08 * i:.2f}"/>' for i, h in enumerate([22, 34, 28, 46, 40, 58]))
    rows = ''.join(f'<rect x="92" y="{112 + i * 13}" width="{w}" height="5" rx="2.5" fill="#CBD8D0"/><rect x="214" y="{112 + i * 13}" width="34" height="5" rx="2.5" fill="{acc}" opacity=".55"/>' for i, w in enumerate([90, 70, 104, 62]))
    return (f'<svg class="mini" viewBox="0 0 280 180" aria-hidden="true"><rect x="10" y="10" width="260" height="160" rx="10" fill="#fff"/><path d="M10 20a10 10 0 0 1 10-10h240a10 10 0 0 1 10 10v10H10z" fill="{acc}"/>'
            '<circle cx="22" cy="20" r="2.6" fill="#fff" opacity=".7"/><circle cx="31" cy="20" r="2.6" fill="#fff" opacity=".7"/><circle cx="40" cy="20" r="2.6" fill="#fff" opacity=".7"/>'
            f'<rect x="10" y="30" width="68" height="140" fill="#EEF4F0"/><rect x="20" y="42" width="48" height="7" rx="3.5" fill="{acc}" opacity=".85"/>'
            + ''.join(f'<rect x="20" y="{58 + i * 13}" width="{w}" height="5" rx="2.5" fill="#B7C7BE"/>' for i, w in enumerate([44, 36, 46, 30, 40, 34, 44]))
            + f'<rect x="92" y="40" width="50" height="28" rx="6" fill="#F3F7F4" stroke="#DCE6DF"/><rect x="100" y="48" width="22" height="5" rx="2.5" fill="#9FB3A8"/><rect x="100" y="57" width="32" height="7" rx="3.5" fill="{acc}"/>'
            f'<rect x="92" y="74" width="50" height="28" rx="6" fill="#F3F7F4" stroke="#DCE6DF"/>'
            f'<rect x="100" y="82" width="26" height="5" rx="2.5" fill="#9FB3A8"/><rect x="100" y="91" width="30" height="7" rx="3.5" fill="{acc}" opacity=".6"/>'
            f'<rect x="146" y="40" width="114" height="62" rx="6" fill="#F3F7F4" stroke="#DCE6DF"/>{bars}{rows}'
            f'<g transform="translate(236 128) scale(.9)" fill="none" stroke="{acc}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".0">{ico}</g></svg>')

def card(p, root='', big=False):
    if p['id'] in CAT['sold']: return syscard(p, root)
    return card_old(p, root, big)

RT = CAT['store']['rent']
ERPR = {'id': 'erp'}
_rk = lambda p: ('renterp', RT['by']['erp']) if (p and p['id'] in RT.get('by', {})) else ('rent', RT)
rent_now = lambda p=None: f'<span data-pr="{_rk(p)[0]}:now">{money(_rk(p)[1]["price"])}</span>'; rent_was = lambda p=None: f'<span data-pr="{_rk(p)[0]}:list">{money(_rk(p)[1]["list"])}</span>'
FOR = lambda p: 'Accounting system for ' + p['audience'][0].lower() + p['audience'][1:]

FEAT4 = {'trading': ['Sell by invoice or at the till, online or offline', 'Buy and pay suppliers; stock by warehouse and bin', 'Cashbook, bank reconciliation and payroll', 'Tax returns, financial statements and budgets'],
         'production': ['Bills of materials, work orders and quality control', 'Raw materials, finished goods and production costing', 'Quotes, invoices, purchases and suppliers', 'Payroll, tax returns and financial statements'],
         'projects': ['Quote, win and cost every job', 'Materials, suppliers and stock for site and store', 'Invoices, receipts and unbilled work', 'Payroll, tax, statements and management accounts'],
         'services': ['Quotes, invoices and collections', 'Cost and bill projects and engagements', 'Payroll, leave and expense claims', 'Tax, financial statements and management accounts'],
         'npo': ['Donations, grants, memberships and sponsorships', 'Restricted and accumulated funds, programme costs', 'Payroll, expense claims, cashbook and bank', 'Statements with committee report, budgets and notes'],
         'clinic': ['Patients, appointments and visits billed in one step', 'Claims to medical aids and insurers, tracked to payment', 'Medicine batches, expiry dates and practitioner fee shares', 'Takings, claims ageing, statements and budgets'],
         'trust': ['A trust ledger for every client and matter', 'Payments that can never overdraw a client', 'Time and costs billed as fee notes, fees moved from trust', 'Three-way reconciliation, reports and statements'],
         'hotel': ['A calendar of rooms that stops double bookings', 'Check-in, the guest folio, deposits and check-out billing', 'Housekeeping list, arrivals and departures', 'Occupancy, daily rate and revenue per room'],
         'school': ['Students in classes, with the parent who pays', 'A fee schedule for every class', 'Bill a whole term in one click', 'Fees owed and payments that settle the oldest first'],
         'practices': ['Clients, engagements, tasks and deadlines', 'Fee quotes, invoices and collections', 'Trial balance to financial statements, with notes', 'Group consolidation, tax workbench and audit files'],
         'group': ['Subsidiaries, associates and joint ventures', 'Eliminations, goodwill and non-controlling interests', 'Consolidated statements with notes', 'Group management accounts, tax and review files'],
         'erp': ['Every system and tool, on one ledger', 'One company file for the whole business', 'Opens files from any single tool', 'Offline, or shared on your office network']}

def syscard(p, root=''):
    acc = p['accent']; erp = p['id'] == 'erp'
    href = f'{root}product/{p["id"]}.html'
    chips = [SHORT.get(i, i) for i in p.get('includes', [])] if not erp else ['Every system', 'Every report', 'Every tool', 'One ledger']
    shown = chips[:6]; more = len(chips) - len(shown)
    chip_h = ''.join(f'<li>{e(c)}</li>' for c in shown) + (f'<li class="more">+{more} more</li>' if more > 0 else '')
    CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
    feats = ''.join(f'<li>{CK}<span>{e(f)}</span></li>' for f in FEAT4.get(p['id'], p['features'][:4]))
    foot = f'<a class="btn sm" href="{root}checkout.html#{p["id"]}">Buy</a><a class="btn sm ghost" href="{root}web/#rent={p["id"]}">Rent</a>'
    return (f'<article class="pc sc live" data-id="{p["id"]}" style="--acc:{acc}"><a class="sc-art" href="{href}" tabindex="-1" aria-hidden="true">{cardart.art(p["id"])}</a>'
            f'<div class="pc-b"><span class="for">{e(FOR(p))}</span><h3><a href="{href}">{e(p["name"])}</a></h3><p>{e(p["tagline"])}</p>'
            f'<div class="pc-f2"><div class="pc-o"><span class="lbl">Own it</span>{("<i>" + was(p) + off(p) + "</i>") if was(p) else ""}<b>{pnow(p)}</b><small>pay once</small><a class="btn sm" href="{root}checkout.html#{p["id"]}">Buy</a></div>'
            f'<div class="pc-o pc-r"><span class="lbl">Rent it</span><i><s>{rent_was(p)}</s></i><b>{rent_now(p)}<em>/month</em></b><small>In your browser. Cancel any time</small><a class="btn sm ghost" href="{root}web/#rent={p["id"]}">Rent</a></div></div>'
            f'<p class="rentl"><a href="{root}demo/{p["id"]}/">Try the live demo</a></p></div></article>')

GROUP_SUB = {'everyday': 'Invoices, banking and the records every business keeps.', 'trading': 'Buying, stock, the till and the factory floor.',
             'people': 'Payroll, expense claims, fixed assets and job costing.', 'reporting': 'Year-end statements and month-end reporting.',
             'practice': 'For company secretaries and accounting firms.', 'addon': 'Extra pages that switch on inside a tool you already own. Nothing more to install.'}
SV = lambda d: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'
I_OFF = SV('<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 3.2-2.1M19 12.5a10 10 0 0 0-5.5-2.8M2 8.8a15 15 0 0 1 3.6-2.5M22 8.8a15 15 0 0 0-10.9-3.7"/><path d="M12 20h.01"/>')
I_PC = SV('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>')
I_PHONE = SV('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>')
ICO = {
 'pc': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
 'offline': '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 3.2-2.1M19 12.5a10 10 0 0 0-5.5-2.8M2 8.8a15 15 0 0 1 3.6-2.5M22 8.8a15 15 0 0 0-10.9-3.7"/><path d="M12 20h.01"/>',
 'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 'card': '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
 'key': '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
 'download': '<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>',
 'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 'tag': '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
 'play': '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
 'phone': '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
 'shield': '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
 'repeat': '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
 'chart': '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8"/>',
 'book': '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V4.5M8 7h8M8 11h6"/>',
 'scales': '<path d="M12 3v18M7 21h10M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
 'bulb': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
 'warn': '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
 'list': '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 'cart': '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h9.3a1 1 0 0 0 1-.8L21 7H6"/>',
 'factory': '<path d="M3 21V10l6 3V10l6 3V6h6v15zM7 17h2M12 17h2M17 17h2"/>',
 'bed': '<path d="M3 20V6M3 16h18v4M21 16v-4a3 3 0 0 0-3-3h-7v7"/><circle cx="7" cy="12" r="1.8"/>',
 'school': '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
 'heart': '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/>',
 'brief': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
 'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
 'check': '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
 'server': '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>',
 'doc': '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5M9 13h7M9 17h7"/>',
 'sparkle': '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
 'lock': '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
}
def ic(n, cls='ic'): return '<span class="' + cls + '">' + SV(ICO[n]) + '</span>'
I_SRV = SV('<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>')

REAL = [
 ('ifrs', 'IFRS AFS', 'IFRS annual financial statements', 'The full set, from the cover to the notes, under IFRS Accounting Standards with the IFRS 18 categories'),
 ('us', 'US GAAP AFS', 'US GAAP annual financial statements', 'The full set, from the cover to the notes, in the terms American readers expect'),
 ('npo', 'Non-profit AFS', 'Non-profit annual financial statements', 'The full set for a non-profit organisation: committee report, statement of changes in funds and the notes'),
 ('ma', 'Management accounts', 'Management accounts pack', 'Dashboard, income statement, balance sheet, cash flow and the monthly view, for the owner, the manager and the bank'),
]
REAL_NOTE = 'These are real reports. The program itself produced them from its sample companies. Only the companies and their figures are made up.'

def real_meta():
    import json
    return json.load(open(os.path.join(HERE, 'web', 'real', 'pages.json')))

def page_img(k, i, alt, thumb=False, lazy=True):
    w, h = real_meta()[k]['tsize' if thumb else 'size']
    return f'<img src="real/{"t/" if thumb else ""}{k}-{i:02d}.jpg" alt="{e(alt)}" width="{w}" height="{h}"{" loading=lazy decoding=async" if lazy else ""}>'

def stage():
    """The right side of the hero: the three real report packs. Each pack is one document with every page, from the cover to the notes, that the visitor scrolls.
    The tabs switch the pack; the chips jump to a statement; the counter shows the page."""
    meta = real_meta()
    tabs = ''.join(f'<button type="button" role="tab" id="rpt-{k}" aria-controls="rpp-{k}" aria-selected="{"true" if i == 0 else "false"}" data-k="{k}">{e(tab)}</button>' for i, (k, tab, n, sub) in enumerate(REAL))
    sheets = ''
    for i, (k, tab, n, sub) in enumerate(REAL):
        m = meta[k]
        chips = ''.join(f'<button type="button" class="rp-chip" data-p="{pg}">{e(lb)}</button>' for lb, pg in m['marks'])
        pages = ''.join(f'<div class="rp-pg" data-n="{j}">{page_img(k, j, n + ", page " + str(j), lazy=j > 2)}</div>' for j in range(1, m['pages'] + 1))
        sheets += f'<article class="rp-page rp-real rp-doc" id="rpp-{k}" role="tabpanel" aria-labelledby="rpt-{k}" data-k="{k}" data-pos="{i}" data-pages="{m["pages"]}"><header><b>{e(n)}</b><small>Real report from the system</small></header><div class="rp-chips2">{chips}</div><div class="rp-body" tabindex="0" aria-label="{e(n)}, scroll to read all {m["pages"]} pages">{pages}</div><div class="rp-count"><span><span class="rp-now">Page 1</span> of {m["pages"]}</span><a href="real/{k}.pdf" target="_blank" rel="noopener">Open the full PDF</a></div></article>'
    return f"""<div class="stage"><div class="rp" data-rp><div class="rp-tabs" role="tablist" aria-label="Real reports from the system">{tabs}</div><div class="rp-stack">{sheets}</div>
<p class="rp-foot"><b>Real reports.</b> The program produced these itself from a sample company. Scroll the pages above to read each one, cover to notes.</p>
<div class="rp-acts"><a class="btn" href="sample-reports.html">See all the pages</a><a class="btn ghost" href="sample-reports.pdf" download>Download the PDF pack</a></div></div></div>"""

def sample_reports():
    meta = real_meta(); sec = ''
    for k, tab, n, sub in REAL:
        m = meta[k]
        pgs = ''.join(f'<figure class="real" id="{k}-{j}"><a href="real/{k}-{j:02d}.jpg" target="_blank" rel="noopener">{page_img(k, j, n + ", page " + str(j), thumb=True)}</a><figcaption>Page {j}</figcaption></figure>' for j in range(1, m['pages'] + 1))
        jump = ''.join(f'<a href="#{k}-{pg}">{e(lb)}</a>' for lb, pg in m['marks'])
        sec += f'<section class="blk{" tinted" if k == "us" else ""}" id="{k}"><div class="wrap"><h2>{e(n)}</h2><p class="sub">{e(sub)}.</p><p class="acts"><a class="btn" href="real/{k}.pdf" target="_blank" rel="noopener">Open the {m["pages"]}-page PDF</a></p><p class="jump">Go to: {jump}</p><div class="reals">{pgs}</div></div></section>'
    body = f"""<section class="fhero"><div class="wrap"><h1>Real reports from the system</h1><p class="lead">{REAL_NOTE} Every plan comes with the full set. Select a page to open it full size.</p>
<p class="acts"><a class="btn" href="sample-reports.pdf" download>Download the PDF pack</a><a class="btn ghost" href="shop.html">See all {len(PR)} systems</a></p></div></section>{sec}"""
    return page('Real reports | ' + ST['name'], 'Real IFRS and US GAAP financial statements and a management accounts pack, produced by the Accounting Software program from a sample company.', body)

SENDLINK_JS = """<script>(function(){var f=document.getElementById('qs-m');if(!f||!window.fetch)return;var C=window.STORE_CONFIG||{},s=document.getElementById('qs-s');f.addEventListener('submit',function(ev){ev.preventDefault();var d=new FormData(f);if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(String(d.get('email')||''))){s.textContent='Enter a valid email address.';return;}s.textContent='Sending...';fetch((C.api||'/api/')+'sendlink.php',{method:'POST',body:d}).then(function(r){return r.json().catch(function(){return {};});}).then(function(j){if(j&&j.ok){s.textContent='Sent. Check your email and open the link on your PC.';f.reset();if(window.track)track('click','emailme');}else s.textContent=(j&&j.error)||'It could not be sent. Please try again.';}).catch(function(){s.textContent='It could not be sent. Please try again.';});});})();</script>"""

CARDPG = {'erp': 'ma-01', 'trading': 'ma-01', 'production': 'ma-02', 'projects': 'ma-03', 'services': 'ma-04', 'clinic': 'ma-01', 'trust': 'ma-05', 'hotel': 'ma-02', 'school': 'ma-03', 'npo': 'npo-07', 'practices': 'ifrs-09', 'group': 'us-08'}
def bx_card(p, big=False, rent=False):
    """A boxed-software card that sells: a real report page from the system, three things it does, the saving, a buy button and a demo link."""
    aud = p['audience'][0].lower() + p['audience'][1:] if p['audience'] else ''
    c = '#17202A' if big else (p.get('accent') or ACC.get(p['id'], '#1B4DB1')); href = f'product/{p["id"]}.html'
    uniq = FEAT4.get(p['id'], p.get('features', []))
    lines = (['Payroll and payslips'] if p['id'] != 'group' else []) + ['Financial statements, IFRS or US GAAP'] + uniq[:2 if p['id'] != 'group' else 3]
    feats = ''.join(f'<li>{e(f)}</li>' for f in lines)
    demo = f'<a class="bx-demo" href="demo/{p["id"]}/">Try the live demo</a>' if p.get('demo', True) else f'<a class="bx-demo" href="{href}">See what is inside</a>'
    return (f'<article class="bx bx2{" bx-e" if big else ""}" style="--c:{c}"><span class="bx-bar"><i></i><i></i><i></i><span>Setup.exe</span></span>'
            f'<a class="bx-art" href="{href}" aria-label="{e(p["name"])}: details"><img class="bx-pg" src="real/c/{p["id"]}.jpg" alt="A real screen from {e(p["name"])}" loading="lazy" width="800" height="420">' + ('<span class="bx-stamp">Best value</span>' if big else '') + '</a>'
            f'<span class="bx-f"><span class="bx-nr"><span class="bx-ic">{icon(p["icon"])}</span><a class="bx-nm" href="{href}">{e(p["name"])}</a></span><span class="bx-a">{("Offline accounting system with every system and tool on one ledger." if big else "Offline accounting system for " + e(aud))}</span>'
            f'<ul class="bx-l">{feats}</ul>'
            f'<span class="bx-p"><span class="bx-t">{was(p)}<em>{pnow(p)}</em>{off(p)}</span>' + (f'<small>or rent {rent_now(p)} a month</small>' if rent else '') + '</span>'
            f'<a class="bx-buy" href="checkout.html#{p["id"]}">Buy for {pnow(p)}</a>{demo}'
            f'<small class="bx-n2">Pay once. Installer and key by email.</small></span></article>')

def quick_shelf():
    """Phone-first storefront: the systems as tiles with prices straight under the headline, so a visitor from an advert sees what is for sale without scrolling."""
    items = [p for p in PR if p['status'] == 'available' and not p.get('addonOf') and p['id'] != 'erp']
    erp = next((p for p in PR if p['id'] == 'erp'), None)
    def tile(p, wide=False):
        acc = p.get('accent') or ACC.get(p['id'], '#1F7A5E'); w = was(p)
        return (f'<a class="qs-t{" qs-w" if wide else ""}" href="product/{p["id"]}.html" style="--acc:{acc}">'
                + ('<span class="qs-rb">Best value</span>' if wide else '')
                + f'<span class="qs-i">{icon(p["icon"])}</span><span class="qs-n"><b>{e(p["name"])}</b>'
                + (f'<small>Every system on one ledger</small>' if wide else '<small>Windows PC software</small>') + '</span>'
                + f'<span class="qs-p">{("<s>" + w + "</s>") if w else ""}<em>{pnow(p)}</em></span></a>')
    return ('<div class="qs" aria-label="Systems for sale"><p class="qs-lp"><i></i>Launch price: up to 89% off today</p><p class="qs-h">Pick your business. Install it on your Windows PC.</p><div class="qs-g">'
            + (tile(erp, True) if erp else '') + ''.join(tile(p) for p in items) + '</div>'
            '<ul class="qs-b ici"><li>' + ic('pc') + 'For Windows 10 and 11</li><li>' + ic('mail') + 'Link and key by email</li><li>' + ic('card') + 'Pay by card on Paystack</li><li>' + ic('tag') + 'Pay once, own it</li></ul>'
            '<form class="qs-m" id="qs-m" novalidate><label for="qs-e"><b>On your phone?</b> Email yourself the link and open it on your PC.</label><div class="qs-r"><input id="qs-e" name="email" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com" required>'
            '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="qs-hp"><button class="btn sm" type="submit">Email me the link</button></div><p class="qs-s" id="qs-s" role="status"></p></form></div>')

def exe_icon():
    return ('<svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true"><defs><linearGradient id="exg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E8F63"/><stop offset="1" stop-color="#0F3D33"/></linearGradient></defs>'
           '<rect x="4" y="4" width="88" height="88" rx="22" fill="url(#exg)"/><rect x="18" y="20" width="60" height="46" rx="7" fill="#fff"/><rect x="18" y="20" width="60" height="11" rx="7" fill="#DCEBE2"/><circle cx="26" cy="25.5" r="2.2" fill="#0F3D33"/><circle cx="33" cy="25.5" r="2.2" fill="#0F3D33" opacity=".5"/>'
           '<path d="M48 36v17M41 47l7 7 7-7" fill="none" stroke="#0F3D33" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="52" y="62" width="38" height="22" rx="7" fill="#E8704F"/><text x="71" y="77.5" text-anchor="middle" font-family="IBM Plex Mono,Consolas,monospace" font-weight="700" font-size="14" fill="#fff">.exe</text></svg>')

def exe_band(p=None):
    """What you download: a Windows .exe installer, shown as a file in the browser's downloads tray with the four steps after it."""
    nm = (p or {}).get('setup') or 'Accounting-Software-Setup.exe'
    svg = exe_icon()
    steps = [('Download the installer', 'The link is in your email as soon as you have paid.'), ('Double-click the .exe file', 'It is in your Downloads folder.'), ('Follow the prompts', 'Choose Next, then type your licence key when it asks.'), ('Open it and start', 'From then on it works with no internet.')]
    li = ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in steps)
    return (f'<section class="blk exe" id="install"><div class="wrap"><div class="exe-g"><div><h2>What you download: one Windows installer</h2><p class="sub">A normal program file ending in <b>.exe</b>. You run it once on your Windows 10 or 11 computer, and the system is installed there.</p>'
            f'<div class="exe-tray" role="img" aria-label="The installer file in a browser download list"><div class="exe-ic">{svg}</div><div class="exe-nm"><b>{e(nm)}</b><span>Windows installer</span></div><span class="exe-ok">{ic("check")}Downloaded</span></div>'
            f'<p class="small muted exe-n">The first time you open it, Windows may say <b>Unknown publisher</b>. That is normal for a small software maker. Choose <b>More info</b>, then <b>Run anyway</b>.</p></div>'
            f'<ol class="exe-s">{li}</ol></div></div></section>\n')

def one_landing(erp):
    """The home page when the shop sells one system: a single, simple landing page for the All-in-One. Shown instead of the shelf when an admin picks 'one system' under Products."""
    types = [p for p in PR if p['status'] == 'available' and not p.get('addonOf') and p['id'] not in ('erp',)]
    chips = ''.join(f'<a class="one-chip" href="demo/{p["id"]}/"><span class="one-ci">{icon(p["icon"])}</span><span>{e(p["name"])}</span></a>' for p in types)
    return f"""
<section class="h2-top one-top"><div class="wrap one-g">
<div class="h2-t"><h1>One system for any business.</h1>
<p class="h2-l">Accounting for Windows that runs your sales, stock, payroll and financial statements. Choose your kind of business when you set it up, and it fits: shops, factories, hotels, schools, clinics, non-profits and more. Pay once, keep it, and it works with no internet.</p>
<p class="h2-c"><a class="h2-b1" href="checkout.html#erp">Buy for {pnow(erp)}</a><a class="h2-b2" href="demo/erp/">Try the live demo</a></p>
<p class="one-p">{was(erp)} {off(erp)} <span>Or use it online from {rent_now(erp)} a month.</span></p></div>
<figure class="one-art"><div class="one-bar"><i></i><i></i><i></i><span>Accounting Software</span></div><img src="real/c/erp.jpg" alt="A real screen from the All-in-One system" width="800" height="420" fetchpriority="high"></figure>
</div></section>
<section class="one-types"><div class="wrap"><h2>Built for your kind of business</h2>
<p class="one-s">Pick yours when you create your company. The menus, the reports and the chart of accounts change to match, and you can add companies of other kinds later. Open any of them as a live demo.</p>
<div class="one-chips">{chips}</div></div></section>
<section class="one-why"><div class="wrap"><ul class="one-3">
<li>{ic("offline")}<b>Yours, offline</b><span>Your books stay on your own computer. After you activate it once, it works with no internet at all.</span></li>
<li>{ic("chart")}<b>Everything in one place</b><span>Invoicing, purchases, stock, payroll, bank, assets and management accounts, with financial statements on IFRS or US GAAP.</span></li>
<li>{ic("tag")}<b>Pay once, or rent</b><span>Own it with one payment, or use it in your browser from {rent_now(erp)} a month with nothing to install.</span></li></ul></div></section>
<section class="h2-how"><div class="wrap"><h2>How buying works</h2>
<ol class="lines ici"><li>{ic("card")}<span>Pay by card</span><i></i><span>1 minute, on Paystack</span></li><li>{ic("key")}<span>The link and licence key reach your email</span><i></i><span>at once</span></li><li>{ic("pc")}<span>Open the email on your Windows PC and install</span><i></i><span>Windows 10 or 11</span></li><li>{ic("chart")}<span>Choose your kind of business and start</span><i></i><span>no internet needed</span></li></ol>
<form class="h2-m" id="qs-m2" novalidate><label for="qs-e2"><b>Buying from a phone?</b> We will email you the link, so you can open it on your computer.</label><div class="qs-r"><input id="qs-e2" name="email" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com" required><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="qs-hp"><button class="h2-b1" type="submit">Email me the link</button></div><p class="qs-s" id="qs-s2" role="status"></p></form></div></section>
<section class="h2-two"><div class="wrap"><a class="h2-card" href="applied.html"><b>Free PDF: Applied IFRS &amp; US GAAP</b><span>209 pages. One company, built entry by entry until the statements are complete. Download it free.</span></a>
<a class="h2-card" href="demo/erp/"><b>Try it before you buy</b><span>The live demo runs in your browser. Nothing to install, no sign-up.</span></a></div></section>
<div class="stickybuy"><span><b>Accounting software for Windows</b><br>Pay once, keep it.</span><a class="btn sm" href="checkout.html#erp">Buy now</a></div>"""

def index2():
    """Home page, second design: a shelf of boxed software and an order slip. Fewer parts, prices in sight, Windows said plainly."""
    items = [p for p in PR if p['status'] == 'available' and not p.get('addonOf') and p['id'] != 'erp']
    erp = next(p for p in PR if p['id'] == 'erp'); first = items[0]; n = len(items) + 1
    box = lambda p, big=False: bx_card(p, big)
    ebox = box(erp, True)
    slip = (f'<div class="slip exe-hero" aria-label="What you download and install"><div class="slip-h"><b>What you download</b><span>Windows 10 and 11</span></div>'
            f'<div class="eh-file"><div class="exe-ic">{exe_icon()}</div><div class="exe-nm"><b>{e(first.get("setup") or "Setup.exe")}</b><span>Windows installer</span></div></div>'
            f'<div class="eh-bar"><i></i></div><div class="eh-ok">{ic("check")}Downloaded</div>'
            f'<ol class="eh-s"><li>Double-click the .exe file</li><li>Follow the prompts</li><li>Type your licence key</li><li>Start. It works offline</li></ol>'
            f'<div class="slip-t"><span>Total, pay once</span><b>{pnow(first)}</b></div>'
            f'<p class="slip-n">Pay by card through Paystack. The link and your key reach your email at once.</p></div>')
    body_all = f"""
<section class="h2-top"><div class="wrap h2g">
<div class="h2-t"><h1>Accounting software you pay for once and keep.</h1>
<p class="h2-l">{n} complete systems for Windows, one for each kind of business. You get the installer and a licence key by email. After that it works with no internet, and your books stay on your own computer.</p>
<p class="h2-c"><a class="h2-b1" href="#shelf">Browse the systems</a><a class="h2-b2" href="find.html">Help me choose</a></p></div>
<div class="h2-shelf" id="shelf"><h2 class="h2-h">The shelf <small>{n} systems, from {money(min(p['price'] for p in items))} each</small></h2><div class="h2-grid">{ebox}{''.join(box(p) for p in items)}</div></div>
{slip}
</div></section>
{exe_band(first)}<section class="h2-how"><div class="wrap"><h2>How buying works</h2>
<ol class="lines ici"><li>{ic("pc")}<span>Pick a system and pay</span><i></i><span>1 minute, by card</span></li><li>{ic("key")}<span>The link and licence key reach your email</span><i></i><span>at once</span></li><li>{ic("offline")}<span>Open the email on your Windows PC and install</span><i></i><span>Windows 10 or 11</span></li><li>{ic("chart")}<span>Run it with no internet</span><i></i><span>for good</span></li></ol>
<form class="h2-m" id="qs-m" novalidate><label for="qs-e"><b>Buying from a phone?</b> We will email you the link, so you can open it on your computer.</label><div class="qs-r"><input id="qs-e" name="email" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com" required><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="qs-hp"><button class="h2-b1" type="submit">Email me the link</button></div><p class="qs-s" id="qs-s" role="status"></p></form></div></section>
<section class="h2-two"><div class="wrap"><a class="h2-card" href="applied.html"><b>Free PDF: Applied IFRS &amp; US GAAP</b><span>209 pages. One company, built entry by entry until the statements are complete. Download it free.</span></a>
<a class="h2-card" href="shop.html"><b>Try a system before you buy</b><span>Every system has a live demo that runs in your browser. Nothing to install.</span></a></div></section>
<div class="stickybuy"><span><b>Accounting software for Windows</b><br>From $15. Pay once, keep it.</span><a class="btn sm" href="shop.html">See the shop</a></div>"""
    script = """<script>(function(){var f=document.getElementById('qs-m');if(!f||!window.fetch)return;var C=window.STORE_CONFIG||{},s=document.getElementById('qs-s');f.addEventListener('submit',function(ev){ev.preventDefault();var d=new FormData(f);if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(String(d.get('email')||''))){s.textContent='Enter a valid email address.';return;}s.textContent='Sending...';fetch((C.api||'/api/')+'sendlink.php',{method:'POST',body:d}).then(function(r){return r.json().catch(function(){return {};});}).then(function(j){if(j&&j.ok){s.textContent='Sent. Check your email and open the link on your PC.';f.reset();if(window.track)track('click','emailme');}else s.textContent=(j&&j.error)||'It could not be sent. Please try again.';}).catch(function(){s.textContent='It could not be sent. Please try again.';});});})();</script>"""
    script = script + script.replace("'qs-m'", "'qs-m2'").replace("'qs-s'", "'qs-s2'")   # the one-system landing page has its own copy of the phone form
    body = '<div class="lay-all">' + body_all + '</div><div class="lay-one">' + one_landing(erp) + '</div>'
    return page(ST['name'] + ': accounting software for Windows, pay once and keep it', 'Complete accounting systems for Windows, one for each kind of business. Pay once, get the installer and licence key by email, and run it with no internet.', body, script=script, here='home2', lean=True)

def index():
    feat = [next(p for p in PR if p['id'] == k) for k in FEATURED]; low = min(p['price'] for p in PR)
    body = f"""
<section class="hero"><div class="wrap"><div class="hero-t">
<h1><span>Offline Accounting Software.</span> <span>Yours, forever.</span></h1>
<p class="lead">Accounting software you can own for good on Windows, with your books on your own computer, or use in your browser from {rent_now()} a month.</p>
<div class="acts"><a class="btn" href="shop.html">See all {len(PR)} systems</a><a class="btn ghost" href="features.html">See how it works</a></div>
<p class="notsure">Not sure which one fits? <a href="find.html">Find my system</a> by typing what your business does.</p>
{quick_shelf()}
<ul class="trust ici"><li>{ic("tag")}Own it from <span data-pr="low">{money(low)}</span>, or rent from {rent_now()} a month</li><li>{ic("user")}No account to create</li><li>{ic("download")}Instant download</li></ul>
<ul class="plat"><li>{I_OFF}<b>Offline</b><span>Runs with no internet at all</span></li><li>{I_PC}<b>Windows</b><span>Installs on Windows 10 and 11</span></li><li>{I_PHONE}<b>Mobile app</b><span>Android app for your team</span></li></ul></div>
{stage()}</div></section>

<section class="blk shelf"><div class="wrap"><div class="shelf-h"><div><h2>A complete system for your kind of business</h2><p class="sub">Each one has the menus, screens and reports your business really uses, in one program on one set of books.</p></div><a class="more" href="shop.html">See all {len(PR)} systems</a></div>
<div class="grid3" id="feat">{''.join(card(p) for p in feat)}{''.join(card(p).replace('<article class="pc', '<article hidden class="pc', 1) for p in PR if p['id'] not in FEATURED and p['status'] == 'available')}</div></div></section>
<div class="stickybuy"><span><b>Offline accounting systems</b><br>From $15. Windows PC software.</span><a class="btn sm" href="shop.html">See the shop</a></div>"""
    # the three shown are the ones ticked in the admin area; the build's own three show until the answer arrives, and if it never does
    script = '<script src="reports.js"></script>' + """<script>(function(){var f=document.getElementById('qs-m');if(!f||!window.fetch)return;var C=window.STORE_CONFIG||{},s=document.getElementById('qs-s');f.addEventListener('submit',function(ev){ev.preventDefault();var d=new FormData(f);if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(String(d.get('email')||''))){s.textContent='Enter a valid email address.';return;}s.textContent='Sending...';fetch((C.api||'/api/')+'sendlink.php',{method:'POST',body:d}).then(function(r){return r.json().catch(function(){return {};});}).then(function(j){if(j&&j.ok){s.textContent='Sent. Check your email and open the link on your PC.';f.reset();if(window.track)track('click','emailme');}else s.textContent=(j&&j.error)||'It could not be sent. Please try again.';}).catch(function(){s.textContent='It could not be sent. Please try again.';});});})();</script>""" + """<script>(function(){var C=window.STORE_CONFIG||{};if(!C.paystackKey||!window.fetch)return;fetch((C.api||'/api/')+'featured.php').then(function(r){return r.ok?r.json():null;}).then(function(j){if(!j||!j.featured||j.featured.length!==3)return;var g=document.getElementById('feat'),m={};g.querySelectorAll('.pc').forEach(function(c){m[c.dataset.id]=c;});if(!j.featured.every(function(id){return m[id];}))return;Object.keys(m).forEach(function(id){m[id].hidden=true;});j.featured.forEach(function(id){m[id].hidden=false;g.appendChild(m[id]);});}).catch(function(){});})();</script>"""
    return page(ST['name'] + ': offline accounting software to own or rent', 'Accounting Software is an online store for complete offline accounting systems, one for each kind of business, to own with a single payment or rent by the month. The home page has a dark green hero with sample reports (dashboard, profit and loss, balance sheet, payslip) as fanned pages you can switch between, and three featured product cards with covers, prices and buy buttons.', body, script=script)

SHOP_JS = """<script>(function(){var g=document.getElementById('sh-grid');if(!g)return;var q=document.getElementById('sh-q'),o=document.getElementById('sh-o'),c=document.getElementById('sh-c'),n=document.getElementById('sh-none'),it=[].slice.call(g.children);
function run(){var t=q.value.trim().toLowerCase(),v=0,k=o.value;it.forEach(function(x){var ok=!t||x.dataset.s.indexOf(t)>-1;x.hidden=!ok;if(ok)v++;});
it.slice().sort(function(x,y){if(k==='lo')return x.dataset.p-y.dataset.p;if(k==='hi')return y.dataset.p-x.dataset.p;if(k==='az')return x.dataset.n.localeCompare(y.dataset.n);return x.dataset.o-y.dataset.o;}).forEach(function(x){g.appendChild(x);});
c.textContent=v+(v===1?' system':' systems');n.hidden=v>0;}
q.addEventListener('input',run);o.addEventListener('change',run);q.form.addEventListener('submit',function(ev){ev.preventDefault();});run();})();</script>"""

def shop():
    """Shop page, same design as the home page: a ruled-paper header, a search and sort bar, every system as a boxed software card with its own and rent price."""
    import finder
    erp = next(p for p in PR if p['id'] == 'erp'); sysl = [p for p in PR if p['id'] != 'erp']; allp = [erp] + sysl
    def item(p, i):
        kw = ' '.join(t['name'] for t in finder.TYPES if t['system'] == p['id']) + ' ' + ' '.join(tg for t in finder.TYPES if t['system'] == p['id'] for tg in t['tags'])
        s = (p['name'] + ' ' + (p['audience'] or '') + ' ' + kw).lower()
        return f'<div class="sh-i" data-o="{i}" data-p="{p["price"]}" data-n="{e(p["name"])}" data-s="{e(s)}">{bx_card(p, p["id"] == "erp", rent=True)}</div>'
    n = len(allp); low = min(p['price'] for p in allp)
    body = f"""
<section class="h2-top sh-top"><div class="wrap"><div class="h2-t"><p class="crumb"><a href="index.html">Home</a> / Shop</p><h1>The shop</h1>
<p class="h2-l">{n} complete accounting systems for Windows, one for each kind of business. Own one with a single payment and get the Windows installer and a licence key by email, or use it in your browser for {rent_now()} a month with nothing to install. Every system has a live demo to try first.</p>
<ul class="sh-perks"><li>{ic("pc")}Windows 10 and 11</li><li>{ic("offline")}Works with no internet</li><li>{ic("mail")}Link and key by email</li><li>{ic("card")}Pay by card on Paystack</li></ul></div></div></section>
<section class="sh-main"><div class="wrap">
<form class="sh-bar" role="search" aria-label="Find a system"><label class="sh-q"><span>Search</span><input id="sh-q" type="search" autocomplete="off" placeholder="Try bakery, clinic or builder" maxlength="60"></label>
<label class="sh-o"><span>Sort by</span><select id="sh-o"><option value="feat">Best value first</option><option value="lo">Price, low to high</option><option value="hi">Price, high to low</option><option value="az">Name, A to Z</option></select></label>
<p class="sh-c" id="sh-c" role="status" aria-live="polite">{n} systems</p></form>
<div class="h2-grid sh-grid" id="sh-grid">{''.join(item(p, i) for i, p in enumerate(allp))}</div>
<p class="sh-none" id="sh-none" hidden>No system matches that. Try another word, or <a href="find.html">let us help you choose</a>.</p>
<p class="sh-help">Not sure which one fits? <a href="find.html">Help me choose</a> by typing what your business does. Prices start at {money(low)}.</p>
</div></section>
<section class="h2-how"><div class="wrap"><h2>Included with every system</h2>
<ol class="lines ici"><li>{ic("pc")}<span>Windows installer</span><i></i><span>Windows 10 and 11</span></li><li>{ic("key")}<span>Licence key in your name</span><i></i><span>one organisation, up to 3 computers</span></li><li>{ic("offline")}<span>Works with no internet</span><i></i><span>after you activate it once</span></li><li>{ic("chart")}<span>Payroll, financial statements and management accounts</span><i></i><span>IFRS or US GAAP</span></li><li>{ic("play")}<span>Live demo before you buy</span><i></i><span>runs in your browser</span></li><li>{ic("repeat")}<span>Own it, or use it online</span><i></i><span>pay once, or {rent_now()} a month in your browser</span></li></ol>
<form class="h2-m" id="qs-m" novalidate><label for="qs-e"><b>Buying from a phone?</b> We will email you the link, so you can open it on your computer.</label><div class="qs-r"><input id="qs-e" name="email" type="email" inputmode="email" autocomplete="email" placeholder="your@email.com" required><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="qs-hp"><button class="h2-b1" type="submit">Email me the link</button></div><p class="qs-s" id="qs-s" role="status"></p></form></div></section>"""
    return page('Shop | ' + ST['name'], 'The shop page of Accounting Software: a complete accounting system for each kind of business (trading and retail, manufacturing, contractors, services, healthcare and clinics, trust accounting and law firms, hotels and guest houses, schools and nurseries, accounting practices) and the All-in-One ERP, each to own with one payment or rent by the month.', body, script=SHOP_JS + SENDLINK_JS, here='shop', lean=True)

def find():
    """Find my system: a search over business-type tags, two questions, and the whole list of kinds of business written out (so it can be read without the script)."""
    import finder
    FD = finder.data(); sysd = {p['id']: dict(name=p['name'], href='product/' + p['id'] + '.html', audience=p['audience']) for p in PR}
    FD['sys'] = sysd; FD['email'] = ST['email']; FD['typeDiscount'] = catalog.TYPE_DISCOUNT
    pool = ''.join(card(p).replace('<article class="pc', '<article hidden class="pc', 1) for p in PR)
    chips = ''.join(f'<button type="button" data-q="{e(q)}">{e(q)}</button>' for q in ['Shop', 'Restaurant', 'Builder', 'Bakery', 'Clinic', 'Law firm', 'Charity', 'Salon', 'Farm', 'Accountant', 'Consultant', 'School'])
    MAIN = [('trading', 'We buy and sell goods', 'Shops, wholesalers, importers, online sellers'), ('production', 'We make things', 'Factories, workshops, bakeries, food producers'),
            ('projects', 'We do jobs and projects', 'Builders, installers, engineers, mining contractors'), ('services', 'We sell time and expertise', 'Consultants, agencies, firms, schools'),
            ('clinic', 'We treat patients or clients', 'Doctors, dentists, therapists, pharmacies'), ('school', 'We teach and charge fees', 'Schools, colleges, nurseries, crèches, tutoring and training centres'), ('hotel', 'We let rooms to guests', 'Hotels, guest houses, lodges, B&Bs, self-catering'), ('trust', 'We hold money for clients', 'Law firms, conveyancers, estate agents, escrow agents'), ('npo', 'We serve members or raise funds', 'Charities, churches, clubs, associations'),
            ('practices', 'We keep other people\'s books', 'Accountants, bookkeepers, auditors'), ('group', 'We own several companies', 'Holding companies and groups')]
    opt = lambda kind, name, v, b, sm: f'<label class="fm-opt"><input type="{kind}" name="{name}" value="{v}"><span><b>{e(b)}</b><small>{e(sm)}</small></span></label>'
    mains = ''.join(opt('radio', 'fm-main', v, b, sm) for v, b, sm in MAIN)
    extras = ''.join(opt('checkbox', 'fm-extra', v, b, sm) for v, b, sm in MAIN)
    fitcls = {'full': 'full', 'good': 'good', 'partial': 'partial'}
    directory = ''
    for gid, gname, gblurb in finder.GROUPS:
        rows = ''.join(f'<li><a href="product/{t["system"]}.html" data-t="{i}"><b>{e(t["name"])}</b><span>{e(sysd[t["system"]]["name"])}</span></a><em class="fm-fit fm-{fitcls[t["fit"]]}">{e(finder.TAGLINE_FIT[t["fit"]])}</em></li>' for i, t in enumerate(finder.TYPES) if t['group'] == gid)
        directory += f'<div class="fm-grp"><h3>{e(gname)}</h3><p>{e(gblurb)}</p><ul>{rows}</ul></div>'
    body = f"""
<section class="fhero fm-hero"><div class="wrap"><p class="crumb"><a href="index.html">Home</a> / Find my system</p><h1>Find the right system for your business</h1>
<p class="lead">Type what your business does, in your own words. We show the system that fits, and say plainly where it does not do everything.</p>
<form id="fm-form" class="fm-form" role="search"><label for="fm-q" class="fm-vh">What does your business do?</label><input id="fm-q" type="search" autocomplete="off" placeholder="For example: bakery, builder, clinic, charity" maxlength="80"><button class="btn" type="submit">Find my system</button></form>
<div class="fm-chips" role="group" aria-label="Examples">{chips}</div><p id="fm-status" class="fm-vh" role="status" aria-live="polite"></p></div></section>
<section class="blk fm-res"><div class="wrap"><div id="fm-out" class="fm-out" hidden></div><div id="fm-pool" hidden>{pool}</div>
<noscript><p class="sub">The search needs JavaScript. The list further down shows every kind of business we have listed and the system we suggest for it.</p></noscript></div></section>
<section class="blk tinted" id="fm-pick-s"><div class="wrap"><h2>Not sure? Answer two questions</h2><p class="sub">Pick what your business mainly does. If it does more than one kind of work, say so, and we will work out the best way to buy.</p>
<form id="fm-pick" class="fm-pick" onsubmit="return false"><fieldset><legend>What does your business mainly do?</legend><div class="fm-opts">{mains}</div></fieldset>
<fieldset id="fm-step2" hidden><legend>Does it also do any of these?</legend><div class="fm-opts" id="fm-extras">{extras}</div><p class="small">Leave them all empty if it does one kind of work.</p></fieldset></form>
<div id="fm-pick-out" class="fm-out" hidden></div></div></section>
<section class="blk"><div class="wrap"><h2>Every kind of business we have listed</h2><p class="sub">{len(finder.TYPES)} kinds of business, with the system we suggest for each. <b>Built for this</b> means the system was made for it. <b>Fits well</b> means everything is there, apart from records that are particular to the trade. <b>Covers your accounts</b> means the accounts are fully covered but one workflow of the trade, which the note names, is not built in. If yours is not here, <a href="mailto:{e(ST['email'])}?subject=Which%20system%20for%20my%20business">tell us what you do</a>.</p>
<div class="fm-dir">{directory}</div></div></section>
<section class="blk fm-more"><div class="wrap"><h2>Still not sure?</h2><p class="sub">Open the live demo of any system before you buy, or write to us and describe your business.</p><p class="acts" style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn" href="shop.html">See all {len(PR)} systems</a><a class="btn ghost" href="mailto:{e(ST['email'])}?subject=Which%20system%20for%20my%20business">Email us</a></p></div></section>
<script>window.FINDER={json.dumps(FD, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')};</script>"""
    return page('Find my system | ' + ST['name'], 'Type your kind of business, or answer two questions, and see which Accounting Software system fits.', body, script='<script src="finder.js"></script>', here='find')

def web_online():
    """The way in: a split screen. Left: what it is in three ticks. Right: sign in, or (New here?) the systems and monthly prices."""
    items = [next(x for x in PR if x['id'] == 'erp')] + [x for x in PR if x['status'] == 'available' and not x.get('addonOf') and x['id'] != 'erp']
    erp = next(x for x in PR if x['id'] == 'erp'); base = _rk(None)[1]['price']; sym = ST['symbol']
    rows = ''.join(f'<a class="sg-p" href="web/#rent={x["id"]}"><span><b>{e(x["name"])}</b><small>{e(x["tagline"])}</small></span><span class="sg-pr"><s>{rent_was(x)}</s> {rent_now(x)}<small> a month</small></span></a>' for x in items)
    APK = ST['url'] + '/downloads/Accounting-Software.apk'
    body = f"""<main class="sg"><aside class="sg-l"><a class="sg-logo" href="index.html">{LOGO}<b>{e(ST['name'])}</b></a>
<h1>Your books, in your browser.</h1><p class="sg-lead">Complete accounting systems with IFRS or US GAAP. Nothing to install. Open it on any computer or phone.</p>
<ul class="sg-t ici"><li>{ic("check")}Each company kept completely separate</li><li>{ic("check")}Daily backups, and your data stays yours</li><li>{ic("check")}Install it like an app, or get the Android app</li></ul>
<p class="sg-s"><a href="{APK}" download>Get the Android app</a><a href="about-web.html">About the web version</a><a href="shop.html">Prefer it offline on Windows?</a></p></aside>
<section class="sg-r"><div class="sg-box" id="sg-in"><h2>Welcome back</h2><p class="sg-sub">Sign in to your Accounting Software account.</p>
<form id="f-in" novalidate><label for="e">Email</label><input type="email" id="e" autocomplete="username" required><label for="p">Password</label><input type="password" id="p" autocomplete="current-password" required>
<button class="sg-fp" type="button" id="b-f">Forgot your password?</button><div id="m" aria-live="polite"></div><button class="btn sg-go" type="submit">Sign in</button></form>
<p class="sg-n"><b>New here?</b> <a href="#plans" id="go-pr">See the systems and prices</a> and rent one from {rent_now()} a month.</p></div>
<div class="sg-box" id="sg-pr" hidden><h2>Rent by the month</h2><p class="sg-sub">One simple price for each company. Cancel any time.</p>
<div class="sg-price"><s>{rent_was()}</s><b>{rent_now()}</b><span>a month for each company</span></div>
<ul class="sg-t2 ici"><li>{ic("check")}<span>You choose the kind of business when you add the company, and the right system opens for it</span></li><li>{ic("check")}<span>IFRS or US GAAP, daily backups, nothing to install</span></li><li>{ic("check")}<span>The All-in-One ERP, with every part in one ledger, is {rent_now(erp)} a month</span></li></ul>
<p class="sg-lad"><b>More than one company?</b> The second is {sym}{base * .8:.2f}, the third {sym}{base * .75:.2f}, and it comes down to {sym}{base * .5:.2f} for each.</p>
<a class="btn sg-go" href="web/#rent">Create my account</a><p class="sg-n">Have an account already? <a href="#" id="go-in">Sign in</a></p></div></section></main>
<script>(function(){{var $=function(i){{return document.getElementById(i)}},A='/web/api/web.php';
function show(w){{$('sg-in').hidden=w==='pr';$('sg-pr').hidden=w!=='pr';try{{history.replaceState(null,'',w==='pr'?'#plans':location.pathname)}}catch(e){{}}}}
if(location.hash==='#plans')show('pr');$('go-pr').onclick=function(ev){{ev.preventDefault();show('pr')}};$('go-in').onclick=function(ev){{ev.preventDefault();show('in')}};
function msg(t,err){{$('m').innerHTML=t?'<div class="msg'+(err?' err':'')+'" role="'+(err?'alert':'status')+'">'+t.replace(/[<>&]/g,'')+'</div>':''}}
function call(a,b){{return fetch(A+'?a='+a,{{method:'POST',headers:{{'Content-Type':'application/json','Accept':'application/json'}},credentials:'same-origin',body:JSON.stringify(b)}}).then(function(r){{return r.json()}}).catch(function(){{return{{error:'No connection. Check your internet and try again.'}}}})}}
$('f-in').onsubmit=function(ev){{ev.preventDefault();var b=ev.target.querySelector('.sg-go');b.disabled=true;b.textContent='Signing in…';call('login',{{email:$('e').value,password:$('p').value}}).then(function(j){{if(j.ok){{location.href='/web/';return}}b.disabled=false;b.textContent='Sign in';msg(j.error||'Could not sign in.',true)}})}};
$('b-f').onclick=function(){{var em=$('e').value.trim();if(!em){{msg('Type your email address first, then press this button.',true);$('e').focus();return}}call('forgot',{{email:em}}).then(function(j){{msg(j.message||j.error,!j.message)}})}};}})();</script>
"""
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(SEO['online.html'][0])}</title><meta name="description" content="{e(SEO['online.html'][1])}">
{THEME_INIT}{FONTS}<link rel="stylesheet" href="style.css"><script src="track.js" defer></script></head><body class="sgb">{body}</body></html>"""

def web_about():
    base = _rk(None)[1]['price']; sym = ST['symbol']; low = min(p['price'] for p in PR)
    pcts = [100, 80, 75, 70, 65, 60, 55, 50]
    ladder = ''.join(f'<tr><td>{"First company" if i == 0 else ("Company " + str(i + 1))}</td><td>{x}%</td><td>{sym}{base * x / 100:.2f} a month</td></tr>' for i, x in enumerate(pcts[:7])) + f'<tr><td>Company 8 and after</td><td>50%</td><td>{sym}{base / 2:.2f} a month</td></tr>'
    def row(a, b, c, cls=''): return f'<div class="wb-r {cls}"><span>{a}</span><span>{b}</span><span>{c}</span></div>'
    APK = ST['url'] + '/downloads/Accounting-Software.apk'
    mock = '<div class="ph" role="img" aria-label="The Accounting Software app on a phone, showing the dashboard"><div class="ph-in"><img src="app-home.jpg" alt="" width="390" height="760" loading="eager"></div></div>'
    dl = (f'<div class="app-dl"><a class="btn dl" href="{APK}" download>{ic("download")}<span><b>Download the Android app</b><small>Free, 3 MB. Works with your web account</small></span></a>'
          f'<p class="app-i">On an iPhone? Open <b>accsoft.store/web</b> in Safari, tap Share, then <b>Add to Home Screen</b>.</p></div>')
    body = f"""
<section class="fhero wbh"><div class="wrap wbh-g"><div><h1>Your books, in your browser.</h1>
<p class="lead">The same complete accounting systems as the Windows program, with nothing to install. Open it in any browser, or carry it in your pocket with the Android app. Your company is saved, backed up and yours.</p>
{dl}
<div class="hero-cta"><a class="btn" href="{WEBURL}/">Sign in or create an account</a> <a class="btn ghost" href="shop.html">See the systems and prices</a></div>
<ul class="trust ici"><li>{ic("lock")}Encrypted connection, private to you</li><li>{ic("download")}Daily backups, download any time</li><li>{ic("tag")}From {rent_now()} a month</li></ul></div>
{mock}</div></section>

<section class="blk"><div class="wrap"><h2>Why people choose the web version</h2><p class="sub">The accounting is exactly the same. What changes is how you reach it.</p>
<div class="tri wbf"><div>{ic("user")}<h3>Any device, any place</h3><p>Sign in from the office, from home or from a phone. Your books are waiting, with nothing to install and no updates to run.</p></div><div>{ic("check")}<h3>Always the latest</h3><p>New features and fixes reach you the moment they are released. Nothing to download and no file to carry around.</p></div><div>{ic("tag")}<h3>Pay as you go</h3><p>Rent by the month instead of paying once, and cancel any time. Each extra company costs less than the one before.</p></div></div>
<p class="sub" style="margin:26px 0 0">Prefer to see it first? Every system on the <a href="shop.html">shop page</a> has a live demo, with no sign-up.</p></div></section>

<section class="blk tinted" id="app"><div class="wrap"><div class="appsec"><div><h2>The phone app that goes with it</h2><p class="sub">Your web account, one tap away on your Android phone. Same companies, same books, nothing to set up twice.</p>
<ul class="chk"><li>{ic("check")}Sign in once and it opens straight to your companies every time</li><li>{ic("check")}Check your statements and balances anywhere</li><li>{ic("check")}Free to download, and it uses the account you already have</li></ul>
<h3>How to put it on your phone</h3>
<ol class="apps"><li><b>Tap Download the Android app</b><span>It saves to your phone as Accounting-Software.apk.</span></li><li><b>Open the file</b><span>Tap it in your notifications or in Downloads. If your phone asks, allow installs from this source, then tap Install.</span></li><li><b>Open the app and tap Open the web version</b><span>Sign in with your email and password, or create your account.</span></li></ol>
<p class="small muted">The app is not on Google Play yet, so Android asks you once to allow the install. On an iPhone, use Add to Home Screen as shown above and you get the same thing.</p></div>
<div class="appsec-a"><a class="btn dl" href="{APK}" download>{ic("download")}<span><b>Download the Android app</b><small>Free, 3 MB</small></span></a><p class="small muted">Android 6 and newer.</p></div></div></div></section>

<section class="blk"><div class="wrap"><h2>New here, or coming back?</h2><p class="sub">There is one front door, and it works the same for everyone. Which button you press depends on whether you have an account yet.</p>
<div class="plans" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><div class="plan"><h3>I already have an account</h3><p><b>Sign in and carry on.</b> Use your email address and password to open the companies you already have, or add another one. A new company is a new monthly rental, and each extra one costs less. Forgotten your password? One button on the sign-in page emails you a link.</p><a class="btn" href="{WEBURL}/">Sign in</a></div>
<div class="plan main"><h3>I am new here</h3><div class="price"><small>from </small>{rent_now()}<small> a month</small></div><p><b>Create an account, then add your first company.</b> You only type your email address. We email you a link to choose a password. Then pick the system that suits your business, pay the first month with Paystack, and start the same day. You do not need an account just to look around: every system has a live demo.</p><a class="btn" href="{WEBURL}/">Create an account</a></div></div></div></section>

<section class="blk tinted"><div class="wrap"><h2>How to start</h2><p class="sub">Four steps, about ten minutes.</p>
<ol class="steps"><li><b>Create your account</b><span>Type your email address and we email you a link to choose your password. That is all the sign-up there is.</span></li><li><b>Add a company</b><span>Choose the system, pay the first month with Paystack, and the monthly rental starts. You can cancel any time.</span></li><li><b>Set up the company</b><span>Give it a name, choose the kind of business, then IFRS or US GAAP. Those two choices stay fixed.</span></li><li><b>Start working</b><span>Everything is saved to your account as you go. Come back from any device and carry on.</span></li></ol></div></section>
<section class="blk"><div class="wrap"><h2>More than one company</h2><p class="sub">Add as many companies as you need, even of different kinds of business. Each is its own rental, with its own books, and each extra one costs less.</p>
<div class="plans" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><div><table class="ladder"><thead><tr><th>Company</th><th>Price</th><th>You pay</th></tr></thead><tbody>{ladder}</tbody></table><p class="small muted">Shown for a single system. The price is fixed for each company when you add it.</p></div>
<div><h3>Part of a group?</h3><p>When you add a company you are asked whether it belongs to a group. Tell us the group's name and the group accounts switch on: the companies in the group can be pulled together into consolidated statements, with goodwill, non-controlling interests and intra-group eliminations.</p></div></div></div></section>
<section class="blk dark"><div class="wrap"><h2>Safe, private and yours</h2><p class="sub">Accounting data is sensitive, and the web version is built to treat it that way.</p>
<div class="tri sec"><div>{ic("lock")}<h3>Encrypted in transit</h3><p>Everything between your browser and the system travels over a secure, encrypted connection.</p></div><div>{ic("user")}<h3>Your login is protected</h3><p>Passwords are stored scrambled, never in plain text. Repeated wrong attempts are slowed down, and a session ends when you sign out.</p></div><div>{ic("check")}<h3>Only you see your company</h3><p>Each company belongs to your account. Nobody else can open it, and changes are checked so two screens never overwrite each other.</p></div><div>{ic("download")}<h3>Backed up every day</h3><p>A fresh copy is kept each day for 30 days, and we can put one back if you ever need it.</p></div><div>{ic("tag")}<h3>Never locked in</h3><p>Download your company whenever you like. The file also opens in the Windows program.</p></div><div>{ic("lock")}<h3>If you stop paying</h3><p>Your company stays there as view only, and you can still download all of it.</p></div></div></div></section>

<section class="blk"><div class="wrap"><div class="offl"><div><h2>Prefer everything on your own computer?</h2><p>Every system is also available as a Windows program that works completely offline. Your books never leave your machine, there is no internet needed to work, and you pay once and own it for good, from <span data-pr="low">{money(low)}</span>.</p><p class="small muted">Use both if you like: a company from the web version can be downloaded and opened in the Windows program.</p></div><div class="offl-a"><a class="btn" href="shop.html">See the Windows programs</a><a class="btn ghost" href="find.html">Help me choose</a></div></div></div></section>

<section class="blk" id="faq"><div class="wrap faq"><div><h2>Questions</h2><p class="sub" style="margin-bottom:20px">More questions? Write to {e(ST['email'])}.</p><a class="btn" href="{WEBURL}/">Sign in</a></div><div>
<details><summary>I forgot my password</summary><p>On the sign-in page, type your email address and choose Set or reset my password. We email you a link.</p></details>
<details><summary>Which email address do I use?</summary><p>Your own. It is your login, and it is also the address the rental receipts and renewal reminders go to.</p></details>
<details><summary>Can I use the Windows program too?</summary><p>The Windows program is a separate one-off purchase. A web company can be downloaded and opened in it.</p></details>
<details><summary>Does it work on a phone?</summary><p>Yes, in any modern browser, and it can be installed on a phone or computer like an app. A larger screen is easier for accounting work.</p></details>
<details><summary>How do I cancel?</summary><p>In the <a href="portal.html">portal</a>. The rental runs to the end of the month you have paid for, plus 7 days.</p></details>
</div></div></section>"""
    return page('The web version: accounting software in your browser', 'Rent any accounting system and use it in your browser, with IFRS or US GAAP, daily backups and group accounts. Sign in from any device.', body, here='online')


def features():
    erp = next(p for p in PR if p['id'] == 'erp'); low = min(p['price'] for p in PR); save = CAT['toolsList'] - erp['price']
    shot = ('<div class="win"><div class="win-bar"><span class="win-n">' + icon('doc') + 'Document designer</span></div><div class="win-v" style="aspect-ratio:auto"><img src="shots/invoicing_design.jpg" alt="The document designer: blocks and columns to drag, beside a live preview of an invoice" loading="lazy" width="1440" height="1000"></div></div>') if HAS_DESIGNER else ''
    net = '<svg class="net-d" viewBox="0 0 220 110" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M110 46V30M110 64v14M92 55H46M128 55h46" stroke-dasharray="3 5"/><rect x="92" y="46" width="36" height="18" rx="4" fill="var(--card)"/><path d="M99 55h.01M105 55h14"/><rect x="96" y="10" width="28" height="18" rx="3" fill="var(--card)"/><rect x="16" y="46" width="28" height="18" rx="3" fill="var(--card)"/><rect x="176" y="46" width="28" height="18" rx="3" fill="var(--card)"/><rect x="101" y="80" width="18" height="26" rx="4" fill="var(--card)"/></svg>'
    cmp_rows = [('Where your books are kept', 'On the provider\'s servers', 'If you own it, in a file on your own computer or server'), ('What you pay', 'Every month, often per user', 'Once to own it, or ' + rent_now() + ' a month to use it in your browser, for the whole business'),
                ('If you stop paying', 'You lose access to your own records', 'If you own it, nothing changes. If you rent the web version, your company stays there as view only and you can download it'), ('With no internet', 'You cannot work', 'You carry on as normal'),
                ('To open it', 'An account and a sign-in with the provider', 'No account with us at all'), ('To leave', 'An export, if the provider offers one', 'Your file, plus Excel, PDF and journal exports')]
    body = f"""
<section class="fhero"><div class="wrap"><h1>Your books, on your own computer.</h1>
<p class="lead">Every system in the store works the same way: it runs offline on your own computer, you own it with one payment or rent it by the month, and your records never leave your hands.</p>
<nav class="jump" aria-label="On this page"><a href="#ways">Where it runs</a><a href="#own">Your data</a><a href="#yours">Any country</a><a href="#price">Pricing</a><a href="#how">How buying works</a><a href="#faq">Questions</a></nav></div></section>

<section class="blk" id="ways"><div class="wrap"><h2>One purchase, three ways to run it</h2><p class="sub">The same tool, wherever your team works. You choose, and you can change your mind.</p>
<div class="run"><article><div class="run-v"><span class="run-i">{I_PC}</span><span class="run-c off">{I_OFF}No internet. Still working.</span></div><h3>On one computer, offline</h3><p>Install it on Windows 10 or 11 and work with no internet at all. Your company file sits in a folder you choose.</p></article>
<article><div class="run-v">{net}<span class="run-c">OFFICE-PC:8780</span></div><h3>On your office network</h3><p>Switch on the built-in server on one computer that stays on. A step-by-step guide in the program walks you through it, and tests the connection from each other computer. Reaching it from outside the office is possible, but needs your own arrangement, such as a VPN or your IT provider.</p></article>
<article><div class="run-v"><span class="run-i">{I_PHONE}</span><span class="run-c">Android app</span></div><h3>On the phone</h3><p>The Android app connects to your own server, so the team can capture and look things up on the move. It talks to your server only.</p></article></div></div></section>

<section class="blk dark" id="own"><div class="wrap"><h2>Your records stay yours</h2><p class="sub">Most accounting software keeps your books on somebody else's server and stops working when you stop paying. These systems keep your books on your own computer, whether you own or rent.</p>
<div class="cmp" role="table" aria-label="Online subscription software compared with Accounting Software"><div class="cmp-h" role="row"><span role="columnheader"></span><span role="columnheader">Online subscription software</span><span role="columnheader">{e(ST['name'])}</span></div>
{''.join(f'<div class="cmp-r" role="row"><span role="rowheader">{e(a)}</span><span role="cell" data-l="Online subscription software">{e(b)}</span><span role="cell" data-l="{e(ST["name"])}">{e(c).replace('&lt;span data-pr=&quot;rent:now&quot;&gt;', '<span data-pr="rent:now">').replace('&lt;/span&gt;', '</span>')}</span></div>' for a, b, c in cmp_rows)}</div>
<ul class="own4"><li><b>One file, every system</b>Every system opens the same company file, so moving up to another later needs no retyping.</li><li><b>Backups are a file copy</b>Copy the company file to a USB drive or your own cloud folder.</li><li><b>We never see your books</b>{e(ST['name'])} knows who bought which tool. Nothing you record is sent to us.</li></ul></div></section>

<section class="blk" id="yours"><div class="wrap"><h2>Made to fit where you are</h2><p class="sub">Nothing in the tools assumes a country. You shape the wording, the tax and the paperwork.</p>
<div class="bento"><article class="b-wide"><h3>Drag-and-drop document designer</h3><p>Move the blocks and columns of your invoices, quotes and statements, rename the titles and add your own text. The preview changes as you drag.</p>{shot}</article>
<article><span class="b-i">{icon('pct')}</span><h3>Your tax, by its own name</h3><p>Call it what your country calls it, with as many rates as you need.</p><div class="tags"><span>VAT</span><span>GST</span><span>Sales tax</span><span>IVA</span><span>TVA</span></div></article>
<article><span class="b-i">{icon('cash')}</span><h3>Your currency</h3><p>Set the currency and how amounts are written. Nothing is fixed to one country's money.</p></article>
<article><span class="b-i">{icon('chart')}</span><h3>Report builder</h3><p>Drag in your own columns and grouping, then save the report for next time.</p></article>
<article><span class="b-i">{icon('doc')}</span><h3>Your own fields</h3><p>Add the fields your business needs to records and documents.</p></article>
<article><span class="b-i">{icon('archive')}</span><h3>Your numbering and look</h3><p>Your own document numbers, logo, colour and terms.</p><div class="sw"><i style="background:#1B4DB1"></i><i style="background:#0E7C66"></i><i style="background:#B3541E"></i><i style="background:#8E2F5C"></i><i style="background:#37474F"></i></div></article></div></div></section>

<section class="blk tinted" id="price"><div class="wrap"><h2>Own it, or rent it</h2><p class="sub">Own a system with one payment, or rent any system for {rent_now()} a month. There are no per-user fees either way.</p>
<div class="plans"><div class="plan"><h3>Own a system for your business</h3><div class="price">From <span data-pr="low">{money(min(p['price'] for p in PR))}</span></div><p>Trading and retail, manufacturing, contractors and projects, services, or an accounting practice: the screens, reports and tools that kind of business uses, in one program.</p><a class="btn ghost" href="shop.html">See the systems</a></div>
<div class="plan main"><h3>{e(erp['name'])}</h3><div class="price">{pnow(erp)} {was(erp)}</div><p>Every page of every system in one program, for a business that does it all.</p><a class="btn" href="product/erp.html">See the All-in-One</a></div>
<div class="plan"><h3>Use any system in your browser</h3><div class="price"><small>from </small><s>{rent_was()}</s> {rent_now()}<small> a month</small></div><p>The web version of any one system, with the same features and nothing to install. One company per rental. Cancel any time. If you stop, your company stays as view only and you can download it.</p><a class="btn ghost" href="shop.html">Choose a system</a> <a class="btn ghost" href="{WEBURL}/">Sign in to the web version</a></div></div></div></section>

<section class="blk" id="how"><div class="wrap"><h2>How buying works</h2><p class="sub">Four steps, a few minutes.</p>
<ol class="steps"><li><b>Try the live demo</b><span>Systems open in your browser with a sample company, before you pay anything.</span></li><li><b>Own it or rent it, with Paystack</b><span>Pay once to own, or start a monthly rental. Tell us the name the licence is for.</span></li><li><b>Download the installer</b><span>Your download link and licence key arrive by email and on the confirmation page.</span></li><li><b>Activate it</b><span>Enter the key once. If you own it, it is yours for good. A rental renews itself while you keep paying.</span></li></ol></div></section>

<section class="blk tinted" id="faq"><div class="wrap faq"><div><h2>Questions</h2><p class="sub" style="margin-bottom:20px">Not answered here? Write to {e(ST['email'])}.</p><a class="btn ghost" href="portal.html">Open the portal</a></div><div>
<details><summary>Should I own it or rent it?</summary><p>Owning is one payment, and the version you download is yours to keep using for good. Renting is for the web version only: {rent_now()} a month (usually {rent_was()}), or {rent_now(ERPR)} for the All-in-One, and you work in your browser on our server. Owning is for the Windows program, which keeps your books on your own computer. Own it if you want to work offline or use it for more than about a year, and rent if you prefer a browser, want to start small or need it for a short time.</p></details>
<details><summary>What happens if I stop renting?</summary><p>Cancel any time in the portal. The rental keeps working to the end of the month you have paid for, plus 7 days. After that your company opens view only: you can still look at it and download all of it, but you cannot add or change anything until you rent again.</p></details>
<details><summary>Does it need the internet?</summary><p>The Windows program needs the internet only to download it and to enter your licence key once. After that it runs with no connection. The web version, which is what a rental gives you, needs an internet connection whenever you use it.</p></details>
<details><summary>Who is the licence for?</summary><p>The licence is in the buyer's name, for the buyer's own business or organisation, on up to three computers and its own server. It is not for resale or for sharing with other businesses. The full terms are on the <a href="licence.html">Licence page</a>.</p></details>
<details><summary>Will it suit my country?</summary><p>The tools are not tied to any country. You set the currency, what your sales tax is called and its rates, and your document and report layouts.</p></details>
<details><summary>IFRS or US GAAP?</summary><p>Either. You choose the basis of each company's books when you create it in the tool: IFRS (full IFRS or IFRS for SMEs) or US GAAP. It is fixed for that company from then on, with its own statement layouts, measurement rules, accounting policies, notes and accountant's reports, so one licence can hold companies on either basis. Every tool has a live demo for each basis.</p></details>
<details><summary>Do I get the source code?</summary><p>No. You download a Windows installer. The source code is not part of the purchase.</p></details>
<details><summary>What if my business grows into another system?</summary><p>Every system saves the same kind of company file, so the All-in-One ERP opens it as it is.</p></details>
<details><summary>What is an add-on?</summary><p>An add-on is extra pages that switch on inside a tool you already have, on the same company file. You buy it, enter its key under Licence in that tool, and it appears in the menu. There is nothing more to install. The All-in-One ERP includes every add-on.</p></details>
<details><summary>How do I get help?</summary><p>Open the <a href="portal.html">Portal</a> with your licence key to see your products and report a problem, or use the <a href="support.html">Support page</a>. We reply by email. There is no account to create.</p></details>
<details><summary>What do I need?</summary><p>A computer with Windows 10 or 11. To share a tool with colleagues you need one computer or server that stays on, and everyone on the same office network. Access from outside the office is not set up for you: it needs a VPN or help from your IT provider.</p></details></div></div></section>

<section class="fend"><div class="wrap"><h2>Own it for good, or rent it by the month.</h2><div class="acts"><a class="btn" href="shop.html">See all {len(PR)} systems</a><a class="btn ghost" href="product/erp.html">See the All-in-One</a></div></div></section>"""
    return page('Features | ' + ST['name'], 'The features page of Accounting Software: a dark green header, three illustrated ways to run a tool (offline on Windows, on your own server, on the Android app), a comparison with online subscription software, any-country tiles with the document designer, owning and renting prices, four buying steps and common questions.', body, here='features')

def product(p):
    feats = ''.join(f'<li>{e(f)}</li>' for f in p['features'])
    addon = bool(p.get('addonOf')); hosts = [next(x['name'] for x in ALL if x['id'] == h) for h in p.get('addonOf', [])]
    demo_btn = f'<a class="btn ghost" href="../demo/{p["id"]}/">Try the live demo</a>' if p.get('demo', True) else ''
    if p.get('demo', True) and (catalog.US_DEMOS is None or p['id'] in catalog.US_DEMOS) and any(b['id'] == 'usgaap' and b['onSale'] for b in ST['bases']): demo_btn += f'<a class="btn ghost" href="../demo/{p["id"]}/?basis=usgaap">Live demo: US GAAP</a>'
    first_li = ('An add-on: its key switches it on inside ' + e(_join(hosts))) if addon else 'Windows installer and licence key by email'
    addon_note = f'<p class="note" style="margin-top:18px">This is an add-on. It works inside {e(_join(hosts))}, on the same company file, so you need one of those first. The All-in-One ERP already includes it.</p>' if addon else ''
    demo_line = f'<a href="../demo/{p["id"]}/">Open the live demo</a> to click through every screen.' if p.get('demo', True) else 'This tool has no browser demo: its practice workspace lives on your own computer.'
    shot = (f'''<section class="blk"><div class="wrap"><div class="shot"><div class="bar"><i></i><i></i><i></i><span style="margin-left:8px">{e(p['name'])}</span></div><img src="../shots/{p['id']}.jpg" alt="The home screen of {e(p['name'])} with a sample company" width="1400" height="900" loading="lazy"></div>
<p style="margin-top:14px;color:var(--mute);font-size:.94rem">The sample company shown is made up. {demo_line}</p></div></section>''') if p['id'] in SHOTS else ''
    design = f'<div class="shot" style="margin-top:30px"><div class="bar"><i></i><i></i><i></i><span style="margin-left:8px">Document designer</span></div><img src="../shots/{p["id"]}_design.jpg" alt="The document designer: a list of blocks and columns to drag, beside a live preview of an invoice" width="1440" height="1000" loading="lazy"></div>' if p['id'] in DESIGN else ''
    inside = ('<section class="blk tinted"><div class="wrap"><h2>What is inside</h2><p class="sub">The parts of the system, all on one set of books.</p><div class="tls">' + ''.join(f'<span class="tl"><span class="pk-i" style="--acc:{x["accent"]}">{icon(x["icon"])}</span><span><b>{e(x["name"])}</b><small>{e(x["tagline"])}</small></span></span>' for x in ALL if x['id'] in p.get('includes', [])) + '</div></div></section>') if p.get('includes') else ''
    body = f'''
<section class="phead"><div class="wrap"><div><div class="crumb"><a href="../shop.html">Shop</a></div><h1>{e(p['name'])}</h1><p class="lead">{e(p['blurb'])}</p>
<p style="margin-top:14px;color:var(--mute)">{e(FOR(p))}.</p>{addon_note}</div>
<div class="buy" id="buy"><div class="price">{pnow(p)} {was(p)}{off(p)}</div><div class="cdbox" data-cd hidden></div><div class="once">To own. Pay once, keep it for good.</div>
<a class="btn" href="../checkout.html#{p['id']}">Buy {e(p['name'].split(',')[0])}</a>
<div class="rent-b"><div class="price"><s>{rent_was(p)}</s> {rent_now(p)}<small> a month</small></div><div class="once">Or use it in your browser. Cancel any time.</div><a class="btn ghost" href="../web/#rent={p['id']}">Rent for {rent_now(p)} a month</a></div>{demo_btn}
<ul class="ici"><li>{ic("check")}{first_li}</li><li>{ic("offline")}Works offline on Windows 10 and 11</li><li>{ic("server")}Share it on your own server, with the Android app</li><li>{ic("key")}Licensed to you or your organisation only</li><li>{ic("lock")}Your data stays on your computer</li></ul></div></div></section>
{shot}
{exe_band(p) if not addon else ''}{inside}<section class="blk"><div class="wrap"><h2>What it does</h2><ul class="feat" style="margin-top:24px">{feats}</ul></div></section>
<section class="blk"><div class="wrap"><h2>Made to fit where you are</h2><p class="sub">Nothing in it assumes a country.</p>
<ul class="feat"><li>Your currency, and what your sales tax is called</li><li>As many tax rates as your country has</li><li>Drag-and-drop document designer: blocks, columns, titles, your own text</li><li>Drag-and-drop report builder with your own columns and grouping</li><li>Your own fields on records and documents</li><li>Your own numbering, logo, colour and terms</li></ul>{design}
<p class="note" style="margin-top:28px">Opens in every other system from {e(ST['name'])}, and in the All-in-One ERP. Start here and grow without retyping.</p></div></section>'''
    import sell
    S = sell.SELL.get(p['id'])
    if S:
        stats = ''.join(f'<div><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in S['stats'])
        wins = ''.join(f'<div class="pw"><h3>{e(a)}</h3><p>{e(b)}</p></div>' for a, b in S['wins'])
        flow = ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in S['flow'])
        areas = ''.join(f'<div class="pa"><h3>{e(a)}</h3><ul>' + ''.join(f'<li>{e(x)}</li>' for x in b) + '</ul></div>' for a, b in S['areas'])
        reps = ''.join(f'<li>{e(x)}</li>' for x in S['reports'])
        faq = ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in S['faq'] + [(q, a.replace('Renting is $7 a month', 'Renting is ' + money(_rk(p)[1]['price']) + ' a month')) for q, a in sell.COMMON_FAQ])
        sales = f'''<section class="pband"><div class="wrap"><p class="plead">{e(S['promise'])}</p><p class="psub">{e(S['sub'])}</p><div class="pstats">{stats}</div></div></section>
<section class="blk"><div class="wrap"><h2>What changes when you run on it</h2><div class="pwins">{wins}</div></div></section>
<section class="blk tinted"><div class="wrap"><h2>How a month runs in it</h2><p class="sub">The same records carry you from the first quote to the closing statements.</p><ol class="pflow">{flow}</ol></div></section>
<section class="blk"><div class="wrap"><h2>Everything inside</h2><p class="sub">Every part is switched on from the first day. Nothing to add later.</p><div class="pareas">{areas}</div></div></section>'''
        rep = f'<section class="blk tinted"><div class="wrap"><h2>Reports ready to print</h2><p class="sub">Open one, change the dates, print or save it. You can also build your own with the report builder.</p><ul class="preps">{reps}</ul></div></section>'
        rentb = f'''<section class="blk"><div class="wrap"><h2>Own it or rent it</h2><p class="sub">Both give you the complete system. Choose how you want to pay.</p><div class="pown"><div><h3>Own it</h3><p class="pbig">{pnow(p)} <small>once</small></p><ul><li>Pay once, keep the version you download for good</li><li>Updates arrive inside the program</li><li>Works offline on up to 3 computers</li></ul><a class="btn" href="../checkout.html#{p['id']}">Buy {e(p['name'].split(',')[0])}</a></div>
<div><h3>Rent it</h3><p class="pbig"><s>{rent_was(p)}</s> {rent_now(p)} <small>a month</small></p><ul><li>The web version: nothing to install</li><li>One company per rental, no large payment</li><li>Cancel any time in the portal</li><li>If you stop, download your company</li></ul><a class="btn ghost" href="../web/#rent={p['id']}">Rent for {rent_now(p)} a month</a></div></div></div></section>'''
        art = f'<div class="pillus">{cardart.art(p["id"])}</div>'
        close = f'<section class="blk dark"><div class="wrap"><h2>See it with your own eyes</h2><p class="sub">Open the demo and click through the dashboard, the invoices and the reports. Nothing is saved.</p><p style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn" href="../demo/{p["id"]}/">Try the live demo</a><a class="btn ghost" href="../checkout.html#{p["id"]}">Buy {pnow(p)}</a></p></div></section>'
        body = f'''
<section class="phead"><div class="wrap"><div><div class="crumb"><a href="../shop.html">Shop</a></div><h1>{e(p['name'])}</h1><p class="lead">{e(p['blurb'])}</p>
<p style="margin-top:14px;color:var(--mute)">{e(FOR(p))}.</p>{art}</div>
<div class="buy" id="buy"><div class="price">{pnow(p)} {was(p)}{off(p)}</div><div class="cdbox" data-cd hidden></div><div class="once">To own. Pay once, keep it for good.</div>
<a class="btn" href="../checkout.html#{p['id']}">Buy {e(p['name'].split(',')[0])}</a>
<div class="rent-b"><div class="price"><s>{rent_was(p)}</s> {rent_now(p)}<small> a month</small></div><div class="once">Or use it in your browser. Cancel any time.</div><a class="btn ghost" href="../web/#rent={p['id']}">Rent for {rent_now(p)} a month</a></div>{demo_btn}
<ul class="ici"><li>{ic("check")}{first_li}</li><li>{ic("offline")}Works offline on Windows 10 and 11</li><li>{ic("server")}Share it on your own server, with the Android app</li><li>{ic("key")}Licensed to you or your organisation only</li><li>{ic("lock")}Your data stays on your computer</li></ul></div></div></section>
{sales}{shot}{exe_band(p) if not addon else ''}{inside}{rep}{rentb}
<section class="blk tinted"><div class="wrap faq"><div><h2>Questions</h2><p class="sub">Not answered here? Write to {e(ST['email'])}.</p></div><div>{faq}</div></div></section>{close}'''
        return page(p['name'] + ' | ' + ST['name'], f"{p['name']} from Accounting Software: {p['tagline']} A Windows program that works offline, to own with one payment or rent by the month.", body, root='../')
    return page(p['name'] + ' | ' + ST['name'], f"{p['name']} from Accounting Software: {p['tagline']} A Windows program that works offline, to own with one payment or rent by the month. The page shows what the tool does, a screenshot, a live demo link and a buy box.", body, root='../')

def suite_data():
    erp = next(p for p in PR if p['id'] == 'erp')
    return {'name': SUITE['name'], 'min': ST['suite']['min'], 'tiers': ST['suite']['tiers'], 'erp': erp['price'], 'erpName': erp['name'],
            'm': {p['id']: {'name': p['name'], 'price': p['price'], 'list': p['list'], 'of': p.get('addonOf', [])} for p in PR if p['id'] != 'erp' and p['status'] == 'available'}}

def build():
    rest = [p for p in PR if p['id'] != 'erp' and p['status'] == 'available']; tools = [p for p in rest if not p.get('addonOf')]; addons = [p for p in rest if p.get('addonOf')]
    secs = [(l, [p for p in tools if p['stage'] == n]) for n, k, l in GROUPS] + [('Add-ons', addons)]
    def row(p):
        hosts = ', '.join(next(x['name'] for x in ALL if x['id'] == h) for h in p.get('addonOf', []))
        return (f'<label class="pick" data-id="{p["id"]}"><input type="checkbox" value="{p["id"]}"><span class="pk-i" style="--acc:{p["accent"]}">{icon(p["icon"])}</span>'
                f'<span class="pk-t"><b>{e(p["name"])}</b><small>{e("Works inside " + hosts) if hosts else e(p["tagline"])}</small></span><span class="pk-p">{was(p)}<b>{pnow(p)}</b></span></label>')
    groups = ''.join(f'<h2>{e(l)}</h2><div class="picks">{"".join(row(p) for p in L)}</div>' for l, L in secs if L)
    tiers = ', '.join(f'{t[1]}% for {t[0]} or more' for t in ST['suite']['tiers'])
    body = f'''<section class="phead slim"><div class="wrap one"><div><h1>Build your own system</h1><p class="lead">Tick the tools you want and get them as one program, on one set of books. The more you combine, the more you save: {tiers}. Add more whenever you need them.</p></div></div></section>
<section class="blk shelf"><div class="wrap bld"><div class="bld-l">{groups}</div>
<aside class="buy bld-s" aria-live="polite"><h3 id="bd-title">Your system</h3><ul id="bd-list" class="bd-list"><li class="muted">Nothing ticked yet.</li></ul>
<div class="bd-row"><span>Bought one by one</span><span id="bd-sum">{money(0)}</span></div><div class="bd-row"><span id="bd-pctl">System discount</span><span id="bd-pct">0%</span></div>
<div class="price" id="bd-price">{money(0)}</div><div class="once" id="bd-save">Once-off. No monthly fee.</div><p class="bd-hint" id="bd-hint"></p>
<a class="btn" id="bd-go" href="checkout.html" aria-disabled="true">Continue to checkout</a>
<details class="bd-own"><summary>Already have a system? Add modules to it</summary><div class="field" style="margin-top:12px"><label for="bd-key">Your licence key</label><input id="bd-key" autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"></div><button class="btn sm ghost" type="button" id="bd-load">Show my modules</button><div class="msg" id="bd-msg" role="status"></div></details></aside></div></section>'''
    script = '<script>window.STORE_SUITE=' + json.dumps(suite_data()) + ';window.STORE_CUR=' + json.dumps({'code': ST['currency'], 'symbol': ST['symbol']}) + ';window.STORE_TERMS=' + json.dumps(LG.VERSION) + ';</script><script>' + BUILD_JS + '</script>'
    return page('Build your own system | ' + ST['name'], 'The system builder of Accounting Software: a list of tools and add-ons to tick, grouped by kind, beside a summary that adds up the price, the discount for combining and the saving, with a button to check out.', body, script=script)

def checkout():
    data = {p['id']: {'name': p['name'], 'price': p['price'], 'list': ref(p) if was(p) else p['price']} for p in PR if p['status'] == 'available'}
    for t in CAT.get('types', []): data[t['id']] = {'name': t['name'], 'price': t['price'], 'list': t['list']}
    body = f'''<div class="wrap co"><div><div class="crumb"><a href="shop.html">Shop</a></div><h1 style="font-size:clamp(2rem,4vw,3rem)" id="co-title">Checkout</h1>
<p style="margin:14px 0 28px;color:var(--mute)">The licence is made out to the name below and sent to the email address.</p>
<form id="co-form" novalidate><div class="field"><label for="co-name">Licensed to</label><input id="co-name" name="name" autocomplete="organization" required><small>Your name or your organisation's name. It appears in the tool and on its documents.</small></div>
<div class="field"><label for="co-email">Email address</label><input id="co-email" name="email" type="email" autocomplete="email" required><small>The download link and licence key are sent here.</small></div>
<fieldset class="basis" id="co-plans"><legend>How you want it</legend><label class="bs"><input type="radio" name="plan" value="own" checked><span><b>Own it</b><small>Pay once and keep it for good. The Windows program</small></span></label><label class="bs"><input type="radio" name="plan" value="rent"><span><b>Rent it: {rent_now()} a month</b><small>The web version, in your browser. Usually {rent_was()}. Charged every month until you cancel</small></span></label></fieldset>
<label class="agree"><input type="checkbox" id="co-agree" required><span>I agree to the <a href="terms.html" target="_blank" rel="noopener">Terms of use</a>, the <a href="licence.html" target="_blank" rel="noopener">Licence terms</a> and the <a href="refunds.html" target="_blank" rel="noopener">Refund policy</a>. I ask for my download and licence key to be supplied immediately, and I understand that any legal right to withdraw from the purchase ends once supply begins. The 14-day refund for a licence that has not been activated still applies.</span></label>
<p class="fine" id="co-rentnote" hidden>A rental is charged {rent_now()} every month through Paystack until you cancel it in the portal. Each extra company you add costs less: the second is 80% of the rent, and each one after that takes off another 5%, down to half price. If a payment is missed, your company keeps working for 7 days and then opens view only. You can always download it. A rental is for the web version only: there is no Windows installer or licence key.</p>
<div id="co-more" hidden><p class="fine" id="co-ladder" role="status"></p><fieldset class="basis" id="co-grpset" hidden><legend>Is this company part of a group?</legend><label class="bs"><input type="radio" name="grp" value="no" checked><span><b>No</b><small>It is a separate business</small></span></label><label class="bs"><input type="radio" name="grp" value="yes"><span><b>Yes</b><small>Group accounts are switched on for the companies in the group</small></span></label><div class="field" id="co-grpname" hidden><label for="co-grp">Name of the group</label><input id="co-grp" name="grpname" maxlength="80" autocomplete="off"><small>Use the same name for every company in the group.</small></div></fieldset></div>
<p class="phonenote"><b>On a phone?</b> You will receive a Windows installer and licence key by email. Open that email on your Windows computer to install.</p><button class="btn" id="co-pay" type="submit">Pay with Paystack</button><div class="msg" id="co-msg" role="status"></div>
<p class="fine">Your name and email address are used to issue and deliver the licence. Card details go to Paystack and never reach us. See the <a href="privacy.html">Privacy policy</a>.</p></form></div>
<aside class="buy"><div style="color:var(--mute);font-size:.93rem">You are buying</div><h3 id="co-prod" style="margin:6px 0 12px"></h3><ul id="co-mods" class="bd-list" hidden></ul><div class="price" id="co-price"></div><div class="cdbox" data-cd hidden></div><div class="once" id="co-once">Pay once, keep it for good.</div><div class="once" id="co-conv" hidden></div>
<ul><li>Windows installer and licence key</li><li>Licensed to the name you enter</li><li>Secure payment by Paystack</li></ul></aside></div>'''
    script = '<script>window.STORE_PRODUCTS=' + json.dumps(data) + ';window.STORE_SUITE=' + json.dumps(suite_data()) + ';window.STORE_CUR=' + json.dumps({'code': ST['currency'], 'symbol': ST['symbol']}) + ';window.STORE_RENT=' + json.dumps({'price': RT['price'], 'list': RT['list'], 'by': RT.get('by', {})}) + ';</script><script src="store.js"></script>'
    return page('Checkout · ' + ST['name'], 'Checkout page of Accounting Software. The buyer enters the name the licence is for and an email address, then pays once, or starts a monthly rental, with Paystack and receives a download link and licence key.', body, script=script)

def guide_page():
    import guide_ai
    t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guide_src', 'new_sections.html'), encoding='utf-8').read()
    for a, b in guide_ai.NEUTRAL: t = t.replace(a, b)
    css = '<style>article.post{max-width:820px;margin:auto}article.post h2{margin-top:38px}article.post table{border-collapse:collapse;width:100%;margin:12px 0}article.post td,article.post th{border:1px solid var(--line,#dfe6e2);padding:7px 10px;text-align:left;vertical-align:top}.ui{font-weight:700}.path{font-style:italic}</style>'
    return page('User guide: the Assistant, Automations, Connected apps and CRM | ' + ST['name'], 'How to use the Assistant, Automations, Connected apps and the CRM in the web version of Accounting Software.', css + '<section class="blk"><div class="wrap"><article class="post"><h1 style="font-size:clamp(2rem,4vw,3rem)">User guide</h1>' + t + '</article></div></section>')
def developers_page():
    import developers
    return page(developers.TITLE + ' | ' + ST['name'], developers.DESC, developers.BODY)
def support():
    body = f'''<section class="blk"><div class="wrap"><h1 style="font-size:clamp(2rem,4vw,3rem)">Support</h1>
<p style="margin:18px 0 0;max-width:62ch">Report a problem with a tool you bought. You need your licence key, from your purchase email or the Licence page of the tool. There is no account to create: we reply by email, and you follow the request with a private link.</p>
<div class="sup"><form id="sp-new" method="post" action="api/support.php" data-api="support.php"><input type="hidden" name="do" value="new">
<div class="field"><label for="sp-key">Licence key</label><input id="sp-key" name="key" required autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"></div>
<div class="field"><label for="sp-subject">What is the problem, in a few words?</label><input id="sp-subject" name="subject" required maxlength="140"></div>
<div class="field"><label for="sp-body">What happened?</label><textarea id="sp-body" name="body" rows="8" required maxlength="6000"></textarea><small>The screen you were on, what you did, what you saw and what you expected. Do not send your company file or passwords.</small></div>
<div class="field"><label for="sp-version">Version of the tool (optional)</label><input id="sp-version" name="version" maxlength="40"><small>Shown on the Licence page of the tool.</small></div>
<div class="field"><label for="sp-email">Email for the reply (optional)</label><input id="sp-email" name="email" type="email" maxlength="160" autocomplete="email"><small>Leave empty to use the address the tool was bought with.</small></div>
<div style="position:absolute;left:-9999px" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<button class="btn" type="submit">Send request</button><div class="msg" id="sp-msg" role="status"></div><p class="fine">What you send is used only to answer this request and is deleted {LG.SUPPORT_KEEP_YEARS} years after it is closed. See the <a href="privacy.html">Privacy policy</a>.</p></form>
<aside class="buy"><h3>Check a request</h3><p style="color:var(--mute);font-size:.95rem;margin:8px 0 16px">Enter your licence key to see your requests and our replies.</p>
<form id="sp-list" method="post" action="api/support.php" data-api="support.php"><input type="hidden" name="do" value="list"><div class="field"><label for="sp-key2">Licence key</label><input id="sp-key2" name="key2" required autocomplete="off"></div><button class="btn ghost" type="submit">Show my requests</button></form>
<ul><li>Replies come by email, to the address on the licence</li><li>Quote nothing but your key: we can see which tool it is for</li><li>Before buying, write to {e(ST['email'])}</li></ul></aside></div></div></section>'''
    script = """<script>(function(){var C=window.STORE_CONFIG||{};document.querySelectorAll('form[data-api]').forEach(function(f){f.action=(C.api||'/api/')+f.dataset.api;if(!C.paystackKey)f.addEventListener('submit',function(ev){ev.preventDefault();var m=document.getElementById('sp-msg');m.textContent='Support is not switched on yet: this is the staging copy of the store. Nothing was sent.';m.scrollIntoView({block:'center'});});});})();</script>"""
    return page('Support | ' + ST['name'], 'Support page of Accounting Software: a buyer reports a problem with their licence key, with no account, and follows the request by a private link. A second form lists the requests made with a key.', body, script=script)

def portal():
    body = f'''<section class="phead slim"><div class="wrap one"><div><h1>Portal</h1><p class="lead">Customers open their products with a licence key. The store's own staff sign in with a username and password.</p></div></div></section>
<section class="blk"><div class="wrap"><div class="doors">
<form class="buy door" method="post" action="api/portal.php" data-api="portal.php"><input type="hidden" name="do" value="in"><h2>Customers</h2>
<p>Enter the licence key of any product you bought. You will see all your products, keys, downloads, activated computers and support requests. There is no account or password.</p>
<div class="field"><label for="pt-key">Licence key</label><input id="pt-key" name="key" required autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"><small>It is in your purchase email and on the Licence page of the tool.</small></div>
<button class="btn" type="submit">Open my products</button><div class="msg" role="status"></div><p class="fine">Signing in sets one cookie that keeps you signed in for up to 4 hours. See the <a href="cookies.html">Cookie policy</a>.</p></form>
<form class="buy door" method="post" action="api/admin.php?p=login" data-api="admin.php?p=login"><h2>Store admin</h2>
<p>For the people who run {e(ST['name'])}.</p>
<div class="field"><label for="pt-user">Username</label><input id="pt-user" name="username" required autocomplete="username"></div>
<div class="field"><label for="pt-pass">Password</label><input id="pt-pass" name="password" type="password" required autocomplete="current-password"></div>
<button class="btn ghost" type="submit">Sign in</button><div class="msg" role="status"></div></form></div></div></section>'''
    script = """<script>(function(){var C=window.STORE_CONFIG||{};document.querySelectorAll('form[data-api]').forEach(function(f){f.action=(C.api||'/api/')+f.dataset.api;if(!C.paystackKey)f.addEventListener('submit',function(ev){ev.preventDefault();f.querySelector('.msg').textContent='The portal is not switched on yet: this is the staging copy of the store.';});});})();</script>"""
    return page('Portal | ' + ST['name'], 'The portal of Accounting Software: customers enter any licence key to see their products, downloads and support requests; store admins sign in with a username and password.', body, script=script, here='portal')

import ifrs as IF
import usgaap as UG
import re
import legal as LG
from hard import HARD
import hard_q; hard_q.apply(HARD)

def in_short(t):
    s = re.split(r'(?<=[.])\s+', t['effect'].strip()); return ' '.join(s[:2])
GAAP = {t['slug']: t for t in UG.TOPICS}
AP = dict(name='IFRS & US GAAP', dir='applied', index='applied.html')
num = lambda n: format(int(n), ',')
APPLIED_NOTE = 'General guidance based on IFRS Accounting Standards as issued at December 2026, the IFRS for SMEs Accounting Standard in its third edition (periods from 1 January 2027, earlier application permitted) and the FASB Accounting Standards Codification as amended to December 2026. It is not professional advice: check the standards and your own facts. US private companies may have alternatives and later effective dates not covered here. IFRS and IFRS for SMEs are trade marks of the IFRS Foundation. ' + ST['name'] + ' is not connected with the IFRS Foundation or the FASB.'

def journal(j):
    rows = ''.join(f'<tr class="{"cr" if c else "dr"}"><td>{e(a)}</td><td class="n">{num(d) if d else ""}</td><td class="n">{num(c) if c else ""}</td></tr>' for a, d, c in j['lines'])
    return f'<table class="jr"><caption>{e(j["label"])}</caption><thead><tr><th>Account</th><th class="n">Debit</th><th class="n">Credit</th></tr></thead><tbody>{rows}</tbody></table>'

def guide_topic(t):
    g = GAAP[t['slug']]; grp = dict(IF.GROUPS)[t['group']]; F3 = ('Full IFRS', 'IFRS for SMEs', 'US GAAP')
    js, gj = t['journals'], g['journals']
    col = lambda h, L: f'<div><h3>{h}</h3>' + ''.join(journal(x) for x in L) + '</div>'
    if not js and not gj: jh = '<p>No entries: this topic is about where amounts are shown, not what is posted.</p>'
    elif js and 'both' in js and gj is js: jh = '<p class="same">The same entries under all three frameworks.</p>' + ''.join(journal(x) for x in js['both'])
    elif js and 'both' in js: jh = '<div class="three">' + col('Full IFRS and IFRS for SMEs', js['both']) + col('US GAAP', gj['both']) + '</div>'
    else: jh = '<div class="three">' + col(F3[0], js['full']) + col(F3[1], js['sme']) + col(F3[2], gj['both']) + '</div>'
    calc = ''
    if t.get('calc'):
        c = IF.CALCS[t['calc']]
        calc = (f'<div class="calc" data-calc="{t["calc"]}"><h3>{e(c["title"])}</h3><div class="calc-f">' + ''.join(f'<div class="field"><label for="c-{i}">{e(l)}</label><input id="c-{i}" inputmode="decimal" value="{d}"></div>' for i, l, d in c['fields'])
                + '</div><div class="calc-o" id="c-out" aria-live="polite"></div></div>')
    tools = ''.join(f'<a class="tl" href="../product/{p["id"]}.html"><span class="pk-i" style="--acc:{p["accent"]}">{icon(p["icon"])}</span><span><b>{e(p["name"])}</b><small>{e(p["tagline"])}</small></span></a>' for p in PR if p['id'] in t['tools'])
    more = ''.join(f'<li><a href="{o["slug"]}.html">{e(o["short"])}</a></li>' for o in IF.TOPICS if o['group'] == t['group'] and o['slug'] != t['slug'])
    qa = lambda L: '<ol class="qa">' + ''.join(f'<li><b>{e(q)}</b><span>{e(a)}</span></li>' for q, a in L) + '</ol>'
    sbs = lambda heads, rows: ('<div class="sbs c%d" role="table"><div class="sbs-h" role="row"><span role="columnheader"></span>' % len(heads) + ''.join(f'<span role="columnheader">{h}</span>' for h in heads) + '</div>'
        + ''.join('<div class="sbs-r" role="row"><span role="rowheader">' + e(r[0]) + '</span>' + ''.join(f'<span role="cell" data-l="{heads[n]}">{e(c)}</span>' for n, c in enumerate(r[1:])) + '</div>' for r in rows) + '</div>')
    diff = lambda k: g[k] != t[k]
    extra = UG.EXTRA.get(t['slug'])
    hp = HARD[t['slug']]
    fwl = lambda p: ''.join(f'<div><dt>{l}</dt><dd>{e(p[k])}</dd></div>' for k, l in (('sme', 'IFRS for SMEs'), ('us', 'US GAAP')) if p[k])
    hard = ''.join(f'<details class="hd"{" open" if n == 0 else ""}><summary><h3>{e(p["h"])}</h3></summary><div class="hd-b"><p><b>The difficulty</b>{e(p["why"])}</p><p><b>Working it</b>{e(p["how"])}</p>'
                   + (f'<dl>{fwl(p)}</dl>' if fwl(p) else '') + '</div></details>' for n, p in enumerate(hp))
    body = f"""
<section class="fhero"><div class="wrap"><div class="crumb"><a href="../{AP['index']}">{e(AP['name'])}</a> / {e(grp)}</div><h1>{e(t['title'])}</h1><p class="lead">{e(t['ask'])}</p><p class="short"><b>In short.</b> {e(in_short(t))}</p><p class="hd-j"><a href="#hard">Skip to the {len(hp)} difficult points</a></p></div></section>
<section class="blk"><div class="wrap it"><div class="it-m">
<h2>The situation</h2><p>{e(t['situation'])}</p>{f'<p class="fw"><b>For the US GAAP answer</b> {e(extra)}</p>' if extra else ''}
<h2>Side by side</h2>{sbs(F3, UG.THREE[t['slug']])}
<h2>The decisions</h2><h3 class="fwh">Full IFRS and IFRS for SMEs</h3>{qa(t['decide'])}{('<h3 class="fwh">US GAAP</h3>' + qa(g['decide'])) if diff('decide') else '<p class="same">The same questions apply under US GAAP.</p>'}
<h2>The numbers</h2><p class="nums">{t['numbers']}</p>{f'<p class="nums g"><b>US GAAP.</b> {g["numbers"]}</p>' if diff('numbers') else ''}{calc}
<h2>The journals</h2>{jh}
<h2 id="hard">Where it gets difficult</h2><p class="hd-i">The example above is the clean case. These are the {len(hp)} points where this area most often goes wrong in practice, worked under full IFRS, with the position under IFRS for SMEs and US GAAP beneath each.</p><div class="hds">{hard}</div>
<h2>Full IFRS and IFRS for SMEs in detail</h2>{sbs(F3[:2], t['compare'])}
<h2>US GAAP against IFRS in detail</h2>{sbs(('US GAAP', 'IFRS'), g['compare'])}
<h2>What it does to the statements</h2><p>{e(t['effect'])}</p>{f'<p class="fw"><b>US GAAP</b> {e(g["effect"])}</p>' if diff('effect') else ''}
<h2>What to disclose</h2><p>{e(t['disclose'])}</p>{f'<p class="fw"><b>US GAAP</b> {e(g["disclose"])}</p>' if diff('disclose') else ''}
<p class="basis">{e(APPLIED_NOTE)}</p><div class="prose-cta"><b>Run this in your own books</b><p>The tools on the right post these entries and build the IFRS or US GAAP statements from one ledger. Open a live demo with a sample company before paying anything.</p><p class="acts"><a class="btn" href="../shop.html">Shop the systems</a><a class="btn ghost" href="../sample-reports.html">See real reports</a><a class="btn ghost" href="../learn.html">Read the Learn guides</a></p></div></div>
<aside class="it-s"><div class="buy"><h3>The authority</h3><dl><dt>Full IFRS</dt><dd>{e(t['refs'][0])}</dd><dt>IFRS for SMEs</dt><dd>{e(t['refs'][1])}</dd><dt>US GAAP</dt><dd>{e(g['refs'][0])}</dd></dl></div>
<div class="buy"><h3>Do it in the tools</h3>{tools}</div>{f'<div class="buy"><h3>More on {e(grp.lower())}</h3><ul class="plain">{more}</ul></div>' if more else ''}</aside></div></section>"""
    script = '<script>' + IFRS_JS + '</script>' if calc else ''
    return page(_clip(t['short'] + ' under IFRS and US GAAP: worked example', 62), _clip(t['ask'] + ' Worked numbers and journal entries under IFRS, IFRS for SMEs and US GAAP.', 165), body, root='../', script=script, here='applied')

GUIDE_FAQ = [
 ('What are the Applied IFRS and US GAAP guides?', 'A free set of 31 working guides. Each starts with something that happened in a business, ends with the journal entries to post, and then covers the difficult points where the standard is hard to apply.'),
 ('Which accounting frameworks do the guides cover?', 'Full IFRS, IFRS for SMEs and US GAAP, side by side on every guide, so you can see where the three give the same answer and where they differ.'),
 ('Are the guides free?', 'Yes. They are free, and there is nothing to sign up for.'),
 ('Can I post these journal entries in accounting software?', 'Yes. Each guide shows which tool posts the entries. The systems build IFRS or US GAAP statements from one ledger, and every system opens as a live demo with a sample company.'),
 ('Do the guides replace the standards or professional advice?', 'No. They are working guides. Many answers depend on the facts of a contract, so check the standard itself, and your auditor or adviser, before relying on a treatment.')]
EBOOK = r'''
<section class="ebk"><div class="wrap"><div class="ebk-in">
<div class="ebk-art" aria-hidden="true"><div class="ebk-book"><i>Applied</i><b>IFRS &amp; US GAAP</b><small>32 chapters · one company · complete statements</small></div></div>
<div class="ebk-t"><h2>The free eBook: Applied IFRS &amp; US GAAP</h2>
<p>One company, followed from its first entry to complete financial statements. 209 pages, 32 chapters, IFRS with the US GAAP differences. Free, no sign-up.</p>
<svg class="ebk-arrow" viewBox="0 0 120 100" aria-hidden="true"><path d="M10 12C70 -2 104 24 78 52C62 70 76 76 84 84" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="2 8"/><path d="M68 78l16 16l15-19" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
<a class="btn ebk-btn" id="ebk-go" data-t="ebook" href="ebooks/Applied_IFRS_and_US_GAAP.pdf" download="Applied_IFRS_and_US_GAAP.pdf"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M4 20h16"/></svg>Download the free eBook (PDF)</a>
<p class="ebk-s">PDF · about 4 MB · opens on any phone or computer</p></div></div></div>
<div class="ebk-ov" id="ebk-ov" hidden role="dialog" aria-modal="true" aria-labelledby="ebk-h"><div class="ebk-card">
<h3 id="ebk-h">Your download has started</h3>
<p>Enjoy the book. If it helps you, follow, like and share our Facebook page so more accountants find it.</p>
<div class="ebk-fb"><a class="btn" data-t="fb_follow" target="_blank" rel="noopener" href="https://www.facebook.com/profile.php?id=1543250432200070">Follow and like on Facebook</a><a class="btn ghost" data-t="fb_share" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Faccsoft.store%2Fapplied">Share this book</a></div>
<p class="ebk-n">While you are here, see the offline accounting systems on sale. Taking you to the shop in <b id="ebk-c">10</b> seconds.</p>
<div class="ebk-fb"><a class="btn" data-t="ebook_shop" href="shop.html">Go to the shop now</a><button type="button" class="btn ghost" id="ebk-stay" data-t="ebook_stay">Stay on this page</button></div></div></div></section>
<script>(function(){var a=document.getElementById('ebk-go'),o=document.getElementById('ebk-ov');if(!a||!o)return;var t,n=10,c=document.getElementById('ebk-c');
function stop(){clearInterval(t);o.hidden=true}
a.addEventListener('click',function(){setTimeout(function(){o.hidden=false;n=10;c.textContent=n;clearInterval(t);t=setInterval(function(){n--;c.textContent=n;if(n<=0){clearInterval(t);window.track&&track('ebook_shop','auto');setTimeout(function(){location.href='shop.html'},120)}},1000)},700)});
document.getElementById('ebk-stay').addEventListener('click',stop);document.addEventListener('keydown',function(e){if(e.key==='Escape')stop()})})()</script>
'''

def guide_index():
    short = lambda r: 'IAS 16' if r.startswith('IAS 16,') else ' '.join(r.replace(';', ' ').split(' ')[:2])
    groups = ''.join(f'<section class="grp"><div class="grp-h"><h2>{e(l)}</h2></div><div class="ifg">' + ''.join(
        f'<a class="ifc" href="{AP["dir"]}/{t["slug"]}.html"><small>{e(t["short"])}</small><b>{e(t["title"])}</b><span>{e(t["ask"])}</span><i>{e(short(t["refs"][0]))} · {e(short(GAAP[t["slug"]]["refs"][0]))}{" · calculator" if t.get("calc") else ""} · {len(HARD[t["slug"]])} hard points</i></a>' for t in IF.TOPICS if t['group'] == k) + '</div></section>' for k, l in IF.GROUPS)
    body = f"""
<section class="fhero"><div class="wrap"><h1>From the transaction to the journal.</h1>
<p class="lead">Applied IFRS &amp; US GAAP is a free set of working guides. Each one starts with something that happened in a business, ends with the entries to post, and then goes where the trouble is: the judgements and exceptions that make each standard hard. Full IFRS, IFRS for SMEs and US GAAP side by side.</p>
<ul class="trust ici"><li>{ic("download")}Free, nothing to sign up for</li><li>{ic("scales")}Three frameworks on one page</li><li>{ic("warn")}{sum(len(v) for v in HARD.values())} difficult points worked through</li></ul></div></section>

{EBOOK}
<section class="blk shelf"><div class="wrap">
<div class="how4"><div>{ic("bulb","ic big")}<b>The situation</b>What happened, in business words.</div><div>{ic("scales","ic big")}<b>Side by side</b>The answer under full IFRS, IFRS for SMEs and US GAAP.</div><div>{ic("doc","ic big")}<b>The numbers and journals</b>Worked through, first day and after.</div><div>{ic("warn","ic big")}<b>Where it gets difficult</b>The judgements, exceptions and traps, and how to work each one.</div></div>
{groups}<h2 style="margin-top:44px">Questions people ask</h2>{''.join(f'<h3>{e(q)}</h3><p>{e(an)}</p>' for q, an in GUIDE_FAQ)}<p class="basis" style="margin-top:44px">{e(APPLIED_NOTE)}</p></div></section>"""
    return page('Applied IFRS and US GAAP: worked examples and journal entries', 'Free guides for 31 business situations, from leases to group accounts, with numbers and journal entries under IFRS, IFRS for SMEs and US GAAP.', body, here='applied')

IFRS_JS = r"""(function(){
var box=document.querySelector('.calc'); if(!box) return; var k=box.dataset.calc, out=document.getElementById('c-out');
var v=function(i){ var x=parseFloat(String(document.getElementById('c-'+i).value).replace(/[, ]/g,'')); return isFinite(x)?x:0; };
var f=function(n){ return (n<0?'-':'')+String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g,','); };
var row=function(l,a){ return '<div class="rw"><span>'+l+'</span><b>'+a+'</b></div>'; };
var cols=function(full,sme,h1,h2){ return '<div class="two"><div><h4>'+(h1||'Full IFRS')+'</h4>'+full+'</div><div><h4>'+(h2||'IFRS for SMEs')+'</h4>'+sme+'</div></div>'; };
var same=function(h){ return '<h4>All three frameworks</h4>'+h; };
var c3=function(a,b,c){ return '<div class="three"><div><h4>Full IFRS</h4>'+a+'</div><div><h4>IFRS for SMEs</h4>'+b+'</div><div><h4>US GAAP</h4>'+c+'</div></div>'; };
var C={
 lease:function(){ var p=v('pay'),n=Math.max(1,Math.min(60,Math.round(v('yrs')))),r=v('rate')/100, pv=r>0?p*(1-Math.pow(1+r,-n))/r:p*n, bal=pv, t='';
   for(var y=1;y<=n;y++){ var i=bal*r, c=bal+i-p; t+='<tr><td>'+y+'</td><td>'+f(bal)+'</td><td>'+f(i)+'</td><td>'+f(p)+'</td><td>'+f(Math.max(0,c))+'</td></tr>'; bal=c; }
   return c3(row('Asset and liability on day one',f(pv))+row('Year 1 interest',f(pv*r))+row('Depreciation each year',f(pv/n))+row('Year 1 expense',f(pv*r+pv/n)), row('Operating lease: expense each year',f(p))+row('Finance lease: asset and liability',f(pv))+'<p>A finance lease is recorded at this amount, or at the fair value of the asset if that is lower.</p>', row('Asset and liability on day one',f(pv))+row('Operating lease: cost each year',f(p))+row('Finance lease: year 1 expense',f(pv*r+pv/n)))
     +'<table class="jr sch"><caption>The liability, year by year</caption><thead><tr><th>Year</th><th>Opening</th><th>Interest</th><th>Payment</th><th>Closing</th></tr></thead><tbody>'+t+'</tbody></table>'; },
 revenue:function(){ var p=v('price'),a=v('a'),b=v('b'),n=Math.max(1,v('yrs')), s=a+b||1; return same(row('First item, revenue when delivered',f(p*a/s))+row('Second item, in total',f(p*b/s))+row('Second item, revenue each year',f(p*b/s/n))+row('Discount shared between them',f(s-p))); },
 ecl:function(){ var t=0; for(var i=0;i<4;i++) t+=v('b'+i)*v('r'+i)/100; return c3(row('Allowance from the matrix',f(t)), row('Allowance for debts with evidence of loss',f(v('inc'))), row('Allowance from the matrix',f(t))); },
 ppe:function(){ var a=v('c1')/Math.max(1,v('l1')), b=(v('c2')-v('rv'))/Math.max(1,v('l2')); return same(row('Shorter-lived part, each year',f(a))+row('Rest of the asset, each year',f(b))+row('Depreciation each year',f(a+b))+row('If treated as one asset',f((v('c1')+v('c2')-v('rv'))/Math.max(1,v('l2'))))); },
 borrow:function(){ var x=v('amt')*v('rate')/100*v('mon')/12; return c3(row('Added to the cost of the asset',f(x)), row('Expensed as finance cost',f(x)), row('Added to the cost of the asset',f(x))); },
 nrv:function(){ var n=v('sell')-v('fin')-v('sc'), w=Math.max(0,v('cost')-n); return same(row('Net realisable value',f(n))+row('Write-down',f(w))+row('Carry the stock at',f(Math.min(v('cost'),n)))); },
 dtax:function(){ var d=v('ca')-v('tb'), x=d*v('rate')/100; return same(row('Temporary difference',f(d))+row(x>=0?'Deferred tax liability':'Deferred tax asset',f(Math.abs(x)))); },
 leave:function(){ var l=v('days')*v('rate'); return same(row('Leave pay accrual',f(l))+row('Bonus accrual',f(v('bonus')))+row('Employee costs to accrue',f(l+v('bonus')))); },
 sbp:function(){ var t=v('n')*v('opt')*v('fv'); return same(row('Total cost over the vesting period',f(t))+row('Expense each year',f(t/Math.max(1,v('yrs'))))); },
 prov:function(){ return same(row('Units expected back',f(v('units')*v('pct')/100))+row('Provision',f(v('units')*v('pct')/100*v('cost')))); },
 pv:function(){ var p=v('amt')/Math.pow(1+v('rate')/100,v('yrs')); return same(row('Present value, added to the asset',f(p))+row('Year 1 interest on the provision',f(p*v('rate')/100))+row('Extra depreciation each year',f(p/Math.max(1,v('yrs'))))); },
 fx:function(){ var a=v('amt'), x=a*v('r1'), y=a*v('r2'), z=a*v('r3'), g=function(d){ return (d>0?'Loss ':'Gain ')+f(Math.abs(d)); }; return same(row('Recorded on the invoice date',f(x))+row('Restated at year-end',f(y))+row('Difference at year-end',g(y-x))+row('Difference on payment',g(z-y))+row('Total difference',g(z-x))); },
 imp:function(){ var r=Math.max(v('fv')-v('cts'),v('viu')); var ifr=row('Recoverable amount (the higher)',f(r))+row('Impairment loss',f(Math.max(0,v('ca')-r))), fail=v('cf')<v('ca'); return c3(ifr, ifr, row('Step 1: cash flows against carrying amount',fail?'Fails':'Passes')+row('Impairment loss',f(fail?Math.max(0,v('ca')-v('fv')):0))); },
 nci:function(){ var p=v('profit'), o=v('own')/100; return same(row('Profit belonging to you',f(p*o))+row('Non-controlling interest',f(p*(1-o)))+row('Unrealised profit to remove',f(v('stock')*v('margin')/100))); },
 gw:function(){ var g=v('price')-v('net'); return c3(row('Goodwill',f(g))+row('Amortisation','None')+'<p>Tested for impairment every year.</p>', row('Goodwill',f(g))+row('Amortisation each year',f(Math.max(0,g)/Math.max(1,v('life')))), row('Goodwill',f(g))+row('Amortisation','None')+'<p>Private companies may elect to amortise over up to ten years.</p>'); },
 assoc:function(){ var o=v('own')/100, sp=v('profit')*o, d=v('div')*o; var eq=row('Share of profit (income)',f(sp))+row('Dividend received',f(d))+row('Carrying amount at year-end',f(v('cost')+sp-d)); return c3(eq, row('Cost model: income (dividend)',f(d))+row('Cost model: carrying amount',f(v('cost')))+row('Equity method: carrying amount',f(v('cost')+sp-d)), eq); },
 loan:function(){ var p=v('amt')/Math.pow(1+v('rate')/100,v('yrs')); return same(row('Loan receivable on day one',f(p))+row('Benefit given (expense or distribution)',f(v('amt')-p))+row('Year 1 interest income',f(p*v('rate')/100))); },
 cash:function(){ var c=v('profit')+v('dep')-v('deb')-v('stk')+v('cred'); return same(row('Cash from operations',f(c))+row('Tied up in debtors and stock, net of creditors',f(v('deb')+v('stk')-v('cred')))); },
 eps:function(){ var w=v('open')+v('new')*Math.min(12,v('mon'))/12; return row('Weighted average number of shares',f(w))+row('Basic earnings per share',w?(v('profit')/w).toFixed(2):'0.00'); },
 g_lease:function(){ var p=v('pay'),n=Math.max(1,Math.min(60,Math.round(v('yrs')))),r=v('rate')/100, pv=r>0?p*(1-Math.pow(1+r,-n))/r:p*n, bal=pv, t='';
   for(var y=1;y<=n;y++){ var i=bal*r, c=bal+i-p; t+='<tr><td>'+y+'</td><td>'+f(bal)+'</td><td>'+f(i)+'</td><td>'+f(p-i)+'</td><td>'+f(Math.max(0,c))+'</td></tr>'; bal=c; }
   return cols(row('Asset and liability on day one',f(pv))+row('Lease cost each year',f(p))+row('Year 1 reduction of liability and asset',f(p-pv*r)), row('Asset and liability on day one',f(pv))+row('Year 1 interest',f(pv*r))+row('Depreciation each year',f(pv/n))+row('Year 1 expense',f(pv*r+pv/n)),'Operating lease','Finance lease')
     +'<table class="jr sch"><caption>The liability, year by year</caption><thead><tr><th>Year</th><th>Opening</th><th>Interest element</th><th>Reduction</th><th>Closing</th></tr></thead><tbody>'+t+'</tbody></table>'; },
 g_ecl:function(){ var t=0; for(var i=0;i<4;i++) t+=v('b'+i)*v('r'+i)/100; return same(row('Allowance for credit losses',f(t))); },
 g_borrow:function(){ return same(row('Interest added to the cost of the asset',f(v('amt')*v('rate')/100*v('mon')/12))); },
 g_grant:function(){ var a=v('amt'), l=Math.max(1,v('life')); return same(row('Income each year',f(a/l))+row('Deferred income after year 1',f(a-a/l))); },
 g_gw:function(){ var g=v('price')-v('net'); return cols(row('Goodwill',f(g))+row('Amortisation','None')+'<p>Tested for impairment every year.</p>', row('Goodwill',f(g))+row('Amortisation each year',f(Math.max(0,g)/Math.max(1,Math.min(10,v('life'))))),'Public company','Private company alternative'); },
 g_assoc:function(){ var o=v('own')/100, sp=v('profit')*o, d=v('div')*o; return same(row('Share of earnings (income)',f(sp))+row('Dividend received',f(d))+row('Carrying amount at year-end',f(v('cost')+sp-d))); },
 g_imp:function(){ var fail=v('cf')<v('ca'); return same(row('Step 1: cash flows against carrying amount',fail?'Fails':'Passes')+row('Impairment loss',f(fail?Math.max(0,v('ca')-v('fv')):0))+row('New carrying amount',f(fail?Math.min(v('ca'),v('fv')):v('ca')))); },
 grant:function(){ var a=v('amt'), l=Math.max(1,v('life')), m=row('Income each year',f(a/l))+row('Deferred income after year 1',f(a-a/l)); return c3(m, row('Income when the conditions are met',f(a))+row('Deferred income',f(0)), m); }
};
var draw=function(){ out.innerHTML=C[k]?C[k]():''; }; box.addEventListener('input',draw); draw();
})();"""

def exclude_page():
    body = """<section class="blk"><div class="wrap"><h1 style="font-size:clamp(2rem,4vw,3rem)">Do not count my visits</h1>
<p class="sub" style="max-width:62ch">For the store owner and staff. Switch this on in each browser you use, and visits from that browser are left out of the statistics. It works by saving a small marker in this browser only, which you can remove here at any time.</p>
<p id="ex-s" style="font-size:1.1rem;margin:20px 0"><b></b></p>
<p><button class="btn" id="ex-on" type="button">Do not count this browser</button> <button class="btn ghost" id="ex-off" type="button">Count this browser again</button></p></div></section>
<script>(function(){var s=document.getElementById('ex-s').firstChild;function g(){try{return localStorage.getItem('as_ignore')==='1'}catch(e){return false}}
function p(){s.textContent=g()?'This browser is not being counted.':'This browser is being counted.'}
document.getElementById('ex-on').onclick=function(){try{localStorage.setItem('as_ignore','1')}catch(e){}p()};document.getElementById('ex-off').onclick=function(){try{localStorage.removeItem('as_ignore')}catch(e){}p()};p()})()</script>"""
    return page('Do not count my visits | ' + ST['name'], 'Leave this browser out of the visit statistics.', body)

def licence():
    body = f'''<section class="blk"><div class="wrap"><h1 style="font-size:clamp(2rem,4vw,3rem)">Licence terms</h1>
<h3>What you buy</h3><p>A licence to use the system you chose, in the version you downloaded. If you own it, you download the Windows program and the licence lasts for as long as you like. If you rent it, you get the web version for the months you have paid for, and there is no installer or licence key.</p>
<h3>Renting</h3><p>A rental costs {rent_now()} a month ({rent_now(ERPR)} for the All-in-One) and is charged every month through Paystack until you cancel it in the portal. A rental is for the web version only, and holds one company, kept on our server. A second company costs 80% of the rent, a third 75%, and each one after that 5% less, down to 50%. It runs to the end of the month you have paid for, plus 7 days. After that the company opens view only: it can be viewed and downloaded, but nothing can be added or changed until you pay again.</p>
<h3>Who may use it</h3><p>The licence is made out to the buyer named at checkout. It covers the buyer's own business or organisation, including colleagues who reach the tool on the buyer's own server. It may not be resold, sub-let, or shared with another business.</p>
<h3>What you receive</h3><p>A Windows installer and a licence key. The source code is not included and may not be extracted, copied or modified.</p>
<h3>Your data</h3><p>Your records are stored on your own computer or server. {e(ST['name'])} does not receive, hold or process them. Keeping backups is your responsibility.</p>
<h3>Tax and legal rules</h3><p>The tools let you set your own tax names, rates and layouts. You are responsible for setting them correctly for your country and for the returns you file.</p>
<h3>Refunds</h3><p>Try the live demo before buying. A licence that has not been activated can be refunded within 14 days, and so can a tool that does not install, activate or work as described and that we cannot fix. The full rules are in the <a href="refunds.html">Refund policy</a>.</p>
<h3>Other terms</h3><p>Buying is also covered by the <a href="terms.html">Terms of use</a>, which set out the warranty, the limit of liability and the law that applies. How personal information is handled is in the <a href="privacy.html">Privacy policy</a>.</p>
<h3>Support</h3><p>If a tool does not work as described, report it on the <a href="support.html">Support page</a> with your licence key, or from the <a href="portal.html">portal</a> if you rent the web version. We answer by email.</p>
<h3>Who we are</h3><p>{e(ST['name'])} is a store of {e(ST['owner'])}.</p></div></section>'''
    return page('Licence terms · ' + ST['name'], 'Licence terms of Accounting Software: a licence to own, or to rent by the month, in the buyer\'s name for the buyer\'s own organisation, installer only, with data kept on the buyer\'s own computer.', body)

def legal_page(key):
    title = dict(LG.PAGES)[key]; d = LG.BUILD[key](ST)
    missing = [l for k, l in (('reg', 'the company registration number'), ('address', 'the registered address')) if not ST.get(k)]
    note = ''
    toc = ''.join(f'<a href="#{i}">{e(h)}</a>' for i, h, _ in d['sections'])
    cur = lambda k: ' aria-current="page"' if k == key else ''
    others = ''.join(f'<a href="{k}.html"{cur(k)}>{e(t)}</a>' for k, t in LG.PAGES) + '<a href="licence.html">Licence terms</a>'
    body = f'''<section class="blk"><div class="wrap lg-w"><nav class="lg-n" aria-label="On this page"><div class="toc"><b>On this page</b>{toc}</div><div class="set">{others}</div></nav>
<div class="lg-m"><h1 style="font-size:clamp(2rem,4vw,3rem)">{e(title)}</h1><p class="lead">{e(d['lead'])}</p><p class="upd">Last updated {LG.UPDATED}</p>{note}
''' + ''.join(f'<h2 id="{i}">{e(h)}</h2>{b}' for i, h, b in d['sections']) + '</div></div></section>'
    desc = {'privacy': 'what personal information the store collects when someone buys, activates or asks for support, why, for how long, who receives it and the rights of people in the EU, UK, South Africa and the United States',
            'terms': 'the terms for using the site and buying from it: price, payment, delivery, fixes, warranty, limit of liability, consumer rights and governing law',
            'refunds': 'when a purchase is refunded, the 14-day right of withdrawal for EU and UK consumers, faulty software, and how refunds are paid',
            'cookies': 'the few strictly necessary cookies and browser storage the site sets, what each does and how long it lasts; there are no tracking cookies'}[key]
    return page(title + ' | ' + ST['name'], title + ' of Accounting Software: ' + desc + '.', body)

BUILD_JS = r'''(function(){
var C=window.STORE_CONFIG||{}, SU=window.STORE_SUITE, CUR=window.STORE_CUR, $=function(s){return document.getElementById(s);};
var fmt=function(n){ return CUR.symbol+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,','); };
var boxes=[].slice.call(document.querySelectorAll('.pick input')), owned=[], up=null, t=null;
function picked(){ return boxes.filter(function(b){return b.checked&&owned.indexOf(b.value)<0;}).map(function(b){return b.value;}); }
function have(id){ return owned.indexOf(id)>=0||boxes.some(function(b){return b.value===id&&b.checked;}); }
function price(ids){ var s=0,p=0; ids.forEach(function(m){ s+=SU.m[m].price; }); SU.tiers.forEach(function(x){ if(ids.length>=x[0]&&x[1]>p) p=x[1]; }); return {sum:s,pct:p,price:Math.min(Math.floor(s*(100-p)/100),SU.erp)}; }
function draw(){
  boxes.forEach(function(b){ var m=SU.m[b.value], ok=!m.of.length||m.of.some(have), mine=owned.indexOf(b.value)>=0; if(!ok&&!mine) b.checked=false; b.disabled=mine||!ok; var l=b.closest('.pick'); l.classList.toggle('off',!ok&&!mine); l.classList.toggle('on',b.checked||mine); l.classList.toggle('own',mine); });
  var ids=picked(), all=owned.concat(ids), q=price(all), old=price(owned), lst=0; ids.forEach(function(m){ lst+=SU.m[m].list; });
  var due=owned.length?Math.max(ids.length?1:0,q.price-old.price):q.price;
  $('bd-title').textContent=owned.length?'Adding to your system':'Your system';
  $('bd-list').innerHTML=(owned.length?'<li class="muted">You have '+owned.length+' module'+(owned.length===1?'':'s')+' already</li>':'')+(ids.length?ids.map(function(m){return '<li>'+SU.m[m].name.replace(/&/g,'&amp;')+'<span>'+fmt(SU.m[m].price)+'</span></li>';}).join(''):'<li class="muted">Nothing ticked yet.</li>');
  var s=0; ids.forEach(function(m){ s+=SU.m[m].price; }); $('bd-sum').textContent=fmt(s); $('bd-pct').textContent=q.pct+'%'; $('bd-pctl').textContent='System discount ('+all.length+' module'+(all.length===1?'':'s')+')';
  $('bd-price').textContent=fmt(due); $('bd-save').textContent=ids.length&&lst>due?'Once-off. You save '+fmt(lst-due)+' on the original prices.':'Once-off. No monthly fee.';
  var nx=SU.tiers.filter(function(x){return x[0]>all.length;})[0], h='';
  if(!owned.length&&ids.length<SU.min) h='Tick at least '+SU.min+' to build a system. For one tool alone, use the shop.';
  else if(q.price>=SU.erp) h='At this size the '+SU.erpName+' gives you every tool and add-on for '+fmt(SU.erp)+'.';
  else if(nx) h='Add '+(nx[0]-all.length)+' more for '+nx[1]+'% off.';
  $('bd-hint').textContent=h;
  var ok=ids.length&&(owned.length||ids.length>=SU.min), go=$('bd-go'); go.setAttribute('aria-disabled',ok?'false':'true'); go.href=ok?'checkout.html#suite:'+ids.join(','):'checkout.html';
  if(owned.length&&ids.length){ clearTimeout(t); t=setTimeout(quote,300); } else if(!owned.length){ try{ sessionStorage.removeItem('as_up'); }catch(e){} }
}
function quote(){ var ids=picked(); fetch((C.api||'/api/')+'quote.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:$('bd-key').value,modules:ids})}).then(function(r){return r.json();}).then(function(j){
    if(j.error){ $('bd-msg').textContent=j.error; return; } $('bd-price').textContent=fmt(j.price); try{ sessionStorage.setItem('as_up',JSON.stringify({pass:j.pass,mods:j.modules,price:j.price,licensee:j.licensee,email:j.email})); }catch(e){} }).catch(function(){}); }
boxes.forEach(function(b){ b.addEventListener('change',draw); });
$('bd-go').addEventListener('click',function(ev){ if(this.getAttribute('aria-disabled')==='true') ev.preventDefault(); });
$('bd-load').addEventListener('click',function(){ var m=$('bd-msg');
  if(!C.paystackKey){ m.textContent='Adding to a system is not switched on yet: this is the staging copy of the store.'; return; }
  m.textContent='Looking up your system…';
  fetch((C.api||'/api/')+'quote.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:$('bd-key').value,modules:[]})}).then(function(r){return r.json();}).then(function(j){
    if(j.error){ m.textContent=j.error; return; } owned=j.owned||[]; m.textContent='Licensed to '+j.licensee+'. Your modules are ticked. Tick the ones to add.'; draw(); }).catch(function(){ m.textContent='The store could not be reached. Try again.'; }); });
draw();
})();'''

PRICES_JS = r'''/* Prices come from the admin area (Products), not from this page. Every price is tagged data-pr; this swaps in the live figures,
   and what is written in the page shows if they never arrive. The order service charges from the same figures. */
(function(){
var C=window.STORE_CONFIG||{}, ENDS=0, SKEW=0, TIMER=0; if(!window.fetch) return;
function tick(){
  var els=document.querySelectorAll('[data-cd]'), i, el, now=Date.now()+SKEW;
  if(!ENDS||ENDS*1000<=now){ for(i=0;i<els.length;i++) els[i].hidden=true; if(ENDS){ ENDS=0; setTimeout(load,1500); } return; }
  var s=Math.floor(ENDS-now/1000), d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), x=s%60, z=function(n){return (n<10?'0':'')+n;};
  var t='Offer ends in '+(d>0?d+'d '+z(h)+'h '+z(m)+'m '+z(x)+'s':z(h)+':'+z(m)+':'+z(x));
  for(i=0;i<els.length;i++){ el=els[i]; el.textContent=el.className.indexOf('cdbox')>-1?t:(d>0?d+'d '+z(h)+'h '+z(m)+'m':z(h)+':'+z(m)+':'+z(x)); el.hidden=false; if(s<3600) el.classList.add('hot'); else el.classList.remove('hot'); }
}
function load(){ fetch((C.api||'/api/')+'prices.php',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
  if(!j||!j.products||!j.rent) return;
  var f=function(n){return j.symbol+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');}, low=1e9, id;
  for(id in j.products) if(j.products[id].price<low) low=j.products[id].price;
  var P=window.STORE_PRODUCTS; if(P) for(id in j.products) if(P[id]){ P[id].price=j.products[id].price; P[id].list=j.products[id].list; }
  if(P&&j.types) for(id in j.types) if(P[id]){ P[id].price=j.types[id].price; P[id].list=j.types[id].list; }
  if(window.STORE_RENT){ window.STORE_RENT.price=j.rent.price; window.STORE_RENT.list=j.rent.list; if(j.rentBy) window.STORE_RENT.by=j.rentBy; }
  Array.prototype.forEach.call(document.querySelectorAll('[data-pr]'),function(el){
    var k=el.getAttribute('data-pr'), a=k.split(':'), pr=j.products[a[0]];
    if(k==='low'){ el.textContent=f(low); return; }
    if(k==='promo'){ if(j.promo===null||j.promo===undefined) return; if(j.promo===''){ el.hidden=true; } else { var o=j.offer; el.textContent=''; if(o&&o.name){ var bb=document.createElement('b'); bb.textContent=o.name; el.appendChild(bb); el.appendChild(document.createTextNode(' '+o.text)); } else el.textContent=j.promo; var cs=document.createElement('span'); cs.className='cd'; cs.setAttribute('data-cd',''); cs.hidden=true; el.appendChild(cs); el.hidden=false; } return; }
    if(a[0]==='rent'||a[0]==='renterp'){ var rs=a[0]==='renterp'&&j.rentBy&&j.rentBy.erp?j.rentBy.erp:j.rent, rv=a[1]==='now'?rs.price:rs.list; el.textContent=f(rv); if(a[1]==='list'&&el.parentNode&&el.parentNode.tagName==='S') el.parentNode.hidden=!(rs.list>rs.price); return; }
    if(!pr) return;
    if(a[1]==='now'){ el.textContent=f(pr.price); return; }
    var sale=pr.list>pr.price; el.hidden=!sale; if(!sale) return;
    if(a[1]==='list') el.textContent=f(pr.list);
    else if(a[1]==='off') el.textContent=Math.floor((pr.list-pr.price)*100/pr.list)+'% off';
  });
  ENDS=+j.ends||0; SKEW=(+j.now||0)*1000-Date.now(); tick(); if(!TIMER) TIMER=setInterval(tick,1000);
  if(j.layout){ var cl=document.documentElement.getAttribute('data-lay'), ok=false; try{ localStorage.setItem('accsoft-lay',j.layout); ok=localStorage.getItem('accsoft-lay')===j.layout; }catch(e){}
    if(j.layout!==cl){ if(ok){ location.reload(); return; } document.documentElement.setAttribute('data-lay',j.layout); } }
  window.PRICES_READY=true; try{ window.dispatchEvent(new Event('prices:ready')); }catch(e){}
}).catch(function(){}); }
load();
})();
'''

STORE_JS = r'''/* Accounting Software checkout. Needs config.js: STORE_CONFIG = { paystackKey: 'pk_test_…', api: 'https://…/api/' }.
   With no key the page takes no money and says so. The order service checks every payment with Paystack before it
   issues a licence, so nothing here is trusted on its own. */
(function(){
var C=window.STORE_CONFIG||{}, P=window.STORE_PRODUCTS||{}, CUR=window.STORE_CUR||{code:'ZAR',symbol:'R'};
var $=function(s){return document.getElementById(s);}, id=(location.hash||'').slice(1), SU=window.STORE_SUITE, mods=null, up=null, wantRent=/:rent$/.test(id);
id=id.replace(/:rent$/,'');
if(wantRent){ location.replace('web/#rent='+encodeURIComponent(id)); return; }   /* renting happens in the web version: sign up or sign in there */
if(id.indexOf('suite:')===0&&SU){ mods=id.slice(6).split(',').filter(function(m){return SU.m[m];}); id='suite';
  try{ up=JSON.parse(sessionStorage.getItem('as_up')||'null'); }catch(e){} if(up&&(!up.pass||up.mods.join()!==mods.join())) up=null;
  var sum=0, lst=0, pct=0; mods.forEach(function(m){ sum+=SU.m[m].price; lst+=SU.m[m].list; }); SU.tiers.forEach(function(t){ if(mods.length>=t[0]&&t[1]>pct) pct=t[1]; });
  var pr=up?up.price:Math.min(Math.floor(sum*(100-pct)/100),SU.erp);
  if(up||mods.length>=SU.min) P.suite={name:up?'Modules for your '+SU.name:SU.name,price:pr,list:up?pr:lst};
  var ul=$('co-mods'); ul.hidden=false; mods.forEach(function(m){ var li=document.createElement('li'); li.textContent=SU.m[m].name; ul.appendChild(li); }); }
var p=P[id]; var T=function(e,x){ try{ window.track&&window.track(e,x); }catch(_){} }; var _f=0; document.addEventListener('focusin',function(ev){ if(!_f&&ev.target&&/^(co-name|co-email)$/.test(ev.target.id)){ _f=1; T('form',id); } }); document.addEventListener('change',function(ev){ if(ev.target&&ev.target.id==='co-agree'&&ev.target.checked) T('agree',id); });
var msg=function(t,err){ var m=$('co-msg'); m.textContent=t; m.className='msg'+(err?' err':''); };
if(up){ $('co-name').value=up.licensee||''; $('co-name').readOnly=true; if(up.email) $('co-email').value=up.email; }
if(!p){ $('co-prod').textContent='No tool chosen'; $('co-pay').disabled=true; msg('Choose a tool in the shop first.',true); return; }
var fmt=function(n){ return CUR.symbol+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,','); };
var RN=window.STORE_RENT||null, rentOK=!!RN&&id!=='suite'&&!up&&id.indexOf('type-')!==0;
$('co-plans').hidden=true;   /* renting is done in the web version */
var isRent=function(){ var r=document.querySelector('input[name=plan]:checked'); return rentOK&&!!r&&r.value==='rent'; };
var same=!C.chargeCurrency||C.chargeCurrency===CUR.code, chargeCur=same?CUR.code:C.chargeCurrency, rate=same?1:(+C.rate||1);
var charge=same?p.price:Math.ceil(p.price*rate);
if(RN&&RN.by&&RN.by[id]) Array.prototype.forEach.call(document.querySelectorAll('#co-plans [data-pr],#co-rentnote [data-pr]'),function(el){ var k=el.getAttribute('data-pr'); el.setAttribute('data-pr',k.replace('rent:','renterp:')); el.textContent=fmt(k.indexOf(':now')>-1?RN.by[id].price:RN.by[id].list); });
var LD=null;
function paint(){
  var r=isRent(), pr=$('co-price'), R=(RN&&RN.by&&RN.by[id])||RN, amt=r?R.price:p.price, list=r?R.list:p.list;
  if(r&&LD&&LD.pct<100){ amt=LD.price; list=R.list; }
  pr.textContent=fmt(amt);
  if(list>amt){ var w=document.createElement('s'); w.textContent=fmt(list); pr.appendChild(document.createTextNode(' ')); pr.appendChild(w); }
  if(r){ var m=document.createElement('small'); m.textContent=' a month'; pr.appendChild(m); }
  $('co-once').textContent=r?'Rented month by month. Cancel any time.':'Pay once, keep it for good.';
  var cc=same?null:Math.ceil(amt*rate), cv=$('co-conv');
  if(cc){ cv.hidden=false; cv.textContent='Your card is charged '+(C.chargeSymbol||chargeCur+' ')+cc+' ('+chargeCur+')'+(r?' each month':'')+', about '+fmt(amt)+'.'; } else cv.hidden=true;
  $('co-more').hidden=!r||!LD||LD.n<2; $('co-grpset').hidden=!LD||LD.n<2;
  $('co-rentnote').hidden=!r; $('co-pay').textContent=r?'Rent with Paystack':'Pay with Paystack';
  $('co-title').textContent=(r?'Rent ':'Buy ')+p.name; document.title=(r?'Rent ':'Buy ')+p.name;
}
$('co-prod').textContent=p.name; paint(); T('co',id+(wantRent?':rent':''));
var repriced=function(){ charge=same?p.price:Math.ceil(p.price*rate); paint(); }; window.addEventListener('prices:ready',repriced); if(window.PRICES_READY) repriced();
Array.prototype.forEach.call(document.querySelectorAll('input[name=plan]'),function(x){ x.addEventListener('change',paint); });
var ldT=null, ldFor='';
function ladder(){ var e=($('co-email').value||'').trim(); if(!isRent()||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){ if(LD){ LD=null; paint(); } return; } if(e===ldFor) return; clearTimeout(ldT);
  ldT=setTimeout(function(){ ldFor=e; fetch((C.api||'/api/')+'plan.php?product='+encodeURIComponent(id)+'&email='+encodeURIComponent(e)).then(function(r){return r.ok?r.json():null;}).then(function(j){ if(!j||!j.pct) return; LD=j;
    $('co-more').hidden=false; $('co-ladder').textContent=j.n<2?'':'This will be your company number '+j.n+'. It costs '+j.pct+'% of the normal rent: '+fmt(j.price)+' a month.'; paint(); }).catch(function(){}); },350); }
$('co-email').addEventListener('input',ladder); $('co-email').addEventListener('change',ladder);
Array.prototype.forEach.call(document.querySelectorAll('input[name=plan]'),function(x){ x.addEventListener('change',ladder); });
Array.prototype.forEach.call(document.querySelectorAll('input[name=grp]'),function(x){ x.addEventListener('change',function(){ $('co-grpname').hidden=x.value!=='yes'||!x.checked; }); });
function setRate(cur,rt){ if(!cur||cur===CUR.code||!(rt>0)) return; chargeCur=cur; rate=rt; same=false; charge=Math.ceil(p.price*rt); paint(); }
if(C.paystackKey&&window.fetch){ fetch((C.api||'/api/')+'mode.php',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){ if(j&&j.mode==='test'&&j.key){ C.paystackKey=j.key; var b=document.createElement('div'); b.setAttribute('role','status'); b.style.cssText='position:sticky;top:0;z-index:50;background:#F6C945;color:#2A2100;text-align:center;padding:9px 12px;font:600 14px/1.3 system-ui,sans-serif'; b.textContent='Test mode: no real money is taken. Use a Paystack test card.'; document.body.insertBefore(b,document.body.firstChild); } }).catch(function(){}); }
if(C.paystackKey&&window.fetch){ fetch((C.api||'/api/')+'rates.php').then(function(r){return r.ok?r.json():null;}).then(function(j){ if(j) setRate(j.chargeCurrency,+j.rate); }).catch(function(){}); }
if(!C.paystackKey){ msg('Payments are not switched on yet: this is the staging copy of the store. No money can be taken here.'); }
$('co-form').addEventListener('submit',function(ev){ ev.preventDefault();
  var name=$('co-name').value.trim(), email=$('co-email').value.trim();
  if(name.length<2){ msg('Enter the name the licence is for.',true); $('co-name').focus(); return; }
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ msg('Enter a valid email address.',true); $('co-email').focus(); return; }
  if(!$('co-agree').checked){ msg('Tick the box to agree to the terms before paying.',true); $('co-agree').focus(); return; }
  if(isRent()&&(document.querySelector('input[name=grp]:checked')||{}).value==='yes'&&!($('co-grp').value||'').trim()){ msg('Type the name of the group, or choose No.',true); $('co-grp').focus(); return; }
  if(!C.paystackKey){ msg('Payments are not switched on yet. Your details look right; nothing was charged.'); return; }
  var btn=$('co-pay'); btn.disabled=true; msg('Opening Paystack…'); T('pay',id+(isRent()?':rent':''));
  var s=document.createElement('script'); s.src='https://js.paystack.co/v2/inline.js';
  s.onerror=function(){ btn.disabled=false; msg('Paystack could not be loaded. Check your connection and try again.',true); };
  var rent=isRent();
  s.onload=function(){
    var meta={ product:id, licensee:name, basis:((document.querySelector('input[name=basis]:checked')||{}).value||'ifrs'), agreed:window.STORE_TERMS||'yes', plan:rent?'rent':'own', grp:(rent&&(document.querySelector('input[name=grp]:checked')||{}).value==='yes')?($('co-grp').value||'').trim():undefined, modules:mods?mods.join(','):undefined, upgrade:up?up.pass:undefined, custom_fields:[{display_name:'Tool',variable_name:'tool',value:p.name},{display_name:'Licensed to',variable_name:'licensee',value:name}] };
    var fail=function(t){ T('err',id); btn.disabled=false; msg(t,true); };
    var open=function(extra){ try{ T('popup',id); var o={ key:C.paystackKey, email:email, metadata:meta,
        onSuccess:function(t){ msg('Payment received. Preparing your download…'); location.href=(C.api||'/api/')+'order.php?reference='+encodeURIComponent(t.reference); },
        onCancel:function(){ T('cancel',id); btn.disabled=false; msg('Payment cancelled. Nothing was charged.'); },
        onError:function(e){ fail('The payment did not go through: '+((e&&e.message)||'please try again')+'.'); } };
      for(var k in extra) o[k]=extra[k]; new PaystackPop().newTransaction(o); }
      catch(e){ fail('Paystack could not start. Please try again.'); } };
    if(!rent){ fetch((C.api||'/api/')+'prices.php',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
        var x=j&&((j.products&&j.products[id])||(j.types&&j.types[id])); if(!x||up||id==='suite') return false;
        var old=p.price; p.price=x.price; p.list=x.list; charge=same?p.price:Math.ceil(p.price*rate); paint();
        if(x.price>old){ fail('The offer has just ended, so the price is now '+fmt(x.price)+'. Check it, then press Pay again.'); return true; } return false; })
      .catch(function(){ return false; }).then(function(stop){ if(!stop) open({ amount:charge*100, currency:chargeCur }); }); return; }
    fetch((C.api||'/api/')+'plan.php?product='+encodeURIComponent(id)+'&email='+encodeURIComponent(email)).then(function(r){ return r.ok?r.json():null; }).then(function(j){ if(!j||!j.plan) throw 0; open({ plan:j.plan, currency:j.currency }); }).catch(function(){ fail('The monthly rental could not be set up just now. Please try again in a moment.'); });
  };
  document.head.appendChild(s); });
})();
'''

TRACK_JS = r'''/* Accounting Software visit statistics. No cookies, no address kept; the only thing saved in the browser is the staff opt-out marker (see exclude.html). Sends a few small
   messages to api/t.php (page opened, a checkout step reached, time on page). Does nothing when the browser says Do Not Track. */
(function(){
var C=window.STORE_CONFIG||{}, N=navigator;
function ign(){ try{ return localStorage.getItem('as_ignore')==='1'; }catch(e){ return false; } }
if(N.doNotTrack==='1'||window.doNotTrack==='1'||N.globalPrivacyControl||location.protocol==='file:'||ign()) { window.track=function(){}; return; }
var base=(C.api||'/api/'); if(base.slice(-1)!=='/') base+='/'; var url=base+'t.php';
function send(o){ try{ var b=JSON.stringify(o); if(N.sendBeacon&&N.sendBeacon(url,new Blob([b],{type:'text/plain'}))) return; fetch(url,{method:'POST',body:b,keepalive:true,mode:'cors',headers:{'Content-Type':'text/plain'}}).catch(function(){}); }catch(e){} }
var path=location.pathname.replace(/index\.html$/,'')||'/', web=/^\/web(\/|$)/.test(path);
window.track=function(e,x){ send({e:e,p:path,x:x==null?'':String(x)}); };
send({e:web?'wv':'pv',p:path,q:location.search,r:document.referrer});   /* the web version's own app is counted apart, so people who sign in each day do not skew the shop's visitors and buy rate */
var t0=Date.now(), mx=0, sent=0;
function sc(){ var h=document.documentElement, d=(h.scrollHeight-h.clientHeight); var v=d>0?Math.round(100*(window.pageYOffset||h.scrollTop)/d):100; if(v>mx) mx=v; }
window.addEventListener('scroll',sc,{passive:true});
function leave(){ if(sent||web) return; sent=1; sc(); send({e:'lv',p:path,x:Math.round((Date.now()-t0)/1000),s:mx}); }
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') leave(); else sent=0; });
window.addEventListener('pagehide',leave);
document.addEventListener('click',function(ev){ var a=ev.target&&ev.target.closest&&ev.target.closest('[data-t]'); if(a) window.track(a.getAttribute('data-t'),a.getAttribute('data-tx')||''); },true);
})();
'''


def learn_article(a):
    import learn
    parts = ''.join(f'<h2>{e(h)}</h2>{b}' for h, b in a['parts'])
    links = ''.join(f'<a class="btn ghost" href="{h}">{e(l)}</a>' for l, h in a['links'])
    exs = ''.join(f'<li><a href="{h}">{e(l)}</a></li>' for l, h in a.get('examples', []))
    exs = f'<h2>Worked examples</h2><p>Each of these starts from a real business situation and ends in journal entries under IFRS, IFRS for SMEs and US GAAP.</p><ul>{exs}</ul>' if exs else ''
    faq = ('<h2>Questions people ask</h2>' + ''.join(f'<h3>{e(q)}</h3><p>{e(an)}</p>' for q, an in a.get('faq', []))) if a.get('faq') else ''
    others = ''.join(f'<li><a href="{x["slug"]}.html">{e(x["h1"])}</a></li>' for x in learn.ARTICLES if x['slug'] != a['slug'])
    body = f"""<section class="fhero"><div class="wrap"><p class="crumb"><a href="../index.html">Home</a> / <a href="../learn.html">Learn</a></p><h1>{e(a['h1'])}</h1><p class="lead">{e(a['lead'])}</p></div></section>
<section class="blk"><div class="wrap"><article class="prose">{parts}{exs}<div class="prose-cta"><b>Try it yourself</b><p>Every system opens as a live demo with a sample company, before you pay anything.</p><p class="acts">{links}</p></div>{faq}<h2>More guides</h2><ul>{others}</ul></article></div></section>"""
    return page(a['title'], a['desc'], body, root='../', here='learn')

LEARN_SETS = [
 ('choose', 'Choosing accounting software', 'Own or rent, offline or online, and what to check before you pay.',
  ['buy-or-rent-accounting-software', 'offline-vs-online-accounting-software', 'accounting-software-without-subscription', 'best-offline-accounting-software-for-small-business', 'how-to-choose-ifrs-compliant-accounting-software', 'ifrs-financial-reporting-software', 'all-in-one-erp-accounting-software']),
 ('business', 'Software for your kind of business', 'What each type of business needs from its accounting system.',
  ['accounting-software-for-retail-and-trading', 'accounting-software-for-manufacturing', 'accounting-software-for-hotels-and-guest-houses', 'accounting-software-for-schools-and-nurseries', 'accounting-software-for-clinics-and-medical-practices', 'accounting-software-for-accounting-firms-and-practices', 'accounting-software-for-nonprofits-and-ngos']),
 ('reporting', 'Reporting and standards', 'What changes in your statements, and what a good monthly pack contains.',
  ['ifrs-18-for-small-companies', 'ifrs-vs-us-gaap-financial-statements', 'management-accounts-pack', 'non-profit-accounting-restricted-funds', 'equity-method-investment-in-associates-example']),
]
LH_SEC = {'choose': 'cart', 'business': 'brief', 'reporting': 'chart'}
LH_IC = {'buy-or-rent-accounting-software': 'repeat', 'offline-vs-online-accounting-software': 'offline', 'accounting-software-without-subscription': 'tag', 'best-offline-accounting-software-for-small-business': 'check', 'how-to-choose-ifrs-compliant-accounting-software': 'shield',
 'accounting-software-for-retail-and-trading': 'cart', 'accounting-software-for-manufacturing': 'factory', 'accounting-software-for-hotels-and-guest-houses': 'bed', 'accounting-software-for-schools-and-nurseries': 'school', 'accounting-software-for-clinics-and-medical-practices': 'heart', 'accounting-software-for-accounting-firms-and-practices': 'brief', 'accounting-software-for-nonprofits-and-ngos': 'globe',
 'ifrs-18-for-small-companies': 'doc', 'ifrs-vs-us-gaap-financial-statements': 'scales', 'management-accounts-pack': 'chart', 'non-profit-accounting-restricted-funds': 'list'}
def learn_index():
    import learn
    by = {a['slug']: a for a in learn.ARTICLES}
    assert all(x in by for _, _, _, L in LEARN_SETS for x in L), 'learn set names an article that does not exist'
    assert sorted(x for _, _, _, L in LEARN_SETS for x in L) == sorted(by), 'every guide must sit in one learn section'
    def sec(k, h, d, L):
        cards = ''.join(f'<a class="lh-c" href="learn/{x}.html">{ic(LH_IC.get(x, LH_SEC[k]), "ic cardic")}<b>{e(by[x]["h1"])}</b><span>{e(by[x]["lead"].split(". ")[0].rstrip(".") + ".")}</span><i>Read the guide</i></a>' for x in L)
        return f'<section class="lh-s" id="{k}"><div class="wrap"><div class="lh-h"><h2>{ic(LH_SEC[k], "ic hic")}{e(h)}</h2><p>{e(d)}</p></div><div class="lh-g">{cards}</div></div></section>'
    topics = ''.join(
        f'<div class="lh-t"><h3>{e(l)}<small>{(lambda n: f"{n} guide" + ("" if n == 1 else "s"))(sum(1 for t in IF.TOPICS if t["group"] == k))}</small></h3><ul>' + ''.join(f'<li><a href="{AP["dir"]}/{t["slug"]}.html">{e(t["title"])}</a></li>' for t in IF.TOPICS if t['group'] == k) + '</ul></div>'
        for k, l in IF.GROUPS)
    nh = sum(len(v) for v in HARD.values())
    body = f"""<section class="fhero"><div class="wrap"><h1>Learn</h1><p class="lead">Free books, worked examples and plain guides on IFRS, US GAAP, management accounts and choosing accounting software. Nothing to sign up for.</p>
<div class="jump ici"><a href="#ebook">{ic("download")}Free eBook</a><a href="#applied">{ic("book")}Worked examples</a><a href="#choose">{ic("cart")}Choosing software</a><a href="#business">{ic("brief")}By business</a><a href="#reporting">{ic("chart")}Reporting</a></div></div></section>
<div id="ebook">{EBOOK}</div>
<section class="lh-s" id="applied"><div class="wrap"><div class="lh-h"><h2>{ic('book', 'ic hic')}Applied IFRS &amp; US GAAP: worked examples</h2><p>{len(IF.TOPICS)} free guides. Each starts with something that happened in a business, ends with the journal entries, and then works through the {nh} difficult points. Full IFRS, IFRS for SMEs and US GAAP side by side.</p></div>
<div class="lh-tg">{topics}</div><p class="lh-more"><a class="btn ghost" href="{AP['index']}">See all {len(IF.TOPICS)} guides with their questions</a></p></div></section>
{''.join(sec(*x) for x in LEARN_SETS)}
<section class="lh-end"><div class="wrap"><h2>Ready to see it work?</h2><p>Every system opens as a live demo with a sample company, before you pay anything.</p><p class="acts"><a class="btn" href="find.html">Help me choose</a><a class="btn ghost" href="shop.html">See the shop</a></p></div></section>"""
    return page('Learn: free eBook, IFRS and US GAAP guides, and accounting software advice', 'Learn IFRS and US GAAP with a free eBook and 31 worked guides, and get plain advice on choosing accounting software for your kind of business.', body, here='learn')

SEO = {
 'index.html': ('Offline accounting software to own or rent from $7 a month', 'Complete offline accounting software for retail, manufacturing, contractors, services and accounting firms. Own it once or rent from $7 a month. Try a live demo.'),
 'shop.html': ('Buy accounting software: a system for every business', 'Pick the accounting system for your business: retail, manufacturing, projects, services or an accounting practice, or the All-in-One ERP. Own it or rent it.'),
 'find.html': ('Which accounting software for my business? Find your system', 'Not sure which system to buy? Type your kind of business, from a bakery to a builder to a clinic, or answer two questions, and see the Accounting Software system that fits.'),
 'features.html': ('Offline accounting software features, to own or rent', 'Keep your books on your own computer or server, with no internet needed and no subscription lock-in. See how buying works, what you get and how it compares with online software.'),
 'online.html': ('Sign in to the web version or rent a system from $7 a month', 'Sign in to your accounting software in the browser, or rent a system from $7 a month. Works on any computer or phone, with an Android app.'),
 'about-web.html': ('Web-based accounting software with IFRS and US GAAP, from $7 a month', 'Use complete accounting software in your browser with nothing to install. Sign in from any device, daily backups, group accounts across companies, and an offline Windows version if you prefer.'),
 'sample-reports.html': ('Sample IFRS and US GAAP financial statements and management accounts', 'See real IFRS and US GAAP financial statements and a management accounts pack, produced by the software from a sample company. Download the PDF pack.'),
}
def _clip(t, n=158):
    t = ' '.join(t.split()); return t if len(t) <= n else t[:n - 1].rsplit(' ', 1)[0].rstrip(',;:') + '.'

# Search-phrased titles for the worked examples people actually look up (the page's own words stay as they are)
APPLIED_KW = {
 'owning-a-third-of-another-company': ('Investment in associate: equity method example', 'Worked example of an investment in an associate under the equity method: share of profit, dividends and journal entries under IFRS, IFRS for SMEs and US GAAP.'),
 'a-joint-venture-with-a-partner': ('Joint venture accounting: IFRS 11 joint arrangement example', 'How to account for a joint venture or joint operation under IFRS 11, IFRS for SMEs and US GAAP, with worked numbers and journal entries.'),
 'what-fair-value-means-in-practice': ('Fair value measurement explained: IFRS 13 example', 'What fair value means in practice under IFRS 13 and US GAAP ASC 820: the three-level hierarchy with a worked example and journal entries.'),
 'lease-a-vehicle': ('IFRS 16 lease accounting example with journal entries', 'A five-year vehicle lease worked through under IFRS 16, IFRS for SMEs and US GAAP ASC 842, with the right-of-use asset, lease liability and journal entries.'),
 'laying-out-the-income-statement': ('IFRS 18 income statement example and categories', 'A worked IFRS 18 income statement layout showing the operating profit subtotal and the investing, financing and income tax categories.'),
 'owning-most-of-another-company': ('Consolidation example: subsidiary under IFRS 10', 'A worked consolidation of an 80% owned subsidiary: goodwill, non-controlling interest and eliminations under IFRS 10 and US GAAP.'),
 'buying-a-business': ('Business combination and goodwill example under IFRS 3', 'How to account for buying a business: fair values, goodwill calculation and journal entries under IFRS 3, IFRS for SMEs and US GAAP ASC 805.'),
 'slow-paying-customers': ('Expected credit loss example: IFRS 9 bad debt provision', 'A worked provision for doubtful debts using the IFRS 9 expected credit loss approach, with US GAAP CECL compared and journal entries.'),
 'where-did-the-cash-go': ('Cash flow statement example: profit versus cash', 'A worked cash flow statement showing why a profitable business can see its bank balance fall, under IFRS, IFRS for SMEs and US GAAP.'),
 'a-machine-that-no-longer-earns-its-keep': ('Impairment of assets example: IAS 36 recoverable amount', 'A worked impairment test under IAS 36 with recoverable amount, the loss entry and US GAAP ASC 360 compared.'),
 'stock-that-will-not-sell': ('Inventory write-down example: net realisable value under IAS 2', 'A worked inventory write-down to net realisable value under IAS 2, IFRS for SMEs and US GAAP, with journal entries and reversals.'),
 'tax-allowances-faster-than-depreciation': ('Deferred tax example: IAS 12 timing difference', 'A worked deferred tax liability under IAS 12 when tax allowances run ahead of depreciation, with US GAAP ASC 740 compared.'),
 'government-grant-for-equipment': ('Government grant accounting example under IAS 20', 'How to account for a government grant towards equipment under IAS 20, IFRS for SMEs and US GAAP, with worked journal entries.'),
 'earnings-per-share': ('Earnings per share example: basic and diluted EPS under IAS 33', 'A worked calculation of basic and diluted earnings per share under IAS 33 and US GAAP ASC 260.'),
 'warranties-and-legal-claims': ('Provisions and contingent liabilities example under IAS 37', 'A worked warranty provision and a legal claim under IAS 37, IFRS for SMEs and US GAAP ASC 450, with journal entries.'),
 'shares-or-options-for-staff': ('Share-based payment example: staff share options under IFRS 2', 'A worked share option expense for staff under IFRS 2, IFRS for SMEs and US GAAP ASC 718, with journal entries.'),
 'selling-off-part-of-the-business': ('Discontinued operations and held for sale example under IFRS 5', 'A worked disposal group classified as held for sale and a discontinued operation under IFRS 5 and US GAAP.'),
 'crops-and-livestock': ('Biological assets example: IAS 41 agriculture accounting', 'A worked herd valuation under IAS 41 showing growth and fair value changes through profit or loss, with IFRS for SMEs and US GAAP compared.'),
 'a-building-rented-out': ('Investment property accounting example under IAS 40', 'A worked investment property under IAS 40, IFRS for SMEs and US GAAP, comparing the cost model with fair value.'),
}
def seo_for(n):
    if n in SEO: return SEO[n]
    if n.startswith(AP['dir'] + '/') and n[len(AP['dir'])+1:-5] in APPLIED_KW:
        return APPLIED_KW[n[len(AP['dir'])+1:-5]]
    if n.startswith('product/'):
        pid = n[8:-5]; p = next((x for x in ALL if x['id'] == pid), None)
        if p:
            import sell
            sl = sell.SELL.get(pid)
            lead = sl['promise'] if sl else p['tagline']
            return (_clip(f"{p['name']}: offline accounting software, own or rent", 62), _clip(lead + ' Own it or rent it. Live demo.'))
    return None
ONLINE_FAQ = [('I forgot my password', 'On the sign-in page, type your email address and choose Set or reset my password. We email you a link.'), ('Which email address do I use?', 'Your own. It is your login, and it is also the address the rental receipts and renewal reminders go to.'), ('Can I use the Windows program too?', 'The Windows program is a separate one-off purchase. A web company can be downloaded and opened in it.'), ('Does it work on a phone?', 'Yes, in any modern browser, and it can be installed on a phone or computer like an app. A larger screen is easier for accounting work.'), ('How do I cancel?', 'In the portal. The rental runs to the end of the month you have paid for, plus 7 days.')]
def jsonld(n, url, title=''):
    import json as J
    org = {'@type': 'Organization', '@id': ST['url'] + '/#org', 'name': ST['name'], 'url': ST['url'], 'logo': ST['url'] + '/logo.png', 'image': ST['url'] + '/og.png', 'description': 'Offline accounting software for Windows that you can own or rent from $7 a month, with a system made for each type of business: general business, trading, production, projects, services, professional practices and non-profits.', 'contactPoint': {'@type': 'ContactPoint', 'contactType': 'customer support', 'email': ST['email']}, 'email': ST['email'], 'parentOrganization': {'@type': 'Organization', 'name': ST['owner']}}
    out = []
    if n == 'index.html':
        out += [dict(org, **{'@context': 'https://schema.org'}), {'@context': 'https://schema.org', '@type': 'WebSite', 'name': ST['name'], 'url': ST['url'] + '/', 'publisher': {'@id': ST['url'] + '/#org'}}]
    elif n not in ('checkout.html', 'portal.html', 'support.html'):
        crumbs = [('Home', ST['url'] + '/')]
        if n.startswith('product/'): crumbs += [('Shop', ST['url'] + '/shop.html')]
        if n.startswith('learn/'): crumbs += [('Learn', ST['url'] + '/learn.html')]
        if n.startswith(AP['dir'] + '/'): crumbs += [('IFRS & US GAAP', ST['url'] + '/' + AP['index'])]
        crumbs.append((title, url))
        out.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': nm, 'item': u} for i, (nm, u) in enumerate(crumbs)]})
    if n == 'about-web.html':
        out.append({'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': ST['name'] + ' web version', 'description': 'Accounting software you use in your browser, with IFRS or US GAAP, daily backups and group accounts.', 'applicationCategory': 'BusinessApplication', 'operatingSystem': 'Any device with a web browser', 'url': url, 'publisher': {'@id': ST['url'] + '/#org'}, 'offers': {'@type': 'Offer', 'price': '7', 'priceCurrency': ST['currency'], 'availability': 'https://schema.org/InStock', 'url': url, 'priceSpecification': {'@type': 'UnitPriceSpecification', 'price': '7', 'priceCurrency': ST['currency'], 'unitText': 'MONTH'}}})
        out.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': an}} for q, an in ONLINE_FAQ]})
    if n == AP['index']: out.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': an}} for q, an in GUIDE_FAQ]})
    if n.startswith(AP['dir'] + '/'):
        t = next((x for x in IF.TOPICS if x['slug'] == n.split('/')[1][:-5]), None)
        if t:
            out.append({'@context': 'https://schema.org', '@type': 'Article', 'headline': t['title'], 'description': t['ask'], 'about': t['short'], 'dateModified': __import__('datetime').date.today().isoformat(), 'mainEntityOfPage': url, 'author': {'@id': ST['url'] + '/#org'}, 'publisher': {'@id': ST['url'] + '/#org'}, 'image': ST['url'] + '/og.png'})
            hp = HARD.get(t['slug']) or []
            if hp: out.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': t['ask'], 'acceptedAnswer': {'@type': 'Answer', 'text': in_short(t)}}] + [{'@type': 'Question', 'name': p['h'], 'acceptedAnswer': {'@type': 'Answer', 'text': p['why'] + ' ' + p['how']}} for p in hp]})
    if n.startswith('learn/'):
        import learn
        a = next((x for x in learn.ARTICLES if x['slug'] == n[6:-5]), None)
        if a and a.get('faq'): out.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': an}} for q, an in a['faq']]})
        if a: out.append({'@context': 'https://schema.org', '@type': 'Article', 'headline': a['h1'], 'description': a['desc'], 'dateModified': __import__('datetime').date.today().isoformat(), 'mainEntityOfPage': url, 'author': {'@id': ST['url'] + '/#org'}, 'publisher': {'@id': ST['url'] + '/#org'}, 'image': ST['url'] + '/og.png'})
    if n.startswith('product/'):
        pid = n[8:-5]; p = next((x for x in ALL if x['id'] == pid), None)
        if p:
            import sell
            offers = [{'@type': 'Offer', 'name': 'Own it: pay once', 'price': str(p['price']), 'priceCurrency': ST['currency'], 'availability': 'https://schema.org/InStock', 'url': url}]
            if not p.get('addonOf'): offers.append({'@type': 'Offer', 'name': 'Rent it: per month', 'price': '7', 'priceCurrency': ST['currency'], 'availability': 'https://schema.org/InStock', 'url': url, 'priceSpecification': {'@type': 'UnitPriceSpecification', 'price': '7', 'priceCurrency': ST['currency'], 'unitText': 'MON'}})
            out.append({'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': p['name'], 'description': p['blurb'], 'applicationCategory': 'BusinessApplication', 'operatingSystem': 'Windows 10, Windows 11, Android', 'url': url, 'publisher': {'@id': ST['url'] + '/#org'}, 'offers': offers})
            sl = sell.SELL.get(pid)
            if sl and sl.get('faq'): out.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in sl['faq']]})
    return out

def clean_links(s):
    """Clean addresses: every link to one of our own pages drops the .html (shop.html becomes shop, index.html becomes the folder)."""
    def f(m):
        pre, name = m.group(1), m.group(2)
        if name == 'index': return pre if pre else './'
        return pre + name
    return re.sub(r'(?<![A-Za-z0-9_.-])((?:\.\./|\./)*(?:[A-Za-z0-9_-]+/)*)([A-Za-z0-9_-]+)\.html(?![A-Za-z0-9_])', f, s)

def main(out, shots=None):
    global HAS_DESIGNER; HAS_DESIGNER = bool(shots) and os.path.exists(os.path.join(shots, 'designer.png'))
    os.makedirs(os.path.join(out, 'product'), exist_ok=True); os.makedirs(os.path.join(out, 'learn'), exist_ok=True)
    PAGES = []; NOINDEX = ('checkout.html', 'portal.html', 'exclude.html', 'home-classic.html')
    def w(n, s):
        if n.endswith('.html'):   # every page says which address is its own, how it looks when shared, and carries the icon
            url = ST['url'] + '/' + ('' if n == 'index.html' else n[:-5]); root = '../' * n.count('/')
            ov = seo_for(n)
            if ov:
                s = re.sub(r'<title>.*?</title>', lambda m: f'<title>{e(ov[0])}</title>', s, count=1, flags=re.S); s = re.sub(r'<meta name="description" content=".*?">', lambda m: f'<meta name="description" content="{e(ov[1])}">', s, count=1, flags=re.S)
            t = re.search(r'<title>(.*?)</title>', s, re.S); d = re.search(r'<meta name="description" content="(.*?)"', s, re.S)
            import json as J
            ld = ''.join('<script type="application/ld+json">' + J.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in jsonld(n, url, html.unescape(t.group(1).split(' | ')[0]) if t else n))
            img = ST['url'] + '/og.png'
            head = f'<link rel="canonical" href="{url}"><link rel="icon" href="{root}favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#0F3D33"><meta property="og:type" content="website"><meta property="og:locale" content="en"><meta property="og:site_name" content="{e(ST["name"])}"><meta property="og:url" content="{url}">' \
                + (f'<meta property="og:title" content="{t.group(1)}">' if t else '') + (f'<meta property="og:description" content="{d.group(1)}">' if d else '') \
                + f'<meta property="og:image" content="{img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Accounting Software: offline accounting systems to own or rent"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{img}">' \
                + ('<meta name="robots" content="noindex">' if n in NOINDEX else '<meta name="robots" content="index,follow,max-image-preview:large">') + (ld if n not in NOINDEX else '')
            s = s.replace('</head>', head + '</head>', 1)
            s = clean_links(s)
            if n not in NOINDEX: PAGES.append(url)
        open(os.path.join(out, n), 'w', encoding='utf-8').write(s)
    shutil.copy(os.path.join(HERE, 'web', 'style.css'), out)
    cfg = os.path.join(HERE, 'web', 'config.js')
    w('config.js', open(cfg, encoding='utf-8').read() if os.path.exists(cfg) else "/* Paystack public key (pk_test_… while testing), the order service address, and what Paystack charges in.\n   Prices are shown in US dollars. A Paystack account outside Nigeria and Kenya cannot charge dollars, so the charge is\n   made in chargeCurrency at rate (the same two values as in the order service's config). */\nwindow.STORE_CONFIG={ paystackKey:'', api:'/api/', chargeCurrency:'ZAR', chargeSymbol:'R', rate:18.5 };\n")
    if shots:
        for p in PR:
            if os.path.exists(os.path.join(shots, p['id'] + '_dash.png')): SHOTS.add(p['id'])
        if os.path.exists(os.path.join(shots, 'hero_dash.png')): SHOTS.add('hero')
    w('store.js', STORE_JS); w('track.js', TRACK_JS); w('prices.js', PRICES_JS); w('reports.js', open(os.path.join(HERE, 'web', 'reports.js')).read()); w('index.html', index2()); w('online.html', web_online()); w('about-web.html', web_about()); w('sample-reports.html', sample_reports()); shutil.copytree(os.path.join(HERE, 'web', 'real'), os.path.join(out, 'real'), dirs_exist_ok=True); [os.remove(os.path.join(out, 'real', x)) for x in ('pages.json',) if os.path.exists(os.path.join(out, 'real', x))]; shutil.copy(os.path.join(HERE, 'web', 'sample-reports.pdf'), out) if os.path.exists(os.path.join(HERE, 'web', 'sample-reports.pdf')) else None; w('learn.html', learn_index()); [w('learn/' + a['slug'] + '.html', learn_article(a)) for a in __import__('learn').ARTICLES]; w('shop.html', shop()); w('find.html', find()); w('finder.js', open(os.path.join(HERE, 'web', 'finder.js'), encoding='utf-8').read()); w('features.html', features()); w('checkout.html', checkout()); w('licence.html', licence()); w('exclude.html', exclude_page()); w('home-classic.html', index()); w('support.html', support()); w('portal.html', portal())
    for k, _ in LG.PAGES: w(k + '.html', legal_page(k))
    w('developers.html', developers_page())
    w('guide.html', guide_page())
    fd = os.path.join(out, 'fonts'); shutil.rmtree(fd, ignore_errors=True); shutil.copytree(os.path.join(HERE, 'web', 'fonts'), fd)
    w(AP['index'], guide_index()); os.makedirs(os.path.join(out, AP['dir']), exist_ok=True)
    for t in IF.TOPICS: w(AP['dir'] + '/' + t['slug'] + '.html', guide_topic(t))
    for p in PR:
        if p['status'] == 'available': w('product/' + p['id'] + '.html', product(p))
    if shots and os.path.exists(os.path.join(shots, 'designer.png')):
        from PIL import Image
        os.makedirs(os.path.join(out, 'shots'), exist_ok=True); Image.open(os.path.join(shots, 'designer.png')).convert('RGB').save(os.path.join(out, 'shots', 'invoicing_design.jpg'), quality=82, optimize=True); DESIGN.add('invoicing')
        _inv = next((p for p in PR if p['id'] == 'invoicing'), None)
        if _inv: w('product/invoicing.html', product(_inv))
    if shots:
        from PIL import Image
        os.makedirs(os.path.join(out, 'shots'), exist_ok=True)
        for p in PR:
            f = os.path.join(shots, p['id'] + '_dash.png')
            if os.path.exists(f): Image.open(f).convert('RGB').save(os.path.join(out, 'shots', p['id'] + '.jpg'), quality=82, optimize=True)
        if os.path.exists(os.path.join(shots, 'hero_dash.png')): Image.open(os.path.join(shots, 'hero_dash.png')).convert('RGB').save(os.path.join(out, 'shots', 'hero.jpg'), quality=82, optimize=True)
    shutil.copy(os.path.join(HERE, 'web', 'app-home.jpg'), out)
    shutil.copy(os.path.join(HERE, 'web', 'og.png'), out) if os.path.exists(os.path.join(HERE, 'web', 'og.png')) else None
    shutil.copy(os.path.join(HERE, 'web', 'logo.png'), out) if os.path.exists(os.path.join(HERE, 'web', 'logo.png')) else None
    open(os.path.join(out, 'favicon.svg'), 'w').write(LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1).replace(' aria-hidden="true"', ''))
    seen = []; [seen.append(u) for u in PAGES if u not in seen]
    open(os.path.join(out, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{u}</loc><lastmod>{__import__("datetime").date.today().isoformat()}</lastmod></url>\n' for u in seen) + '</urlset>\n')
    open(os.path.join(out, '6f42035611c45b85c65bffa85d0b086e.txt'), 'w').write('6f42035611c45b85c65bffa85d0b086e')  # IndexNow ownership key
    open(os.path.join(out, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /api/\nDisallow: /demo/\nDisallow: /checkout\nDisallow: /portal\nDisallow: /web/\nSitemap: ' + ST['url'] + '/sitemap.xml\n')
    shutil.copy(os.path.join(HERE, 'web', 'htaccess'), os.path.join(out, '.htaccess'))
    print('site written to', out)

if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__)
    else: main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
