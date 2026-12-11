import subprocess, os, re, sys
os.chdir('/home/claude')
OLD='@@OLDNAME@@'; OLDX='@@OLDEXT@@'; OLDL='@@oldname@@'
def R(s,a,b,n=None,name=''):
    c=s.count(a)
    if (n is not None and c!=n) or c==0: print('!!',name,c,a[:90])
    return s.replace(a,b)
# ---------- specific pre-edits ----------
p='books/app.js'; s=open(p).read()
s=R(s,"(ext==='closingpack'||ext==='cpbooks'||ext==='bizmanager')","(ext==='closingpack'||ext==='cpbooks'||ext==='"+OLDL+"'||ext==='bizmanager')",1,p)
s=R(s,"pickFile('.bizmanager,.cpbooks,.closingpack,.json,application/json'","pickFile('.bizmanager,."+OLDL+",.cpbooks,.closingpack,.json,application/json'",2,p)
s=R(s,"pickFile('.bizmanager,.cpbooks,.json,application/json'","pickFile('.bizmanager,."+OLDL+",.cpbooks,.json,application/json'",1,p)
s=R(s,'<div class="mark">Closing<b>Pack</b></div>','<div class="mark">Biz<b>Fin</b></div>',2,p)
s=R(s,'aria-label="ClosingPack home"','aria-label="BizManager home"',1,p)
s=R(s,'<span class="mark">Closing<b>Pack</b></span>','<span class="mark">Biz<b>Fin</b></span>',1,p)
open(p,'w').write(s)
p='desk/app/main.js'; s=open(p).read()
i=s.index("// BizManager was previously called ClosingPack"); j=s.index("function saveSettings(s)",i)
s=s[:i]+"""// People who used """+OLD+""" (the product this one grew out of) keep their list of companies and the last one opened.
// Their company files stay where they are, in Documents\\\\"""+OLD+""" Companies, and open here as they are.
function migrateFromEarlierApp() {
  try {
    if (fs.existsSync(settingsPath())) return;
    const old = readJSON(path.join(app.getPath('appData'), '"""+OLD+"""', 'settings.json'), null);
    const oldCo = (old && old.companiesDir) || path.join(app.getPath('documents'), '"""+OLD+""" Companies');
    if (!old && !fs.existsSync(oldCo)) return;
    const s = { recent: (old && old.recent) || [], lastCompany: old && old.lastCompany, legacyDirs: [oldCo].concat((old && old.legacyDirs) || []) };
    saveSettings(s);
  } catch (e) { /* best effort */ }
}
"""+s[j:]
s=R(s,"migrateFromClosingPack();","migrateFromEarlierApp();",1,p)
s=R(s,"closingpack: { name: 'ClosingPack project', extensions: ['closingpack'] }, cpbooks: { name: 'Company file', extensions: ['cpbooks'] }, bizmanager: { name: 'BizManager company file', extensions: ['bizmanager'] }","closingpack: { name: 'Project file', extensions: ['closingpack'] }, cpbooks: { name: 'Company file', extensions: ['cpbooks'] }, "+OLDL+": { name: 'Company file', extensions: ['"+OLDL+"'] }, bizmanager: { name: 'BizManager company file', extensions: ['bizmanager'] }",1,p)
s=R(s,"const CO_EXT = '.bizmanager';\nconst CO_EXTS = ['.bizmanager', '.cpbooks'];","const CO_EXT = '.bizmanager';\nconst CO_EXTS = ['.bizmanager', '."+OLDL+"', '.cpbooks'];",1,p)
s=s.replace("/^\\d+\\.bizmanager$/","/^\\d+\\.(bizmanager|"+OLDL+")$/")
s=R(s,"path.join(dir, Date.now() + '.bizmanager')","path.join(dir, Date.now() + CO_EXT)",1,p)
s=R(s,"extensions: ['bizmanager', 'cpbooks', 'closingpack'","extensions: ['bizmanager', '"+OLDL+"', 'cpbooks', 'closingpack'",1,p)
s=R(s,"path.join(app.getPath('appData'), 'ClosingPack', 'state.json')","path.join(app.getPath('appData'), '"+OLD+"', 'state.json')",1,p)
open(p,'w').write(s)
p='desk/app/licence.js'; s=open(p).read()
s=R(s,"/\\.bizmanager$/i.test(f)","/\\.(bizmanager|"+OLDL+")$/i.test(f)",1,p)
open(p,'w').write(s)
# ---------- global ----------
files=subprocess.check_output("git ls-files",shell=True).decode().split('\n')
skip=re.compile(r'^harness/zm_golden|^harness/demo/sample|^harness/sm/app\.html|\.(ico|png|jpg|jpeg|gif|zip|pdf|woff2?|ttf|exe|syso|traineddata|wasm|gz)$|^HANDOVER|ocr/PATCHED|^server/test/fixtures/htaccess-1')
extra=[os.path.join('/tmp/claude-0/sm',f) for f in os.listdir('/tmp/claude-0/sm') if f.endswith(('.js','.sh','.py'))]+['/tmp/claude-0/one.sh','/tmp/claude-0/done.sh','/tmp/claude-0/quick.sh','/tmp/claude-0/g.sh','/tmp/claude-0/pg.js']
n=0
for f in [x for x in files if x and not skip.search(x) and not x.startswith('harness/sm/')]+extra:
    if not os.path.isfile(f): continue
    try: s=open(f,encoding='utf-8').read()
    except Exception: continue
    o=s
    s=s.replace('AFS<b>Draft</b>','Biz<b>Fin</b>')
    s=s.replace('BizManager','BizManager').replace('bizmanager.co.za','bizmanager.co.za').replace('bizmanager','bizmanager').replace('BIZMANAGER','BIZFIN')
    s=s.replace('.afslicence','.bizmanagerlicence').replace('afspractice','bizmanagerpractice')
    s=s.replace(OLD,'BizManager').replace(OLDL,'bizmanager')
    if s!=o: open(f,'w',encoding='utf-8').write(s); n+=1
print('files changed',n)
