# Accounting Software (accsoft.store)

Standalone tools cut from the one accounting engine (`books/app.js`), sold as once-off downloads.

| File | What it is |
| --- | --- |
| `store/catalog.py` | The catalogue: every product, its price, and which pages of the engine it carries. Writes `catalog.json`. |
| `books/edition.js` | The layer that turns the engine into one tool: menu, home page, name, reports, any-country regional settings. Does nothing unless the build sets `window.AFS_EDITION`. |
| `store/build_tools.py` | Builds each available tool: `web <out>` for the live demos, `app <id> <appdir>` for a desktop window. |
| `store/build_site.py` | Writes the store website (static pages) from the catalogue. |
| `store/web/` | The store's stylesheet and, once keys exist, `config.js` (Paystack public key, order service address). |
| `store/build_desktop.py` | Builds one tool as a Windows program and installer (`<id> <workdir> [--installer]`). |
| `store/api/` | The order service (PHP): Paystack check and webhook, licence keys, activation, offline licence file, gated download. |
| `store/mobile/` | The Android app: connects to a buyer's own server. |
| `store/min.js` | Packs the engine for release builds (`AS_PACK=1`). |
| `store/test/` | `crawl.py` every page of every tool · `wording.py` no country-specific words · `designer_test.py` the designers · `api_test.py` the order service · `desktop_test.py` the real program from first run to sharing. |
| `store/SETUP.md` | Going live: hosting, Paystack keys, the licence key, installers. |

```
python3 store/catalog.py
python3 store/build_tools.py web /tmp/out
python3 store/test/crawl.py http://localhost:8766 /tmp/shots    # with /tmp/out served on :8766
python3 store/build_site.py /tmp/out /tmp/shots
```

The firm's own system (bizmanager.co.za) is not changed by any of this: its build never sets an edition.

Stages: 1 foundation, store, Invoicing, Cashbook, Registers · 2 Purchases, Stock, POS, Manufacturing · 3 Payroll, Claims,
Assets, Jobs · 4 Statements, Consolidation, Management accounts, Tax · 5 Audit file, Secretarial, Practice, All-in-One, launch.

## Prices and promotions
List prices are `PRICES` in `store/catalog.py`. A promotion is `PROMO` in the same file: `pct` is the discount on every list
price, and the store shows the list price struck through beside the price charged. Set `pct` to 0 to end it. The All-in-One
price is worked out from the tools: 30% less than the tools bought one by one at today's prices, never above its list price. Its struck-through figure and its "Save" amount are worked out from the original (list) prices of the individual products added together, not from its own list price.
The order service charges the same catalogue price, so the pages and the payment check cannot disagree.

## Support and admin
`store/api/support.php` takes support requests against a licence key (no buyer accounts). `store/api/admin.php` is the
admin area: sign-in with hashed passwords, optional authenticator codes, lockout, sessions and an activity record. See
`store/SETUP.md` for creating the first owner. Both are covered by `store/test/api_test.py`.

## Applied IFRS & US GAAP
Free working guides under "Applied IFRS & US GAAP" in the navbar. `store/ifrs.py` holds each topic (situation, decisions,
numbers, journals, a full IFRS / IFRS for SMEs comparison, statement effect, disclosure, linked tools) and the calculators.
`store/usgaap.py` holds the US GAAP answer to the same situations, the detail of how it differs from IFRS, and `THREE`,
the at-a-glance rows for all three frameworks. `store/hard.py` (content in `hard_a.py`, `hard_b.py`, `hard_c.py`) holds "Where it gets difficult": five to seven known hard points per topic, each with the difficulty, how to work it, and the position under IFRS for SMEs and US GAAP. `build_site.py` renders `applied.html` and `applied/<slug>.html`, one page
per situation with the three frameworks side by side. Every journal must balance. Topics are drafts until reviewed by a
qualified accountant; the basis date is stated at the foot of each page.

## Legal pages
`store/legal.py` holds the privacy policy, terms of use, refund policy and cookie policy (`privacy.html`, `terms.html`,
`refunds.html`, `cookies.html`), linked from every footer and from the order service pages. They describe what the code
does, so change them together with it:
- Checkout has a required tick box (terms, licence, refund policy, and the EU/UK request for immediate supply). The
  version ticked (`legal.VERSION`) travels in the Paystack metadata, is stored in `orders.consent`, shown on the admin
  order page and repeated in the purchase email.
- `sweep()` in `api/lib.php` deletes expired sessions and support requests closed more than two years ago, once a day.
- The admin order page has "Erase personal details" for privacy requests (payment record kept for tax).
- Fonts are served from `web/fonts` (SIL Open Font License), so ordinary pages load nothing from a third party and the
  site sets no cookie that needs consent. Adding analytics, ads or a third-party script means a consent banner first.
- `STORE['reg']` and `STORE['address']` in `catalog.py` are blank and must be filled in before launch.
- The company is not VAT registered: nothing on the site, in emails or on receipts may show VAT, a VAT number or the words
  "tax invoice". The terms and the purchase email say so. Change both if the company registers.
The pages are drafts and need a lawyer's review.

## Basis of the books: IFRS or US GAAP
A buyer picks the basis at checkout. It is stored on the order (`orders.basis`), signed into the licence (`basis`), and the
tool is locked to it: the renderer reads it in `vcheck()` and `usSetBasis()` (books/edition.js). One installer serves both.
Both bases are on sale. `US_GAAP_ON_SALE` in `catalog.py` takes US GAAP off the checkout if ever needed. Every live demo
opens under US GAAP with `?basis=usgaap`, and each product page links to both.
- Stage 1 (done): statement of income without IFRS 18 categories, balance sheet current-first with stockholders' equity
  last, cash flows from net income with interest and dividends in operating activities, overdrafts as financing and the
  supplemental disclosures, US wording in statements, note titles and the presentation policy. The model itself is not
  changed: US rows are built beside it (`usViews`) and swapped in where statements are drawn.
- Stage 2 (done): leases are classified operating or finance (`usClass` on the lease; default operating). An operating
  lease keeps the liability schedule but posts one straight-line cost to two "Operating lease cost" accounts (IS-0521 the
  reduction of the right-of-use asset, IS-0522 the accretion), and its payments are operating cash flows. The impairment
  test is the two-step US one (undiscounted cash flows, then fair value). Revaluations are not posted. Journals cite the
  Codification. Working screens are put in US terms by a text pass over the page (`usDom`), with a note on the screens
  where US GAAP works differently (`US_NOTES`). Conditions US GAAP treats differently are raised as issues: revaluations,
  investment property, biological assets, capitalised development, goodwill.
  LIFO: under US GAAP stock can be costed last in, first out (`books.usCost`, chosen on the Items page). The costing loop
  is inside the firm's engine, which is not edited: `LIFO_HOOKS` in `build_tools.py` puts three hooks into the store's copy
  at build time and stops the build if the engine's costing lines ever change. `AFS_LIFO` in edition.js keeps the layers.
  It is perpetual LIFO (each movement costed as it happens); there is no LIFO reserve disclosure yet.
  Not built: nothing stops a stock write-down or an impairment being reduced
  later; a lease that has been modified is straight-lined over its whole term, not from the modification date.
- Stage 3 (done): every default accounting policy has US wording (`US_NARR`; a user's own text still wins, and the sample
  company shows the US defaults). Notes drop the IFRS 18 category wording and add lease cost by kind with weighted average
  term and rate, the date through which subsequent events were evaluated, and the LIFO reserve. Review, audit and
  compilation reports are drafted on SSARS and GAAS (`asBlocks` wrapper; paragraphs stay editable, keys `us_...`).
  The reports keep every option of the engine's report builder (modified opinions and conclusions, going concern,
  emphasis of matter, other information); only the default wording of each block changes (`US_AS`).
  The directors' report is left out of US statements unless the user ticks "Include a management report" in Company
  settings; the approval page becomes "Management's responsibility and approval". A modified operating lease is
  straight-lined afresh from each modification.
`books/app.js` is the firm's engine and is not edited for this; everything is in the edition layer.
