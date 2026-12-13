"""Captures the real report pages from the demo (run build_tools.py web <dir> first and serve <dir> on port 8780). Output: /tmp/real/*.png, then store/tools/real_reports.py shrinks them into store/web/real."""
from playwright.sync_api import sync_playwright
import re,json
BAD=re.compile(r'\bVAT\b|Zambia|SARS|CIPC|South Africa|tax invoice|mobile money|ZRA',re.I)
out={}
def clean(pg):
    pg.keyboard.press('Escape');pg.wait_for_timeout(300)
    pg.evaluate("""()=>{for(const q of ['header.topbar','#modal','.demobar']){document.querySelectorAll(q).forEach(e=>e.style.display='none')}}""")
def clip(pg,sel,name):
    clean(pg)
    el=pg.query_selector(sel)
    if not el: print('missing',sel);return
    t=el.inner_text()
    m=BAD.findall(t)
    el.scroll_into_view_if_needed();el.screenshot(path=f'/tmp/real/{name}.png')
    print(name,el.bounding_box()['height'],'BAD' if m else '',set(m))
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1100,'height':1000},device_scale_factor=2)
    for k,u in [('ifrs','erp/'),('us','erp/?basis=usgaap')]:
        pg.goto('http://localhost:8780/demo/'+u);pg.wait_for_timeout(3000);pg.evaluate("location.hash='afs'");pg.wait_for_timeout(2500)
        for s in ['cover','pl','oci','sofp','soce','cfs']: clip(pg,'#afs-'+s,f'{k}-{s}')
    pg.set_viewport_size({'width':1500,'height':1000});pg.goto('http://localhost:8780/demo/erp/');pg.wait_for_timeout(3000)
    for h in ['ma-dash','ma-is','ma-cf','ma-month']:
        pg.evaluate(f"location.hash='{h}'");pg.wait_for_timeout(2500)
        pg.evaluate("""()=>{const m=document.querySelector('main');
m.querySelectorAll('select,button,label,input').forEach(e=>e.style.display='none');
m.querySelectorAll('*').forEach(e=>{if(/^Reporting period/.test(e.textContent.trim())&&e.textContent.length<200&&!e.querySelector('table,svg,canvas'))e.style.display='none'});
for(let k=0;k<6;k++)m.querySelectorAll('div,section,p,header').forEach(e=>{if(e.style.display!=='none'&&!e.querySelector('table,svg,canvas,img')&&!e.textContent.trim())e.style.display='none'})}""")
        clip(pg,'main',f'ma-{h[3:]}')
    b.close()
