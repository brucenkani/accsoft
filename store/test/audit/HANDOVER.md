# Code audit handover: BizFin Zambia, AFSDraft ERP and AccSoft

From the BizFin Zimbabwe workspace, 31 December 2026.
Audited here: BizFin Zimbabwe 1.0.0, BizFin Zambia **1.9.16** (the source in the Zimbabwe handover) and AFSDraft ERP **1.31.24**
(the source in the Zimbabwe extract). **AccSoft was not audited: its source is not in this workspace.** Its workspace must
run the tools in `tools/` itself (section 4). Later versions (for example BizFin 1.9.17) were not seen: run the tools again there.

Rule for every workspace: apply, rebuild, run the full regression, and release only on the owner's "upload".

## 1. What started this

Saving a **recurring entry** did nothing in BizFin. The law-firm (trust) module and the recurring entries used the same
button names, and the trust module is loaded last, so its code ran instead. JavaScript gives no warning for this.
The same kind of clash stopped **company secretarial records** from saving (the clinic module took the Save button).
BizFin's test for doubled button names read `books/app.js` only, not the module files joined after it. AFSDraft's test
already reads the module files, which is why AFSDraft does not have these two faults.

## 2. Faults found, by system

| # | What the user sees | Cause | BizFin Zambia 1.9.16 | AFSDraft 1.31.24 | BizFin Zimbabwe |
|---|---|---|---|---|---|
| 1 | Recurring entries: **Add line, Remove line and Save do nothing** (Save shows nothing and records nothing) | `trust.js` defines `rc-add`, `rc-rm`, `rc-save`, replacing the recurring-entry ones in `app.js` | **Yes** (proved by running it) | No (trust uses `trc-`) | Fixed |
| 2 | Company secretarial: **Save runs the clinic settings code instead**, so the record is not saved | `clinic.js` defines `cs-save`, replacing the one in `app.js` | **Yes** (seen in the code) | No (clinic uses `clcs-save`) | Fixed |
| 3 | Clinic, law firm, hotel: **adding a new patient, client or guest fails** when the next customer code is already used (typically after an earlier one was deleted) | the counter is declared `const n` and then increased (`++n`), which JavaScript refuses | **Yes**, 3 places | **Yes**, 3 places | Fixed |
| 4 | Windows program: the **"my account on the website" button does nothing**, and the licence is not re-read after linking an account | the sign-in block uses `D` (the bridge to the Windows program) without defining it | **Yes** | **Yes** | Fixed |
| 5 | Windows program: fallback account link would fail the same way (only used if the sign-in module is absent) | same `D`, one line below that block | Yes | Yes | Fixed |
| 6 | Windows program: **the free trial-balance limit is not applied**: companies on the computer are counted as 0 | `deskTbRoom` uses the same undefined `D`; the error is swallowed | Not present | **Yes** | Not present |
| 7 | Windows program: an error in the console on every screen (footer asks for social links from a server that is not there). No effect for the user, but it makes the desktop tests `r2` and `d_lic` fail on a fresh workspace | `bfSocBoot` does not check for the Windows program | **Yes** | No (already handled) | Fixed |
| 8 | Practice: left-over call to `pmcBands`, a function BizFin does not have. Not reached today (no band is ever stored), but would fail if one were | AFSDraft code left in BizFin | Yes | No (function exists) | Fixed |
| 9 | Test preview only: deleting a company in the preview fails | `body` used where the parameter is `b` | Yes | Yes | Fixed |
| 10 | The duplicate-button test does not look at the module files | `books/test/acts_unique.js` reads `app.js` only | **Yes** | No | Fixed |

Nothing else was found by the checks in section 3. Their limits are in section 5.

## 3. How to apply

### BizFin Zambia
1. From the workspace root run `python3 patches/apply_bizfin_zambia.py` (it stops without changing anything if the code is
   not as expected, and can be run twice safely). It was tried here on a copy of 1.9.16: 9 corrections, program still loads,
   all audit checks pass, recurring entries save.
2. Search the tests and the guide for the renamed buttons (`rc-save`, `rc-add`, `rc-rm` used on the trust reconciliation
   page, `cs-save` used on the clinic settings page) and rename them where a test presses them there.
3. Copy `tools/` to `tools/audit/`, add `bash tools/audit/run.sh` to the regression list, rebuild, run the full regression
   and the desktop suites (`r1`, `r2`, `d_lic` should now pass on a fresh workspace).
4. Tell the owner in plain words that recurring entries and company secretarial records could not be saved in the live
   version, so anyone who tried has nothing recorded, and wait for "upload".

### AFSDraft ERP
1. `python3 patches/apply_afsdraft.py` (tried here on a copy of 1.31.24: 5 kinds of correction, program still loads, all
   audit checks pass).
2. Copy `tools/` to `tools/audit/`, add `bash tools/audit/run.sh` to the regression list, rebuild, run the regression.
3. Fault 6 changes behaviour: after the fix the Windows program counts free trial-balance companies properly, so a free
   user who already has more than the free number will be stopped from adding another. Tell the owner before release.

### AccSoft
The source was not available here, so nothing is known about it. Because the kinds-of-business modules (clinic, trust,
hotel, school) came from AccSoft, faults 1, 2 and 3 should be looked for first.
1. Run section 4 on the built program. Any name listed under A that is defined in two different files is a fault of type 1 or 2.
2. Search every program file for `const n=` followed later on the same line by `++n` (fault 3).
3. Search for `D.` used at the top level outside a block that has `const D=window.desktop;` (faults 4 to 6); the code
   checker in `run.sh` reports these as "'D' is not defined".
4. Report what was found to the owner; fix; regression; "upload".

## 4. The tools (folder `tools/`)

All read-only except `monkey.js`, which only presses buttons in the test preview page (no server, nothing saved).

| Tool | What it finds | How to run |
|---|---|---|
| `run.sh` | Everything below except the two marked (manual), in one go. Prints `ALL PASSED` or the faults | `bash run.sh [built app-*.js] [server/api] [desk/app]` |
| code checker (`eslintrc.json`) | Names used that do not exist anywhere, a constant being changed, doubled object keys | part of `run.sh` (installs eslint 8 on first use) |
| `php_calls.php` | Server code calling a function that does not exist (the page would fail with error 500 only when a user reaches it) | part of `run.sh` |
| `api_routes.js` | A server address the program calls that the server (or Company Server) does not have | part of `run.sh` |
| `desk_bridge.js` | Something the screens ask of the Windows program that it does not provide, or a channel with no handler | part of `run.sh` |
| `overrides.js` (manual) | Buttons, pages and functions defined more than once. Give it the files in joining order | `node overrides.js app.js kinds.js clinic.js ...` |
| `wraps.js` (manual) | An add-on attached to a button or page that does not exist yet | `node wraps.js <built app-*.js>` |
| `monkey.js` (manual, about 20 minutes) | Opens the demo, visits every page, its New form and first record, presses every button, and lists anything that throws an error | `node monkey.js http://localhost:8765/prev.html --kinds` |
| `acts_unique.bizfin.js` | BizFin's duplicate-button test, now reading the built program | replaces `books/test/acts_unique.js` in BizFin |

Reading the manual tools:
- `overrides.js` section A inside `app.js` alone lists about 20 names. These are older versions replaced on purpose or
  wrapped, already reviewed by `acts_unique.js`. **A name defined in two different files is the thing to look for.**
  Section B lists `prepare`, `show`, `maps`, `findAcc`, `custName`: each lives inside its own module, so they do not clash.
  Section C (pages defined twice in `app.js`) are the Windows-program and signed-out versions of the same page.
- `wraps.js` reports `grants`, `sinv` and `jnl`. These pages are made in a loop, which the tool cannot read; they were
  checked in the running program and the add-ons are attached.
- The code checker's known harmless names are listed in `run.sh` (`OK=`), each either set on `window` or tested with `typeof` first.

## 5. What this audit does and does not cover

Covered: the whole program file and every server file, by reading the code; every page, New form and first record of the
demo company, and the pages of each kind of business, by pressing every button once (about 1,100 page visits and
1,700 button presses per system); the result was compared with the existing regression (BizFin Zimbabwe: 81 web suites
and 11 Windows-program suites).

Not covered:
- **Whether figures are right.** No calculation, tax rule or report total was re-checked by this audit.
- **Faults that do not raise an error.** Fault 2 is of this kind (the wrong code ran quietly); it was found by the duplicate
  check, not by pressing buttons. A button that quietly does the wrong thing for another reason would not be found.
- **Forms filled in fully.** Buttons were pressed on forms as they open; Save on an empty form mostly ends at "enter a name".
  The specialist modules start with no patients, matters, rooms or students, so their deeper screens were barely exercised.
- **The live servers, payments, e-mail, the Android app and the installed Windows program** (only the Windows program run
  from source, and the server code by reading it).
- **AccSoft**, entirely.
