/* Side menu and page tabs (31 Dec 2026).
   An optional layout for wide screens: the modules sit in a tree on the left, and every page opened becomes a tab above the work
   area that can be switched to and closed, as in SAP Business One and Sage Evolution. Nothing else changes: the pages, the
   addresses (#inv, #customers.C1) and the classic top menu all stay as they are, and narrow screens keep the hamburger menu.
   The choice is kept on the device under "bf_nav" ('side' or 'top'). */
const SN_DEFAULT='top';
{ const KEY='bf_nav', MIN=1100, MAXT=14; let SIG='', TABS=[], TFOR='', LASTKEY='';
  const pref=()=>{ try{ return localStorage.getItem(KEY)||SN_DEFAULT; }catch(e){ return SN_DEFAULT; } };
  const wide=()=>window.innerWidth>=MIN;
  const inCo=()=>typeof S!=='undefined'&&!!S&&!!document.querySelector('.app.top > .topbar, .app.top .topbar')&&!!document.getElementById('main')&&!(typeof VIEW!=='undefined'&&VIEW&&VIEW!=='co')&&!document.body.classList.contains('bz-app');
  const on=()=>pref()==='side'&&wide()&&inCo();
  const coKey=()=>{ try{ return (lyCo()&&lyCo().id)||(typeof CO_PATH!=='undefined'&&CO_PATH)||(S&&S.isSample?'demo':'')||(S&&S.company&&S.company.name)||'co'; }catch(e){ return 'co'; } };
  const st=(k,v)=>{ try{ if(v===undefined) return JSON.parse(sessionStorage.getItem(k)||'null'); sessionStorage.setItem(k,JSON.stringify(v)); }catch(e){ return null; } };
  const lst=(k,v)=>{ try{ if(v===undefined) return JSON.parse(localStorage.getItem(k)||'null'); localStorage.setItem(k,JSON.stringify(v)); }catch(e){ return null; } };
  const flat=g=>g.link?[[g.link,g.label,'','home']]:[].concat(...g.cols.map(c=>c.items));
  const model=()=>{ try{ return menuModel(); }catch(e){ return []; } };
  /* the label a page is known by: its menu entry first, then its heading */
  function labels(){ const m={}; model().forEach(g=>flat(g).forEach(i=>{ if(!m[i[0]]) m[i[0]]=i[1]; })); Object.assign(m,{setup:'Company settings',statrates:'Statutory rates',companies:'Companies',access:'Users and permissions',team:'Team & accountants',billing:'Plan & billing',account:'Account settings',guide:'User guide',support:'Support'}); return m; }
  const hashNow=()=>(location.hash||'').slice(1);
  function keyOf(h,L){ if(L[h]) return h; const p=h.split('.')[0]; return p||'home'; }
  function titleOf(key,L){ if(L[key]) return L[key]; const h=document.querySelector('#main .pagehead h1, #main h1'); const t=h&&h.textContent.trim(); return (t&&t.length<=40?t:'')||key; }
  const homeKey=()=>{ const g=model()[0]; return (g&&g.link)||'home'; };
  function load(){ const k=coKey(); if(TFOR===k) return; TFOR=k; const s=st('bf_tabs_'+k); TABS=Array.isArray(s)?s.filter(t=>t&&t.k&&t.h).slice(0,MAXT):[]; }
  const save=()=>st('bf_tabs_'+TFOR,TABS);

  /* ---------- the frame: side menu | tabs + page ---------- */
  function frame(){ const main=document.getElementById('main'); if(!main) return null; let ws=main.closest('.ws');
    if(!ws){ ws=document.createElement('div'); ws.className='ws'; ws.innerHTML='<aside class="sb" aria-label="Menu"></aside><div class="ws-c"><div class="wtabs" role="tablist" aria-label="Open pages"></div></div>'; main.parentNode.insertBefore(ws,main); ws.querySelector('.ws-c').appendChild(main); SIG=''; }
    const ft=ws.parentNode.querySelector(':scope > .appfoot'); if(ft) ws.querySelector('.ws-c').appendChild(ft);
    return ws; }
  function unframe(){ const ws=document.querySelector('.ws'); if(!ws) return; const main=ws.querySelector('#main'), ft=ws.querySelector('.appfoot'); if(main) ws.parentNode.insertBefore(main,ws); if(ft) ws.parentNode.insertBefore(ft,ws); ws.remove(); SIG=''; }

  /* ---------- the side menu ---------- */
  function drawSide(ws,prev){ const M=model(), sb=ws.querySelector('.sb'); const open=lst('bf_nav_open')||{}; const rail=!!lst('bf_nav_rail'); const cur=hashNow(), L=labels(), ck=keyOf(cur,L);
    const sig=JSON.stringify([M.map(g=>[g.id,g.label,g.link,g.cols&&g.cols.map(c=>[c.h,c.items.map(i=>i[0]+i[1])]),(g.quick||[]).map(q=>q[1])]),open,rail,S&&S.company&&S.company.name]);
    document.body.classList.toggle('nav-rail',rail);
    let fresh=false; if(sig!==SIG){ SIG=sig; fresh=true; const q=(sb.querySelector('.sb-find')||{}).value||'';
      const GI={crm:'trend',acct:'book',rep:'chart',jobs:'flag',ifrs:'table',sales:'receipt',purch:'cart',bank:'bank',inv:'box',pay:'person',mfg:'gear'}; const gicon=g=>g.link?'home':GI[g.id]||((g.cols[0]&&g.cols[0].items[0]&&g.cols[0].items[0][3])||'doc');
      sb.innerHTML=`<div class="sb-top"><label class="sb-search"><svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-4.3-4.3"/></svg><input class="sb-find" type="search" placeholder="Find a page" aria-label="Find a page" autocomplete="off"></label></div>
      <nav class="sb-tree">${M.map(g=>g.link?`<a class="sb-g sb-link" href="#${esc(g.link)}" data-k="${esc(g.link)}" title="${esc(g.label)}"><span class="sb-ic">${icon('home')}</span><span class="sb-l">${esc(g.label)}</span></a>`
        :`<div class="sb-grp${open[g.id]?' open':''}" data-g="${esc(g.id)}"><button class="sb-g" type="button" data-sbg="${esc(g.id)}" aria-expanded="${open[g.id]?'true':'false'}" title="${esc(g.label)}"><span class="sb-ic">${icon(gicon(g))}</span><span class="sb-l">${esc(g.label)}</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
          <div class="sb-items">${g.cols.map(c=>`${g.cols.length>1?`<div class="sb-h">${esc(c.h)}</div>`:''}${c.items.map(i=>`<a class="sb-i" href="#${esc(i[0])}" data-k="${esc(i[0])}" title="${esc(i[2]||'')}">${esc(i[1])}</a>`).join('')}`).join('')}${(g.quick||[]).length?`<div class="sb-q">${g.quick.map(([h,l,act,dir])=>`<a class="sb-qa" href="#${esc(h)}" ${act?`data-act="${esc(act)}"`:''} ${dir?`data-dir="${esc(dir)}"`:''}>${icon('plus','ic sm')}${esc(l)}</a>`).join('')}</div>`:''}</div></div>`).join('')}</nav>
      <div class="sb-rec"></div>
      <div class="sb-foot"><button class="sb-fb" type="button" data-act="nav-rail" title="${rail?'Show the menu names':'Shrink the menu to icons'}">${icon('swap','ic sm')}<span class="sb-l">${rail?'':'Shrink menu'}</span></button><button class="sb-fb" type="button" data-act="nav-layout" title="Go back to the menu across the top">${icon('arrow','ic sm')}<span class="sb-l">Top menu</span></button></div>`;
      if(q){ const f=sb.querySelector('.sb-find'); f.value=q; filter(sb,q); } }
    { const R=(st('bf_recent_'+coKey())||[]).filter(x=>x.k!==ck&&(x.t||L[x.k])).slice(0,5), el=sb.querySelector('.sb-rec'); if(el) el.innerHTML=R.length?`<div class="sb-h">Recently used</div>${R.map(x=>`<a class="sb-r" href="#${esc(x.h)}">${esc(x.t||L[x.k])}</a>`).join('')}`:''; }
    /* mark where the person is, and open that module */
    let hit=null; sb.querySelectorAll('[data-k]').forEach(a=>{ const o=a.dataset.k===ck||a.dataset.k===cur; a.classList.toggle('on',o); if(o&&!hit) hit=a; });
    if(!hit){ const p=cur.split('.')[0]; hit=sb.querySelector(`[data-k="${CSS.escape(p)}"]`); if(hit) hit.classList.add('on'); }
    sb.querySelectorAll('.sb-grp').forEach(g=>g.classList.toggle('has',!!g.querySelector('.sb-i.on')));
    const grp=hit&&hit.closest('.sb-grp'); if(prev!==ck||fresh) sb.querySelectorAll('.sb-grp').forEach(g=>{ const o=!!open[g.dataset.g]||g===grp; g.classList.toggle('open',o); g.querySelector('.sb-g').setAttribute('aria-expanded',o?'true':'false'); });
    if(hit&&(prev!==ck||fresh)&&!document.body.classList.contains('nav-rail')){ const tr=sb.querySelector('.sb-tree'), r=hit.getBoundingClientRect(), b=tr.getBoundingClientRect(); if(r.top<b.top+8) tr.scrollTop-=b.top+60-r.top; else if(r.bottom>b.bottom-8) tr.scrollTop+=r.bottom-b.bottom+60; } }
  function filter(sb,q){ q=q.trim().toLowerCase(); sb.classList.toggle('finding',!!q); let first=null;
    sb.querySelectorAll('.sb-grp').forEach(g=>{ let n=0; g.querySelectorAll('.sb-i').forEach(a=>{ const ok=!q||a.textContent.toLowerCase().includes(q)||(a.title||'').toLowerCase().includes(q); a.hidden=!ok; if(ok){ n++; if(q&&!first) first=a; } }); g.hidden=!!q&&!n; });
    sb.querySelectorAll('.sb-link').forEach(a=>{ const ok=!q||a.textContent.toLowerCase().includes(q); a.hidden=!ok; if(ok&&q&&!first) first=a; });
    sb.querySelectorAll('.sb-i.first').forEach(a=>a.classList.remove('first')); if(first) first.classList.add('first'); return first; }

  /* ---------- the tabs ---------- */
  function drawTabs(ws){ load(); const L=labels(), h=hashNow()||homeKey(), k=keyOf(h,L), hk=homeKey();
    if(k!==hk){ let R=(st('bf_recent_'+TFOR)||[]).filter(x=>x&&x.k!==k); R.unshift({k,h,t:L[k]||''}); st('bf_recent_'+TFOR,R.slice(0,7)); }
    if(!TABS.some(t=>t.k===hk)) TABS.unshift({k:hk,h:hk,t:L[hk]||'Home'});
    let t=TABS.find(x=>x.k===k);
    if(!t){ t={k,h,t:titleOf(k,L)}; TABS.push(t); if(TABS.length>MAXT){ const i=TABS.findIndex(x=>x.k!==hk&&x.k!==k); if(i>=0) TABS.splice(i,1); } }
    else { t.h=h; if(!L[k]){ const nt=titleOf(k,L); if(nt&&nt!==k) t.t=nt; } }
    save(); LASTKEY=k;
    const el=ws.querySelector('.wtabs');
    el.innerHTML=TABS.map(x=>`<div class="wtab${x.k===k?' on':''}" role="tab" aria-selected="${x.k===k?'true':'false'}" data-wt="${esc(x.k)}"><a class="wt-a" href="#${esc(x.h)}" title="${esc(x.t)}">${esc(x.t)}</a>${x.k===hk?'':`<button class="wt-x" type="button" data-act="wtab-x" data-k="${esc(x.k)}" aria-label="Close ${esc(x.t)}">×</button>`}</div>`).join('')
      +(TABS.length>2?`<button class="wt-all" type="button" data-act="wtab-all" title="Close every tab except the one in front">Close others</button>`:'');
    const a=el.querySelector('.wtab.on'); if(a){ const r=a.getBoundingClientRect(), b=el.getBoundingClientRect(); if(r.left<b.left) el.scrollLeft-=b.left-r.left+20; else if(r.right>b.right) el.scrollLeft+=r.right-b.right+20; } }
  function closeTab(k){ const i=TABS.findIndex(t=>t.k===k); if(i<0) return; const L=labels(), was=keyOf(hashNow(),L)===k; TABS.splice(i,1); save();
    if(was){ const n=TABS[Math.min(i,TABS.length-1)]||TABS[0]; if(n){ location.hash=n.h; return; } } sync(); }

  /* ---------- a classic menu bar (File, View, Administration…) in the top bar: a preview, shown when "bf_nav_bar" is set ---------- */
  const BAR=[['File',[['companies','Switch company'],['@co-new','New company'],['@co-export','Download company file'],['@co-import','Import company file'],['-'],['@report-pack','Save report pack'],['@mbar-print','Print this page']]],
    ['View',[['dash','Dashboard'],['tasks','Tasks and deadlines'],['-'],['@nav-rail','Shrink or widen the side menu'],['@wtab-all','Close the other tabs'],['@theme-flip','Light or dark'],['-'],['@nav-layout','Go back to the top menu']]],
    ['Administration',[['setup','Company settings'],['access','Users and permissions'],['team','Team and accountants'],['statrates','Statutory rates'],['-'],['approvals','Approvals'],['flows','Workflow rules'],['automate','Automations'],['connect','Connected apps'],['cfields','Custom fields'],['-'],['reports.audit','Audit trail']]],
    ['Maintenance',[['customers','Customers'],['suppliers','Suppliers'],['items','Items'],['accounts','Chart of accounts'],['employees','Employees'],['banks','Bank accounts'],['-'],['whs','Warehouses and bins'],['divs','Divisions'],['fxrates','Exchange rates'],['payset','Payroll settings'],['crm-set','CRM settings']]],
    ['Transactions',[['quote','Quotes'],['so','Sales orders'],['inv','Invoices'],['rcp','Customer receipts'],['-'],['po','Purchase orders'],['sinv','Supplier invoices'],['spay','Supplier payments'],['-'],['bank','Bank transactions'],['jnl','Journals'],['payrun','Pay runs'],['adj','Stock adjustments']]],
    ['Reports',[['reports','All reports'],['reports.pl','Profit and loss'],['reports.bs','Balance sheet'],['reports.tb','Trial balance'],['reports.gl','General ledger'],['-'],['reports.aged-debtors','Aged debtors'],['reports.aged-creditors','Aged creditors'],['reports.stock','Stock valuation'],['vat','VAT returns'],['-'],['afs','Financial statements'],['ma-dash','Management accounts']]],
    ['Help',[['>/guide/','User guide'],['support','Support'],['billing','Plan and billing']]]];
  const barOn=()=>{ try{ return localStorage.getItem('bf_nav_bar')==='1'; }catch(e){ return false; } };
  function drawBar(want){ const tb=document.querySelector('.topbar .tb-in'); if(!tb) return; let el=tb.querySelector('.mbar'); if(!want||!barOn()){ if(el) el.remove(); return; }
    const L=labels(); const have=k=>!!L[k]||(typeof PAGES!=='undefined'&&!!PAGES[k.split('.')[0]]&&!/\./.test(k)&&['setup','access','team','statrates','companies','tasks','support','billing','dash'].includes(k));
    const html=BAR.map(([name,items],n)=>{ let rows=items.filter(i=>i[0]==='-'||i[0][0]==='@'||i[0][0]==='>'||have(i[0])); rows=rows.filter((r,i)=>r[0]!=='-'||(i>0&&i<rows.length-1&&rows[i-1][0]!=='-')); if(!rows.some(r=>r[0]!=='-')) return '';
      return `<div class="mb-m"><button class="mb-b" type="button" data-mb="${n}" aria-haspopup="true" aria-expanded="false">${esc(name)}</button><div class="mb-dd" role="menu">${rows.map(([k,l])=>k==='-'?'<hr>':k[0]==='@'?`<a role="menuitem" href="#" data-act="${esc(k.slice(1))}">${esc(l)}</a>`:k[0]==='>'?`<a role="menuitem" href="${esc(k.slice(1))}" target="_blank" rel="noopener">${esc(l)}</a>`:`<a role="menuitem" href="#${esc(k)}">${esc(l)}</a>`).join('')}</div></div>`; }).join('');
    if(!el){ el=document.createElement('nav'); el.className='mbar'; el.setAttribute('aria-label','Menu bar'); const br=tb.querySelector('.brand'); (br?br:tb.firstChild).after(el); }
    if(el.dataset.sig!==html.length+''){ el.dataset.sig=html.length+''; el.innerHTML=html; } }
  const barClose=()=>document.querySelectorAll('.mb-m.open').forEach(m=>{ m.classList.remove('open'); m.querySelector('.mb-b').setAttribute('aria-expanded','false'); });
  document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('.mb-b'); if(b){ const m=b.parentNode, o=!m.classList.contains('open'); barClose(); if(o){ m.classList.add('open'); b.setAttribute('aria-expanded','true'); } return; } barClose(); });
  document.addEventListener('mouseover',e=>{ const b=e.target.closest&&e.target.closest('.mb-b'); if(b&&document.querySelector('.mb-m.open')&&!b.parentNode.classList.contains('open')){ barClose(); b.parentNode.classList.add('open'); b.setAttribute('aria-expanded','true'); } });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') barClose(); });
  ACTS['mbar-print']=()=>{ try{ window.print(); }catch(e){} };
  function sync(){ try{ const want=on(); document.body.classList.toggle('nav-side',want);
      drawBar(want); if(!want){ unframe(); document.body.classList.remove('nav-rail'); button(); return; }
      const ws=frame(); if(!ws) return; const prev=LASTKEY; drawTabs(ws); drawSide(ws,prev); button(); }catch(e){ console.error(e); } }
  /* a way into the side menu from the classic top bar */
  function button(){ const r=document.querySelector('.topbar .tb-right'); if(!r) return; let b=r.querySelector('.nav-lay');
    if(pref()==='side'||!inCo()){ if(b) b.remove(); return; }
    if(!b){ r.insertAdjacentHTML('afterbegin',`<button class="nav-lay" type="button" data-act="nav-layout" title="Menu on the left, with a tab for every page you open" aria-label="Switch to the side menu with tabs">${icon('swap','ic sm')}</button>`); } }

  ACTS['nav-layout']=()=>{ try{ localStorage.setItem(KEY,pref()==='side'?'top':'side'); }catch(e){} sync(); refit(); if(pref()==='side'&&!wide()) toast('The side menu shows on wider screens. On this screen the menu stays at the top.'); try{ if(typeof navFit==='function') requestAnimationFrame(navFit); }catch(e){} };
  const refit=()=>setTimeout(()=>{ try{ window.dispatchEvent(new Event('resize')); if(document.documentElement.scrollWidth>window.innerWidth+1) route(); }catch(e){} },60);
  ACTS['nav-rail']=()=>{ lst('bf_nav_rail',!lst('bf_nav_rail')); SIG=''; sync(); refit(); };
  ACTS['wtab-x']=a=>closeTab(a.dataset.k);
  ACTS['wtab-all']=()=>{ const L=labels(), k=keyOf(hashNow()||homeKey(),L), hk=homeKey(); TABS=TABS.filter(t=>t.k===k||t.k===hk); save(); sync(); };
  document.addEventListener('click',e=>{ const g=e.target.closest&&e.target.closest('[data-sbg]'); if(!g) return; if(document.body.classList.contains('nav-rail')){ lst('bf_nav_rail',false); const o=lst('bf_nav_open')||{}; o[g.dataset.sbg]=true; lst('bf_nav_open',o); SIG=''; sync(); refit(); return; }
    const grp=g.closest('.sb-grp'); const op=!grp.classList.contains('open'); grp.classList.toggle('open',op); g.setAttribute('aria-expanded',op?'true':'false'); const o=lst('bf_nav_open')||{}; if(op) o[g.dataset.sbg]=true; else delete o[g.dataset.sbg]; lst('bf_nav_open',o); SIG=''; });
  document.addEventListener('auxclick',e=>{ if(e.button!==1) return; const t=e.target.closest&&e.target.closest('.wtab'); if(!t) return; const x=t.querySelector('.wt-x'); if(x){ e.preventDefault(); closeTab(x.dataset.k); } });
  document.addEventListener('input',e=>{ if(e.target.classList&&e.target.classList.contains('sb-find')) filter(e.target.closest('.sb'),e.target.value); });
  document.addEventListener('keydown',e=>{ if(e.target.classList&&e.target.classList.contains('sb-find')){ if(e.key==='Enter'){ const f=filter(e.target.closest('.sb'),e.target.value); if(f&&e.target.value.trim()){ e.preventDefault(); location.hash=f.getAttribute('href').slice(1); e.target.value=''; filter(e.target.closest('.sb'),''); } } else if(e.key==='Escape'){ e.target.value=''; filter(e.target.closest('.sb'),''); } } });
  { const _r=route; route=function(){ const x=_r.apply(this,arguments); sync(); return x; }; }
  { const _s=renderShell; renderShell=function(){ const x=_s.apply(this,arguments); SIG=''; sync(); return x; }; }
  let RT=0; window.addEventListener('resize',()=>{ clearTimeout(RT); RT=setTimeout(()=>{ if(document.body.classList.contains('nav-side')!==on()) sync(); },150); });
  window.sideNavSync=sync;
}
