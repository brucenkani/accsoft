"""BizManager build (restored 26 Oct 2026 from the live 1.29.1 release).

Sources:
  books/app.js          the whole app (one JavaScript file shared by the website, the desktop app, the Company Server
                        and the test preview). Its first line is the demo company (const SAMPLE=...).
  books/styles.css      the app's styles
  books/templates/      the page shells: site.html (bizmanager.co.za), desk.html (desktop app window), server.html
                        (Company Server), site_prefix.js (the website's settings line before the app)
  site_static/          the website's static files (libraries, fonts, icons, e-mail images, user guide, sw.js, ...)
  server/api/           the bizmanager.co.za server (PHP)
Outputs:
  books/closing-pack.html             test preview (the harness turns it into prev.html)
  /home/claude/site/public_html       the website package
  /home/claude/desk/app/renderer      desktop app window
  /home/claude/desk/app/server/web    Company Server pages
"""
import os, re, shutil, hashlib
H = '/home/claude'
os.chdir(H + '/books')
app = open('app.js', encoding='utf-8').read()
css = open('styles.css', encoding='utf-8').read()
VER = re.search(r"version:'([0-9.]+)'", app).group(1)
T = lambda n: open('templates/' + n, encoding='utf-8').read()

# ---- test preview ----
prev = ('<title>BizManager</title><style id="app-css">' + css + '</style><div id="root"></div>\n'
        '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>\n'
        '<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js"></script>\n'
        '<script>window.AFS_PREVIEW=true;</script>\n<script>\n' + app + '\n</script>\n')
open('closing-pack.html', 'w', encoding='utf-8').write(prev)

# ---- website ----
S = H + '/site/public_html'
if os.path.exists(H + '/site'): shutil.rmtree(H + '/site')
shutil.copytree(H + '/site_static', S)
shutil.copytree(H + '/server/api', S + '/api')
os.makedirs(S + '/download', exist_ok=True)
web = T('site_prefix.js') + app
# One fixed file name (the host's malware scanner whitelists it by path); the ?v= fingerprint makes browsers fetch each new release.
name = 'app.js?v=' + hashlib.sha256(web.encode('utf-8')).hexdigest()[:12]
for old in os.listdir(S + '/assets'):
    if re.fullmatch(r'app-[0-9a-f]{12}\.js', old): os.remove(S + '/assets/' + old)
open(S + '/assets/app.js', 'w', encoding='utf-8').write(web)
# the home page's own small script, also shipped separately so the page works before the app has loaded
home = app[app.index('/*VBM-START*/'):app.index('/*VBM-END*/')]
hname = 'home-' + hashlib.sha256(home.encode('utf-8')).hexdigest()[:12] + '.js'
open(S + '/assets/' + hname, 'w', encoding='utf-8').write("window.AFS_API='/api/';\n" + home)
open(S + '/index.html', 'w', encoding='utf-8').write(T('site.html').replace('{{CSS}}', css).replace('{{APPJS}}', name).replace('{{HOMEJS}}', hname))
sw = open(S + '/sw.js', encoding='utf-8').read()
sw = re.sub(r"const VERSION = '[0-9.]+';", "const VERSION = '" + VER + "';", sw)
sw = re.sub(r'"/assets/app[-.][0-9a-z?=.]+"', '"/assets/' + name + '"', sw)   # the app file the offline copy of the page needs
open(S + '/sw.js', 'w', encoding='utf-8').write(sw)
api = open(S + '/api/index.php', encoding='utf-8').read()
assert "AFS_VERSION = '" + VER + "'" in api, 'server/api/index.php AFS_VERSION is not ' + VER

# ---- desktop app window ----
R = H + '/desk/app/renderer'
open(R + '/app.js', 'w', encoding='utf-8').write(app)
open(R + '/index.html', 'w', encoding='utf-8').write(T('desk.html').replace('{{CSS}}', css))

# ---- Company Server (the web app served by the desktop app on an office network) ----
W = H + '/desk/app/server/web'
if os.path.exists(W + '/assets'): shutil.rmtree(W + '/assets')
shutil.copytree(S + '/assets', W + '/assets', ignore=shutil.ignore_patterns('app-*.js', 'app.js', 'mail'))
open(W + '/assets/app.js', 'w', encoding='utf-8').write("window.AFS_ASSETS='assets/';window.AFS_API='/api/';window.AFS_SELFHOST=true;\n" + app)   # the Company Server's settings line (inline scripts are blocked by the page's security policy)
shutil.copy(S + '/favicon.svg', W + '/favicon.svg')
open(W + '/index.html', 'w', encoding='utf-8').write(T('server.html').replace('{{CSS}}', css))

# ---- ready-made landing page inside index.html (search engines and slow connections see real content before the app starts) ----
import subprocess
try: subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tools_prerender.js'), S], check=True, timeout=120)
except Exception as e: print('prerender skipped:', e)
# ---- public pages: free tools, blog, product pages, pricing and share images (marketing/build.py) ----
if not os.environ.get('AFS_NO_MARKETING'):
    try: subprocess.run(['python3', H + '/marketing/build.py'], check=True, timeout=600)
    except Exception as e: print('marketing pages skipped:', e)
print('built', VER, name, len(app))
