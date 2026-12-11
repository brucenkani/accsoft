# The desktop app for solo businesses

BizManager for Windows is sold to businesses that keep their own books. It is a second revenue stream beside the
firm's monthly service packages. Decisions from Bruce (4 December 2026):

- One yearly licence covers **one business on up to three computers**.
- An optional, dearer licence **with accountant support** includes a set number of reviews a year.
- A review is an **accountant's copy plus messages**: the user presses *Send to my accountant*; a copy of the company
  goes to the firm; the accountant works on it in the firm's own workspace; the journals the accountant added come
  back for the user to apply. Nothing leaves the computer unless that button is pressed.
- The firm's own team use the desktop app without a licence.

## Where things are

| What | Where |
| --- | --- |
| Licence products, PayFast yearly payment, reviews, messages | `server/api/desktop.php` |
| What the app is told when it checks in (`issue_licence`) | `server/api/billing.php` (calls `desk_plan`) |
| Checkout and PayFast notifications shared with the packages | `server/api/packages.php` (`svc_checkout`, `api_pay_itn`) |
| Web pages: `#desktop`, the Desktop app tab of Clients and billing, My accountant in the app | `books/app.js`, the block that starts "BizManager for Windows" (source kept in `tools_dev/desktop_ui.js`) |
| The app itself and its installer | `desk/app`, `desk/installer` |
| Tests | `server/test/closed_test.js` (API), `books/test/desktop_ui.js` (browser), `desk/d_acc.js` (the real app in Electron) |

A licence is a row in `svc_subs` with `package_id` `desk` or `desk_support`, no company, and `payer_id` the user.
Adding support part-way through a year is a new row: the first payment is the difference for the days left, the
recurring amount is the full support price from the anniversary. Reviews are in `desk_reviews`, messages in
`desk_msgs`, and the copies are files under `files_dir/desktop`.

## Prices

The firm owner sets them in the system: Admin, Clients and billing, Desktop app tab. The app is not offered on the
website until "Sell the desktop app on the website" is ticked there.

## Keys

Two Ed25519 keys belong to this firm (made with `node desk/tools/newkeys.js <folder outside the repository>`):

- **Licence key.** Signs the licence each computer holds. Its private half goes to the website inside the release zip
  (`api/licence-key.php`); the server moves it out of `public_html` the first time it is used.
- **Update key.** Signs each installer's description, so an installed app only accepts an update from the firm. Its
  private half is never put on the website.

Only the public halves are in the repository (`desk/app/licence.js`). Bruce holds a copy of the private halves. If
they are lost, apps that are already installed cannot be given new licences or updates and would have to be
reinstalled from an installer built with new keys.

## Building the installer

Needs Go, Node, Python, the two Go-module clones in `/tmp/gtest` and Electron 44.5.1 for Windows at `desk/dl/ew.zip`
(HANDOVER.md section 9 lists them; `resize` needs a `go.mod` with `module github.com/nfnt/resize`).

```
node desk/tools/mkico.js                 # icons from brand/icon.svg (only when the mark changes)
cd books && python3 build.py             # the app the installer carries
bash desk/installer/build.sh             # writes desk/build/BizManager Setup <version>.exe
python3 release/make_release.py <version> <outdir>
```

`make_release.py` signs the installer's description with the update key and puts the installer, `update.json` and
the licence key into the one upload zip. Set `AFS_KEYS` if the keys are not in `~/keys`, and `AFS_NO_INSTALLER=1` to
leave the installer out.

The installer is not code-signed. Windows shows "Unknown publisher" until the firm buys a code-signing certificate.

## Not done yet

- The older desktop suites in `harness/sm/rundesk.sh` test the plan and trial model this firm does not use; they
  need rewriting or removing with the rest of the dormant billing code.
- Review copies are kept; there is no automatic clean-up.
- A failed yearly renewal simply lets the licence end on its anniversary; there are no reminder emails before it.
