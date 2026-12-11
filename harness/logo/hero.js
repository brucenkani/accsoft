const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1100,height:840}})).newPage(); p.on('pageerror',e=>console.log('PE',e.message));
await p.clock.install({ time: new Date('2026-12-31T08:00:00Z') });
await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
await p.evaluate(()=>{ ACTS['try-demo'](); }); await p.waitForTimeout(1500);
const clean=()=>p.evaluate(()=>{ document.querySelectorAll('#sup-fab,.toast').forEach(x=>x.remove());
 const main=document.querySelector('#main');
 const rm=re=>{ const leaf=[...document.querySelectorAll('body *')].filter(e=>re.test(e.textContent)).pop(); if(!leaf) return; let st=leaf; if(main.contains(leaf)){ while(st.parentElement&&st.parentElement!==main&&st.parentElement.getBoundingClientRect().height<260) st=st.parentElement; } else { while(st.parentElement&&st.parentElement.getBoundingClientRect().height<70) st=st.parentElement; } st.remove(); };
 [/Trial · \d+ days left/,/You are exploring the demo company/,/Take BizManager offline with the desktop app/,/This is the demo company/,/^\s*Get your books ready/,/^\s*Record these once/].forEach(rm); const bar=[...document.querySelectorAll('body *')].find(e=>/exploring the demo company/.test(e.textContent)&&e.getBoundingClientRect().height<75&&e.getBoundingClientRect().width>900); if(bar) bar.remove(); }); await clean(); await p.waitForTimeout(400);
await p.screenshot({path:'/tmp/claude-0/logo/dash.png'});
for(const [pg,n] of [['afs','afs'],['ma-dash','madash'],['payrun','payrun']]){ await p.evaluate(h=>{ location.hash=h; },pg); await p.waitForTimeout(1500); await p.evaluate(()=>{ try{ closeModal(); }catch(e){} }); await clean(); await p.waitForTimeout(500); await p.screenshot({path:'/tmp/claude-0/logo/'+n+'.png'}); }
await b.close(); })();
