// Browser test: the optional side menu with page tabs (31 Dec 2026). Needs the preview page: bash static.sh; node mkprev.js
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const open=async(w,side)=>{ const c=await b.newContext({viewport:{width:w,height:900}}); if(side) await c.addInitScript(()=>{ try{ if(!sessionStorage.getItem('t_init')){ sessionStorage.setItem('t_init','1'); localStorage.setItem('bf_nav','side'); } }catch(e){} }); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1200); await p.evaluate(async()=>{ await ACTS['try-demo'](); }); await p.waitForTimeout(1500); await p.click('[data-act="guide-x"]').catch(()=>{}); return p; };
  const go=async(p,h)=>{ await p.evaluate(x=>{ location.hash=x; },h); await p.waitForTimeout(500); };
  const tabs=p=>p.evaluate(()=>[...document.querySelectorAll('.wtab .wt-a')].map(a=>a.textContent));
  /* the classic menu is what people get unless they choose otherwise */
  let p=await open(1440,false);
  ok(await p.evaluate(()=>!document.body.classList.contains('nav-side')&&!document.querySelector('.ws')&&!!document.querySelector('.topbar .menu .mi')),'by default the menu stays across the top, with no tabs');
  ok(await p.locator('.topbar .nav-lay:visible').count()===1,'the top bar has a button to switch to the side menu');
  await p.click('.topbar .nav-lay'); await p.waitForTimeout(400);
  ok(await p.evaluate(()=>document.body.classList.contains('nav-side')&&!!document.querySelector('.ws .sb')&&document.querySelector('#main').closest('.ws-c')!==null&&getComputedStyle(document.querySelector('.topbar .menu')).display==='none'),'pressing it puts the menu on the left and hides the top menu');
  ok(await p.evaluate(()=>localStorage.getItem('bf_nav')==='side'),'the choice is remembered on the device');
  /* the tree mirrors the menu */
  let q=await p.evaluate(()=>{ const M=menuModel(); const want=[].concat(...M.map(g=>g.link?[g.link]:[].concat(...g.cols.map(c=>c.items.map(i=>i[0]))))); const got=[...document.querySelectorAll('.sb [data-k]')].map(a=>a.dataset.k); return {same:JSON.stringify(want)===JSON.stringify(got),n:got.length,groups:document.querySelectorAll('.sb .sb-grp').length,mg:M.filter(g=>!g.link).length}; });
  ok(q.same&&q.n>100&&q.groups===q.mg,'the side menu lists every page of the top menu, in the same order ('+q.n+' pages in '+q.groups+' modules)');
  /* tabs */
  for(const h of ['inv','customers','bank','reports.aged-debtors']) await go(p,h);
  q=await tabs(p); ok(q.join('|')==='Dashboard|Invoices|Customers|Bank transactions|Aged debtors','each page opened becomes a tab: '+q.join(', '));
  ok(await p.evaluate(()=>document.querySelector('.wtab.on .wt-a').textContent==='Aged debtors'&&document.querySelector('.sb-i.on').textContent==='Aged debtors'&&document.querySelector('.sb-i.on').closest('.sb-grp').classList.contains('open')),'the tab in front and the menu entry are marked, and its module is open');
  await go(p,'inv'); ok((await tabs(p)).length===5&&await p.evaluate(()=>document.querySelector('.wtab.on .wt-a').textContent==='Invoices'),'going back to a page uses its tab; no second tab is made');
  const id=await p.evaluate(()=>S.books.docs.inv[0].id); await go(p,'inv.'+id); await go(p,'customers');
  await p.click('.wtab[data-wt="inv"] .wt-a'); await p.waitForTimeout(500); ok(await p.evaluate(x=>location.hash==='#inv.'+x,id),'a tab remembers the record that was open in it');
  await p.click('.wtab[data-wt="inv"] .wt-x'); await p.waitForTimeout(500); q=await tabs(p); ok(!q.includes('Invoices')&&q.length===4&&await p.evaluate(()=>location.hash==='#customers'),'closing the tab in front moves to the next tab');
  await p.click('.wtab[data-wt="bank"] .wt-x'); await p.waitForTimeout(400); ok((await tabs(p)).length===3&&await p.evaluate(()=>location.hash==='#customers'),'closing another tab leaves the page in front alone');
  ok(await p.evaluate(()=>!document.querySelector('.wtab[data-wt="dash"] .wt-x')),'the Dashboard tab cannot be closed');
  await go(p,'quote'); await go(p,'crm-pipe'); await p.click('[data-act="wtab-all"]'); await p.waitForTimeout(400); q=await tabs(p); ok(q.join('|')==='Dashboard|Pipeline','"Close others" leaves the Dashboard and the page in front');
  await p.reload(); await p.waitForTimeout(1200); await p.evaluate(async()=>{ await ACTS['try-demo'](); }); await p.waitForTimeout(1500); await go(p,'crm-pipe'); ok((await tabs(p)).join('|')==='Dashboard|Pipeline'&&await p.evaluate(()=>document.body.classList.contains('nav-side')),'the layout and the open tabs come back after a reload');
  /* find a page */
  await p.fill('.sb-find','aged cred'); await p.waitForTimeout(200); ok(await p.locator('.sb .sb-i:visible').count()===1,'typing in "Find a page" narrows the menu to the match');
  await p.press('.sb-find','Enter'); await p.waitForTimeout(500); ok(await p.evaluate(()=>location.hash==='#reports.aged-creditors'&&document.querySelector('.sb-find').value===''),'Enter opens it');
  /* a quick action, a module button and shrinking */
  await p.click('.sb [data-sbg="sales"]'); await p.waitForTimeout(200); ok(await p.evaluate(()=>document.querySelector('.sb-grp[data-g="sales"]').classList.contains('open')),'clicking a module opens it');
  await p.click('.sb-grp[data-g="sales"] .sb-qa >> nth=0'); await p.waitForTimeout(700); ok(await p.evaluate(()=>/^#(inv|quote)\.new/.test(location.hash)||!!document.querySelector('.modal')),'the quick "New" links under a module work');
  await p.evaluate(()=>{ if(typeof closeModal==='function') closeModal(); }); await go(p,'dash');
  await p.evaluate(()=>document.querySelector('[data-act="nav-rail"]').click()); await p.waitForTimeout(300); q=await p.evaluate(()=>({w:document.querySelector('.sb').getBoundingClientRect().width,ov:document.documentElement.scrollWidth-innerWidth})); ok(q.w<70&&q.ov<=1,'the menu shrinks to a strip of icons');
  await p.click('.sb [data-sbg="bank"]'); await p.waitForTimeout(300); ok(await p.evaluate(()=>document.querySelector('.sb').getBoundingClientRect().width>200&&document.querySelector('.sb-grp[data-g="bank"]').classList.contains('open')),'clicking an icon opens the menu at that module');
  for(const h of ['dash','inv','inv.new','reports','afs','pos','payrun','setup','crm','coa']){ await go(p,h); const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); if(o>1) ok(false,h+' overflows by '+o); } ok(true,'ten different pages fit beside the menu');
  /* back to the top menu */
  await p.evaluate(()=>document.querySelector('.sb [data-act="nav-layout"]').click()); await p.waitForTimeout(400);
  ok(await p.evaluate(()=>!document.body.classList.contains('nav-side')&&!document.querySelector('.ws')&&document.querySelector('#main').parentNode.classList.contains('app')&&document.querySelector('.app > .appfoot')!==null&&getComputedStyle(document.querySelector('.topbar .menu')).display!=='none'),'"Top menu" puts everything back as it was');
  /* a narrow screen keeps the hamburger, whatever was chosen */
  const n=await open(800,true); ok(await n.evaluate(()=>!document.body.classList.contains('nav-side')&&!document.querySelector('.ws')),'on a narrow screen the side menu does not show');
  await n.setViewportSize({width:1300,height:900}); await n.waitForTimeout(500); ok(await n.evaluate(()=>document.body.classList.contains('nav-side')),'and it appears when the window is made wide');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close(); console.log(fails?('FAILED '+fails):'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
