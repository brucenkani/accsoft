# Accounting Software: going live

Everything below waits for the domain (accsoft.store) and its hosting. Until then nothing is public.

## 1. Put the store on the hosting
1. Build the pages: `python3 store/catalog.py && AS_PACK=1 python3 store/build_tools.py web out && python3 store/build_site.py out shots`
   (the GitHub run attaches the same thing as the artifact `store-site-preview`).
2. Upload the contents of `out/` to the web folder, and `store/api/` (with `store/catalog.json` copied in as
   `api/catalog.json`) to `api/` inside it.
3. Copy `store/api/config.sample.php` to `store-config.php` **one folder above the web folder** and fill it in.
   The folders it names for orders (`store-data`) and installers (`store-installers`) are also above the web folder.

## 2. Paystack
- **Secret key** (`sk_test_…`, later `sk_live_…`): only in `store-config.php` on the server. Never in the repository,
  never in a chat.
- **Public key** (`pk_test_…`): in `config.js` in the web folder (`paystackKey`). It is meant to be public.
- **Webhook**: Paystack dashboard, Settings, API Keys & Webhooks: `https://accsoft.store/api/webhook.php`.
- **Currency**: the store shows US dollars. A Paystack business outside Nigeria and Kenya cannot charge in dollars, so
  the charge is made in `charge_currency` at `rate` (the same two values go in `config.js` as `chargeCurrency`, `rate`).
  Review the rate from time to time.

## 3. The licence key
Open `https://accsoft.store/api/pubkey.php` once. The service makes its signing key (kept in `store-data`, never
shown) and prints the public half. Save that value as the repository variable **LICENCE_PUBLIC_KEY** (GitHub: Settings,
Secrets and variables, Actions, Variables) and run the "Accounting Software" workflow again: installers built after that
accept licences from the store. **Back up the `store-data` folder**: it holds the orders and the signing key.

## 4. Installers
The installers are built on GitHub and sent to `store-installers/<tool id>/` on the hosting by the "Accounting Software"
workflow. Buyers can only download with a valid key.

One-time setup:
1. In cPanel, FTP Accounts: add an account (for example `deploy@accsoft.store`) whose directory is `store-installers`.
   It can reach nothing else.
2. In GitHub, Settings, Secrets and variables, Actions, add three **secrets**: `FTP_HOST` (the hosting server name,
   `p3plzcpnl508449.prod.phx3.secureserver.net`), `FTP_USER` (the full FTP user name) and `FTP_PASSWORD`.

To publish: Actions, "Accounting Software", Run workflow, tick **Publish the installers to the live store**. The tests run,
every installer is built, and each is sent over FTP with TLS (the password is never sent in the clear and a wrong
server certificate stops the upload). A push never publishes. Without the ticked box the installers only appear as run artifacts.

## Add-ons
Group Consolidation and Review & Audit File work inside the Financial Statements Builder; Tax Workbench works inside
Invoicing, Purchases and Cashbook. An add-on has no installer: its key is entered under Licence in the tool, and the
order service only activates it there. The All-in-One ERP includes them all.

## Admin area
The admin area is `https://accsoft.store/api/admin.php`. It covers orders and licences, support requests, the product
and installer list, settings, admins, and a record of what each admin did.

1. In the config file on the server, set `admin_setup_code` to 16 or more random characters.
2. Open `admin.php?p=setup`, enter that code, your email and a password of 12 or more characters. You are the first owner.
3. Empty `admin_setup_code` again. The overview shows a warning until you do.
4. Under My account, switch on the authenticator code. A stolen password is then not enough to sign in.

Locked out? Put a setup code back in the config file and use `admin.php?p=setup` with the owner's email: it replaces the
password and switches the authenticator off. "Forgot your password?" on the sign-in page emails a reset link.

Owners can do everything. Staff handle orders, licences and support, and cannot open Settings, Admins or Activity.
Prices, the promotion and the product list are not edited here: they are in `store/catalog.py`, so that the pages and
the amount charged always agree. The exchange rate, computers per licence and the support address are under Settings.

The four featured products on the home page are ticked under Products; the change shows straight away, with no rebuild.

Revoking or refunding a licence stops new activations and downloads. A computer that is already activated keeps working,
because the tools run offline. "Mark as refunded" records the refund only: send the money back in the Paystack dashboard.

## Build your own system (the Suite)
`build.html` lets a buyer tick tools and add-ons and buy them as one program, the Accounting Software Suite. Everyone downloads
the same Suite installer; the licence lists the modules, and the program shows only those. The discount for combining is
`SUITE` in `store/catalog.py`. The order service works the price out itself from the modules named with the payment, so
the page cannot be made to charge less. A buyer adds modules later from the builder with their key (they pay the
difference), then enters the key again under Licence in the program. In the admin area an order for a Suite shows its
modules, and they can be changed by hand.

## Protecting the licence
What is in place:
- Licences are signed by the order service with a private key that never leaves the server. The programs only hold the
  public half, so a licence cannot be forged or edited (a changed licence fails its signature).
- The licence is checked in two separate places: the program, and the window it shows. Each has its own copy of the
  public key, built into the code in pieces. Which modules show and whether a company can be edited follow both checks.
- Each program carries a list of its own files with their fingerprints. With the sealing key set, the list is signed, and
  a copy whose files were changed opens companies view only.
- The program's own code is packed, and Electron's switches for running other code through it are off.
- The order service limits wrong keys and wrong passwords, binds each activation to a computer, and can revoke a licence.

To switch on the signed seal, run `node store/tools/sealkeys.js` once on your own computer and put the two values in the
GitHub repository (Settings, Secrets and variables, Actions): the secret `SEAL_PRIVATE_KEY` and the variable
`SEAL_PUBLIC_KEY`. Do not paste them into a chat or commit them. Without them the list of files is still checked, but
it is not signed.

What this does not do: a program that runs on the buyer's own computer with no internet can, in the end, be altered by
someone skilled and patient enough. These measures make that slow and specialised work; they do not make it impossible.

## Support
Buyers report problems at `support.html` with their licence key; there is no account. Each request has a private link
that is emailed to the buyer. New requests are emailed to the support address and wait under Support in the admin area;
a reply there is emailed to the buyer. Email must work on the hosting (`mail_from` in the config) for any of this to arrive.

## 5. Before taking real money
- Have the licence terms page checked by a lawyer.
- Buy one tool with a Paystack test card, install it on a Windows computer and activate it.
- Windows shows "Unknown publisher" for the installers until a code-signing certificate is bought.
- In-app updates need the update signing key: section 6.
- The Android app in the run is a staging build. A release build needs its own signing key before it is given out.

## 6. Updates for installed programs (one-time setup)
Every release gets the next version number (1.0.<build number>), so installed programs see it as newer. A program checks
`https://accsoft.store/download/<tool>/update.json`, checks the signature, downloads the new installer and installs it
over the old one; companies are not touched. The program stays view only until a licence key is entered, so the installer
being downloadable does not give the software away. Without the key below, installers still publish but programs are not
offered updates.

1. On GitHub open the repository, click **Actions**, click **Make update key** (left list), **Run workflow**, **Run workflow**.
2. When it is green, click the run. Under **Summary** copy the public key. Under **Artifacts** download **update-key** and unzip it:
   inside is `update_private_key.txt`. Open it in Notepad and copy the single line. Do not paste it into a chat.
3. Repository **Settings** > **Secrets and variables** > **Actions** > **New repository secret**: name `UPDATE_PRIVATE_KEY`, value the line from step 2.
4. Same page, **Variables** tab > **New repository variable**: name `UPDATE_PUBLIC_KEY`, value the public key from step 2.
5. Delete `update_private_key.txt` from your computer after keeping a copy somewhere safe (a lost key means installed programs can no longer be updated).
6. Run **Accounting Software** once by hand with **Publish** ticked. From then on every release is offered to installed programs.
