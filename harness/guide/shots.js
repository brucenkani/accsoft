// Retakes the user guide screenshots that are plain pages of the demo company (the image name is the page address).
//   node shots.js list            what would be retaken and what needs to be taken by hand
//   node shots.js [name ...]      retake (all, or the ones named) into /tmp/claude-0/gshots/<name>.png
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
const html=fs.readFileSync('/home/claude/server/api/guide-page.txt','utf8'); const used=[...new Set([...html.matchAll(/\/guide\/img\/([^"]+)\.webp/g)].map(m=>m[1]))];
const OUT='/tmp/claude-0/gshots'; fs.mkdirSync(OUT,{recursive:true});
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.clock.install({ time: new Date('2026-12-31T08:00:00Z') });
await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200);
await p.evaluate(()=>{ ACTS['try-demo'](); }); await p.waitForTimeout(1500);
const pages=await p.evaluate(()=>Object.keys(PAGES));
const route=n=>{ const base=n.split('.')[0]; return pages.includes(base)?n:null; };
const auto=used.filter(route), manual=used.filter(n=>!route(n));
if(process.argv[2]==='list'){ console.log('auto',auto.length,auto.join(' ')); console.log('by hand',manual.length,manual.join(' ')); await b.close(); return; }
const want=process.argv.slice(2).length?process.argv.slice(2):auto; const bad=[];
const clean=()=>p.evaluate(()=>{ document.querySelectorAll('#sup-fab,.toast,.plan-pill').forEach(x=>x.remove()); const main=document.querySelector('#main'); if(!main) return;
 const rm=re=>{ const leaf=[...document.querySelectorAll('body *')].filter(e=>re.test(e.textContent)).pop(); if(!leaf) return; let st=leaf; if(main.contains(leaf)){ while(st.parentElement&&st.parentElement!==main&&st.parentElement.getBoundingClientRect().height<260) st=st.parentElement; if(st.getBoundingClientRect().height>320) return; } else return; st.remove(); };
 [/Take BizManager offline with the desktop app/,/This is the demo company/].forEach(rm);
 const bar=[...document.querySelectorAll('body *')].find(e=>/exploring the demo company/.test(e.textContent)&&e.getBoundingClientRect().height<75&&e.getBoundingClientRect().width>900); if(bar) bar.remove(); });
for(const n of want){ const before=errs.length;
  try{ await p.evaluate(h=>{ try{ closeModal(); }catch(e){} location.hash=h; },n); await p.waitForTimeout(1300); await clean(); await p.waitForTimeout(250);
    const empty=await p.evaluate(()=>{ const m=document.querySelector('#main'); return !m||m.innerText.trim().length<40||/Not found|does not exist|No such/i.test(m.innerText.slice(0,200)); });
    if(empty||errs.length>before){ bad.push(n+(errs.length>before?' (error: '+errs[errs.length-1].slice(0,60)+')':' (empty)')); continue; }
    await p.evaluate(()=>window.scrollTo(0,0)); await p.screenshot({path:OUT+'/'+n+'.png'}); }
  catch(e){ bad.push(n+' ('+e.message.slice(0,50)+')'); } }
console.log('taken',want.length-bad.length,'| not taken',bad.length,bad.join('; '));
await b.close(); })();
