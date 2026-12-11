# Accounting Software (accsoft.store)

Offline accounting tools sold once-off through https://accsoft.store, paid with Paystack.

| Folder | What it is |
|---|---|
| `store/` | The store: catalogue, static site generator, PHP order service (`store/api`), tool builds, tests, legal pages, Applied IFRS & US GAAP guides. Start with `store/README.md`, then `store/SETUP.md` for go-live and the installer publishing steps. |
| `books/` | The accounting engine the tools are cut from (`app.js`), the store layer on top of it (`edition.js`), styles and templates. `app.js` is a copy of the engine that also runs the firm's own system: change it there first, never for store work alone. |
| `desk/` | The Windows desktop shell (Electron app, installer, signing and branding tools). |
| `site_static/assets/` | Third-party libraries and fonts the tools bundle. |
| `.github/workflows/store.yml` | Tests every tool, builds each Windows installer and, when you tick Publish, sends them to the hosting. |

Secrets never live in this repository: the Paystack secret key, admin setup code, admin password and the seal keys stay in
the server's `store-config.php` or in GitHub secrets.
