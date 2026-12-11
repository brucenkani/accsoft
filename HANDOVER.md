# Handover: Virtual Business Managers (bizmanager.co.za)

**From:** the AFSDraft ERP workspace, source at version 1.30.6 (live on afsdraft.com, 3 December 2026)
**For:** a new workspace that builds a South-Africa-only, single-firm version for Bruce's accounting firm
**Owner:** Bruce (CIMA, ACMA CGMA). He signs in to every outside service himself.

---

## 1. What to build, in one paragraph

Take AFSDraft ERP, the full accounting, payroll, VAT, inventory, manufacturing and IFRS financial statements system in this zip, and turn it into the private system of one accounting firm, **Virtual Business Managers**, at **bizmanager.co.za**.

The system serves that firm and its clients **only**. Nobody can sign up from the street. The firm's staff run their clients' books, and each client signs in to see and work on their own company.

It is **South Africa only**:
- SARS: VAT201, PAYE/UIF/SDL, EMP201/EMP501, IRP5, income tax.
- CIPC.
- Rand.
- South African legal forms.

Every other country, and everything for selling the software as a subscription, comes out.

The system sits inside a new public website for the firm, with a **creative, accessible landing page** that markets the firm's services and gives clients an obvious way in.

## 2. Settled decisions (from Bruce)

| Topic | Decision |
|---|---|
| Who uses it | One accounting firm, Virtual Business Managers, and its clients. Nobody else. |
| Country | South Africa only. |
| Domain | bizmanager.co.za |
| Website | The system is part of the firm's website, which has a very creative, accessible landing page for the business. |
| Starting point | This source zip (AFSDraft 1.30.6), unpacked in a new workspace. |

## 3. Decisions to confirm with Bruce before building

The items below can't be settled from here. Each has a recommendation; ask Bruce early, in one short set of questions, then build. Don't stall the work: wherever an answer is pending, build the recommended option.

1. **Name shown in the app.**
   - Recommendation: "Virtual Business Managers" on the website, with "BizManager" as the short name in the app header, Android app and emails.
   - Confirm the short name.
2. **Logo and colours.**
   - Does the firm have a logo and brand colours?
   - If not, design a fresh identity. Do not reuse AFSDraft's green and its logo.
3. **Firm details for the legal pages, emails and invoices.**
   - Registered name, registration number, VAT number (if registered), physical and postal address, phone, contact email.
   - The firm's professional body membership (for example SAIPA, SAICA, CIMA), if it is to be shown.
   - POPIA Information Officer.
4. **Sign-in for clients.**
   - Recommendation: no public sign-up at all. The firm creates each client company and invites the client's people by email. Staff are added by the firm's administrator.
   - The "Client logins", "Requests to clients" and practice features already in AFSDraft do most of this.
5. **Charging.**
   - Recommendation: remove the subscription system completely: plans, the 7-day trial, the pricing page, PayFast checkout, coupons, device licences and plan limits.
   - The firm bills its clients for its services from its own company inside the system (ordinary invoices and statements).
6. **Windows desktop app.**
   - Recommendation: leave it out at first. A desktop company lives only on the client's PC, so the firm can't see or work on it, which defeats a firm-run system.
   - If Bruce wants it, keep the Company Server mode, rebrand it, and build it with new keys (section 8).
7. **Android app.**
   - Recommendation: keep it, rebranded.
   - Clients scan receipts into their Receipts inbox, check the dashboard and raise invoices; the firm then posts the receipts.
   - New app ID (for example `za.co.bizmanager.app`) and a new signing key.
8. **Hosting and email.**
   - Where is bizmanager.co.za hosted? Bruce's other South African sites are on HostAfrica (DirectAdmin, opened through https://panel.hostafrica.com/).
   - Which mailbox sends system emails (for example hello@bizmanager.co.za)?
9. **Website content.**
   - The firm's services and fees policy: published prices, or "book a consultation"?
   - Team members and photos.
   - Physical office or virtual only.
   - Booking or contact preferences (form, WhatsApp, phone).
10. **Free tools and blog.**
    - Recommendation: keep the South African free tools and the blog. They bring search traffic to the firm.
    - Rewrite the blog articles in the firm's voice, with a call to action to become a client.
    - The tools are the PAYE, payslip, invoice, quotation, VAT, loan, budget and projection tools.
11. **Existing AFSDraft users.**
    - None move. bizmanager.co.za starts with an empty database and its own demo company.
    - AFSDraft stays as it is on afsdraft.com.

## 4. What is in this zip

```
HANDOVER.md            this file
START-HERE.txt         the first message to paste into the new workspace
source/                the code. Unpack its contents to /home/claude: the build scripts and tests use absolute
                       /home/claude and /tmp/claude-0 paths (about 9 and 26 files), so either keep that layout or
                       change the paths as the first job.
source/books/          the web app
  app.js               the whole single-page app (about 4.2 MB, plain JavaScript, no framework)
  styles.css           all styles; body.bz-app / body.bz-android rules are the phone app
  templates/site.html  the page shell, SEO head, prerender guard
  build.py             builds site/public_html (run: cd books && python3 build.py)
  sample*.json         the demo company
  test/                browser tests (Playwright)
  tools_guide_pdf.js, tools_guide_pdf_shrink.py   the PDF user guide
server/
  api/                 PHP back end (index.php router; billing, practice, cosec, sars, mail, admin_hub, ...)
  test/                API tests, a test config (SQLite, throwaway keys) and router.php for php -S
marketing/             public website pages: content.py, pages.py, build.py, the free tools (common.js holds
                       the SA PAYE tables), 10 SA blog posts, og images (og.js)
guide/                 the user guide (guide-page.txt plus images); the in-app guide, served as web pages and PDF
site_static/           static files copied into the site (.htaccess, boot.js, offline.html, fonts, icons ...)
desk/                  Windows desktop app (Electron 44.5.1) and its Go installer; see section 8
mobile/                Android app (Capacitor 6 shell around the live site); make-assets.js draws icons
.github/workflows/android.yml   GitHub Actions build of the signed APK
harness/               the regression suite runners (sm/runall.sh, sm/rundesk.sh) and demo/statement makers
release/               make_release.py (one full zip per release), unpack-template.php
.merge/                the scripts used to merge BizFin into AFSDraft (a model for big ports)
```

**Left out on purpose:**
- **AFSDraft's private keys:** the desktop licence and update keys, the Android keystore and the live server config.
- **AFSDraft's signed APK.**
- **Generated output:** the built site, desktop builds and installer payload.
- **Large downloads:** the Electron runtimes and the BizFin source.

The new system must have its own keys (section 8), and the large files download again with the commands in section 9.

## 5. Map of the code that matters for this job

`books/app.js` is one file. Search it rather than reading it whole.

- **Countries.**
  - The country table is `const BK_COUNTRIES = {ZA, ZM, ZW, BW, NA, LS, SZ, OTHER}`.
  - The helpers are `isZA()` and `isZM()`. Payroll engines are keyed by country code, for example `payroll:'ZA'`.
  - Statutory rate tables are editable in Company settings → Statutory rates. Keep them editable: that is a standing rule.
- **UK framework.**
  - FRS 102, FRS 105, HMRC, MTD VAT, Companies House and the iXBRL export: all of it comes out.
  - Keep **IFRS for SMEs and full IFRS (with IFRS 18 presentation)**, which South African companies use.
- **E-invoicing and fiscalisation (ZRA and ZIMRA).**
  - About 220 references to "fiscal", ZIMRA and ZRA, plus `server/api` fiscal code and `afsdraft-fiscal.key`. Remove it all.
- **Zambia leftovers.**
  - The ZM payroll (NAPSA, NHIMA), the "Zambian companies and BizFin" guide section, and Lenco (`server/api/lenco.php`, the Lenco webhook route). Remove them.
- **Keep (South Africa).**
  - SARS VAT201 and its VAT detail report; PAYE, UIF, SDL and ETI if present; EMP201, EMP501 and IRP5 (`server/api/sars.php`).
  - CIPC company secretarial (`server/api/cosec.php`, CIPC annual return, beneficial ownership pack, MOI).
  - The legal forms (Pty) Ltd, CC, trust, NPC, sole proprietor and partnership.
  - Statement imports from SA banks, and the SA free tools.
- **Subscription business (remove if decision 5 stands).**
  - `server/api/billing.php` (plans, trial, PayFast ITN, coupons, admin prices and grants, device licences).
  - The pricing page and pricing matrix in marketing.
  - The 7-day trial wording and plan limits throughout the app, the trial banner, and "Plan & billing".
  - `outreach.php` (marketing emails to AFSDraft users): keep only if Bruce wants client newsletters.
- **Firm model (keep and promote).**
  - The practice edition is the heart of the new system: `server/api/practice.php` and `practitioner.php`.
  - Guide chapter "Practices for accounting firms": Clients, Requests to clients (a private upload link without sign-in), Client logins, Team and assigning clients, Insights, Practice settings, the practice billing view and the key vault (`api_vault_*`).
  - In the new system there is exactly one practice, the firm. It is created at install, not by sign-up.
- **Admin hub.**
  - `server/api/admin_hub.php`, `users_admin.php`, `support.php` and `health.php` (failure alerts to the administrator; keep them).
  - The administrator is the firm's owner.
- **Public website.**
  - `marketing/` builds the landing page, feature pages, tools, blog, pricing, `sitemap.xml`, `robots.txt` and the og images.
  - `books/templates/site.html` is the page shell with JSON-LD; `books/build.py` prerenders the landing page.
- **Branding strings.**
  - "AFSDraft" or "afsdraft" appears about 365 times in `app.js`, and afsdraft.com in about 47 files.
  - Nkani Business Solutions (Pty) Ltd (AFSDraft's owner) appears in the legal pages, `app.js`, `outreach.php` and `marketing/build.py`. Replace all of it with the firm's details.
  - Also rename the config and key file names (`afsdraft-config.php`, `afsdraft-licence.key`).

## 6. Suggested order of work

1. **Set up and prove the baseline.**
   - Unpack, follow section 9, build the site and run the full regression before changing anything.
   - Everything should pass, so later failures are yours. Two suites, `savefail` and the desktop `d_auth`, have occasionally timed out under heavy load; they pass when rerun alone.
2. **Ask Bruce the open questions** in section 3, in one go.
3. **Strip to South Africa only.**
   - Remove the other countries, the UK framework, fiscalisation, Zambian payroll and Lenco.
   - Delete their tests or turn them into checks that the feature is gone.
   - Rule: remove, don't disable. No dead menus or settings.
4. **Make it a single-firm system.**
   - No public sign-up; the firm is created at install.
   - The firm administrator invites staff and client users. Clients see only their own companies.
   - Remove the subscription business.
5. **Rebrand everything.**
   - Name, logo, colours, emails and email footer, legal pages (firm details, POPIA privacy notice, PAIA manual link, Information Officer, terms of service for clients).
   - The user guide, the demo company (fictitious, South African, no real bank or brand names) and the Android app.
6. **Build the firm's website.** See section 7.
7. **Update the user guide** (web and PDF) to match, chapter by chapter. Remove every chapter about features that left.
8. **Run the full regression, then release.** Release only when Bruce says "upload". Ship one full zip; see section 10.

## 7. The website and landing page

Bruce asked for a **very creative** landing page with **great accessibility**.

**Aims:**
- Make the firm look modern, trustworthy and personal.
- Explain its services in plain language.
- Give existing clients a fast, obvious way into their books.

**Suggested structure:**
1. **Hero.** A clear promise: for example, the firm runs your books, payroll, VAT and CIPC, and you see everything live. Give it two buttons:
   - **Client sign in**: always visible, also in the header.
   - **Book a free consultation**: a form, WhatsApp or phone, per decision 9.
2. **Services.** Bookkeeping, management accounts, annual financial statements (IFRS for SMEs), tax (income tax, provisional tax, VAT), payroll and EMP201/501, CIPC and company secretarial, business advisory and virtual CFO.
3. **How it works.**
   - Steps: become a client, connect your bank statements, snap receipts on your phone, and get monthly reports and deadline reminders.
   - Show real screens from the system, captured from the fictitious demo company.
4. **The client app.** The Android app and the online client portal, with phone mock-ups.
5. **Why us.** Qualifications, response times and the security of client data.
6. **Team, testimonials, FAQ and contact.**
   - Only real testimonials Bruce supplies. Never invent reviews or quotes.
   - FAQ and contact with a map, if there is an office.
7. **Free tools and blog** for search traffic.

**Accessibility:**
- Meet **WCAG 2.2 AA**: colour contrast at least 4.5:1 for text, visible focus outlines, every action reachable by keyboard, alt text on images, real headings in order, a skip-to-content link, form labels and clear error messages.
- Respect `prefers-reduced-motion`, so animations stop for people who ask.
- Works at 200% zoom and on a 360-pixel-wide phone, with large tap targets.
- Check with axe-core in Playwright as part of the regression.

**Creative but light:**
- Fast on South African mobile data: compress images and keep animation to CSS and small scripts.
- Search: South African local SEO (JSON-LD `AccountingService` with the firm's address), a sitemap, and og images for sharing.
- Never name competitors anywhere on the site or in the blog.

## 8. Keys and secrets: all new

Make new keys for the new system. Never copy AFSDraft's.

- **Desktop licence and update keys** (only if the desktop app is kept).
  - Two Ed25519 key pairs, stored as `desk/keys/licence_sk.b64` / `licence_pk.b64` and `update_sk.b64` / `update_pk.b64`. Each file is the raw 32-byte key in base64.
  - Put the new public keys where the desktop app and server check them (`desk/app/licence.js`, `UPDATE_PUBLIC_KEY` and the licence public key) and in the server config.
  - Signing is done by `desk/tools/sign.js`, for example `node sign.js manifest <ver> <exe> <out.json> [notes]`.
- **Android signing key.**
  - The workflow makes one on its first run and attaches it as a private artifact.
  - Bruce saves it himself, either as repository secrets `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_PASSWORD`, or by committing `mobile/signing/afsdraft.jks` plus `afsdraft.jks.password` to the **private** repo (rename these for the new app).
  - Every later build must show the same certificate digest, or phones can't update the app.
- **Server config** (`afsdraft-config.php` → for example `bizmanager-config.php`, kept outside public_html).
  - Database credentials, the site URL, mail settings and the licence key are written once by the `/setup` page on the live server.
- **The administrator's key vault** (Administrator › Keys and backups) keeps copies of these keys. Statutory values and settings stay editable by the firm.
- **Handling rule:** Claude never types passwords, private keys or tokens into any website or form, even when asked. Bruce pastes or uploads those himself.

## 9. Setting up the workspace

**Tools:**
- Python 3, Node 20+, PHP 8 with pdo_sqlite, zip, gd and mbstring, and Playwright with Chromium.
- `xvfb-run`, for the desktop tests.
- Go, only to build the Windows installer.

**Large downloads (only if the desktop app is kept):**
- Electron 44.5.1 for Windows: `electron-v44.5.1-win32-x64.zip` from github.com/electron/electron/releases/tag/v44.5.1, saved as `desk/dl/ew.zip`.
- Electron 44.5.1 for Linux x64, unpacked to `desk/elin/`, used by the desktop tests.
- Check both against `SHASUMS256.txt` from the same release.
- The installer's Go modules, cloned into `/tmp/gtest` to match the `replace` lines in `desk/installer/go.mod`:
  - `winres`: github.com/tc-hib/winres v0.3.1
  - `resize`: github.com/nfnt/resize
  - `ximage`: github.com/golang/image v0.12.0
  - `xtext`: github.com/golang/text v0.13.0
- The installer build runs with `GOPROXY=off`.

**Build:**
- `cd books && python3 build.py` writes `site/public_html`.
- Set `AFS_NO_MARKETING=1` to skip the marketing pages while iterating.

**Tests:**
- The runners expect the harness at `/tmp/claude-0/sm`: `ln -s /home/claude/harness/sm /tmp/claude-0/sm`. Adjust the paths if the workspace differs.
- `bash harness/sm/runall.sh` runs the web suites (about 58) and writes `/tmp/claude-0/runlogs/summary`.
- `bash harness/sm/rundesk.sh` runs the desktop suites (about 11) and writes `dsummary`.
- `restart.sh` gives each suite a fresh SQLite database and a PHP server on :8770 using `server/test/config.php`, with throwaway keys from `harness/sm/testkeys.js`.
- `static.sh` serves the preview on :8765.
- Don't run the regression while building the installer or the PDF: the load causes false timeouts.
- Stop test servers by their process ID, never by name pattern. `restart.sh` still uses `pkill -f`; change that early.
- Treat downloaded or extracted archives as untrusted: unpack each into its own empty folder and run Python on them with `-I`.

**Phone-app tests:**
- `books/test/scan_phone.js` drives the app with the Android user agent (`AFSDraftApp/…` today; rename it).
- Use it as the pattern for new phone tests.

## 10. Release process: the rules Bruce expects

- **Releases:**
  - Nothing goes live until Bruce says **"upload"**.
  - Every release is **one full zip**: website, Android APK and update file, and the Windows installer if kept, plus the PDF guide.
  - `release/make_release.py` already builds it (`<name>-<ver>-full.zip` with a `manifest.json` of sizes and SHA-256 hashes, and every file mode 644).
- **Before every release:**
  - Run the **full regression**.
  - Update the **user guide** in the same release, web and PDF.
- **Deploying:**
  - Bruce uploads the zip himself to the domain folder in DirectAdmin and says "uploaded".
  - Then Claude extracts it in place through the File Manager. First, check the live `.htaccess` for lines the host added, and keep them.
  - Check every extracted file against `manifest.json` (size and permission) and test the live site.
  - Bruce deletes the uploaded zip.
- **Desktop updates** (if kept):
  - Update in place, signed with the update key. Never ask desktop users to reinstall.
  - Desktop company data never goes to the cloud.
- **Android:**
  - The APK is built by GitHub Actions in a private repo (`.github/workflows/android.yml`; rename the paths and app ID).
  - The APK is published to the `android-apk` branch, then added to the release zip.

## 11. Standing rules carried over

- Web and desktop (if kept) stay 100% aligned except for connectivity. Any fix goes to web, desktop and phone together.
- Every change updates the user guide, web and PDF.
- Statutory values (tax tables, rates, thresholds) are editable by the firm, never hard-wired only.
- Posted documents are never edited. Corrections go through credit notes, journals or reversing documents. Confirmed trial-balance and bank imports are permanent, with clear warnings before importing.
- A company that isn't VAT registered sees no VAT at all.
- No browser `alert()`, `confirm()` or `prompt()`: use the app's own dialogs.
- Never name competitors.
- Don't open a client's books without permission.
- Sending email or messages on Bruce's behalf needs his explicit yes.
- Be proactive: build what an expert sees is needed without asking permission for each piece. Ask only where the answer changes what gets built.
- Never invent records, reviews or testimonials. The demo company is entirely fictitious.
- POPIA: client financial data is personal information. Keep it in South Africa-hosted storage where possible, log access, and give the firm an export for each client.

## 12. Facts about the source

- **Version:** AFSDraft ERP 1.30.6, released 3 December 2026.
- **Latest work:**
  - The phone receipt scan from BizFin 1.5.5: receipt bar, Spend money prefill, long receipts in parts.
  - The country-neutral parts of BizFin 1.5.6: the QR card with the tax number, and the already-scanned and already-recorded warnings.
- **Tests:** at release, all 58 web and 11 desktop suites passed, including `scan_phone` (19 checks).
- **Lineage:** AFSDraft's Zambian spin-off, BizFin (bizfin.co.zm), was made the same way in reverse: strip every other country and keep the shared features. Its history is a good model for this job.
