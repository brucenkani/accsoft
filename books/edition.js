/* ===== Accounting Software editions =====
   One engine, many products. When the build sets window.AFS_EDITION (store/catalog.py describes each one), this layer
   turns the full system into that one tool: its own menu, home page, name and reports. Pages that belong to other
   tools are not shown, and a link that lands on one explains which product carries it.
   The company file is the same in every edition, so a file made in one tool opens in the All-in-One ERP.
   With no edition set, nothing here runs. */
(function(){
const ED=window.AFS_EDITION; if(!ED||!ED.id) return;
const FULL=ED.id==='erp';
const STORE=ED.store||{name:'Accounting Software',url:'https://accsoft.store',domain:'accsoft.store'};
const base=p=>String(p||'').split('.')[0];
const ALLOW=new Set([].concat(ED.pages||[],ED.also||[],ED.common||[]).map(base));
/* every system can split its books into divisions or branches (set-up and reports by division) */
if(ED.suite||ED.system) ALLOW.add('divs');
const REP_OK=new Set(ED.reports||[]);
(ED.menu||[]).forEach(g=>{ if(g.link) ALLOW.add(base(g.link)); (g.cols||[]).forEach(c=>c.items.forEach(i=>ALLOW.add(base(i)))); });
const OWN=ED.owners||{};
/* pages that belong to a module but are not in any menu */
const MODULE_ONLY=['jobs','wht','tbimport','tbj','tasks','statrates','practice','pclient','onboard','stmtimport','accountant','opening','close','divs','fxrates','flows','approvals','pkgexp'];
let RAW_ITEMS=null, BLOCK=null, RAW_MODE=false;
const _mmFull=menuModel;
function rawItems(){ if(RAW_ITEMS) return RAW_ITEMS; const map={}; let M=[]; { const sv=(typeof S!=='undefined')?S:null; try{ RAW_MODE=true; if(typeof sampleBooksState==='function') S=sampleBooksState(); M=_mmFull(); }catch(e){} finally{ RAW_MODE=false; S=sv; } }
  M.forEach(g=>{ if(g.link) map[g.link]=[g.link,g.label,'','info']; (g.cols||[]).forEach(c=>c.items.forEach(i=>{ if(!map[i[0]]) map[i[0]]=i; })); });
  if(Object.keys(map).length>20){ RAW_ITEMS=map; blockSet(); }
  return map; }
function blockSet(){ if(!RAW_ITEMS) return; if(FULL||ALLOW.has('inv')) ALLOW.add('rinv'); BLOCK=new Set(Object.keys(RAW_ITEMS).map(base).concat(MODULE_ONLY)); ALLOW.forEach(p=>BLOCK.delete(p)); ['dash','companies','wizard','archive'].forEach(p=>BLOCK.delete(p)); }
/* ---- add-ons: extra pages a second licence key switches on inside this tool ---- */
const ADDON=new Set(); const ADEFS=ED.addonDefs||[];
function applyAddons(ids){ let ch=false; (ids||[]).forEach(id=>{ const a=ADEFS.find(x=>x.id===id); if(!a||ADDON.has(id)) return; ADDON.add(id); ch=true; [].concat(a.pages||[],a.also||[]).forEach(p=>ALLOW.add(base(p))); (a.reports||[]).forEach(r=>REP_OK.add(r)); (a.menu||[]).forEach(g=>{ if(g.link) ALLOW.add(base(g.link)); (g.cols||[]).forEach(c=>c.items.forEach(i=>ALLOW.add(base(i)))); }); });
  if(ch){ blockSet(); } return ch; }
applyAddons(ED.addonsOn||[]);
/* a colleague's browser on the buyer's own server: the server says which add-ons its licence has */
if(window.AFS_SELFHOST&&ADEFS.length){ try{ fetch((window.AFS_API||'/api/')+'health',{cache:'no-store'}).then(r=>r.json()).then(j=>{ if(j&&Array.isArray(j.addons)&&applyAddons(j.addons)){ try{ if(typeof S!=='undefined'&&S){ renderShell(); route(); } }catch(e){} } }).catch(()=>{}); }catch(e){} }
/* The window checks the licence itself, with its own copy of the store's public key, apart from the check the program behind
   it makes. Which modules show, and whether a company can be edited, follow this check: changing one of the two is not enough. */
/* Kinds of business. A system is one kind; the owner opens companies of that kind. Another kind is an extra licence (its own key,
   30% off that system's price), entered under Licence like any add-on. Which kinds this computer holds is read from the signed keys. */
const KINDS=Array.isArray(ED.kinds)?ED.kinds:[];
const VER={sig:null,ok:false,mods:[],types:[],busy:false}; let VKEY=null;
function ownedKinds(){ if(!KINDS.length) return null; const o=new Set(); if(ED.own) o.add(ED.own); (VER.types||[]).forEach(t=>o.add(t)); return o; }
function kindOwned(id){ const o=ownedKinds(); return !o||o.has(id); }
/* the operations (trading, manufacturing, services) this computer's licences allow: every company's choices stay inside them */
function allowedOps(){ const o=ownedKinds(); if(!o) return Array.isArray(ED.ops)&&ED.ops.length?ED.ops.slice():null; const a=new Set(); KINDS.forEach(k=>{ if(o.has(k.id)) (k.ops||[]).forEach(x=>a.add(x)); }); return [...a]; }
const vkey=()=>{ try{ const a=ED.k1,b=ED.k2; return (a&&b&&a.length===32)?Uint8Array.from(a.map((x,i)=>x^b[i]^((i*37+11)&255))):null; }catch(e){ return null; } };
const vb64=s=>Uint8Array.from(atob(String(s).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function vtok(t){ try{ const k=vkey(); if(!k||typeof t!=='string'||t.indexOf('.')<0) return null; if(!VKEY) VKEY=await crypto.subtle.importKey('raw',k,{name:'Ed25519'},false,['verify']); const pr=t.split('.'); const d=vb64(pr[0]); if(!(await crypto.subtle.verify({name:'Ed25519'},VKEY,vb64(pr[1]),d))) return null; return JSON.parse(new TextDecoder().decode(d)); }catch(e){ return null; } }
async function vcheck(st){ const sig=JSON.stringify([st&&st.tok,st&&st.atok,st&&st.dev]); if(VER.sig===sig||VER.busy) return; VER.busy=true; let ch=false;
  try{ const L=await vtok(st&&st.tok); const ok=!!(L&&(L.product===ED.id||L.product==='erp')&&L.device&&L.device===st.dev&&(!L.until||Date.now()/1000<L.until)); const mods=[];
    if(ok){ if(ED.suite) (L.product==='erp'?ADEFS.map(a=>a.id):(Array.isArray(L.modules)?L.modules:[])).forEach(id=>{ if(ADEFS.some(a=>a.id===id)) mods.push(id); });
      else for(const a of ADEFS){ const A=await vtok((st.atok||{})[a.id]); if(A&&A.product===a.id&&A.device===st.dev) mods.push(a.id); } }
    const types=[]; if(ok&&KINDS.length) for(const k of KINDS){ const A=await vtok((st.atok||{})[k.key]); if(A&&A.product===k.key&&A.device===st.dev) types.push(k.id); }
    ch=VER.ok!==ok||VER.mods.join()!==mods.join()||VER.types.join()!==types.join(); VER.ok=ok; VER.mods=mods; VER.types=types; VER.sig=sig; if(ok&&!coBasisOf()&&usSetBasis(L.basis)) ch=true; }finally{ VER.busy=false; }
  try{ const ad=applyAddons(VER.mods); if(ch||ad){ if(typeof applyLicence==='function') applyLicence(); if(typeof S!=='undefined'&&S){ renderShell(); route(); } } }catch(e){} }
if(typeof DESKTOP!=='undefined'&&DESKTOP&&typeof licEditable==='function'){ const _le=licEditable; licEditable=function(){ const r=_le.apply(this,arguments); if(r&&typeof S!=='undefined'&&S&&!S.isSample){ const st=(typeof LICD!=='undefined'&&LICD)||null; const fresh=!!st&&VER.sig===JSON.stringify([st.tok,st.atok,st.dev]); if(!fresh||!VER.ok){ try{ if(st) vcheck(st); }catch(e){} return false; } } return r; }; }
const DD_TYPES_HAS=()=>['quote','inv','crn','so','dn','po'].some(t=>ALLOW.has(t)||FULL);
const edName=()=>ED.name;
const allowed=(p,arg)=>{ if(FULL) return true; rawItems(); const b=base(p); if(b==='reports') return !arg||REP_OK.has(arg); return !(BLOCK&&BLOCK.has(b)); };

/* the Group Accounting demo opens with a group already in it: two subsidiaries, one of them 80% owned, and an intra-group sale */
if(ED.id==='group'&&typeof sampleBooksState==='function'&&typeof grpCfg==='function'){ const _ss=sampleBooksState; sampleBooksState=function(){ const s=_ss.apply(this,arguments); try{ const mk=(id,name,pct,acq,cost,sc,re,o)=>{ const tb={}; Object.entries(o).forEach(([k,v])=>{ tb[k]={cy:v,py:Math.round(v*0.9),ppy:0}; });
      return {id,name,pct,acqDate:acq,cost,scAcq:sc,reAcq:re,resAcq:0,fvAdj:0,invCls:'B-0401G',closing:[],average:[],historic:'',elimDiv:true,gwImp:[],source:'Trial balance (sample)',tb}; };
    const A={'I-0104G':-600000,'I-02G':330000,'I-0401G':120000,'I-0309G':60000,'I-07G':40000,'B-0002G':150000,'B-08G':120000,'B-06G':90000,'B-1003G':80000,'B-12G':-170000,'B-15G':-40000,'B-20G':-100000,'B-21G':-80000};
    const B={'I-0103G':-400000,'I-0401G':200000,'I-0309G':100000,'I-07G':30000,'B-0004G':60000,'B-08G':130000,'B-06G':100000,'B-12G':-60000,'B-15G':-30000,'B-20G':-50000,'B-21G':-80000};
    const G=grpCfg(s); G.name='Example Group'; G.entities=[mk('EALPHA','Alpha Trading Ltd',100,'2023-03-01',180000,100000,50000,A),mk('EBETA','Beta Services Ltd',80,'2024-07-01',120000,50000,30000,B)];
    G.elims=[{desc:'Sales by Alpha Trading to Beta Services',lines:[{cls:'I-0104G',amt:[50000,45000,0]},{cls:'I-02G',amt:[-50000,-45000,0]}]}]; }catch(e){ console.error(e); } return s; }; }
/* the Point of Sale demo opens with the till already set up, so there is something to sell on */
if(ED.id==='pos'&&typeof sampleBooksState==='function'&&typeof posSetup==='function'&&typeof posOn==='function'){ const _ss=sampleBooksState; sampleBooksState=function(){ const s=_ss.apply(this,arguments); const sv=(typeof S!=='undefined')?S:null; try{ S=s; if(!posOn(s.books)) posSetup(); }catch(e){ console.error(e); } finally{ S=sv; } return s; }; }
/* ---- menu: the tool's own groups, with labels and descriptions taken from the full system ---- */
if(!FULL){
  menuModel=function(){ const map=rawItems(); const books=!!(typeof S!=='undefined'&&S&&S.books&&S.books.enabled);
    const M=[{id:'dash',label:'Home',link:'dash'}]; if(!books&&ED.mode!=='report') return M;
    if(ED.suite){ const nz=!!(typeof S!=='undefined'&&S&&S.books&&S.books.country!=='ZA'); const blk=k=>!!(BLOCK&&BLOCK.has(base(k)));
      const ok=i=>{ const k=i[0]; if(nz&&(k==='xbrl'||k==='emp501')) return false; if(k.startsWith('reports.')) return REP_OK.has(k.slice(8)); if(k==='reports') return REP_OK.size>0; return !blk(k); };
      let M0=[]; try{ M0=_mmFull.apply(this,arguments)||[]; }catch(e){}
      M0.forEach(g=>{ if(g.id==='dash'||g.link==='dash'||g.link==='home'||g.id==='edcust') return; if(g.link){ if(!blk(g.link)) M.push(g); return; }
        const cols=(g.cols||[]).map(c=>Object.assign({},c,{items:c.items.filter(ok).map(it=>(it&&typeof it[2]==='string'&&/ITR14|IT14SD|VAT201/.test(it[2]))?[it[0],it[1],it[2].replace(/,? ?ITR14 and IT14SD/,'').replace(/VAT201/g,'tax return'),it[3]]:it)})).filter(c=>c.items.length); if(cols.length) M.push(Object.assign({},g,{cols,quick:(g.quick||[]).filter(q=>!blk(q[0]))})); });
      ADEFS.filter(a=>ADDON.has(a.id)).forEach(a=>(a.menu||[]).forEach((g,n)=>{ if(g.link&&g.link!=='dash'&&!M.some(x=>x.link===g.link)&&!blk(g.link)) M.push({id:'ad'+a.id+n,label:g.label,link:g.link}); })); }
    else (ED.menu||[]).forEach((g,n)=>{ if(g.link){ M.push({id:'ed'+n,label:g.label,link:g.link}); return; }
      const cols=(g.cols||[]).map(c=>({h:c.h,items:c.items.map(k=>{ let it=map[k]; if(it&&typeof it[2]==='string'&&/ITR14|IT14SD|VAT201/.test(it[2])) it=[it[0],it[1],it[2].replace(/,? ?ITR14 and IT14SD/,'').replace(/VAT201/g,'tax return'),it[3]]; if(!it&&k.startsWith('reports.')){ const R=REPORTS[k.slice(8)]; if(R) it=[k,R.t,R.d||'','table']; } if(it) return k==='reports'?['reports','All reports','Every report in this tool','report']:it; return null; }).filter(Boolean)})).filter(c=>c.items.length);
      if(cols.length) M.push({id:'ed'+n,label:g.label,cols,quick:n===0?(ED.quick||[]).filter(q=>q[0]!==g.link):[]}); });
    if(!ED.suite) ADEFS.filter(a=>ADDON.has(a.id)).forEach(a=>(a.menu||[]).forEach((g,n)=>{ if(g.link){ M.push({id:'ad'+a.id+n,label:g.label,link:g.link}); return; } const cols=(g.cols||[]).map(c=>({h:c.h,items:c.items.map(k=>{ let it=map[k]; if(!it&&k.startsWith('reports.')){ const R=REPORTS[k.slice(8)]; if(R) it=[k,R.t,R.d||'','table']; } if(it&&typeof it[2]==='string'&&/ITR14|IT14SD|VAT201/.test(it[2])) it=[it[0],it[1],it[2].replace(/,? ?ITR14 and IT14SD/,'').replace(/VAT201/g,'tax return'),it[3]]; return it||null; }).filter(Boolean)})).filter(c=>c.items.length); if(cols.length) M.push({id:'ad'+a.id+n,label:g.label,cols}); }));
    const cust=[['region','Regional settings','Country, currency and what your tax is called','flag'],['setup','Company settings','Your details, numbering, tax codes and document look','gear']];
    if(DD_TYPES_HAS()) cust.push(['docdesign','Document designer','Drag and drop the layout of your documents','doc']);
    if(map.cfields) cust.push(['cfields','Custom fields','Add your own fields to records and documents','adjust']);
    if(map.rbuild&&(FULL||typeof RB_SRC==='undefined'||RB_SRC.length)) cust.push(['rbuild','Report builder','Design your own reports','table']);
    if(ED.mode!=='report') cust.push(['handover','For your accountant','Hand over your records as Excel or a journal file','archive']);
    M.push({id:'edcust',label:'Customise',cols:[{h:'Make it yours',items:cust}]});
    return M; };
}

if(FULL){ const _mmF=menuModel; menuModel=function(){ const M=_mmF.apply(this,arguments); try{ if(typeof S!=='undefined'&&S&&S.books&&S.books.country!=='ZA') M.forEach(g=>(g.cols||[]).forEach(c=>{ c.items=c.items.filter(i=>i[0]!=='xbrl'&&i[0]!=='emp501'); })); if(typeof S!=='undefined'&&S&&S.books&&S.books.enabled&&!M.some(g=>g.id==='edcust')) M.push({id:'edcust',label:'Customise',cols:[{h:'Make it yours',items:[['region','Regional settings','Country, currency and what your tax is called','flag'],['docdesign','Document designer','Drag and drop the layout of your documents','doc'],['retdesign.vat','Tax return designer','Your own box numbers, wording and order','pct'],['setup','Company settings','Your details, numbering, tax codes and document look','gear']]}]}); }catch(e){} return M; }; }
/* ---- reports: only this tool's ---- */
if(!FULL){ const _r=PAGES.reports; PAGES.reports=function(main,arg){ if(arg&&!REP_OK.has(arg)) return other(main,'reports'); const hid={}; Object.keys(REPORTS).forEach(k=>{ if(!REP_OK.has(k)){ hid[k]=REPORTS[k]; delete REPORTS[k]; } });
  try{ return _r.apply(this,arguments); } finally{ Object.assign(REPORTS,hid); } }; }

/* ---- a page that belongs to another product ---- */
function other(main,p){ const who=(OWN[p]||[]).filter(n=>n!==ED.name); const it=(rawItems()[p]||[])[1]||'This page';
  const ad=ADEFS.find(a=>!ADDON.has(a.id)&&[].concat(a.pages||[]).map(base).includes(base(p)));
  if(ad&&ED.suite){ main.innerHTML=head(ED.name,it,'')+emptyState(`${it} comes with ${ad.name}`,`<b>${esc(ad.name)}</b> is not one of your modules yet. Add it on ${esc(STORE.domain)}, then enter your licence key again under Licence. Nothing is reinstalled, and your company file stays as it is.`,`<a class="btn pri" href="${esc(STORE.url)}/build.html" target="_blank" rel="noopener">Add modules on ${esc(STORE.domain)}</a> ${DESKTOP?'<a class="btn" href="#licence">Licence</a>':''} <a class="btn" href="#dash">Back to Home</a>`); return; }
  if(ad){ main.innerHTML=head(ED.name,it,'')+emptyState(`${it} comes with the ${ad.name} add-on`,`<b>${esc(ad.name)}</b> is an add-on for ${esc(ED.name)}: it works inside this tool, on the same company file. Buy it on ${esc(STORE.domain)}, then enter its key under Licence.`,`<a class="btn pri" href="${esc(STORE.url)}" target="_blank" rel="noopener">See the add-on on ${esc(STORE.domain)}</a> ${DESKTOP?'<a class="btn" href="#licence">Enter an add-on key</a>':''} <a class="btn" href="#dash">Back to ${esc(ED.short||ED.name)}</a>`); return; }
  main.innerHTML=head(ED.name,it,'')+emptyState(who.length?`${it} is part of ${who[0]}`:`${it} is not part of ${ED.name}`,
    `This copy is <b>${esc(ED.name)}</b>. ${who.length?`${esc(it)} comes with <b>${esc(who.join('</b> and <b>'))}</b>, and with the All-in-One ERP. `:'It comes with the All-in-One ERP. '}Your company file opens in every tool from ${esc(STORE.name)}, so nothing has to be typed again.`,
    `<a class="btn pri" href="${esc(STORE.url)}" target="_blank" rel="noopener">See it on ${esc(STORE.domain)}</a> <a class="btn" href="#dash">Back to ${esc(ED.short||ED.name)}</a>`); }
if(FULL){ const _rtF=route; route=function(){ const p=((location.hash||'').slice(1).split('.')[0])||''; if(typeof S!=='undefined'&&S&&S.books&&S.books.country!=='ZA'&&(p==='xbrl'||p==='emp501')&&PAGES[p]){ cur=p; ARG=''; const main=$('#main'); if(main){ main.innerHTML=head(ED.name,p==='xbrl'?'Electronic filing':'Tax certificates','')+emptyState('Not part of the any-country edition','This page files in one country\'s own format. Your statements and payroll figures are available as PDF, Word and Excel for your own filing.','<a class="btn pri" href="#dash">Back to the dashboard</a>'); return; } } return _rtF.apply(this,arguments); }; }
if(!FULL){ const _rt=route; route=function(){ const h=(location.hash||'').slice(1); const [p,arg]=h.split('.');
  if(typeof S!=='undefined'&&S&&(!p||p==='home')&&!allowed('home')){ try{ history.replaceState(null,'','#dash'); }catch(e){} return _rt.apply(this,arguments); }   /* the statements overview is the start page only in the tools that carry it */
  if(typeof S!=='undefined'&&S&&p&&PAGES[p]&&!allowed(p,arg)){ cur=p; ARG=arg||''; try{ navMark(); }catch(e){} const main=$('#main'); if(main){ other(main,p); window.scrollTo(0,0); return; } }
  return _rt.apply(this,arguments); }; }

/* ---- the firm's website, sign-up and billing pages are not part of a tool ---- */
const NOT_TOOL=['landing','signin','signup','forgot','reset','verify','testimonial','website','pricing','billing','firm-billing','desktop','terms','privacy','download','account','team','practice','support','invite','go'];
if(!DESKTOP){ const _rt0=route; route=function(){ const p=((location.hash||'').slice(1).split('.')[0])||''; if(NOT_TOOL.includes(p)||(ED.demo&&(typeof S==='undefined'||!S)&&p!=='demo')){ if(ED.demo){ if(typeof S==='undefined'||!S){ try{ ACTS['try-demo'](); }catch(e){} return; } history.replaceState(null,'','#dash'); } }
  return _rt0.apply(this,arguments); }; }
/* the tax country is the company's own (Regional settings): the fixed-country choice is not offered */
function tidyPage(){ try{ document.querySelectorAll('#main select').forEach(sel=>{ if(Array.from(sel.options).some(o=>o.value==='ZA')&&Array.from(sel.options).some(o=>o.value==='OTHER')){ const f=sel.closest('.field'); if(f&&!f.dataset.ed){ f.dataset.ed='1'; f.innerHTML='<label>Tax country</label><div class="muted" style="padding:8px 0">Set under <a href="#region">Regional settings</a></div>'; } } });
    if(!FULL&&typeof cur!=='undefined'&&cur==='setup'&&!ALLOW.has('afs')){ document.querySelectorAll('#main .set-tabs button, #main .set-tabs a').forEach(t=>{ if(/^(Financial statements|Operations)/.test((t.textContent||'').trim())) t.style.display='none'; });
      document.querySelectorAll('#main .card').forEach(c=>{ const h=c.querySelector('h2,h3,.hd'); if(h&&/^How this company works/.test((h.textContent||'').trim())) c.style.display='none'; }); }
    document.querySelectorAll('.appfoot a').forEach(a=>{ const h=a.getAttribute('href')||''; if(/#terms|#privacy|\/api\/guide/.test(h)){ if(/terms/.test(h)){ a.textContent='Licence terms'; a.setAttribute('href',STORE.url+'/licence.html'); a.target='_blank'; a.rel='noopener'; } else a.remove(); } }); }catch(e){} }
/* ---- home page of the tool ---- */
function count(p){ try{ const B=S.books, D=B.docs||{}; if(Array.isArray(D[p])) return D[p].length; if(Array.isArray(B[p])) return B[p].length; if(p==='registers'&&Array.isArray(B.registers)) return B.registers.length; }catch(e){} return null; }
const _dashEngine=PAGES.dash;
if(!FULL){ PAGES.dash=function(main){ if(ED.system&&typeof _dashEngine==='function') return _dashEngine.apply(this,arguments);   /* a complete system opens on the real dashboard: figures, charts and what needs attention */
  const M=menuModel().filter(g=>g.id!=='dash'&&g.id!=='edcust'); const tiles=[];
  M.forEach(g=>{ if(g.link){ tiles.push([g.link,g.label,'',(rawItems()[g.link]||[])[3]||ED.icon||'doc']); return; } g.cols.forEach(c=>c.items.forEach(i=>{ if(!tiles.some(t=>t[0]===i[0])) tiles.push(i); })); });
  const quick=(ED.quick||[]).map(([h,l,act,dir],n)=>`<a class="btn${n?'':' pri'}" href="#${h}" ${act?`data-act="${act}"`:''} ${dir?`data-dir="${dir}"`:''}>${esc(l)}</a>`).join(' ');
  main.innerHTML=head(S.company.name||'',ED.name,esc(ED.tagline||''),quick)
    +`<div class="ed-home"><div class="ed-tiles">${tiles.map(([p,l,d,ic])=>{ const n=count(base(p)); return `<a class="ed-tile" href="#${p}"><span class="ed-ic">${icon(ic||'doc')}</span><span class="ed-tt"><b>${esc(l)}</b><small>${esc(d||'')}</small></span>${n!=null&&!p.includes('.')?`<span class="ed-n">${n}</span>`:''}</a>`; }).join('')}</div>
    <div class="ed-side"><div class="card ed-own"><h3>${icon('archive','ic')} Your data, your computer</h3><p>Everything you record is kept in a company file on this computer, or on your own server when you share the tool with colleagues. Nothing is sent to ${esc(STORE.name)}.</p><p><a href="#handover">Hand over to your accountant</a> · <a href="#setup">Regional settings</a></p></div>
    <div class="card ed-more"><h3>Need more?</h3><p>Files from ${esc(ED.short||ED.name)} open in every other tool from ${esc(STORE.name)}, and in the All-in-One ERP.</p><a class="btn sm" href="${esc(STORE.url)}" target="_blank" rel="noopener">Browse ${esc(STORE.domain)}</a></div></div></div>`; }; }

/* ---- hand-over to the accountant: the tool keeps a full double entry underneath, so the accountant gets real ledgers ---- */
PAGES.handover=function(main){ const go=(k,l,d)=>`<a class="ed-tile" href="#handover" data-act="ed-hand" data-k="${k}"><span class="ed-ic">${icon('archive')}</span><span class="ed-tt"><b>${esc(l)}</b><small>${esc(d)}</small></span></a>`;
  main.innerHTML=head(ED.name,'For your accountant','Everything recorded in this tool is kept as proper double entry behind the scenes. Hand it over in a form any accountant or accounting system can use.')
    +`<div class="ed-tiles" style="max-width:860px">${go('tb','Trial balance','Balances of every account, to Excel')}${go('gl','General ledger','Every posting by account, to Excel')}${typeof PAGES.pkgexp==='function'?go('pkg','Journal import file','For the common accounting packages'):''}</div>
    <p class="muted" style="max-width:860px;margin-top:14px">The company file itself can also be given to your accountant: it opens in the All-in-One ERP from ${esc(STORE.name)}.</p>`; };
ACTS['ed-hand']=a=>{ const k=a.dataset.k; if(k==='pkg'){ const main=$('#main'); cur='pkgexp'; ARG=''; main.innerHTML=''; PAGES.pkgexp(main,''); return; }
  const prev=ARG; try{ ARG=k; if(ACTS['rp-xl']) ACTS['rp-xl'](); } finally{ ARG=prev; } };

/* ---- name, title, demo bar ---- */
function brand(){ try{ document.title=ED.name; }catch(e){}
  document.querySelectorAll('.topbar .brand .mark').forEach(m=>{ if(m.dataset.ed) return; m.dataset.ed='1'; m.classList.add('ed-mark'); m.innerHTML=`<b>${esc(ED.short||ED.name)}</b><small>${esc(STORE.name)}</small>`; });
  document.querySelectorAll('.topbar .brand').forEach(b=>b.setAttribute('aria-label',ED.name+' home'));
  document.querySelectorAll('.topbar a[data-p="licence"],.dd-i[data-p="licence"] b').forEach(x=>{ if(/Licence and plan/.test(x.textContent)) x.textContent='Licence'; });
  const bar=document.querySelector('.demo-bar'); if(bar&&ED.demo&&!bar.dataset.ed){ bar.dataset.ed='1'; bar.innerHTML=`<b>Live demo of ${esc(ED.demoName||ED.name)}.</b> This is a sample company; nothing you change here is saved. ${(()=>{ let cur='ifrs'; try{ cur=US_LOCK==='usgaap'?'usgaap':'ifrs'; }catch(e){} const u=b=>location.pathname+'?basis='+b, on=b=>b===cur?' pri':''; return '<span>Basis of the books: <a class="btn sm'+on('ifrs')+'" href="'+u('ifrs')+'">IFRS (international)</a> <a class="btn sm'+on('usgaap')+'" href="'+u('usgaap')+'">US GAAP (United States)</a></span> '; })()}<a class="btn sm pri" href="${esc(ED.buy||STORE.url)}">${ED.price?'Buy for '+esc(ED.priceText||''):'See it on '+esc(STORE.domain)}</a> <a class="btn sm" href="${esc(ED.back||STORE.url)}">Back to the store</a>`; }
  // the price on the demo bar comes from the shop's admin (Products), not from what was baked in when the demo was built
  if(bar&&ED.demo&&ED.price&&!bar.dataset.live){ bar.dataset.live='1'; try{ const base=String(STORE.url||'').replace(/\/?$/,'/'); fetch(base+'api/prices.php',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{ const pr=j&&j.products&&j.products[ED.id]; if(!pr||(ED.demoName&&ED.demoName!==ED.name)) return; const a=bar.querySelector('a.btn.pri[href]:not([href*="basis="])'); if(a&&/^Buy for/.test(a.textContent)) a.textContent='Buy for '+(j.symbol||'$')+String(pr.price).replace(/\B(?=(\d{3})+(?!\d))/g,','); }).catch(()=>{}); }catch(e){} }
  document.body.classList.add('ed','ed-'+ED.id); document.documentElement.style.setProperty('--ed-accent','var(--accent)'); }
{ const _rs=renderShell; renderShell=function(){ const r=_rs.apply(this,arguments); try{ brand(); }catch(e){} return r; }; }
{ const _rt2=route; route=function(){ try{ csWords(); }catch(e){} try{ if(DESKTOP&&typeof LICD!=='undefined'&&LICD) vcheck(LICD); }catch(e){} const r=_rt2.apply(this,arguments); try{ brand(); tidyPage(); }catch(e){} return r; }; }
{ const _rr=rerender; rerender=function(){ const r=_rr.apply(this,arguments); try{ tidyPage(); }catch(e){} return r; }; }
try{ if(typeof AFS==='object'&&AFS){ AFS.name=ED.name; AFS.site=STORE.url; } }catch(e){}
if(ED.demo&&ACTS['leave-demo']) ACTS['leave-demo']=()=>{ location.href=ED.back||STORE.url; };

/* ---- the store's mark, on this product's colour ---- */
try{ afsLogo=function(cls){ return `<svg class="${cls||'afs-logo'}" viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="7" style="fill:var(--accent)"/><path d="M9 8v16M9 12h14M9 16h14M9 20h14" style="stroke:var(--accent-ink)" stroke-width="1.7" stroke-linecap="round"/><path d="M13 8v16" stroke="#FF8A7E" stroke-width="1.7" stroke-linecap="round"/></svg>`; }; }catch(e){}
/* ---- styles ---- */
{ const st=document.createElement('style'); st.id='ed-css'; st.textContent=`
/* ---- one palette with the website (accsoft.store): light, and dark when the computer is set to dark ---- */
:root{--bg:#F1F6F2;--surface:#FFFFFF;--surface-2:#F4F8F5;--sunk:#E6F1E8;--ink:#12211C;--ink-2:#34463F;--muted:#51655E;--rule:#C9DCCD;--rule-2:#DCE9DF;--accent:#0F3D33;--accent-ink:#FFFFFF;--accent-soft:#E6F1E8;--focus:#2456A6;--info:#2456A6;--info-soft:#E4ECF8;--bad:#C2382E;--bad-soft:#F9E0DD;--cat-op:#0F3D33;--cat-inv:#2456A6;--paper-rule:#12211C}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0E1714;--surface:#13201B;--surface-2:#182A23;--sunk:#0B1210;--ink:#E7F0EA;--ink-2:#C5D6CC;--muted:#9DB3A9;--rule:#274237;--rule-2:#1D332B;--accent:#9AD6B5;--accent-ink:#0E1714;--accent-soft:#1D332B;--focus:#8FB6F2;--info:#8FB6F2;--info-soft:#172A44;--bad:#F0766B;--bad-soft:#3A1F1C;--cat-op:#9AD6B5;--cat-inv:#8FB6F2}}
:root[data-theme="dark"]{--bg:#0E1714;--surface:#13201B;--surface-2:#182A23;--sunk:#0B1210;--ink:#E7F0EA;--ink-2:#C5D6CC;--muted:#9DB3A9;--rule:#274237;--rule-2:#1D332B;--accent:#9AD6B5;--accent-ink:#0E1714;--accent-soft:#1D332B;--focus:#8FB6F2;--info:#8FB6F2;--info-soft:#172A44;--bad:#F0766B;--bad-soft:#3A1F1C;--cat-op:#9AD6B5;--cat-inv:#8FB6F2}
.ed .pv-ribbon{display:none}
.ed .topbar .brand .ed-mark{display:flex;flex-direction:column;line-height:1.1;font-style:normal;letter-spacing:0}
.ed .topbar .brand .ed-mark b{font-size:15px;font-weight:700;white-space:nowrap}
.ed .topbar .brand .ed-mark small{font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
.ed-home{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}
.ed-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.ed-tile{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:1px solid var(--rule);border-radius:12px;background:var(--surface);text-decoration:none;color:inherit;position:relative;transition:border-color .15s,transform .15s,box-shadow .15s}
.ed-tile:hover{border-color:var(--ed-accent);transform:translateY(-1px);box-shadow:0 6px 18px rgba(16,43,86,.08)}
.ed-ic{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:color-mix(in srgb,var(--ed-accent) 12%,transparent);color:var(--ed-accent)}
.ed-ic svg{width:19px;height:19px}
.ed-tt{display:flex;flex-direction:column;gap:2px;min-width:0}
.ed-tt b{font-weight:650}
.ed-tt small{opacity:.7;font-size:12.5px;line-height:1.35}
.ed-n{position:absolute;top:12px;right:14px;font:600 12px/1 "IBM Plex Mono",monospace;opacity:.55}
.ed-wel{max-width:980px;margin:26px auto 0}.ed-wel-h{display:flex;gap:16px;align-items:center;margin-bottom:16px}.ed-wel-h h1{margin:0 0 4px}.ed-wel-h p{margin:0}.ed-wel .afs-logo.lg{width:56px;height:56px;flex:none}
.dd-wrap{display:grid;grid-template-columns:minmax(330px,400px) minmax(0,1fr);gap:18px;align-items:start}
.dd-side{display:grid;gap:12px}.dd-card{padding:16px 18px}.dd-card h3{margin:0 0 4px;font-size:15px}.dd-card .field{margin-bottom:10px}
.dd-list{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
.dd-list li{display:flex;align-items:center;gap:8px;padding:7px 8px;border:1px solid var(--rule);border-radius:9px;background:var(--surface);cursor:grab;flex-wrap:wrap}
.dd-list li.off .dd-name{opacity:.45;text-decoration:line-through}.dd-list li.dragging{opacity:.4}.dd-list li.over-b{box-shadow:0 -3px 0 var(--ed-accent)}.dd-list li.over-a{box-shadow:0 3px 0 var(--ed-accent)}
.dd-grip{opacity:.4;letter-spacing:-3px;font-weight:700;user-select:none}.dd-name{font-weight:600;flex:1;min-width:110px}.dd-lab{flex:1 1 120px;min-width:100px}
.dd-btns{display:flex;gap:4px;align-items:center;margin-left:auto}.dd-btns .btn{padding:2px 8px;min-width:0}.dd-fixed{font-size:11.5px;opacity:.6;margin-left:4px}.dd-show{margin:0 0 0 4px;font-size:12.5px}
.dd-main{position:sticky;top:calc(var(--nav-top,64px) + 12px)}.dd-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.dd-prev{max-height:calc(100vh - 190px);overflow:auto;border-radius:10px}
@media(max-width:1000px){.dd-wrap{grid-template-columns:1fr}.dd-main{position:static}}
.rb-bar{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}.rb-zone{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;border:1.5px dashed var(--rule);border-radius:10px;font-size:13px;min-height:42px}
.rb-zone.rb-over{border-color:var(--ed-accent);background:color-mix(in srgb,var(--ed-accent) 8%,transparent)}.rb-more{flex:1 1 320px}.rb-bin{margin-left:auto}
.rb-chip{display:inline-flex;gap:6px;align-items:center;padding:4px 10px;border-radius:999px;border:1px solid var(--rule);background:var(--surface);font:inherit;font-size:12.5px;cursor:grab;color:inherit}
.rb-chip.on{border-color:var(--ed-accent);cursor:default}.rb-chip button{border:0;background:none;cursor:pointer;font-size:15px;line-height:1;padding:0 2px;color:inherit}
th.rb-th{cursor:grab;user-select:none}th.rb-th.rb-over{box-shadow:inset 3px 0 0 var(--ed-accent)}
.rl-list li{flex-wrap:nowrap}.rl-code{flex:0 0 84px;min-width:0}.rl-lab{flex:1 1 auto;min-width:160px}.rl-sign{flex:0 0 44px;font-size:12px;font-weight:600;opacity:.6}
.ed-side{display:grid;gap:12px}
.ed-side .card{padding:16px 18px}
.ed-side h3{margin:0 0 6px;font-size:15px;display:flex;gap:8px;align-items:center}
.ed-side p{margin:0 0 10px;font-size:13.5px;line-height:1.5;opacity:.85}
@media(max-width:900px){.ed-home{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.ed-tile{transition:none}.ed-tile:hover{transform:none}}
`; document.head.appendChild(st); }

/* ---- the live demo opens the sample company straight away ---- */
if(ED.demo&&!DESKTOP){ const boot=()=>{ try{ if((typeof S==='undefined'||!S)&&ACTS['try-demo']) ACTS['try-demo'](); }catch(e){ console.error(e); } };
  if(!/^#?(demo)?$/.test(location.hash||'')) setTimeout(boot,400); else { try{ history.replaceState(null,'','#demo'); }catch(e){} setTimeout(boot,400); } }

/* ===== Any country: regional settings =====
   Store tools are not tied to a country. A company carries its own region: country name, currency, what its sales tax
   is called and its standard rate, and what the tax number is called. The wording on screen and on documents follows. */
const REGION_DEF={country:'',taxName:'VAT',taxNoLabel:'Tax number',authority:'Tax authority',registry:'',law:''};
const TAX_NAMES=['VAT','GST','Sales tax','IVA','TVA','HST','Consumption tax','Service tax'];
function region(s){ s=s||(typeof S!=='undefined'?S:null); if(!s||!s.books) return REGION_DEF; if(!s.books.region) return REGION_DEF; return Object.assign({},REGION_DEF,s.books.region); }
const taxWord=()=>{ const t=String(region().taxName||'VAT').trim(); return t||'VAT'; };
/* swap the built-in words for the company's own, on screen, in documents and in Excel files: the sales tax, the
   income tax taken from pay, and medical cover. A name that contains the built-in word is left alone (it cannot loop). */
const payLabels=()=>{ try{ return (S.books.payroll.tables.labels)||{}; }catch(e){ return {}; } };
const payWord=()=>String(payLabels().tax||'Income tax').trim()||'Income tax';
const medWord=()=>String(payLabels().med||'Medical aid').trim()||'Medical aid';
function swaps(){ const out=[]; const t=taxWord(); if(!/VAT/.test(t)) out.push(['VAT',/\bVAT(?![A-Za-z0-9_-])/g,t]);
  const p=payWord(); if(!/PAYE/.test(p)) out.push(['PAYE',/\bPAYE\b/g,p]);
  /* names that belong to one country's authorities and forms become the buyer's own words (Regional settings, Payroll settings) */
  try{ if(typeof S!=='undefined'&&S&&S.books&&S.books.country!=='ZA'){ const R=region(), PL=payLabels(); const add=(k,re,to)=>{ to=String(to||'').trim(); if(to&&to.toLowerCase().indexOf(k.toLowerCase())<0) out.push([k,re,to]); };
      add('SARS',/\b(?:the )?SARS\b/g,/^the /i.test(R.authority||'')?R.authority:('the '+String(R.authority||'Tax authority').replace(/^Tax authority$/,'tax authority'))); add('CIPC',/\b(?:the )?CIPC\b/g,R.registry||'the companies registry');
      add('VAT201',/\bVAT201\b/g,'tax return'); add('EMP201',/\bEMP201\b/g,'payroll return'); add('EMP501',/\bEMP501\b/g,'payroll reconciliation'); add('IRP5',/\bIRP5s?\b/g,'tax certificates');
      add('UIF',/\bUIF\b/g,PL.ss||'Social security'); add('SDL',/\bSDL\b/g,PL.lv||'Levy'); } }catch(e){}
  const m=medWord(); if(!/medical aid/i.test(m)){ out.push(['Medical aid',/\bMedical aid\b/g,m]); out.push(['medical aid',/\bmedical aid\b/g,m.charAt(0).toLowerCase()+m.slice(1)]); }
  return out; }
function termWith(str,sw){ if(typeof str!=='string') return str; for(let i=0;i<sw.length;i++){ if(str.indexOf(sw[i][0])>=0) str=str.replace(sw[i][1],sw[i][2]); } return str; }
function term(str){ return termWith(str,swaps()); }
function termNode(n,sw){ sw=sw||swaps(); if(!sw.length) return; const hit=v=>{ for(let i=0;i<sw.length;i++) if(v.indexOf(sw[i][0])>=0) return true; return false; };
  const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT,null); const L=[]; let x; if(n.nodeType===3) L.push(n); else while((x=w.nextNode())) L.push(x);
  L.forEach(tn=>{ const p=tn.parentNode; if(!p||/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; const v=tn.nodeValue; if(hit(v)){ const r=termWith(v,sw); if(r!==v) tn.nodeValue=r; } });
  if(n.querySelectorAll) n.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e=>['placeholder','title','aria-label'].forEach(a=>{ const v=e.getAttribute(a); if(v&&hit(v)){ const r=termWith(v,sw); if(r!==v) e.setAttribute(a,r); } })); }
try{ new MutationObserver(ms=>{ const sw=swaps(); if(!sw.length) return; ms.forEach(m=>{ if(m.type==='characterData') termNode(m.target,sw); else m.addedNodes.forEach(n=>{ if(n.nodeType===1||n.nodeType===3) termNode(n,sw); }); }); }).observe(document.documentElement,{subtree:true,childList:true,characterData:true}); }catch(e){}
if(typeof bkPayslipHTML==='function'){ const _d=bkPayslipHTML; bkPayslipHTML=function(){ return term(_d.apply(this,arguments)); }; }
if(typeof bkXlsx==='function'){ const _x=bkXlsx; bkXlsx=function(name,sheets){ try{ const sw=swaps(); if(sw.length&&Array.isArray(sheets)) sheets=sheets.map(sh=>Array.isArray(sh)&&Array.isArray(sh[1])?[termWith(sh[0],sw),sh[1].map(r=>Array.isArray(r)?r.map(c=>typeof c==='string'?termWith(c,sw):c):r)].concat(sh.slice(2)):sh); }catch(e){} return _x.call(this,name,sheets,...Array.prototype.slice.call(arguments,2)); }; }
if(typeof bkDocHTML==='function'){ const _d=bkDocHTML; bkDocHTML=function(){ return term(_d.apply(this,arguments)); }; }
if(typeof bkReportDoc==='function'){ const _d=bkReportDoc; bkReportDoc=function(){ return term(_d.apply(this,arguments)); }; }
/* Company settings > Operations: only the operations this computer's licences allow can be chosen (a single-kind system cannot switch on the others) */
function trimOps(){ try{ const ao=allowedOps(); if(!ao||FULL) return; const card=document.getElementById('ops-card'); if(!card) return; card.querySelectorAll('input[data-ops]').forEach(i=>{ if(!ao.includes(i.dataset.ops)&&!i.checked){ const l=i.closest('label'); if(l) l.remove(); } }); const hd=card.querySelector('.hd .small'); if(hd&&!hd.dataset.ed){ hd.dataset.ed='1'; hd.textContent+=' Other kinds of business need an extra licence (see Licence).'; } }catch(e){} }
try{ new MutationObserver(()=>{ if(document.getElementById('ops-card')) trimOps(); }).observe(document.documentElement,{subtree:true,childList:true}); }catch(e){}
/* the wizard asks where the business is and what its tax is called, in place of a fixed country */
if(typeof BK_COUNTRIES==='object'&&BK_COUNTRIES.OTHER) BK_COUNTRIES.OTHER.name='Your country';
/* kinds of business that exist everywhere: one country's own legal forms are left out */
try{ if(typeof ENTITY_LOCAL==='object'&&ENTITY_LOCAL.OTHER) Object.keys(ENTITY_LOCAL.OTHER).forEach(k=>{ if(/Close corporation|sectional title/i.test(String(ENTITY_LOCAL.OTHER[k]))) delete ENTITY_LOCAL.OTHER[k]; }); }catch(e){}
{ const _cn=ACTS['co-new']; ACTS['co-new']=function(){ const r=_cn.apply(this,arguments); try{ if(WZ){ WZ.country='OTHER'; WZ.etype=(entTypesFor('OTHER').find(t=>t.k===WZ.etype)||entTypesFor('OTHER')[0]||{}).k||WZ.etype; WZ.currencyName=''; WZ.symbol=''; WZ.countryName=''; WZ.basis=(US_LOCK==='usgaap'?'usgaap':'ifrs'); WZ.btype=ED.own||''; WZ.coCount=0; try{ if(KINDS.length&&typeof coList==='function') coList().then(l=>{ if(WZ){ WZ.coCount=(l||[]).filter(c=>!c.sample).length; rerender(); } }).catch(()=>{}); }catch(e){} WZ.taxName='VAT'; WZ.taxRate=''; WZ.vatReg=false; if(ED.mode==='report') WZ.mode='tb'; rerender(); } }catch(e){} return r; }; }
{ const kg=a=>{ const k=KINDS.find(x=>x.id===(WZ&&WZ.btype)); if(KINDS.length&&WZ&&WZ.coCount>0&&k&&!kindOwned(k.id)){ const m=document.getElementById('wz-msg'); if(m) m.textContent='Buy the extra licence for '+k.name+' companies first, or choose a kind you hold.'; return true; } return false; };
  const _n=ACTS['wz-next']; ACTS['wz-next']=function(){ if(kg()) return; return _n.apply(this,arguments); }; const _c=ACTS['wz-create']; ACTS['wz-create']=function(){ if(kg()) return; return _c.apply(this,arguments); }; }
{ const _wz=PAGES.wizard; PAGES.wizard=function(main,arg){ const r=_wz.apply(this,arguments); try{ if(WZ&&WZ.step===1){ const sel=main.querySelector('#wz-country'); if(sel){ const fld=sel.closest('.field');
      fld.innerHTML=`<label for="wz-countryName">Country</label><input class="inp" id="wz-countryName" data-wz="countryName" value="${esc(WZ.countryName||'')}" placeholder="Where the business is registered" autocomplete="country-name">`; }
    { const fm=main.querySelector('.form'); if(fm&&!main.querySelector('#wz-basis')){ const cur=WZ.basis==='usgaap'?'usgaap':'ifrs'; const opt=(v,t,d)=>`<label class="cocard${cur===v?' cur':''}" style="margin:0"><span class="nm"><input type="radio" name="wzbasis" data-wz="basis" value="${v}" ${cur===v?'checked':''}> ${t}</span><span class="meta">${d}</span></label>`;
      fm.insertAdjacentHTML('afterend',`<div id="wz-basis" style="margin-top:16px"><h3 style="margin:0 0 4px">Basis of the books</h3><p class="hint" style="margin:0 0 10px">The accounting framework this company's financial statements, policies and notes follow. <b>It is fixed when the company is created and cannot be changed later.</b></p><div class="stack" style="gap:10px">${opt('ifrs','IFRS','Full IFRS Accounting Standards or IFRS for SMEs, with IFRS 18 presentation.')}${opt('usgaap','US GAAP','United States generally accepted accounting principles: US statement layouts, measurement rules, policies and notes.')}</div></div>`); } }
    if(KINDS.length&&WZ.coCount>0&&!main.querySelector('#wz-kind')){ const cur=WZ.btype||ED.own||''; const kopt=k=>{ const own=kindOwned(k.id); return `<label class="cocard${cur===k.id?' cur':''}" style="margin:0"><span class="nm"><input type="radio" name="wzkind" data-wz="btype" value="${k.id}" ${cur===k.id?'checked':''}> ${esc(k.name)}</span><span class="meta">${own?'In your licence':'Needs an extra licence: $'+k.price+', once'}</span></label>`; };
      const own=KINDS.filter(k=>kindOwned(k.id)), oth=KINDS.filter(k=>!kindOwned(k.id)); const sel=KINDS.find(k=>k.id===cur);
      const buy=sel&&!kindOwned(sel.id)?`<div class="issue warn" style="margin-top:10px"><span>${esc(sel.name)} companies need an extra licence for this kind of business: <b>$${sel.price}</b> once, which is ${(STORE.typeDiscount||30)}% off the ${esc(sel.name)} system. Buy it, then enter its key under Licence, and come back here.</span></div><div style="margin-top:10px"><a class="btn pri" href="${esc(STORE.url)}/checkout.html#${esc(sel.key)}" target="_blank" rel="noopener">Buy the extra licence ($${sel.price})</a> <a class="btn" href="#licence" data-act="wz-cancel">I have the key: enter it</a></div>`:'';
      main.querySelector('#wz-basis').insertAdjacentHTML('beforebegin',`<div id="wz-kind" style="margin-top:16px"><h3 style="margin:0 0 4px">Kind of business</h3><p class="hint" style="margin:0 0 10px">What this company does. ${oth.length?'Is it a different kind of business from the ones you hold? Choose it and you will be offered the extra licence.':''}</p><div class="stack" style="gap:10px">${own.map(kopt).join('')}</div>${oth.length?`<p class="hint" style="margin:14px 0 8px"><b>A different kind of business</b></p><div class="stack" style="gap:10px">${oth.map(kopt).join('')}</div>`:''}${buy}</div>`); }
    const cn=main.querySelector('#wz-currencyName'); if(cn) cn.setAttribute('placeholder','e.g. US Dollar, Euro, Naira'); const cs=main.querySelector('#wz-symbol'); if(cs) cs.setAttribute('placeholder','e.g. $, €, ₦');
    const chk=main.querySelector('input[data-wz="vatReg"]'); if(chk){ const lab=chk.closest('label'); const tn=WZ.taxName||'VAT';
      lab.lastChild.nodeValue=' Registered for sales tax ('+tn+')';
      lab.insertAdjacentHTML('beforebegin',`<div class="form" style="margin-top:12px"><div class="field"><label for="wz-taxName">What your sales tax is called</label><input class="inp" id="wz-taxName" data-wz="taxName" list="ed-taxnames" value="${esc(tn)}"><datalist id="ed-taxnames">${TAX_NAMES.map(t=>`<option value="${t}">`).join('')}</datalist></div><div class="field"><label for="wz-taxRate">Standard rate (%)</label><input class="inp" id="wz-taxRate" data-wz="taxRate" type="number" min="0" max="100" step="0.01" value="${esc(WZ.taxRate||'')}" placeholder="e.g. 15"></div></div>`);
      const vn=main.querySelector('label[for="wz-vatNo"]'); if(vn) vn.textContent=tn+' number'; } } }catch(e){ console.error(e); } return r; }; }
if(typeof bkNewCompanyState==='function'){ const _n=bkNewCompanyState; bkNewCompanyState=function(w){ const s=_n.apply(this,arguments); try{ if(w&&s&&s.books){ const tn=String(w.taxName||'VAT').trim()||'VAT';
    s.books.region={country:String(w.countryName||'').trim(),taxName:tn,taxNoLabel:tn+' number',authority:'Tax authority'}; if(s.company) s.company.country=s.books.region.country||s.company.country;
    { const ao=allowedOps(); const k=KINDS.find(x=>x.id===(w&&w.btype)); if(s.company){ if(k&&kindOwned(k.id)) s.company.ops=k.ops.slice(); else if(ao&&ao.length) s.company.ops=ao.slice(); else if(Array.isArray(ED.ops)&&ED.ops.length) s.company.ops=ED.ops.slice(); if(k&&kindOwned(k.id)) s.company.kind=k.id; else if(ED.own) s.company.kind=ED.own; } }
    if(s.company) s.company.basis=(w.basis==='usgaap'?'usgaap':'ifrs');
    try{ neutralDeep(s.accounts); neutralDeep(s.classes); }catch(e){}
    const rate=parseFloat(w.taxRate); if(isFinite(rate)&&rate>=0&&Array.isArray(s.books.taxCodes)) s.books.taxCodes.forEach(c=>{ if(['standard','capital','import'].includes(c.kind)) c.rate=rate; }); } }catch(e){} return s; }; }
try{ if(typeof CS_COUNTRIES!=='undefined'&&Array.isArray(CS_COUNTRIES)&&!CS_COUNTRIES.includes('OTHER')) CS_COUNTRIES.push('OTHER');
  if(typeof CS_REG==='object') CS_REG.OTHER={reg:'companies registry',regLong:'Companies registry',act:'company law',arForm:'annual return form',dirForm:'change of directors form',offForm:'change of officers form',boForm:'beneficial ownership form',boFormA:'beneficial ownership form',secBasis:'your company law',boBasis:'your company law',dirBasis:'your company law',officeForm:'change of registered office form',nameForm:'change of name form',allotForm:'',boArNote:'',boFee:'',eservices:"the registry's online services",arWhat:'annual return',ccAct:'company law'}; }catch(e){}
function csWords(){ try{ if(typeof CS_REG!=='object'||!CS_REG.OTHER) return; const R=region(); const reg=String(R.registry||'').trim(), law=String(R.law||'').trim(); CS_REG.OTHER.reg=reg||'companies registry'; CS_REG.OTHER.regLong=reg||'Companies registry'; CS_REG.OTHER.eservices=(reg?reg+"'s":"the registry's")+' online services'; ['act','ccAct'].forEach(k=>{ CS_REG.OTHER[k]=law||'company law'; }); ['secBasis','boBasis','dirBasis'].forEach(k=>{ CS_REG.OTHER[k]=law||'your company law'; }); }catch(e){} }
/* Customise > Regional settings */
PAGES.region=function(main){ const R=region(); const C=S.company||{}; const ro=!!S.isSample;
  const f=(k,l,v,ph,extra)=>`<div class="field"><label for="rg-${k}">${esc(l)}</label><input class="inp" id="rg-${k}" data-rg="${k}" value="${esc(v==null?'':v)}" placeholder="${esc(ph||'')}" ${extra||''} ${ro?'disabled':''}></div>`;
  const std=(S.books.taxCodes||[]).find(c=>c.kind==='standard');
  main.innerHTML=head(ED.name,'Regional settings','This tool works in any country. Set how money, tax and your details are worded here; screens, documents and reports follow.')
   +(ro?'<div class="issue info"><span>These are the demo company\'s settings. In your own company you can change every one of them.</span></div>':'')
   +`<div class="card" style="max-width:860px;padding:18px 20px"><h3 style="margin:0 0 10px">Where you are</h3><div class="form">${f('country','Country',R.country,'Where the business is registered')}${f('currencyName','Currency',C.currencyName,'e.g. US Dollar')}${f('symbol','Currency symbol',C.symbol,'e.g. $')}</div>
    <h3 style="margin:18px 0 10px">Sales tax</h3><div class="form">${f('taxName','What your sales tax is called',R.taxName,'VAT, GST, Sales tax…','list="ed-taxnames2"')}<datalist id="ed-taxnames2">${TAX_NAMES.map(t=>`<option value="${t}">`).join('')}</datalist>${f('taxRate','Standard rate (%)',std?std.rate:'','e.g. 15','type="number" min="0" max="100" step="0.01"')}${f('taxNoLabel','What your tax number is called',R.taxNoLabel,'e.g. GST number, TIN')}${f('authority','Tax authority',R.authority,'e.g. Revenue Service')}</div>
    <h3 style="margin:18px 0 10px">Company law</h3><div class="form">${f('registry','Companies registry',R.registry,'e.g. Companies House, Registrar of Companies')}${f('law','Company law',R.law,'e.g. Companies Act 2006')}</div>
    <p class="muted" style="margin:12px 0 0">More rates (zero-rated, exempt, reduced rates) are under <a href="#setup">Company settings</a>, Accounting and tax.</p>
    ${ro?'':'<div style="margin-top:14px"><button class="btn pri" data-act="rg-save">Save regional settings</button> <span class="muted" id="rg-msg"></span></div>'}</div>`; };
ACTS['rg-save']=()=>{ if(!S||S.isSample) return; const v=k=>{ const e=document.querySelector(`[data-rg="${k}"]`); return e?String(e.value).trim():''; };
  const B=S.books; B.country='OTHER'; B.region={country:v('country'),taxName:v('taxName')||'VAT',taxNoLabel:v('taxNoLabel')||'Tax number',authority:v('authority')||'Tax authority',registry:v('registry'),law:v('law')};
  S.company.country=B.region.country; S.company.currencyName=v('currencyName'); S.company.symbol=v('symbol');
  const rate=parseFloat(v('taxRate')); if(isFinite(rate)&&rate>=0) (B.taxCodes||[]).forEach(c=>{ if(['standard','capital','import'].includes(c.kind)) c.rate=rate; });
  try{ if(typeof bkInvalidate==='function') bkInvalidate(); dirty(); }catch(e){} renderShell(); route(); toast('Regional settings saved.'); };
/* the demo company is shown as an any-country company */
if(ACTS['try-demo']){ const _td=ACTS['try-demo']; ACTS['try-demo']=function(){ const _ss=sampleBooksState; try{ sampleBooksState=function(){ const s=_ss.apply(this,arguments); try{ neutral(s); }catch(e){ console.error(e); } return s; }; return _td.apply(this,arguments); } finally{ sampleBooksState=_ss; } }; }
function neutral(s){ if(!s||!s.books) return; s.books.country='OTHER'; s.books.region={country:'',taxName:'VAT',taxNoLabel:'Tax number',authority:'Tax authority'};
  const c=s.company; if(c){ c.name=String(c.name||'').replace(/\s*\(Pty\)/i,''); c.country=''; c.currencyName='Dollar'; c.symbol='$'; if(c.regNo) c.regNo='REG 204 118'; ['registeredOffice','businessAddress','postalAddress'].forEach(k=>{ if(c[k]) c[k]='12 Orchard Road\nRiverside'; }); }
  try{ if(s.books.payroll&&typeof bkPayrollTables==='function'){ const T=bkPayrollTables('OTHER'); T.label='Example tax tables'; T.source='Sample rates for the demo company. Enter the rates your tax authority publishes.'; s.books.payroll.tables=T; s.books.payroll.country='OTHER'; } }catch(e){}
  const tidy=x=>{ if(!x) return; if(x.email) x.email=String(x.email).replace(/\.co\.za$/,'.com'); if(x.name) x.name=String(x.name).replace(/\s*\(Pty\)/i,''); };
  (s.books.customers||[]).forEach(tidy); (s.books.suppliers||[]).forEach(tidy); }
const NEUTRAL_WORDS=[[/South African Revenue Service/g,'Tax Authority'],[/\bSARS\b/g,'Tax Authority'],[/\s*\(Pty\)/g,''],[/\bPAYE\b/g,'Income tax on pay'],[/\bUIF\b/g,'Social security'],[/\bSDL\b/g,'Training levy'],[/\.co\.za\b/g,'.com'],[/South African Rand/g,'Dollar'],[/South Africa/g,''],[/\bCIPC\b/g,'Companies registry'],[/, Johannesburg, \d{4}/g,''],[/\bJohannesburg, \d{4}/g,'Riverside'],[/\bVAT201\b/g,'Tax return']];
function neutralDeep(o,depth){ if(!o||typeof o!=='object'||(depth||0)>12) return; (Array.isArray(o)?o.map((_,i)=>i):Object.keys(o)).forEach(k=>{ const v=o[k]; if(typeof v==='string'){ if(v.length<400&&/SARS|Pty|PAYE|UIF|SDL|\.co\.za|South Africa|CIPC|Johannesburg|VAT201|Revenue Service/.test(v)){ let x=v; NEUTRAL_WORDS.forEach(([r,t])=>{ x=x.replace(r,t); }); o[k]=x; } } else if(v&&typeof v==='object') neutralDeep(v,(depth||0)+1); }); }
try{ if(typeof SAMPLE==='object'&&SAMPLE){ neutralDeep(SAMPLE); neutral(SAMPLE); } }catch(e){ console.error(e); }
/* The demo company is "Example <kind of business>" in every tool: the engine's own sample is a juice maker, and none of that shows in the store's tools. */
const OWNS=['clinic','trust','hotel','school'].indexOf(ED.id)>=0;   /* systems that open on their own demo company */
const REGNO={clinic:'REG 118 204',trust:'REG 207 331',hotel:'REG 330 912',school:'REG 415 076'};
const DEMO_NAMES={erp:'Example Business',trading:'Example Trading',production:'Example Manufacturing',projects:'Example Contractors',services:'Example Services',practices:'Example Practice',npo:'Example Non-profit',clinic:'Example Clinic',trust:'Example Law Firm',hotel:'Example Guest House',school:'Example School'};
const DEMO_WORDS=[[/Orange juice 1L/g,'Product C'],[/Mixed fruit juice 1L/g,'Product B'],[/Apple juice 1L/g,'Product A'],[/Carrot & ginger 500ml/g,'Product D'],[/Green veg juice 500ml/g,'Product E'],[/Juice dispenser 10L/g,'Dispenser unit'],
 [/Sales - contract bottling services/i,'Sales - Contract services'],[/Contract bottling \(per 1,000 bottles\)/g,'Contract work (per 1,000 units)'],[/Contract bottling/g,'Contract work'],[/(Cost of )?Sales - fruit juice/gi,(m,c)=>(c||'')+(c?'sales':'Sales')+' - Product line 1'],[/(Cost of )?Sales - vegetable juice/gi,(m,c)=>(c||'')+(c?'sales':'Sales')+' - Product line 2'],
 [/Cost of sales - fruit juice/gi,'Cost of sales - Product line 1'],[/Cost of sales - vegetable juice/gi,'Cost of sales - Product line 2'],[/Bottles, caps and labels/g,'Packaging materials'],[/Bottles and labels/g,'Packaging and labels'],[/Bottles Q1/g,'Packaging Q1'],[/1L PET bottles with caps/g,'Packaging with caps'],
 [/Fruit concentrate/g,'Raw materials'],[/January concentrate/g,'January materials'],[/Juice press & bottling line upgrade/g,'Production line upgrade'],[/Juice press line 2/g,'Production line 2'],[/bottling equipment/g,'production equipment'],[/Bottling operator/g,'Machine operator'],
 [/Stock count variance \(fruit\)/g,'Stock count variance (line 1)'],[/Stock count variance \(vegetable\)/g,'Stock count variance (line 2)'],[/the core juice business/g,'the core business'],[/Example Farms/g,'Example Supplies'],[/Fruit sold by/g,'Goods sold by'],
 [/^the manufacture, distribution and sale of fruit and vegetable juices;.*$/,'its business activities and those of its subsidiaries'],[/^Vegetables$/,'Materials'],[/^fruit$/,'goods'],[/Mixed fruit concentrate/g,'Raw material C'],[/Orange concentrate/g,'Raw material A'],[/Apple concentrate/g,'Raw material B'],[/Green vegetable pulp/g,'Raw material D'],[/Bottle 1L with cap/g,'Container 1L with cap'],[/Bottle 500ml with cap/g,'Container 500ml with cap'],[/Bottling line/g,'Production line'],[/examplefarmsptyltd/g,'examplesupplies']];
function demoWords(o,depth){ if(!o||typeof o!=='object'||(depth||0)>12) return; (Array.isArray(o)?o.map((_,i)=>i):Object.keys(o)).forEach(k=>{ const v=o[k]; if(typeof v==='string'){ let x=v; if(/juice|fruit|vegetable|bottl|concentrate|pulp|Farms|examplefarms|Vegetables/i.test(x)){ DEMO_WORDS.forEach(([r,t])=>{ x=x.replace(r,t); }); } if(x!==v) o[k]=x; } else if(v&&typeof v==='object') demoWords(v,(depth||0)+1); }); }
try{ if(typeof SAMPLE==='object'&&SAMPLE&&ED.id!=='npo'&&!OWNS){ demoWords(SAMPLE); SAMPLE.company.name=DEMO_NAMES[ED.id]||'Example Business'; (SAMPLE.group&&SAMPLE.group.elims||[]).forEach(e=>{ e.desc=String(e.desc||'').replace(/Example Juices/g,SAMPLE.company.name); }); } }catch(e){ console.error(e); }   /* the demo is an any-country company from the start, so the app's own "demo details are fixed" rule keeps it that way */
if(ED.id!=='npo'&&!OWNS&&typeof sampleBooksState==='function'){ const _sd=sampleBooksState; sampleBooksState=function(){ const s=_sd.apply(this,arguments); try{ demoWords(s); if(s.company) s.company.name=DEMO_NAMES[ED.id]||'Example Business'; }catch(e){ console.error(e); } return s; }; sampleState=sampleBooksState; }

/* ===== A chart of accounts that fits the kind of business =====
   Every system starts from the standard chart and adds, renames or drops accounts so the lines on the statements and the lists the books offer are the ones that kind of
   business really uses. All of it is the buyer's to change afterwards (Customise > Chart of accounts): this only sets the starting point, for the demo and for each new company. */
const X0=['IS-0220','Raw material purchases'];
const CHART={
 erp:{ren:{'IS-0105':'Sales - Goods','IS-0110':'Sales - Services','IS-0115':'Sales - Contract work','IS-0120':'Sales - Trading goods'}},
 trading:{ren:{'IS-0105':'Sales - Retail','IS-0110':'Sales - Wholesale','IS-0115':'Delivery income','IS-0120':'Sales - Other goods','IS-0205':'Cost of sales - Retail','IS-0210':'Cost of sales - Wholesale','IS-0215':'Cost of sales - Other goods','IS-0220':'Purchases of goods for resale','IS-0225':'Freight in and import duties'},
  rev:[['IS-0115','Delivery income'],['IS-0120','Sales - Other goods']], cos:[['IS-0215','Cost of sales - Other goods']], opex:[['IS-0326','Card and till fees'],['IS-0327','Stock losses and shrinkage'],['IS-0328','Shop fittings and display']], drop:['BS-1001','BS-1002']},
 production:{ren:{'IS-0105':'Sales - Finished products','IS-0110':'Sales - By-products and scrap','IS-0115':'Contract manufacturing income','IS-0120':'Sales - Traded goods','IS-0205':'Cost of production - Materials','IS-0210':'Cost of production - Direct labour','IS-0215':'Cost of sales - Traded goods','IS-0299':'Production overheads','IS-0220':'Raw material purchases','IS-0225':'Freight in and import duties'},
  rev:[['IS-0115','Contract manufacturing income'],['IS-0120','Sales - Traded goods']], cos:[['IS-0215','Cost of sales - Traded goods']], opex:[['IS-0326','Factory power and water'],['IS-0327','Machine repairs and spares'],['IS-0328','Quality control and testing'],['IS-0329','Waste and scrap written off']]},
 projects:{ren:{'IS-0105':'Contract revenue','IS-0110':'Variations and extra work','IS-0115':'Plant and equipment hire income','IS-0120':'Materials supplied','IS-0205':'Contract costs - Materials','IS-0210':'Contract costs - Subcontractors','IS-0215':'Contract costs - Plant hire','IS-0299':'Contract costs - Site labour and overheads','IS-0220':'Materials bought for contracts'},
  rev:[['IS-0115','Plant and equipment hire income'],['IS-0120','Materials supplied']], cos:[['IS-0215','Contract costs - Plant hire']], opex:[['IS-0326','Site establishment and safety'],['IS-0327','Small tools and equipment'],['IS-0328','Contract guarantees and bonds'],['IS-0329','Contract insurance']],
  bs:[['BS-0920','Retentions receivable','B-0902G'],['BS-1325','Retentions payable','B-13G']]},
 services:{ren:{'IS-0105':'Fees - Professional services','IS-0110':'Fees - Retainers and subscriptions','IS-0115':'Fees - Projects','IS-0120':'Reimbursed expenses','IS-0205':'Direct staff costs','IS-0210':'Subcontracted services','IS-0215':'Direct expenses','IS-0299':'Other direct costs'},
  rev:[['IS-0115','Fees - Projects'],['IS-0120','Reimbursed expenses']], cos:[['IS-0215','Direct expenses']], opex:[['IS-0326','Professional indemnity insurance'],['IS-0327','Software and subscriptions'],['IS-0328','Business development'],['IS-0329','Recruitment']], drop:['BS-1001','BS-1002']},
 practices:{ren:{'IS-0105':'Fees - Accounting and bookkeeping','IS-0110':'Fees - Audit and assurance','IS-0115':'Fees - Tax services','IS-0120':'Fees - Secretarial and advisory','IS-0205':'Direct staff costs','IS-0210':'Outsourced work','IS-0215':'Disbursements recharged','IS-0299':'Other direct costs'},
  rev:[['IS-0115','Fees - Tax services'],['IS-0120','Fees - Secretarial and advisory']], cos:[['IS-0215','Disbursements recharged']], opex:[['IS-0326','Professional indemnity insurance'],['IS-0327','Practice management software'],['IS-0328','Practising certificates and body fees'],['IS-0329','Continuing professional development']], drop:['BS-1001','BS-1002']},
 clinic:{ren:{'IS-0105':'Fees - Consultations','IS-0110':'Fees - Procedures and vaccinations','IS-0115':'Fees - Laboratory and diagnostics','IS-0120':'Sales - Medicines and supplies','IS-0205':'Cost of medicines and supplies','IS-0210':'Practitioner fee shares','IS-0215':'Cost of medicines sold','IS-0405':'Salaries and wages - clinical staff','IS-0410':'Salaries and wages - reception and management','IS-0350':'Rent of premises'},
  rev:[['IS-0115','Fees - Laboratory and diagnostics'],['IS-0120','Sales - Medicines and supplies']], cos:[['IS-0215','Cost of medicines sold']], opex:[['IS-0326','Medical waste and sterilising'],['IS-0327','Professional indemnity insurance'],['IS-0328','Practice system and software'],['IS-0820','Claims and fees written off']], drop:['BS-1001','BS-1002']},
 trust:{ren:{'IS-0105':'Fees - Legal services','IS-0110':'Fees - Conveyancing and transfers','IS-0115':'Fees - Litigation and disputes','IS-0120':'Fees - Estates and other','IS-0205':'Direct staff costs','IS-0210':'Counsel and outsourced work','IS-0215':'Disbursements recharged','IS-0299':'Other direct costs','IS-0405':'Salaries and wages - fee earners','IS-0410':'Salaries and wages - support staff'},
  rev:[['IS-0115','Fees - Litigation and disputes'],['IS-0120','Fees - Estates and other']], cos:[['IS-0215','Disbursements recharged']], opex:[['IS-0326','Professional indemnity insurance'],['IS-0327','Practice management software'],['IS-0328','Practising certificates and professional fees'],['IS-0329','Continuing professional development'],['IS-0820','Fees and costs written off']],
  bs:[['BS-BT','Trust bank account','B-06G'],['BS-1340','Money held for clients','B-13TG','pay']], drop:['BS-1001','BS-1002']},
 hotel:{ren:{'IS-0105':'Room revenue','IS-0110':'Food and beverages','IS-0115':'Laundry, transfers and other services','IS-0120':'Conferences and events','IS-0205':'Cost of food and beverages','IS-0210':'Direct room costs','IS-0215':'Cost of other services','IS-0299':'Other direct costs','IS-0405':'Salaries and wages - housekeeping and kitchen','IS-0410':'Salaries and wages - front desk and management'},
  rev:[['IS-0115','Laundry, transfers and other services'],['IS-0120','Conferences and events']], cos:[['IS-0215','Cost of other services']], opex:[['IS-0326','Linen, laundry and housekeeping supplies'],['IS-0327','Booking platform commissions'],['IS-0328','Tourism levies and licences'],['IS-0329','Guest amenities and breakfast supplies']], drop:['BS-1001','BS-1002']},
 school:{ren:{'IS-0105':'Tuition fees','IS-0110':'Registration and other fees','IS-0115':'Transport, meals and extra-mural activities','IS-0120':'Hall hire and other income','IS-0205':'Cost of meals and tuck shop','IS-0210':'Direct teaching costs','IS-0215':'Cost of transport','IS-0299':'Other direct costs','IS-0405':'Salaries and wages - teaching staff','IS-0410':'Salaries and wages - administration and support'},
  rev:[['IS-0115','Transport, meals and extra-mural activities'],['IS-0120','Hall hire and other income']], cos:[['IS-0215','Cost of transport']], opex:[['IS-0326','Teaching materials and books'],['IS-0327','Sports, trips and activities'],['IS-0328','Examination and registration fees'],['IS-0329','Bursaries and fee waivers']], drop:['BS-1001','BS-1002']},
 npo:{ren:{'IS-0105':'Sales of goods and services','IS-0110':'Hall hire and other services'}, opex:[['IS-0326','Programme transport'],['IS-0327','Volunteer insurance'],['IS-0328','Fundraising materials']], drop:['BS-1001','BS-1002','BS-1405','IS-1000']}
};
function edChart(s,fresh){ const X=CHART[ED.id]; if(!X||!s||!Array.isArray(s.accounts)||!Array.isArray(s.classes)) return; const by=a=>s.accounts.find(x=>x.acc===a);
  Object.entries(X.ren||{}).forEach(([a,d])=>{ const ac=by(a); if(!ac) return; ac.desc=d; const c=s.classes.find(x=>x.code===ac.cls); if(c&&['revenue','opex','opinc'].includes(c.role)&&s.accounts.filter(x=>x.cls===ac.cls).length===1) c.desc=d; });
  const add=(acc,desc,role,cls)=>{ if(by(acc)) return; let code=cls; if(!code){ code='I-S'+acc.slice(3)+'G'; if(!s.classes.some(c=>c.code===code)) s.classes.push(C(code,desc,role)); } s.accounts.push({acc,desc,cls:code}); };
  (X.rev||[]).forEach(([a,d])=>add(a,d,'revenue')); (X.cos||[]).forEach(([a,d])=>add(a,d,'cos','I-02G')); (X.opex||[]).forEach(([a,d])=>add(a,d,'opex')); (X.bs||[]).forEach(([a,d,c,role])=>{ if(c&&role&&!s.classes.some(x=>x.code===c)) s.classes.push({code:c,desc:d,role,cat:'bs',fn:'',nature:''}); add(a,d,null,c); });
  if(fresh) (X.drop||[]).forEach(a=>{ const i=s.accounts.findIndex(x=>x.acc===a); if(i>=0) s.accounts.splice(i,1); }); }
if(typeof bkNewCompanyState==='function'){ const _n3=bkNewCompanyState; bkNewCompanyState=function(){ const s=_n3.apply(this,arguments); try{ edChart(s,true); }catch(e){ console.error(e); } return s; }; }
if(ED.id!=='npo'&&!OWNS&&typeof sampleBooksState==='function'){ const _sc=sampleBooksState; sampleBooksState=function(){ const s=_sc.apply(this,arguments); try{ edChart(s,false); }catch(e){ console.error(e); } return s; }; sampleState=sampleBooksState; }

/* The Non-profit system opens on a non-profit organisation: its demo company is a community care organisation, and a new company starts as a non-profit
   (the entity list still offers the other types: non-profit company, body corporate, school, trust). */
if(OWNS){
  if(ED.sample&&typeof sampleBooksState==='function'&&typeof bkNormalize==='function'){ const _sn=sampleBooksState; sampleBooksState=function(){ const s=_sn.apply(this,arguments); if(RAW_MODE) return s; try{ const n=bkNormalize(clone(ED.sample)); n.isSample=true; Object.keys(s).forEach(k=>{ delete s[k]; }); Object.assign(s,n); neutral(s); s.company.name=DEMO_NAMES[ED.id]; s.company.regNo=REGNO[ED.id]; s.books.vatRegistered=false; }catch(e){ console.error(e); } return s; }; sampleState=sampleBooksState; }
}
if(ED.id==='npo'){
  if(ED.sample&&typeof sampleBooksState==='function'&&typeof bkNormalize==='function'){ const _sn=sampleBooksState; sampleBooksState=function(){ const s=_sn.apply(this,arguments); if(RAW_MODE) return s; try{ const n=bkNormalize(clone(ED.sample)); n.isSample=true; Object.keys(s).forEach(k=>{ delete s[k]; }); Object.assign(s,n); neutral(s); s.company.name='Example Non-profit'; s.company.regNo='NPO 204 118'; s.company.entityType='npo'; s.company.assurance='compilation'; s.books.vatRegistered=false; }catch(e){ console.error(e); } return s; }; sampleState=sampleBooksState; }
  if(ACTS['co-new']){ const _cn=ACTS['co-new']; ACTS['co-new']=async function(){ const r=await _cn.apply(this,arguments); try{ if(typeof WZ!=='undefined'&&WZ&&WZ.etype==='pty'){ WZ.etype='npo'; WZ.vatReg=false; } }catch(e){} return r; }; }
}

/* The app keeps the demo company's identity (name, registration, theme, tax number, country) by comparing it with a fresh copy of the demo (_demoFresh) and puts it back after any edit.
   These two systems open on their own demo company, so that fresh copy is their own company, or the name would flip back to the engine's juice company after the first change. */
try{ if((ED.id==='npo'||OWNS)&&ED.sample&&typeof _demoFresh==='function'&&typeof bkNormalize==='function'){ _demoFresh=function(){ const n=bkNormalize(clone(ED.sample)); neutral(n); n.company.name=DEMO_NAMES[ED.id];
  if(OWNS){ n.company.regNo=REGNO[ED.id]; } else { n.company.regNo='NPO 204 118'; n.company.entityType='npo'; n.company.assurance='compilation'; } n.books.vatRegistered=false; return n; }; } }catch(e){ console.error(e); }

/* ===== Non-profit: grants and transfers between funds =====
   A grant (or programme) is a division of the books: documents and bank lines carry it, so what each grant received and spent comes straight from the ledger.
   A transfer between restricted and accumulated funds is a journal marked as a fund transfer; the statement of changes in funds shows it as its own line. */
if(ED.id==='npo'||FULL){
  /* In the Non-profit system the grants and funds layer is always on. In the All-in-One ERP it is on for a company whose type is a non-profit, or that has switched it on (Specialist modules). */
  const NPO_ON=()=>ED.id==='npo'||!!(window.AFS_VERT&&window.AFS_VERT.on('npo'));
  const _de0=ACTS['div-edit'], _ds0=ACTS['div-save'];
  const INC=new Set(['revenue','opinc','invinc']);
  const roleOfAcc=a=>{ const c=S.classes.find(x=>x.code===a.cls); return c?c.role:''; };
  const fundAcc=S0=>{ const f=r=>{ const cs=new Set((S0.classes||[]).filter(c=>c.role===r).map(c=>c.code)); return ((S0.accounts||[]).find(a=>cs.has(a.cls))||{}).acc; }; return {restricted:f('sharecap'),accumulated:f('re')}; };
  const kindName=d=>d.kind==='grant'?(d.restricted?'Restricted grant':'Unrestricted grant'):'Programme';
  /* ---- grant fields on a division ---- */
  const npoDivEdit=a=>{ const d=bkDivs(S).find(x=>x.id===a.dataset.id)||{id:'',code:'',name:'',active:true,kind:a.dataset.kind||'grant',restricted:true};
    modal(d.id?'Grant or programme '+esc(d.code):'New grant or programme',`<form class="form" id="dv-f" novalidate>
      <div class="field"><label for="dv-code">Code</label><input class="inp" id="dv-code" name="code" value="${esc(d.code)}" placeholder="e.g. FOOD"></div>
      <div class="field wide"><label for="dv-name">Name</label><input class="inp" id="dv-name" name="name" value="${esc(d.name)}" placeholder="e.g. Food relief"></div>
      <div class="field"><label for="dv-kind">Type</label><select class="inp" id="dv-kind" name="kind"><option value="grant"${d.kind!=='programme'?' selected':''}>Grant or donation for a purpose</option><option value="programme"${d.kind==='programme'?' selected':''}>Programme funded from general funds</option></select></div>
      <div class="field"><label for="dv-funder">Funder</label><input class="inp" id="dv-funder" name="funder" value="${esc(d.funder||'')}" placeholder="Who gave the money"></div>
      <div class="field"><label for="dv-award">Amount awarded</label><input class="inp" id="dv-award" name="award" inputmode="decimal" value="${d.award||''}" placeholder="0.00"></div>
      <div class="field"><label for="dv-start">Starts</label><input class="inp" type="date" id="dv-start" name="start" value="${esc(d.start||'')}"></div>
      <div class="field"><label for="dv-end">Ends</label><input class="inp" type="date" id="dv-end" name="end" value="${esc(d.end||'')}"></div>
      <label class="chk"><input type="checkbox" name="restricted" ${d.restricted!==false?'checked':''}> Restricted: the money may only be used for the purpose the funder set</label>
      <label class="chk"><input type="checkbox" name="active" ${d.active!==false?'checked':''}> Active (a finished grant keeps its history but is not offered on new documents)</label></form>`,
      `<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="div-save" data-id="${esc(d.id)}">Save</button>`); };
  const npoDivSave=a=>{ const D=bkDivs(S); const f=$('#dv-f'); const v=Object.fromEntries(new FormData(f)); const code=String(v.code||'').trim().toUpperCase(), name=String(v.name||'').trim();
    if(!code||!name) return formErr(f,'Enter a code and a name.'); if(D.some(x=>x.code===code&&x.id!==a.dataset.id)) return formErr(f,'Another grant or programme has that code.');
    const award=Math.round((parseFloat(String(v.award||'0').replace(/[^0-9.\-]/g,''))||0)*100)/100; if(award<0) return formErr(f,'The amount awarded cannot be negative.'); if(v.start&&v.end&&v.end<v.start) return formErr(f,'The end date is before the start date.');
    let d=D.find(x=>x.id===a.dataset.id); if(!d){ d={id:bkNewId('DV')}; D.push(d); }
    Object.assign(d,{code,name,kind:v.kind==='programme'?'programme':'grant',funder:String(v.funder||'').trim(),award,start:v.start||'',end:v.end||'',restricted:!!f.querySelector('[name=restricted]').checked,active:!!f.querySelector('[name=active]').checked});
    bkAudit('division','div',{no:code,id:d.id}); dirty(); bkInvalidate(); closeModal(); rerender(); toast('Saved.'); };
  /* ---- the grants and funds page ---- */
  const figures=()=>{ const L=bkLedgerCached(S), M=new Map(S.accounts.map(a=>[a.acc,a])), out={}; L.lines.forEach(l=>{ const a=M.get(l.acc); if(!a) return; const r=roleOfAcc(a); if(!IS_ROLES.includes(r)) return; const o=out[l.div||'']=out[l.div||'']||{rec:0,sp:0}; if(INC.has(r)) o.rec-=l.amt; else o.sp+=l.amt; }); return out; };
  const transfers=()=>((S.books&&S.books.docs&&S.books.docs.jnl)||[]).filter(d=>d.fundTransfer&&d.status!=='void').slice().sort((x,y)=>x.date<y.date?1:-1);
  PAGES.funds=main=>{ const F=figures(), D=bkDivs(S).slice(), unal=F['']; const rows=D.concat(unal&&(unal.rec||unal.sp)?[{id:'',code:'-',name:'Not tagged to a grant or programme',virtual:true,kind:'programme',active:true}]:[]);
    const fx=id=>F[id]||{rec:0,sp:0};
    listPage(main,{eyebrow:'Non-profit',title:'Grants and funds',sub:'What each grant has received and spent, from the books. Give a bank line, invoice, supplier invoice or journal a grant or programme and it is counted here. Restricted grants that are not yet spent are moved to restricted funds with a fund transfer.',
      tools:`<button class="btn" data-act="fund-transfer">Transfer between funds</button><button class="btn pri" data-act="div-edit">New grant or programme</button>`,rows,text:d=>d.code+' '+d.name+' '+(d.funder||''),href:()=>'funds',
      cols:[{h:'Code',f:d=>`<span class="code">${esc(d.code)}</span>`},
        {h:'Grant or programme',f:d=>`<b>${esc(d.name)}</b>${d.funder?`<div class="small muted">${esc(d.funder)}</div>`:''}`},
        {h:'Type',f:d=>d.virtual?'':esc(kindName(d))},
        {h:'Period',f:d=>d.start||d.end?`<span class="small">${esc(d.start?fmtD(d.start):'')} to ${esc(d.end?fmtD(d.end):'open')}</span>`:''},
        {h:'Awarded',n:1,v:d=>d.award||0,f:d=>d.award?fmtM(d.award):''},
        {h:'Received',n:1,v:d=>fx(d.id).rec,f:d=>fmtM(fx(d.id).rec)},
        {h:'Spent',n:1,v:d=>fx(d.id).sp,f:d=>fmtM(fx(d.id).sp)},
        {h:'Unspent',n:1,v:d=>fx(d.id).rec-fx(d.id).sp,f:d=>{ const u=fx(d.id).rec-fx(d.id).sp; return d.kind==='grant'?`<b${u<0?' class="neg"':''}>${fmtM(u)}</b>`:''; }},
        {h:'Awarded, not yet received',n:1,v:d=>Math.max(0,(d.award||0)-fx(d.id).rec),f:d=>d.award?fmtM(Math.max(0,d.award-fx(d.id).rec)):''},
        {h:'Used',n:1,v:d=>d.award?fx(d.id).sp/d.award:0,f:d=>d.award?Math.round(100*fx(d.id).sp/d.award)+'%':''},
        {h:'',f:d=>d.virtual?'':`<button class="btn sm ghost" data-act="div-edit" data-id="${esc(d.id)}">Edit</button>`}],
      emptyTitle:'No grants or programmes yet',emptyBody:'Add a grant for each funder who gives for a purpose, and a programme for each activity you run from general funds. Give income and spending the grant or programme and this page shows where each grant stands.',emptyBtn:'<button class="btn pri" data-act="div-edit">New grant or programme</button>'});
    const T=transfers(); main.insertAdjacentHTML('beforeend',`<section class="card" style="margin-top:18px"><h2 style="margin-top:0">Transfers between funds</h2><p class="small muted">Money moved between restricted funds and accumulated funds. Each one is a journal, and the statement of changes in funds shows them on their own line.</p>${T.length?`<div class="tablewrap"><table class="tbl"><thead><tr><th>Date</th><th>Reference</th><th>Grant or programme</th><th class="n">Moved to restricted funds</th></tr></thead><tbody>${T.map(d=>{ const F2=fundAcc(S); const v=(d.lines||[]).filter(l=>l.acc===F2.restricted).reduce((s,l)=>s+num(l.cr)-num(l.dr),0); return `<tr><td>${esc(fmtD(d.date))}</td><td>${esc(d.ref||'')} <span class="small muted">${esc(d.no||'')}</span></td><td>${esc(divName(d.div||''))}</td><td class="n">${v<0?'('+fmtM(-v)+')':fmtM(v)}</td></tr>`; }).join('')}</tbody></table></div>`:'<p class="muted">No transfers yet.</p>'}</section>`); };
  /* ---- transfer between funds ---- */
  ACTS['fund-transfer']=()=>{ const F=fundAcc(S); if(!F.restricted||!F.accumulated) return toast('This company has no restricted funds or accumulated funds account yet.'); const D=bkDivs(S).filter(d=>d.active!==false);
    modal('Transfer between funds',`<form class="form" id="ft-f" novalidate>
      <div class="field"><label for="ft-date">Date</label><input class="inp" type="date" id="ft-date" name="date" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="field wide"><label for="ft-dir">Direction</label><select class="inp" id="ft-dir" name="dir"><option value="in">Accumulated funds to restricted funds (money set aside for a purpose)</option><option value="out">Restricted funds to accumulated funds (money released because it was spent)</option></select></div>
      <div class="field"><label for="ft-amt">Amount</label><input class="inp" id="ft-amt" name="amount" inputmode="decimal" placeholder="0.00"></div>
      <div class="field"><label for="ft-div">Grant or programme</label><select class="inp" id="ft-div" name="div"><option value="">None</option>${D.map(d=>`<option value="${esc(d.id)}">${esc(d.code+' '+d.name)}</option>`).join('')}</select></div>
      <div class="field wide"><label for="ft-ref">Reason</label><input class="inp" id="ft-ref" name="ref" placeholder="e.g. Unspent grant set aside for next year"></div></form>`,
      `<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="fund-transfer-save">Post transfer</button>`); };
  ACTS['fund-transfer-save']=()=>{ const f=$('#ft-f'); const v=Object.fromEntries(new FormData(f)); const F=fundAcc(S); const amt=Math.round((parseFloat(String(v.amount||'0').replace(/[^0-9.\-]/g,''))||0)*100)/100;
    if(!v.date) return formErr(f,'Enter the date.'); if(!(amt>0)) return formErr(f,'Enter an amount above zero.'); if(!String(v.ref||'').trim()) return formErr(f,'Enter the reason.'); if(bkLocked(v.date)) return formErr(f,'That date is in a locked period.');
    const into=v.dir==='in'; const d={id:bkNewId('jnl'),no:bkTakeNo('jnl'),date:v.date,ref:'Fund transfer: '+String(v.ref).trim(),status:'posted',fundTransfer:true,div:v.div||'',
      lines:[{acc:F.accumulated,desc:String(v.ref).trim(),dr:into?amt:0,cr:into?0:amt,tax:''},{acc:F.restricted,desc:String(v.ref).trim(),dr:into?0:amt,cr:into?amt:0,tax:''}]};
    docsOf('jnl').push(d); bkAudit('add','jnl',d,amt); bkInvalidate(); dirty(); closeModal(); rerender(); toast('Transfer posted.'); };
  /* ---- the statements: leave the transfers out of the engine's working, then show them as their own line ---- */
  { const _ca=computeAnnual; computeAnnual=function(S0){ const J=S0&&S0.books&&S0.books.docs&&S0.books.docs.jnl; const P0=periodInfo(S0.company), pd=e=>`${e.y}-${String(e.m).padStart(2,'0')}-${String(e.d).padStart(2,'0')}`, to=pd(P0.ends[0]), fr=pd(P0.ends[1]);
      const ts=(J||[]).filter(d=>d.fundTransfer&&d.status!=='void'&&d.date<=to&&d.date>fr); if(!ts.length) return _ca.apply(this,arguments);
      const F=fundAcc(S0); const tb={}; Object.keys(S0.tb).forEach(k=>tb[k]=Object.assign({},S0.tb[k]));
      ts.forEach(d=>(d.lines||[]).forEach(l=>{ if(tb[l.acc]) tb[l.acc].cy=Math.round(((+tb[l.acc].cy||0)-(num(l.dr)-num(l.cr)))*100)/100; }));
      const m=_ca.call(this,Object.assign({},S0,{tb}));
      const R=+(S0.company&&S0.company.rounding)||1; let T=0; ts.forEach(d=>(d.lines||[]).forEach(l=>{ if(l.acc===F.restricted) T+=num(l.cr)-num(l.dr); })); T=Math.round(T/R); if(!T||!m) return m;
      (m.sofp||[]).forEach(r=>{ if(!r.v) return; if(r.label==='Share capital'&&r.note==='sharecap') r.v[0]+=T; else if(r.label==='Retained earnings') r.v[0]-=T; });
      const so=m.soce; if(so&&so.cols){ const iR=so.cols.indexOf('Share capital'), iA=so.cols.indexOf('Retained earnings'); const last=so.rows.map((x,k)=>/^Balance at/.test(x.label)?k:-1).filter(k=>k>=0).pop();
        if(iR>=0&&iA>=0&&last>0){ const v=new Array(so.cols.length).fill(0); v[iR]=T; v[iA]=-T; so.rows.splice(last,0,{t:'line',label:'Transfers between funds',v}); const b=so.rows[last+1]; b.v[iR]+=T; b.v[iA]-=T; } }
      return m; }; }
  ACTS['div-edit']=function(a){ return NPO_ON()||!_de0?npoDivEdit.apply(this,arguments):_de0.apply(this,arguments); };
  ACTS['div-save']=function(a){ return NPO_ON()||!_ds0?npoDivSave.apply(this,arguments):_ds0.apply(this,arguments); };
  /* ---- menu ---- */
  { const _mg=menuModel; menuModel=function(){ const M=_mg.apply(this,arguments); try{ if(NPO_ON()&&S&&S.books&&S.books.enabled&&!M.some(g=>g.id==='edfunds')){ const g={id:'edfunds',label:'Grants & funds',link:'funds'}; const i=M.findIndex(x=>x.id==='edcust'); if(i>=0) M.splice(i,0,g); else M.push(g); } }catch(e){} return M; }; }
}

if(ED.id==='npo'||FULL){
/* ===== Non-profit wording in the statements =====
   Load AFTER the program's main script (and after npo-grants-and-funds.js), in the same global scope, once.
   Needs these program functions: ET, S, afsSections, maDocHTML, entTaxPolicy.
   For every non-profit kind of organisation (ET().nonprofit: non-profit company, non-profit organisation, body corporate, school) the
   financial statements say "income and expenditure" and "surplus or deficit" where a business says "profit or loss":
   - the statement is titled "Statement of income and expenditure"; its subtotals are "Operating surplus / (deficit)" and so on;
   - "Gross profit" is left out when there is no cost of sales (it only repeated the income line);
   - an organisation that is not a taxpayer, with no tax in its books, has no "Income taxes" heading, no "before tax" subtotal and no
     tax-rate reconciliation: the income tax note gives the tax position in one paragraph;
   - an empty "Financing" category is left out with the subtotal before it, which only repeated the surplus for the year;
   - notes, policies, the committee's report and the accountant's or auditor's report use the same words.
   The figures are not touched: only words, and rows that repeated another row. The on-screen statements, the PDF, the printout, the
   report pack and the Word file all come from afsSections, so they all agree. The management accounts pack gets the same words. */
{
  const on=()=>{ try{ return !!(S&&S.company&&ET().nonprofit); }catch(e){ return false; } };
  const cap=(from,to)=>/^[A-Z]/.test(from)?to.charAt(0).toUpperCase()+to.slice(1):to;
  /* labels that stand alone in a table cell or a heading */
  const CELL={'Operating profit':'Operating surplus / (deficit)','Gross profit':'Gross surplus','Profit before financing and income taxes':'Surplus / (deficit) before financing and income taxes','Profit before tax':'Surplus / (deficit) before tax',
    'Net profit':'Net surplus / (deficit)','Net profit / (loss)':'Net surplus / (deficit)','Profit or loss':'Income and expenditure','Revenue':'Income','Net profit margin':'Net surplus margin','Gross profit margin':'Gross surplus margin','Operating profit margin':'Operating surplus margin'};
  /* running text, in this order */
  const PROSE=[[/statements? of profit or loss/gi,m=>cap(m,/^statements/i.test(m)?'statements of income and expenditure':'statement of income and expenditure')],
    [/main business activit(y|ies)/gi,m=>cap(m,/ies$/i.test(m)?'main objectives':'main objective')],[/operating profit/gi,m=>cap(m,'operating surplus or deficit')],[/gross profit/gi,m=>cap(m,'gross surplus')],[/profit before tax/gi,m=>cap(m,'surplus or deficit before tax')],
    [/profits? or loss(es)?/gi,m=>cap(m,'surplus or deficit')],[/profit \/ \(loss\)/gi,m=>cap(m,'surplus / (deficit)')],[/profit or equity/gi,m=>cap(m,'surplus or funds')],
    [/(?<![-\w])(?<!taxable )(?<!for )profits?(?![-\w])/gi,m=>cap(m,'surplus')]];
  const words=(t,E)=>{ if(!t||!/profit|company|revenue|business activit/i.test(t)) return t; const k=t.trim(); if(CELL[k]) return t.replace(k,CELL[k]);
    const nm=S.company&&S.company.name?String(S.company.name):''; const parts=nm&&t.includes(nm)?t.split(nm):[t];   // the organisation's own name is never reworded
    return parts.map(p=>{ PROSE.forEach(([re,f])=>{ p=p.replace(re,f); }); if(E.word&&E.word!=='company') p=p.replace(/\b([Tt])he company\b/g,(m,a)=>a+'he '+E.word).replace(/^(\d+\.\s*)?Revenue$/,'$1Income'); return p; }).join(nm); };
  const walk=(n,E)=>{ for(let c=n.firstChild;c;c=c.nextSibling){ if(c.nodeType===3){ const v=words(c.nodeValue,E); if(v!==c.nodeValue) c.nodeValue=v; } else if(c.nodeType===1&&!/^(STYLE|SCRIPT)$/.test(c.nodeName)) walk(c,E); } };
  const label=tr=>{ const td=tr&&tr.querySelector('td.lb'); return td?td.textContent.trim():''; };
  const isLine=tr=>!!tr&&/\bline\b/.test(tr.className);
  /* the statement of income and expenditure: take out rows that only repeat another row */
  const trimPL=(root,E)=>{ const tb=root.querySelector('#afs-pl table.fs tbody'); if(!tb) return; const rows=()=>[...tb.children]; const find=l=>rows().find(r=>label(r)===l);
    const gp=find('Gross profit'); if(gp&&!find('Cost of sales')) gp.remove();
    const untaxed=E.taxStatus&&E.taxStatus!=='taxable'&&!rows().some(r=>isLine(r)&&/tax/i.test(label(r)));
    const emptyCat=name=>{ const R=rows(); const i=R.findIndex(r=>/\bcatrow\b/.test(r.className)&&new RegExp('^'+name,'i').test(label(r))); if(i<0) return null; let j=i+1; while(j<R.length&&/\bsp\b/.test(R[j].className)) j++; return isLine(R[j])?null:R[i]; };
    if(untaxed){ const c=emptyCat('Income taxes'); if(c){ c.remove(); const pbt=find('Profit before tax'); if(pbt) pbt.remove(); const t=find('Profit before financing and income taxes'); if(t) t.querySelector('td.lb').textContent='Surplus / (deficit) before financing';
        const f=emptyCat('Financing'); if(f){ f.remove(); const b=find('Surplus / (deficit) before financing'); if(b) b.remove(); } } } };
  /* the income tax note of an organisation that is not a taxpayer and has no tax in its books */
  const taxNote=(root,E)=>{ const n=root.querySelector('#note-tax'); if(!n||!E.taxStatus||E.taxStatus==='taxable') return; const nums=[...n.querySelectorAll('td.v')].map(td=>td.textContent.replace(/[^0-9]/g,''));
    const cur=[...n.querySelectorAll('tr')].filter(r=>/^(Current tax|Deferred tax)$/.test(label(r)||((r.cells[0]||{}).textContent||'').trim())); if(cur.some(r=>/[1-9]/.test(r.textContent.replace(/^[^0-9]*/,'')))) return;
    const txt=(typeof entTaxPolicy==='function'&&entTaxPolicy())||`The ${E.word} is not liable for income tax. No provision for income tax has been made.`;
    const hd=n.querySelector('.notehd'); const h3=hd&&hd.querySelector('h3'); if(h3) h3.textContent='Income tax'; [...n.children].forEach(c=>{ if(c!==hd) c.remove(); }); const p=n.ownerDocument.createElement('p'); p.textContent=txt; n.appendChild(p); };
  const fixHTML=(html,E)=>{ try{ const d=new DOMParser().parseFromString('<div id="npw">'+html+'</div>','text/html'); const x=d.getElementById('npw'); trimPL(x,E); taxNote(x,E); walk(x,E); return x.innerHTML.replace(/The following person was (members|trustees|directors|office bearers|governors)\b/g,'The following persons were $1'); }catch(e){ return html; } };
  { const _s=afsSections; afsSections=function(){ const r=_s.apply(this,arguments); if(!on()||!r||!r.out) return r; const E=ET();
      return Object.assign({},r,{out:r.out.map(s=>Object.assign({},s,{html:fixHTML(s.html,E),toc:words(s.toc,E),title:s.title?words(s.title,E):s.title})),
        notes:(r.notes||[]).map(n=>Object.assign({},n,{title:n.key==='tax'&&E.taxStatus&&E.taxStatus!=='taxable'?'Income tax':words(n.title,E)}))}); }; }
  if(typeof maDocHTML==='function'){ const _m=maDocHTML; maDocHTML=function(){ const h=_m.apply(this,arguments); if(!on()) return h; const E=ET();
      try{ return h.split(/(<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>)/).map((p,i)=>i%2?p:p.replace(/>([^<>]+)</g,(m,t)=>'>'+words(t,E)+'<')).join(''); }catch(e){ return h; } }; }
}

}

/* ===== Desktop: a once-off licence, no account =====
   The buyer sets up a sign-in that exists only on their computer and enters the licence key from the purchase once.
   The key is exchanged for a licence made for this computer; after that the tool never needs the store again. */
if(DESKTOP&&window.desktop){ const D=window.desktop;
  /* first run: the only sign-in is one kept on this computer */
  try{ new MutationObserver(()=>{ const box=document.getElementById('da'); if(!box) return; const h=box.querySelector('h1'); if(!h) return; const t=h.textContent||'';
    const toLocal=box.querySelector('[data-da="local"]'); if(toLocal&&/^Set up /.test(t)&&!/without internet/.test(t)){ toLocal.click(); return; }
    if(/without internet/.test(t)&&!h.dataset.ed){ h.dataset.ed='1'; h.textContent='Set up '+(ED.short||ED.name); const sub=box.querySelector('.auth-card > p.muted'); if(sub) sub.textContent='Choose the name and password you will sign in with on this computer. They are kept on this computer only. Keep the recovery key you get next: it is the only way back in if you forget the password.';
      const foot=box.querySelector('.auth-foot'); if(foot) foot.remove(); }
    box.querySelectorAll('.auth-side p').forEach(x=>{ if(!x.dataset.ed){ x.dataset.ed='1'; x.textContent='Your companies stay on this computer. Sign in so everyone\'s work is their own, and nobody else can open the books.'; } });
    box.querySelectorAll('.auth-side h2').forEach(x=>{ if(!x.dataset.ed){ x.dataset.ed='1'; x.textContent=ED.short||ED.name; } });
    box.querySelectorAll('.auth-side li').forEach(x=>{ if(x.dataset.ed) return; x.dataset.ed='1'; if(/email/i.test(x.textContent)) x.textContent='Forgot your password? Use your recovery key'; else if(/internet/i.test(x.textContent)) x.textContent='Works without internet'; });
  }).observe(document.documentElement,{subtree:true,childList:true}); }catch(e){}
  /* the practice workspace belongs to Practice Manager and the All-in-One */
  if(!FULL&&!ALLOW.has('practice')){ const _rp=route; route=function(){ if((typeof S==='undefined'||!S)&&/^#practice|^#pclient/.test(location.hash||'')){ try{ history.replaceState(null,'','#welcome'); }catch(e){} } return _rp.apply(this,arguments); }; }
  const setLic=st=>{ try{ LICD=st; if(typeof applyLicence==='function') applyLicence(); }catch(e){} };

  /* welcome: what this tool needs, nothing about practices or accounts */
  PAGES.welcome=async function(main){ let L=null; try{ L=await D.licStatus(); setLic(L); }catch(e){} let list=[]; try{ list=(await coList()).filter(c=>!c.sample); }catch(e){}
    const lic=!L?'':L.ok?`<div class="wl-lic ok">${icon('check','ic')}<span>Licensed to <b>${esc(L.name||'you')}</b>, for good.</span></div>`:`<div class="wl-lic warn">${icon('info','ic')}<span>${esc(L.reason||'Enter your licence key to start working.')}</span><a class="btn pri" href="#licence">Enter licence key</a></div>`;
    main.innerHTML=`<div class="ed-wel"><div class="ed-wel-h">${afsLogo('afs-logo lg')}<div><h1>Welcome to ${esc(ED.name)}</h1><p class="muted">${esc(ED.tagline||'')} Everything you record stays on this computer.</p></div></div>${lic}
      <div class="ed-tiles" style="margin-top:18px">
      ${list.slice(0,6).map(c=>`<a class="ed-tile" href="#welcome" data-act="co-open" data-k="${esc(c.key)}"><span class="ed-ic">${icon('building')}</span><span class="ed-tt"><b>${esc(c.name||'Company')}</b><small>Open this company</small></span></a>`).join('')}
      <a class="ed-tile" href="#welcome" data-act="co-new"><span class="ed-ic">${icon('plus')}</span><span class="ed-tt"><b>${list.length?'Create another company':'Create my company'}</b><small>Its name, country, currency and what your sales tax is called</small></span></a>
      ${(FULL||ALLOW.has('practice'))?`<a class="ed-tile" href="#practice"><span class="ed-ic">${icon('users')}</span><span class="ed-tt"><b>My practice</b><small>Your clients, their work and deadlines, kept on this computer</small></span></a>`:''}
      <a class="ed-tile" href="#welcome" data-act="co-import"><span class="ed-ic">${icon('upload')}</span><span class="ed-tt"><b>Open a company file…</b><small>A file from this or any other ${esc(STORE.name)} tool</small></span></a>
      <a class="ed-tile" href="#welcome" data-act="demo-open"><span class="ed-ic">${icon('chart')}</span><span class="ed-tt"><b>Explore the demo company</b><small>A sample business to try things on. It is never saved.</small></span></a></div></div>`; };
  const needKey=function(){ modal('Enter your licence key first',`<p>To add a company, activate ${esc(ED.name)} with the licence key from your purchase. It takes a moment and is done once.</p><p class="muted small">You can explore the demo company without a key.</p>`,`<button class="btn" data-act="close-modal">Not now</button><button class="btn pri" data-act="lic-need-go">Enter licence key</button>`); };
  { const _c=ACTS['co-new']; ACTS['co-new']=function(){ if(!(typeof LICD!=='undefined'&&LICD&&LICD.ok&&VER.ok)){ needKey(); return; } return _c.apply(this,arguments); }; }
  { const _i=ACTS['co-import']; if(_i) ACTS['co-import']=function(){ if(!(typeof LICD!=='undefined'&&LICD&&LICD.ok&&VER.ok)){ needKey(); return; } return _i.apply(this,arguments); }; }
  PAGES.licence=async function(main){ let st={}, code=''; try{ st=await D.licStatus(); setLic(st); code=await D.licCode(); }catch(e){}
    const good=st&&st.ok;
    main.innerHTML=head(ED.name,'Licence',good?'This tool is licensed for good. It never needs to be renewed or checked again.':'Enter the licence key from your purchase. It is in the email from '+esc(STORE.name)+' and on the confirmation page.')
      +(good?`<div class="card" style="max-width:760px;padding:20px 22px"><h3 style="margin:0 0 12px">${icon('check','ic')} Licensed</h3><div class="kv" style="display:grid;grid-template-columns:170px 1fr;gap:8px 14px"><div class="muted">Licensed to</div><div><b>${esc(st.name||'')}</b>${st.email?' · '+esc(st.email):''}</div><div class="muted">Product</div><div>${esc(st.planName||ED.name)}</div><div class="muted">This computer</div><div>${esc(st.device||'')}</div><div class="muted">Valid</div><div>For good. No renewal.</div>${st.order?`<div class="muted">Order</div><div>${esc(st.order)}</div>`:''}<div class="muted">Version</div><div>${esc(st.version||'')}</div></div></div>`
        +(ADEFS.length?`<div class="card" style="max-width:760px;padding:20px 22px;margin-top:14px"><h3 style="margin:0 0 8px">${ED.suite?'Your modules':'Add-ons'}</h3><p style="margin:0 0 12px">${ED.suite?'The tools and add-ons in your system. After adding modules on '+esc(STORE.domain)+', enter your licence key again here to switch them on.':'An add-on works inside '+esc(ED.short||ED.name)+', on the same company file. Each has its own key.'}</p>
          <div class="kv" style="display:grid;grid-template-columns:1fr auto;gap:8px 14px;margin-bottom:12px">${ADEFS.map(a=>`<div><b>${esc(a.name)}</b></div><div>${(st.addons||[]).includes(a.id)?'<span class="pill ok">Active</span>':'<span class="muted">Not added</span>'}</div>`).join('')}</div>
          <form id="ed-lic-f" novalidate><div class="field"><label for="ed-key">${ED.suite?'Licence key':'Add-on key'}</label><input class="inp" id="ed-key" autocomplete="off" spellcheck="false" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX" style="font-family:'IBM Plex Mono',monospace;letter-spacing:.04em;max-width:420px"></div>
          <div style="margin-top:12px"><button class="btn pri" type="submit" data-act="ed-activate">${ED.suite?'Update my modules':'Add'}</button> <a class="btn" href="${esc(STORE.url)}${ED.suite?'/build.html':''}" target="_blank" rel="noopener">${ED.suite?'Add modules':'See the add-ons'}</a> <span class="muted" id="ed-lic-msg" role="status" style="margin-left:8px"></span></div></form></div>`:'')
      :`<div class="card" style="max-width:760px;padding:20px 22px">${st&&st.state&&st.state!=='none'?`<div class="issue warn" style="margin-bottom:14px"><span>${esc(st.reason||'')}</span></div>`:''}
        <form id="ed-lic-f" novalidate><div class="field"><label for="ed-key">Licence key</label><input class="inp" id="ed-key" autocomplete="off" spellcheck="false" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX" style="font-family:'IBM Plex Mono',monospace;letter-spacing:.04em;max-width:420px"></div>
        <div style="margin-top:12px"><button class="btn pri" type="submit" data-act="ed-activate">Activate</button> <a class="btn" href="${esc(STORE.url)}" target="_blank" rel="noopener">Buy a licence</a> <span class="muted" id="ed-lic-msg" role="status" style="margin-left:8px"></span></div></form>
        <p class="muted" style="margin:14px 0 0">Activation needs the internet once. After that the tool works offline for good. Until it is activated, companies open view only; the demo company can be explored freely.</p></div>
       <div class="card" style="max-width:760px;padding:20px 22px;margin-top:14px"><h3 style="margin:0 0 8px">No internet on this computer?</h3><p style="margin:0 0 10px">On any device with internet, open <b>${esc(STORE.domain)}/api/offline.php</b>, type your licence key and this activation code, and save the licence file. Bring the file here on a USB drive.</p>
        <div class="kv" style="display:grid;grid-template-columns:170px 1fr;gap:8px 14px;align-items:center"><div class="muted">Activation code</div><div style="font-family:'IBM Plex Mono',monospace;user-select:all">${esc(code)}</div></div>
        <div style="margin-top:12px"><button class="btn" data-act="lic-import">Use a licence file…</button></div></div>`); };
  /* support: a buyer reports a problem on the store's support page with the licence key; there is no account */
  { const lic0=PAGES.licence; PAGES.licence=async function(main){ await lic0.call(this,main); if(!main.isConnected||(location.hash||'').slice(1)!=='licence') return;
    if(KINDS.length&&VER.ok&&!main.querySelector('#ed-kinds')){ const rows=KINDS.map(k=>`<div><b>${esc(k.name)}</b></div><div>${kindOwned(k.id)?'<span class="pill ok">'+(k.id===ED.own?'This system':'Active')+'</span>':`<a class="btn sm" href="${esc(STORE.url)}/checkout.html#${esc(k.key)}" target="_blank" rel="noopener">Add: $${k.price}</a>`}</div>`).join(''); main.insertAdjacentHTML('beforeend',`<div class="card" id="ed-kinds" style="max-width:760px;padding:20px 22px;margin-top:14px"><h3 style="margin:0 0 8px">Kinds of business</h3><p style="margin:0 0 12px">You can open as many companies as you like in the kinds of business you hold. Another kind is an extra licence at ${STORE.typeDiscount||30}% off that system's price. After buying, enter its key in the box above.</p><div class="kv" style="display:grid;grid-template-columns:1fr auto;gap:8px 14px;align-items:center">${rows}</div></div>`); }
      main.insertAdjacentHTML('beforeend',`<div class="card" style="max-width:760px;padding:20px 22px;margin-top:14px"><h3 style="margin:0 0 8px">Need help?</h3><p style="margin:0 0 12px">Report a problem on the support page with your licence key. We reply by email. This is ${esc(ED.name)}${ED.version?', version '+esc(ED.version):''}.</p><a class="btn" href="${esc(STORE.url)}/support.html" target="_blank" rel="noopener">Report an issue</a></div>`); }; }
  ACTS['ed-activate']=async a=>{ const inp=document.getElementById('ed-key'), msg=document.getElementById('ed-lic-msg'); if(!inp) return; a.disabled=true; if(msg) msg.textContent='Activating…';
    let r; try{ r=await D.licActivate(inp.value); }catch(e){ r={ok:false,error:e.message}; } a.disabled=false;
    if(r&&r.ok){ setLic(r); try{ vcheck(r); }catch(e){} toast(r.added?r.added+' added.':'Activated. Licensed to '+(r.name||'you')+'.'); try{ renderShell(); }catch(e){} route(); } else if(msg){ msg.textContent=(r&&(r.error||r.reason))||'The key could not be activated.'; } };
  document.addEventListener('submit',e=>{ if(e.target&&e.target.id==='ed-lic-f'){ e.preventDefault(); const b=e.target.querySelector('[data-act="ed-activate"]'); if(b&&!b.disabled) ACTS['ed-activate'](b); } });
  ACTS['lic-import']=async()=>{ const r=await D.licImport(); if(r.cancelled) return; if(!r.ok&&r.error){ toast(r.error); return; } setLic(r); toast(r.ok?'Licence file accepted. Licensed to '+(r.name||'you')+'.':(r.reason||'The licence file was not accepted.')); try{ renderShell(); }catch(e){} route(); };
  if(typeof licBanner==='function'){ licBanner=function(){ if(!S||S.isSample||licEditable()) return ''; const st=LICD||{}; return `<div class="lic-bar bad" role="status">${icon('info','ic')}<span><b>View only.</b> ${esc(st.reason||'Enter your licence key to start working.')}</span><button class="btn sm pri" data-act="goto-licence">Enter licence key</button></div>`; }; }
}

/* ===== Document designer =====
   Every document the tool prints (quotes, invoices, credit notes, orders, delivery notes) is made of blocks. The
   designer lets the buyer drag the blocks and the line columns into their own order, hide what they do not use, rename
   titles and column headings, and add their own text. The layout is kept in the company file (books.docDesign). */
const DD_BLOCKS=[['top','Letterhead and title'],['two','Customer and document details'],['it','Lines'],['sum','Totals'],['note','Notes on the document'],['msg','Your own message'],['sign','Signature lines'],['foot','Bank details and terms']];
const DD_COLS=[['desc','Description'],['qty','Quantity'],['price','Unit price'],['disc','Discount'],['tax','Tax code'],['amount','Amount']];
const DD_TYPES=['quote','so','dn','inv','crn','po'].filter(t=>typeof BK_DOCTYPES==='object'&&BK_DOCTYPES[t]&&(FULL||ALLOW.has(t)));
const ddDef=()=>({order:DD_BLOCKS.map(b=>b[0]),hide:{msg:true,sign:true},cols:DD_COLS.map(c=>c[0]),colHide:{},colLabel:{},titles:{},msg:'Thank you for your business.',signs:'Authorised by|Received by',flip:false});
function ddGet(s){ s=s||S; const d=ddDef(); const L=s&&s.books&&s.books.docDesign; if(!L) return d; const o=Object.assign(d,L);
  o.order=(L.order||[]).filter(k=>DD_BLOCKS.some(b=>b[0]===k)).concat(DD_BLOCKS.map(b=>b[0]).filter(k=>!(L.order||[]).includes(k)));
  o.cols=(L.cols||[]).filter(k=>DD_COLS.some(c=>c[0]===k)).concat(DD_COLS.map(c=>c[0]).filter(k=>!(L.cols||[]).includes(k))); return o; }
const ddOn=()=>!!(typeof S!=='undefined'&&S&&S.books&&S.books.docDesign);
function ddColKey(th){ const t=(th.textContent||'').trim(); if(/^Description/i.test(t)) return 'desc'; if(/^(Qty|Quantity)/i.test(t)) return 'qty'; if(/^Unit price/i.test(t)) return 'price'; if(/^Disc/i.test(t)) return 'disc'; if(/^Amount/i.test(t)) return 'amount'; if(t.length<=14&&!/\s.*\s/.test(t)) return 'tax'; return 'x:'+t; }
function ddApply(html,type){ if(!ddOn()||typeof html!=='string'||html.indexOf('class="pdoc"')<0) return html; let doc; try{ doc=new DOMParser().parseFromString('<!doctype html><body>'+html+'</body>','text/html'); }catch(e){ return html; }
  const L=ddGet(); const out=[];
  doc.body.querySelectorAll('.pdoc').forEach(pd=>{ const groups={}; let last=null; const pre=[];
    Array.from(pd.children).forEach(ch=>{ let k=null; if(ch.classList.contains('top')) k='top'; else if(ch.classList.contains('two')) k='two'; else if(ch.tagName==='TABLE'&&ch.classList.contains('it')&&!groups.it) k='it'; else if(ch.classList.contains('sum')) k='sum'; else if(ch.classList.contains('note')&&!groups.note) k='note'; else if(ch.classList.contains('foot')) k='foot';
      if(k){ groups[k]=[ch]; last=k; } else if(last) groups[last].push(ch); else pre.push(ch); });
    if(!groups.top||!groups.it) return;   /* not a document this designer knows */
    /* title */ const h1=groups.top[0].querySelector('.ttl h1'); const ttl=String((L.titles||{})[type]||'').trim(); if(h1&&ttl) h1.textContent=ttl;
    if(L.flip){ const t=groups.top[0]; if(t.children.length===2) t.appendChild(t.children[0]); t.style.textAlign=''; }
    /* line columns */ const tb=groups.it[0]; const ths=Array.from(tb.querySelectorAll('thead th')); const keys=ths.map(ddColKey);
    const want=L.cols.filter(k=>keys.includes(k)&&!L.colHide[k]).concat(keys.filter(k=>k.startsWith('x:'))); if(!want.length) want.push(...keys);
    tb.querySelectorAll('tr').forEach(tr=>{ const cells=Array.from(tr.children); if(cells.length!==keys.length) return; want.forEach(k=>tr.appendChild(cells[keys.indexOf(k)])); cells.forEach((c,i)=>{ if(!want.includes(keys[i])) c.remove(); }); });
    Array.from(tb.querySelectorAll('thead th')).forEach((th,i)=>{ const lab=String((L.colLabel||{})[want[i]]||'').trim(); if(lab) th.textContent=lab; });
    /* own blocks */ const mk=(cls,inner)=>{ const d=doc.createElement('div'); d.className=cls; d.innerHTML=inner; return d; };
    if(String(L.msg||'').trim()) groups.msg=[mk('note',esc(L.msg))];
    const sg=String(L.signs||'').split('|').map(x=>x.trim()).filter(Boolean); if(sg.length) groups.sign=[mk('ed-sign',sg.map(x=>`<div><span></span>${esc(x)}</div>`).join(''))];
    while(pd.firstChild) pd.removeChild(pd.firstChild); pre.forEach(n=>pd.appendChild(n));
    L.order.forEach(k=>{ if(L.hide[k]&&k!=='it'&&k!=='top') return; (groups[k]||[]).forEach(n=>pd.appendChild(n)); }); });
  return doc.body.innerHTML; }
if(typeof bkDocHTML==='function'){ const _h=bkDocHTML; bkDocHTML=function(type,d){ const h=_h.apply(this,arguments); try{ return ddApply(h,type); }catch(e){ console.error(e); return h; } }; }
if(typeof pdocCss==='function'){ const _c=pdocCss; pdocCss=function(){ return _c.apply(this,arguments)+'.pdoc .ed-sign{display:flex;gap:40px;margin:34px 0 10px}.pdoc .ed-sign div{flex:1;font-size:10.5px;color:#555}.pdoc .ed-sign span{display:block;border-bottom:1px solid #999;height:34px;margin-bottom:5px}'; }; }
let DD_TYPE=null;
function ddSample(type){ const B=S.books; const have=(B.docs&&B.docs[type]||[]).filter(d=>d.status!=='void'); if(have.length) return have[have.length-1];
  const cu=(type==='po'?B.suppliers:B.customers)||[]; const std=(B.taxCodes||[]).find(c=>c.kind==='standard'); const d={id:'sample',no:(BK_DOCTYPES[type].prefix||'DOC')+'0001',date:todayISO(),status:'posted',ref:'Sample',notes:'This is where a note on the document prints.',lines:[{desc:'First sample line',qty:2,price:150,tax:std?std.code:''},{desc:'Second sample line',qty:1,price:480,disc:10,tax:std?std.code:''}]};
  if(type==='po') d.supp=cu[0]&&cu[0].id; else d.cust=cu[0]&&cu[0].id; return d; }
function ddSave(L){ S.books.docDesign=L; try{ if(!S.isSample) dirty(); }catch(e){} }
function ddList(kind,items,L){ const hideMap=kind==='b'?L.hide:L.colHide;
  return `<ul class="dd-list" data-dd="${kind}">${items.map(([k,l])=>{ const fixed=kind==='b'&&(k==='it'||k==='top'); const off=!!hideMap[k]&&!fixed;
    return `<li draggable="true" data-k="${k}" class="${off?'off':''}"><span class="dd-grip" aria-hidden="true">⋮⋮</span><span class="dd-name">${esc(l)}</span>${kind==='c'?`<input class="inp sm dd-lab" data-ddlab="${k}" value="${esc((L.colLabel||{})[k]||'')}" placeholder="Heading as printed" aria-label="Heading for ${esc(l)}">`:''}
      <span class="dd-btns"><button type="button" class="btn sm" data-act="dd-move" data-kind="${kind}" data-k="${k}" data-d="-1" aria-label="Move ${esc(l)} up">↑</button><button type="button" class="btn sm" data-act="dd-move" data-kind="${kind}" data-k="${k}" data-d="1" aria-label="Move ${esc(l)} down">↓</button>${fixed?'<span class="dd-fixed">always shown</span>':`<label class="chk dd-show"><input type="checkbox" data-ddshow="${kind}" data-k="${k}" ${off?'':'checked'}> Show</label>`}</span></li>`; }).join('')}</ul>`; }
function ddPreview(){ const box=document.getElementById('dd-prev'); if(!box) return; let h=''; try{ const on=ddOn(); if(!on) S.books.docDesign=ddDef(); try{ h=bkDocHTML(DD_TYPE,ddSample(DD_TYPE)); } finally{ if(!on) delete S.books.docDesign; } }catch(e){ console.error(e); h='<p class="muted" style="padding:20px">Add a customer and an item to see the preview.</p>'; }
  box.innerHTML=`<style>${pdocCss()}</style><div class="pv-page">${h}</div>`; }
PAGES.docdesign=function(main){ if(!DD_TYPE||!DD_TYPES.includes(DD_TYPE)) DD_TYPE=DD_TYPES.includes('inv')?'inv':DD_TYPES[0]; const L=ddGet(); const ro=false;
  const bl=L.order.map(k=>DD_BLOCKS.find(b=>b[0]===k)); const cl=L.cols.map(k=>DD_COLS.find(c=>c[0]===k));
  main.innerHTML=head(ED.name,'Document designer','Drag the blocks and the columns into the order you want, switch off what you do not use, and word the titles your way. The preview on the right is what prints.',`<button class="btn" data-act="dd-reset">Back to the standard layout</button>`)
   +(S.isSample?'<div class="issue info"><span>You are designing the demo company\'s documents. Try anything: nothing here is saved. In your own company the layout is kept with the company file.</span></div>':'')
   +`<div class="dd-wrap"><div class="dd-side">
      <div class="card dd-card"><h3>Blocks</h3><p class="muted small">Drag to reorder, or use the arrows.</p>${ddList('b',bl,L)}</div>
      <div class="card dd-card"><h3>Line columns</h3><p class="muted small">Order, headings and which columns print.</p>${ddList('c',cl,L)}</div>
      <div class="card dd-card"><h3>Titles</h3><p class="muted small">What each document is called when printed. Leave empty for the standard title.</p><div class="form">${DD_TYPES.map(t=>`<div class="field"><label for="dd-t-${t}">${esc(BK_DOCTYPES[t].label)}</label><input class="inp" id="dd-t-${t}" data-ddtitle="${t}" value="${esc((L.titles||{})[t]||'')}" placeholder="${esc(typeof docTitleOf==='function'?docTitleOf(t):BK_DOCTYPES[t].label)}"></div>`).join('')}</div></div>
      <div class="card dd-card"><h3>Your own text</h3><div class="field"><label for="dd-msg">Message</label><textarea class="inp" id="dd-msg" data-ddtext="msg" rows="2">${esc(L.msg||'')}</textarea></div><div class="field"><label for="dd-signs">Signature lines, separated by |</label><input class="inp" id="dd-signs" data-ddtext="signs" value="${esc(L.signs||'')}"></div>
        <label class="chk"><input type="checkbox" data-ddflip ${L.flip?'checked':''}> Title on the left, letterhead on the right</label><p class="muted small" style="margin-top:10px">Logo, colour, bank details, terms and numbering are under <a href="#setup.documents">Company settings, Invoices and documents</a>.</p></div>
     </div><div class="dd-main"><div class="dd-tabs" role="tablist">${DD_TYPES.map(t=>`<button type="button" role="tab" aria-selected="${t===DD_TYPE}" class="btn sm${t===DD_TYPE?' pri':''}" data-act="dd-type" data-t="${t}">${esc(BK_DOCTYPES[t].label)}</button>`).join('')}</div><div class="pv-wrap dd-prev" id="dd-prev"></div></div></div>`;
  ddPreview(); };
const ddMut=fn=>{ const L=ddGet(); fn(L); ddSave(L); };
ACTS['dd-type']=a=>{ DD_TYPE=a.dataset.t; rerender(); };
ACTS['dd-reset']=()=>{ delete S.books.docDesign; try{ if(!S.isSample) dirty(); }catch(e){} rerender(); toast('Back to the standard layout.'); };
ACTS['dd-move']=a=>{ const kind=a.dataset.kind,k=a.dataset.k,d=+a.dataset.d; ddMut(L=>{ const arr=kind==='b'?L.order:L.cols; const i=arr.indexOf(k), j=i+d; if(i<0||j<0||j>=arr.length) return; arr.splice(j,0,arr.splice(i,1)[0]); }); rerender(); const b=document.querySelector(`[data-act="dd-move"][data-kind="${kind}"][data-k="${k}"][data-d="${d}"]`); if(b) b.focus(); };
document.addEventListener('change',e=>{ const t=e.target; if(!t||!t.dataset||typeof cur==='undefined'||cur!=='docdesign') return;
  if(t.dataset.ddshow){ ddMut(L=>{ const m=t.dataset.ddshow==='b'?L.hide:L.colHide; if(t.checked) delete m[t.dataset.k]; else m[t.dataset.k]=true; }); rerender(); }
  else if(t.dataset.ddflip!==undefined){ ddMut(L=>{ L.flip=t.checked; }); ddPreview(); } });
document.addEventListener('input',e=>{ const t=e.target; if(!t||!t.dataset||typeof cur==='undefined'||cur!=='docdesign') return;
  if(t.dataset.ddlab){ ddMut(L=>{ L.colLabel=L.colLabel||{}; L.colLabel[t.dataset.ddlab]=t.value; }); ddPreview(); }
  else if(t.dataset.ddtitle){ ddMut(L=>{ L.titles=L.titles||{}; L.titles[t.dataset.ddtitle]=t.value; }); ddPreview(); }
  else if(t.dataset.ddtext){ ddMut(L=>{ L[t.dataset.ddtext]=t.value; }); ddPreview(); } });
/* drag and drop on the two lists */
{ let drag=null; const li=e=>e.target&&e.target.closest?e.target.closest('.dd-list li'):null;
  document.addEventListener('dragstart',e=>{ const x=li(e); if(!x||(e.target.tagName==='INPUT')) return; drag=x; x.classList.add('dragging'); try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',x.dataset.k); }catch(_){} });
  document.addEventListener('dragover',e=>{ const x=li(e); if(!drag||!x||x.parentNode!==drag.parentNode) return; e.preventDefault(); const r=x.getBoundingClientRect(); const after=e.clientY>r.top+r.height/2; x.parentNode.querySelectorAll('.over-a,.over-b').forEach(n=>n.classList.remove('over-a','over-b')); x.classList.add(after?'over-a':'over-b'); });
  document.addEventListener('drop',e=>{ const x=li(e); if(!drag||!x||x.parentNode!==drag.parentNode) return; e.preventDefault(); const kind=x.parentNode.dataset.dd; const r=x.getBoundingClientRect(); const after=e.clientY>r.top+r.height/2; const from=drag.dataset.k, to=x.dataset.k; drag=null;
    if(from!==to) ddMut(L=>{ const arr=kind==='b'?L.order:L.cols; arr.splice(arr.indexOf(from),1); let j=arr.indexOf(to); if(after) j++; arr.splice(j,0,from); }); rerender(); });
  document.addEventListener('dragend',()=>{ drag=null; document.querySelectorAll('.dd-list .dragging,.dd-list .over-a,.dd-list .over-b').forEach(n=>n.classList.remove('dragging','over-a','over-b')); }); }

/* the report builder lists only what this tool holds */
if(!FULL&&typeof RB_SRC!=='undefined'&&Array.isArray(RB_SRC)){ for(let i=RB_SRC.length-1;i>=0;i--){ if(!ALLOW.has(RB_SRC[i][0])) RB_SRC.splice(i,1); } try{ if(RB_SRC.length&&!RB_SRC.some(x=>x[0]===RB.src)){ RB.src=RB_SRC[0][0]; RB.cols=null; } }catch(e){} }
/* ===== Report builder: drag and drop =====
   Column headings can be dragged into a new order, a heading dropped on "Group by" groups and totals the report by
   it, and columns that are not shown wait as chips that can be dragged (or clicked) into the report. */
if(typeof PAGES.rbuild==='function'&&typeof RB==='object'&&typeof rbCols==='function'){
  const rbSel=()=>{ const cols=rbCols(RB.src); return (RB.cols||cols.slice(0,6).map(c=>c.k)).filter(k=>cols.some(c=>c.k===k)); };
  const _rb=PAGES.rbuild; PAGES.rbuild=function(main,arg){ const r=_rb.apply(this,arguments); try{ const cols=rbCols(RB.src); const sel=rbSel(); const tb=main.querySelector('table.grid.nosmart'); const card=tb&&tb.closest('.card');
      if(tb){ Array.from(tb.querySelectorAll('tr:first-child th')).forEach((th,i)=>{ if(!sel[i]) return; th.draggable=true; th.dataset.rbk=sel[i]; th.classList.add('rb-th'); th.title='Drag to move this column, or onto "Group by"'; }); }
      const g=RB.group&&cols.find(c=>c.k===RB.group); const rest=cols.filter(c=>!sel.includes(c.k));
      const bar=`<div class="rb-bar"><div class="rb-zone" data-rbzone="group"><b>Group by</b>${g?`<span class="rb-chip on">${esc(g.label)}<button type="button" data-act="rb-ungroup" aria-label="Stop grouping by ${esc(g.label)}">×</button></span>`:'<span class="muted">drag a column heading here</span>'}</div>
        ${rest.length?`<div class="rb-zone rb-more"><b>Add a column</b>${rest.map(c=>`<button type="button" class="rb-chip" draggable="true" data-rbk="${esc(c.k)}" data-act="rb-addcol" title="Click to add, or drag onto the headings">${esc(c.label)}</button>`).join('')}</div>`:''}
        <div class="rb-zone rb-bin" data-rbzone="bin"><span class="muted">drag a heading here to remove it</span></div></div>`;
      if(card){ const bd=card.querySelector('.bd'); if(bd) bd.insertAdjacentHTML('afterbegin',bar); } }catch(e){ console.error(e); } return r; };
  ACTS['rb-ungroup']=()=>{ RB.group=''; rerender(); };
  ACTS['rb-addcol']=a=>{ const sel=rbSel(); if(!sel.includes(a.dataset.rbk)) sel.push(a.dataset.rbk); RB.cols=sel; rerender(); };
  /* ticking a column keeps the order already chosen */
  document.addEventListener('change',e=>{ const el=e.target; if(!el||!el.dataset||!el.dataset.rbc||typeof cur==='undefined'||cur!=='rbuild') return; e.stopImmediatePropagation(); const sel=rbSel(); const k=el.dataset.rbc;
    if(el.checked){ if(!sel.includes(k)) sel.push(k); } else if(sel.length>1){ sel.splice(sel.indexOf(k),1); } RB.cols=sel; rerender(); },true);
  let rbDrag=null;
  document.addEventListener('dragstart',e=>{ const x=e.target&&e.target.closest&&e.target.closest('[data-rbk]'); if(!x||cur!=='rbuild') return; rbDrag=x.dataset.rbk; try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',rbDrag); }catch(_){} });
  const rbTarget=e=>e.target&&e.target.closest?(e.target.closest('th.rb-th')||e.target.closest('[data-rbzone]')):null;
  document.addEventListener('dragover',e=>{ if(!rbDrag) return; const t=rbTarget(e); if(!t) return; e.preventDefault(); document.querySelectorAll('.rb-over').forEach(n=>n.classList.remove('rb-over')); t.classList.add('rb-over'); });
  document.addEventListener('drop',e=>{ if(!rbDrag) return; const t=rbTarget(e); if(!t) return; e.preventDefault(); const k=rbDrag; rbDrag=null; const sel=rbSel();
    if(t.dataset.rbzone==='group'){ RB.group=k; }
    else if(t.dataset.rbzone==='bin'){ if(sel.includes(k)&&sel.length>1){ sel.splice(sel.indexOf(k),1); RB.cols=sel; if(RB.group===k) RB.group=''; } }
    else { const to=t.dataset.rbk; if(to&&to!==k){ const r=t.getBoundingClientRect(); const after=e.clientX>r.left+r.width/2; if(sel.includes(k)) sel.splice(sel.indexOf(k),1); let j=sel.indexOf(to); if(after) j++; sel.splice(j,0,k); RB.cols=sel; } }
    rerender(); });
  document.addEventListener('dragend',()=>{ rbDrag=null; document.querySelectorAll('.rb-over').forEach(n=>n.classList.remove('rb-over')); });
}

/* ===== Payroll for any country: the rule builder =====
   The engine already taxes pay on the company's own bands and takes social security, a levy and retirement relief.
   Added here: the buyer names each of them, chooses monthly or annual bands, and adds as many other contributions as
   their country has (each with its own name, employee and employer rate, base, ceiling and account). */
if(typeof bkPayCalc==='function'){ const _pc=bkPayCalc; bkPayCalc=function(T,emp,inp,period){ const res=_pc.apply(this,arguments); try{ const X=(T&&T.country!=='ZA'&&Array.isArray(T.extra))?T.extra.filter(x=>x&&x.rule):[]; if(X.length&&res){ const r2x=v=>Math.round(v*100)/100; const out=(res.extra||[]).filter(x=>!X.some(y=>y.k===x.k));
      X.forEach(x=>{ let base=x.base==='basic'?res.basic:x.base==='taxable'?res.taxable:res.gross; base=Math.max(0,+base||0); const ceil=+x.ceil||0; if(ceil>0) base=Math.min(base,ceil); const ee=r2x(base*(+x.ee||0)/100), er=r2x(base*(+x.er||0)/100); if(ee||er) out.push({k:x.k,label:x.label||'Contribution',acc:x.acc||'',ee,er}); });
      const eeT=r2x(out.reduce((t,x)=>t+(+x.ee||0),0)-((res.extra||[]).reduce((t,x)=>t+(+x.ee||0),0))), erT=r2x(out.reduce((t,x)=>t+(+x.er||0),0)-((res.extra||[]).reduce((t,x)=>t+(+x.er||0),0)));
      res.extra=out.length?out:undefined; res.totalDeductions=r2x(res.totalDeductions+eeT); res.net=r2x(res.net-eeT); res.employerCost=r2x(res.employerCost+erT); } }catch(e){ console.error(e); } return res; }; }
try{ if(typeof ptDiffers==='function') ptDiffers=function(){ return false; }; }catch(e){}   /* the tables are the buyer's own: there is no "published" set to compare them with */
if(typeof PAGES.payset==='function'){ const _ps=PAGES.payset; PAGES.payset=function(main,arg){ const r=_ps.apply(this,arguments); try{ const T=S.books.payroll.tables; if(!T||T.country==='ZA') return r; const ro=!!S.isSample&&false; const L=Object.assign({tax:'Income tax',ss:'Social security',lv:'Levy',med:'Medical aid'},T.labels||{}); const ann=!!(T.annualBrackets&&T.annualBrackets.length);
      const f=(k,l,v,ph)=>`<div class="field"><label for="pb-${k}">${esc(l)}</label><input class="inp" id="pb-${k}" data-pbl="${k}" value="${esc(v||'')}" placeholder="${esc(ph||'')}"></div>`;
      const accs=(S.accounts||[]).slice().sort((a,b)=>String(a.acc).localeCompare(String(b.acc),undefined,{numeric:true}));
      const accSel=(v,i)=>`<select class="inp" data-pbx="${i}.acc" aria-label="Pay over to"><option value="">Payroll suspense (default)</option>${accs.map(a=>`<option value="${esc(a.acc)}"${String(a.acc)===String(v)?' selected':''}>${esc(a.acc)} · ${esc(a.name||'')}</option>`).join('')}</select>`;
      const X=(T.extra||[]).map((x,i)=>[x,i]).filter(([x])=>x&&x.rule);
      const html=`<div class="card" id="pb-names" style="margin-top:16px"><div class="hd"><h2>What things are called</h2></div><div class="bd"><p class="hint" style="margin-top:0">Use the names your country uses. Screens, payslips, reports and Excel files follow.</p><div class="form">${f('tax','Income tax taken from pay',L.tax,'PAYE, Income tax, Withholding tax…')}${f('ss','Social security',L.ss,'e.g. National insurance')}${f('lv','Employer levy',L.lv,'e.g. Training levy')}${f('med','Medical cover',L.med,'e.g. Health insurance')}</div></div></div>
        <div class="card" id="pb-method" style="margin-top:16px"><div class="hd"><h2>How income tax is worked out</h2></div><div class="bd"><div class="inline" style="gap:18px;flex-wrap:wrap"><label class="chk"><input type="radio" name="pb-m" data-pbm="month" ${ann?'':'checked'}> On monthly bands: each month's taxable pay is taxed on its own</label><label class="chk"><input type="radio" name="pb-m" data-pbm="year" ${ann?'checked':''}> On annual bands: the month's pay is multiplied by 12, taxed for the year and divided by 12</label></div>
          <div class="form" style="margin-top:12px"><div class="field"><label for="pb-credit">Tax credit or rebate per year (0 = none)</label><input class="inp num" id="pb-credit" data-pbn="taxCredit" value="${esc(T.taxCredit||0)}" inputmode="decimal" ${ann?'':'disabled'}><span class="hint">Taken off the year's tax. Used with annual bands.</span></div><div class="field"><label for="pb-bonus">Part of a bonus that is tax free, per year (0 = none)</label><input class="inp num" id="pb-bonus" data-pbn="bonusExempt" value="${esc(T.bonusExempt||0)}" inputmode="decimal"></div></div>
          <label class="chk" style="margin-top:8px"><input type="checkbox" data-pbc="socialPreTax" ${T.socialPreTax?'checked':''}> The employee's social security is taken off before income tax is worked out</label></div></div>
        <div class="card" id="pb-rules" style="margin-top:16px"><div class="hd"><h2>Other contributions</h2><button class="btn sm" data-act="pb-add">Add a contribution</button></div><div class="bd"><p class="hint" style="margin-top:0">Anything else your country takes from pay or charges the employer: a health fund, a housing or pension levy, an injury fund. Each one appears on the payslip and is posted to the account you choose.</p>
          ${X.length?`<div class="tblwrap"><table class="lines mini"><thead><tr><th>Name</th><th class="n">Employee %</th><th class="n">Employer %</th><th>Worked out on</th><th class="n">Monthly ceiling (0 = none)</th><th>Pay over to</th><th></th></tr></thead><tbody>${X.map(([x,i])=>`<tr><td><input class="inp" data-pbx="${i}.label" value="${esc(x.label||'')}" aria-label="Name"></td><td><input class="inp num" data-pbx="${i}.ee" value="${esc(x.ee||0)}" inputmode="decimal" aria-label="Employee %"></td><td><input class="inp num" data-pbx="${i}.er" value="${esc(x.er||0)}" inputmode="decimal" aria-label="Employer %"></td><td><select class="inp" data-pbx="${i}.base" aria-label="Worked out on">${[['gross','Gross pay'],['basic','Basic pay'],['taxable','Taxable pay']].map(([k,l])=>`<option value="${k}"${(x.base||'gross')===k?' selected':''}>${l}</option>`).join('')}</select></td><td><input class="inp num" data-pbx="${i}.ceil" value="${esc(x.ceil||0)}" inputmode="decimal" aria-label="Monthly ceiling"></td><td>${accSel(x.acc,i)}</td><td><button class="btn sm ghost rm" data-act="pb-rm" data-i="${i}" aria-label="Remove ${esc(x.label||'contribution')}">✕</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">None yet.</p>'}
          <p class="hint">These are taken after income tax. Changes apply to draft and new pay runs; finalised pay runs keep their amounts.</p></div></div>`;
      const anchor=main.querySelector('.twocol')||main.lastElementChild; if(anchor) anchor.insertAdjacentHTML('afterend',html); else main.insertAdjacentHTML('beforeend',html); }catch(e){ console.error(e); } return r; };
  const PT2=()=>S.books.payroll.tables; const touch=()=>{ try{ dirty(); }catch(e){} };
  ACTS['pb-add']=()=>{ const T=PT2(); T.extra=T.extra||[]; T.extra.push({k:'x'+Date.now().toString(36),label:'New contribution',rule:true,ee:0,er:0,base:'gross',ceil:0,acc:''}); touch(); rerender(); };
  ACTS['pb-rm']=a=>{ const T=PT2(); (T.extra||[]).splice(+a.dataset.i,1); touch(); rerender(); };
  document.addEventListener('change',e=>{ const el=e.target; if(!el||!el.dataset||typeof cur==='undefined'||cur!=='payset'||!S||!S.books||!S.books.payroll) return; const T=PT2();
    if(el.dataset.pbl){ T.labels=T.labels||{}; const v=String(el.value).trim(); if(v) T.labels[el.dataset.pbl]=v; else delete T.labels[el.dataset.pbl]; touch(); rerender(); }
    else if(el.dataset.pbm){ if(el.dataset.pbm==='year'&&!(T.annualBrackets&&T.annualBrackets.length)){ T.annualBrackets=(T.monthlyBands||[[0,0]]).map(b=>[Math.round(b[0]*12*100)/100,b[1]]); delete T.monthlyBands; } else if(el.dataset.pbm==='month'&&T.annualBrackets&&T.annualBrackets.length){ T.monthlyBands=T.annualBrackets.map(b=>[Math.round(b[0]/12*100)/100,b[1]]); delete T.annualBrackets; } touch(); rerender(); }
    else if(el.dataset.pbn){ T[el.dataset.pbn]=Math.max(0,parseFloat(el.value)||0); touch(); }
    else if(el.dataset.pbc){ T[el.dataset.pbc]=!!el.checked; touch(); }
    else if(el.dataset.pbx){ const [i,k]=el.dataset.pbx.split('.'); const x=(T.extra||[])[+i]; if(!x) return; x[k]=(k==='label'||k==='base'||k==='acc')?String(el.value):Math.max(0,parseFloat(el.value)||0); touch(); if(k==='label') rerender(); } });
}

/* ===== Tax for any country: neutral computation and the return designer =====
   The sales tax return and the income tax computation come with plain, any-country lines. The buyer gives each box its
   own number and wording, hides what their authority does not ask for and, on the return, drags the boxes into the
   order of their own form (books.retLayout). Nothing is filed from here: the figures are for the buyer's own return. */
const notZA=()=>{ try{ return !(typeof ET==='function'&&ET().country==='ZA')&&S.books.country!=='ZA'; }catch(e){ return true; } };
const RL=()=>{ const B=S.books; B.retLayout=B.retLayout||{}; ['vat','taxc'].forEach(k=>{ B.retLayout[k]=B.retLayout[k]||{order:[],code:{},label:{},hide:{}}; }); return B.retLayout; };
const rlHas=k=>!!(typeof S!=='undefined'&&S&&S.books&&S.books.retLayout&&S.books.retLayout[k]);
let _vatRaw=null;
if(typeof bkVatReport==='function'){ _vatRaw=bkVatReport; bkVatReport=function(S0){ const r=_vatRaw.apply(this,arguments); try{ if(r&&Array.isArray(r.fields)&&S0&&S0.books&&S0.books.country!=='ZA'&&S0.books.retLayout&&S0.books.retLayout.vat){ const Y=S0.books.retLayout.vat; const by={}; r.fields.forEach(f=>{ by[f[0]]=f; });
      const order=(Y.order||[]).filter(k=>by[k]).concat(r.fields.map(f=>f[0]).filter(k=>!(Y.order||[]).includes(k)));
      r.fields=order.filter(k=>!(Y.hide||{})[k]).map(k=>[String((Y.code||{})[k]||k),String((Y.label||{})[k]||by[k][1]),by[k][2]]); } }catch(e){ console.error(e); } return r; }; }
const TC_NEUTRAL={dep:['Depreciation, amortisation and impairment (accounting)','Added back: the tax allowances below replace them.'],disp:['Accounting loss / (profit) on disposal of assets','Added back; taxable gains on disposal are entered below as your rules require.'],prov:['Provisions raised less used and reversed','Added back where provisions are deductible only when paid.'],lint:['Interest on lease liabilities','Added back with right-of-use depreciation where the lease payments are deducted instead.'],don:['Donations','Added back; any deductible part is entered below.'],fines:['Fines and penalties','Usually not deductible.'],ca:['Tax depreciation (capital allowances)','Enter the allowances your tax rules give for the year.'],lpay:['Lease payments made','Deducted where lease payments are deductible as paid.'],div:['Exempt dividends received','Enter dividends that are not taxed.'],s11j:['Tax allowance for doubtful debts','Enter the allowance your tax rules give.'],s18a:['Donations deductible','Enter the deductible part of donations.']};
let _tcRaw=null;
if(typeof tcLines==='function'){ _tcRaw=tcLines; tcLines=function(){ let L=_tcRaw.apply(this,arguments); try{ if(notZA()){ L.forEach(x=>{ const n=TC_NEUTRAL[x.id]; if(n&&!x.own){ x.label=n[0]; x.how=n[1]; } else if(!x.own){ x.label=String(x.label||'').replace(/\s*\((?:[^()]*\bs\d+[A-Za-z]*(?:\([^()]*\))*[^()]*)\)/g,'').replace(/\s+under s\d+[A-Z]*/,''); } });
      if(rlHas('taxc')){ const Y=S.books.retLayout.taxc; L=L.filter(x=>x.own||!(Y.hide||{})[x.id]); L.forEach(x=>{ if(!x.own&&(Y.label||{})[x.id]) x.label=String(Y.label[x.id]); }); } } }catch(e){ console.error(e); } return L; }; }
if(typeof tcCompute==='function'){ const _tc=tcCompute; tcCompute=function(){ const R=_tc.apply(this,arguments); try{ if(notZA()&&R){ const setoff=Math.min(R.loss,Math.max(0,R.sub)); R.setoff=setoff; R.taxable=R.sub-setoff; R.lossCf=R.loss-setoff+(R.sub<0?-R.sub:0); R.tax=R.taxable>0?Math.round(R.taxable*R.rate)/100:0; R.due=R.tax-R.prov; } }catch(e){} return R; }; }
const TAX_WORDS=[[/Set off is limited to[^.]*\./g,'Losses brought forward are set off against this year\'s taxable income.'],[/\s*\(IRP6\)/g,''],[/Provisional tax: (first|second) payment/g,'Tax paid in advance: $1 payment'],[/Third \(top-up\) payment/g,'Tax paid in advance: third payment'],[/supplies per the VAT201 returns/g,'sales per your sales tax returns'],[/gross remuneration per the EMP501/g,'gross pay per your payroll returns'],[/year of assessment/g,'tax year'],[/Normal tax at/g,'Income tax at'],[/before the assessed loss/g,'before losses brought forward'],[/Assessed loss/g,'Tax loss'],[/assessed loss/g,'tax loss'],[/\bITR14\b|\bIT14SD\b/g,'return'],[/\s*\(s\d+[A-Za-z]*(?:\([^()]*\))*\)/g,'']];
const taxWords=str=>{ if(typeof str!=='string') return str; TAX_WORDS.forEach(([r,t])=>{ str=str.replace(r,t); }); return str; };
function taxTidy(root){ try{ const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null); let x; const L=[]; while((x=w.nextNode())) L.push(x); L.forEach(tn=>{ const v=tn.nodeValue; if(v&&/IRP6|VAT201|EMP501|assess|Normal tax|limited to|ITR14|IT14SD|\(s\d/.test(v)){ const r=taxWords(v); if(r!==v) tn.nodeValue=r; } }); }catch(e){} }
if(typeof PAGES.taxc==='function'){ const _p=PAGES.taxc; PAGES.taxc=function(main){ const r=_p.apply(this,arguments); try{ if(notZA()){ taxTidy(main); const tools=main.querySelector('.pagehead .tools'); if(tools&&!tools.querySelector('[data-rld]')) tools.insertAdjacentHTML('afterbegin','<a class="btn" data-rld="1" href="#retdesign.taxc">Design this computation</a>'); } }catch(e){} return r; }; }
if(typeof PAGES.vat==='function'){ const _p=PAGES.vat; PAGES.vat=function(main){ const r=_p.apply(this,arguments); try{ if(notZA()){ const tools=main.querySelector('.pagehead .tools')||main.querySelector('.pagehead'); if(tools&&!main.querySelector('[data-rld]')) tools.insertAdjacentHTML('afterbegin','<a class="btn" data-rld="1" href="#retdesign.vat">Design this return</a>'); } }catch(e){} return r; }; }
if(typeof bkPreview==='function'){ const _bp=bkPreview; bkPreview=function(title,inner){ const a=Array.prototype.slice.call(arguments); try{ if(notZA()&&typeof inner==='string'&&/IRP6|VAT201|EMP501|assessed loss|Normal tax|\(s\d/.test(inner)) a[1]=taxWords(inner); if(notZA()&&typeof a[1]==='string'&&/section \d|regulation \d/.test(a[1])) a[1]=csText(a[1]); }catch(e){} return _bp.apply(this,a); }; }
/* company secretarial: no country's section numbers or deadlines */
const CS_WORDS=[[/Changes must be in the register within \d+ business days\s*(?:\([^)]*\))?\.?/g,'Record changes in the register as soon as they happen, within the time your company law allows.'],[/\s*\((?:sections?|regulations?) \d+[A-Za-z0-9()]*(?:(?:,| and) (?:sections?|regulations?) \d+[A-Za-z0-9()]*)*\)/g,''],[/,? (?:sections?|regulations?) \d+[A-Za-z0-9()]*(?: and (?:sections?|regulations?) \d+[A-Za-z0-9()]*)?/g,'']];
const csText=str=>{ if(typeof str!=='string') return str; CS_WORDS.forEach(([r,t])=>{ str=str.replace(r,t); }); return str; };
if(typeof PAGES.cosec==='function'){ const _c=PAGES.cosec; PAGES.cosec=function(main){ const r=_c.apply(this,arguments); const tidy=()=>{ try{ if(!notZA()) return; const w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,null); let x; const L=[]; while((x=w.nextNode())) L.push(x); L.forEach(tn=>{ const v=tn.nodeValue; if(v&&/section \d|regulation \d|business days/.test(v)){ const n=csText(v); if(n!==v) tn.nodeValue=n; } }); }catch(e){} }; if(r&&typeof r.then==='function') r.then(tidy); tidy(); return r; }; }
/* the designer page: #retdesign.vat and #retdesign.taxc */
function rlRows(kind){ if(kind==='vat'){ let f=[]; try{ const P=(typeof bkVatPeriods==='function'?bkVatPeriods():[])[0]; const from=P?P.from:(todayISO().slice(0,8)+'01'), to=P?P.to:todayISO(); f=_vatRaw(S,bkLedgerCached(S),from,to).fields||[]; }catch(e){ console.error(e); } return f.map(x=>({k:x[0],label:x[1]})); }
  let L=[]; try{ const sv=S.books.retLayout&&S.books.retLayout.taxc; if(sv) delete S.books.retLayout.taxc; try{ L=tcLines(tcCfg(),tcData()); } finally{ if(sv) S.books.retLayout.taxc=sv; } }catch(e){ console.error(e); } return L.filter(x=>!x.own).map(x=>({k:x.id,label:x.label,sign:x.sign})); }
PAGES.retdesign=function(main,arg){ const kind=arg==='taxc'?'taxc':'vat'; const Y=(S.books.retLayout&&S.books.retLayout[kind])||{order:[],code:{},label:{},hide:{}}; let rows=rlRows(kind);
  if(kind==='vat'){ const o=(Y.order||[]).filter(k=>rows.some(r=>r.k===k)); rows=o.map(k=>rows.find(r=>r.k===k)).concat(rows.filter(r=>!o.includes(r.k))); }
  const isV=kind==='vat';
  main.innerHTML=head(ED.name,isV?'Design the tax return':'Design the tax computation',isV?'Give each box the number and wording of your own return form, switch off the boxes your authority does not ask for, and drag them into the order of the form. The figures are worked out as before.':'Word each adjustment the way your tax rules do, and switch off the ones that do not apply in your country. A line that is switched off is left out of the computation. Your own lines are added on the computation itself.',`<a class="btn" href="#${isV?'vat':'taxc'}">${isV?'Back to the return':'Back to the computation'}</a> <button class="btn" data-act="rl-reset" data-kind="${kind}">Back to the standard layout</button>`)
    +`<div class="card dd-card" style="max-width:900px"><ul class="dd-list rl-list" data-rl="${kind}">${rows.map(r=>{ const off=!!(Y.hide||{})[r.k]; return `<li ${isV?'draggable="true"':''} data-k="${esc(r.k)}" class="${off?'off':''}">${isV?'<span class="dd-grip" aria-hidden="true">⋮⋮</span>':`<span class="rl-sign">${r.sign>0?'Add':'Less'}</span>`}
      ${isV?`<input class="inp sm rl-code" data-rlf="code" data-k="${esc(r.k)}" value="${esc((Y.code||{})[r.k]||'')}" placeholder="${esc(r.k)}" aria-label="Box number for ${esc(r.label)}">`:''}
      <input class="inp sm rl-lab" data-rlf="label" data-k="${esc(r.k)}" value="${esc((Y.label||{})[r.k]||'')}" placeholder="${esc(r.label)}" aria-label="Wording for ${esc(r.label)}">
      <span class="dd-btns">${isV?`<button type="button" class="btn sm" data-act="rl-move" data-k="${esc(r.k)}" data-d="-1" aria-label="Move ${esc(r.label)} up">↑</button><button type="button" class="btn sm" data-act="rl-move" data-k="${esc(r.k)}" data-d="1" aria-label="Move ${esc(r.label)} down">↓</button>`:''}<label class="chk dd-show"><input type="checkbox" data-rlshow="${esc(r.k)}" ${off?'':'checked'}> Show</label></span></li>`; }).join('')}</ul>
      <p class="muted small" style="margin-top:12px">Empty boxes keep the standard wording shown in grey.${isV?' The name of the tax itself is set under <a href="#region">Regional settings</a>.':''}</p></div>`; };
const rlMut=(kind,fn)=>{ const Y=RL()[kind]; fn(Y); try{ if(!S.isSample) dirty(); if(typeof bkInvalidate==='function') bkInvalidate(); _M=null; }catch(e){} };
const rlKind=()=>{ const l=document.querySelector('.rl-list'); return l?l.dataset.rl:'vat'; };
ACTS['rl-reset']=a=>{ if(S.books.retLayout) delete S.books.retLayout[a.dataset.kind]; try{ if(!S.isSample) dirty(); }catch(e){} rerender(); toast('Back to the standard layout.'); };
ACTS['rl-move']=a=>{ const kind=rlKind(), k=a.dataset.k, d=+a.dataset.d; const cur0=Array.from(document.querySelectorAll('.rl-list li')).map(li=>li.dataset.k); const i=cur0.indexOf(k), j=i+d; if(i<0||j<0||j>=cur0.length) return; cur0.splice(j,0,cur0.splice(i,1)[0]); rlMut(kind,Y=>{ Y.order=cur0; }); rerender(); const b=document.querySelector(`[data-act="rl-move"][data-k="${k}"][data-d="${d}"]`); if(b) b.focus(); };
document.addEventListener('change',e=>{ const t=e.target; if(!t||!t.dataset||typeof cur==='undefined'||cur!=='retdesign') return; const kind=rlKind();
  if(t.dataset.rlshow){ rlMut(kind,Y=>{ Y.hide=Y.hide||{}; if(t.checked) delete Y.hide[t.dataset.rlshow]; else Y.hide[t.dataset.rlshow]=true; }); rerender(); }
  else if(t.dataset.rlf){ rlMut(kind,Y=>{ const m=Y[t.dataset.rlf]=Y[t.dataset.rlf]||{}; const v=String(t.value).trim(); if(v) m[t.dataset.k]=v; else delete m[t.dataset.k]; }); } });
{ let drag=null; const li=e=>e.target&&e.target.closest?e.target.closest('.rl-list li[draggable]'):null;
  document.addEventListener('dragstart',e=>{ const x=li(e); if(!x||e.target.tagName==='INPUT') return; drag=x; x.classList.add('dragging'); try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',x.dataset.k); }catch(_){} });
  document.addEventListener('dragover',e=>{ const x=li(e); if(!drag||!x) return; e.preventDefault(); const r=x.getBoundingClientRect(); const after=e.clientY>r.top+r.height/2; x.parentNode.querySelectorAll('.over-a,.over-b').forEach(n=>n.classList.remove('over-a','over-b')); x.classList.add(after?'over-a':'over-b'); });
  document.addEventListener('drop',e=>{ const x=li(e); if(!drag||!x) return; e.preventDefault(); const r=x.getBoundingClientRect(); const after=e.clientY>r.top+r.height/2; const from=drag.dataset.k, to=x.dataset.k; drag=null; if(from===to){ rerender(); return; }
    const o=Array.from(document.querySelectorAll('.rl-list li')).map(n=>n.dataset.k); o.splice(o.indexOf(from),1); let j=o.indexOf(to); if(after) j++; o.splice(j,0,from); rlMut(rlKind(),Y=>{ Y.order=o; }); rerender(); });
  document.addEventListener('dragend',()=>{ drag=null; document.querySelectorAll('.rl-list .dragging,.rl-list .over-a,.rl-list .over-b').forEach(n=>n.classList.remove('dragging','over-a','over-b')); }); }

/* ===== US GAAP as the basis of the books =====
   A buyer chooses IFRS or US GAAP at checkout; the licence carries the choice and the tool is locked to it. Under US GAAP
   the engine's figures are unchanged at this stage: what changes is how they are presented. The statement of income has no
   IFRS 18 categories, the balance sheet runs from current to noncurrent with stockholders' equity last, and the statement
   of cash flows starts from net income, keeps interest and dividends received and interest paid in operating activities,
   treats bank overdrafts as financing and ends with the supplemental disclosures. Nothing in the model is altered: the
   US rows are built beside it and swapped in where statements are drawn, so every other page keeps working.
   Still to come: measurement differences (leases, credit losses, impairment, LIFO) and the notes in US wording. */
let US_LOCK=ED.basis==='usgaap'?'usgaap':'ifrs';
try{ if(ED.demo||ED.preview||(typeof window!=='undefined'&&window.AFS_PREVIEW)){ const b=new URLSearchParams(location.search).get('basis'); if(b==='usgaap'||b==='ifrs') US_LOCK=b; } }catch(e){}
function usSetBasis(b){ b=b==='usgaap'?'usgaap':'ifrs'; if(b===US_LOCK) return false; US_LOCK=b; try{ _M=null; }catch(e){} return true; }
/* The basis of the books belongs to the company: it is chosen when the company is created and cannot be changed afterwards.
   A company made before this existed takes the basis its licence carried, and keeps it from then on. */
function coBasisOf(s){ try{ const x=s||S; const c=x&&x.company; return c&&(c.basis==='usgaap'||c.basis==='ifrs')?c.basis:null; }catch(e){ return null; } }
function syncBasis(s){ try{ const x=s||S; if(!x||!x.company||x.isSample) return; let b=coBasisOf(x); if(!b){ b=US_LOCK; x.company.basis=b; } if(b!==US_LOCK){ US_LOCK=b; try{ _M=null; }catch(e){} } }catch(e){} }
const isUS=s=>{ try{ return ET(s).framework==='usgaap'; }catch(e){ return false; } };
if(typeof ET==='function'){ const _et=ET; ET=function(s){ syncBasis(s); const E=_et(s); if(US_LOCK==='usgaap'){ E.framework='usgaap'; try{ const st=(s||S).settings||{}; if(!st.usDirReport) E.report=null; }catch(e){} } else if(E.framework==='usgaap') E.framework='ifrs'; return E; }; }
const US_NAME='accounting principles generally accepted in the United States of America (US GAAP)';
if(typeof fwOptions==='function'){ const _fo=fwOptions; fwOptions=function(E,cur){ return US_LOCK==='usgaap'?'<option value="usgaap" selected>US GAAP (United States generally accepted accounting principles)</option>':_fo(E,cur==='usgaap'?'ifrs':cur); }; }
{ const _rt=route; route=function(){ syncBasis(); return _rt.apply(this,arguments); }; const _rs=renderShell; renderShell=function(){ syncBasis(); return _rs.apply(this,arguments); }; }
if(typeof fwShort==='function'){ const _fs=fwShort; fwShort=function(E){ return E&&E.framework==='usgaap'?'US GAAP':_fs(E); }; }
if(typeof entFramework==='function'){ const _ef=entFramework; entFramework=function(E){ return E&&E.framework==='usgaap'?US_NAME:_ef(E); }; }
if(typeof entFwFull==='function'){ const _eff=entFwFull; entFwFull=function(E){ E=E||ET(); return E.framework==='usgaap'?US_NAME:_eff(E); }; }
/* the policies note: the IFRS 18 paragraphs give way to a US presentation paragraph */
const usPresPolicy=()=>{ const st=(typeof S!=='undefined'&&S&&S.settings)||{}; return 'Expenses in the statement of income are presented by '+(st.method==='function'?'function':'their nature')+'. '+(st.ociStyle==='combined'?'Net income and other comprehensive income are presented in one continuous statement. ':'Other comprehensive income is presented in a separate statement that follows the statement of income. ')
  +'The statement of cash flows is prepared using the indirect method, starting from net income. Interest paid and interest and dividends received are classified as operating activities. Bank overdrafts are not part of cash and cash equivalents; changes in them are shown as financing activities. Cash paid for interest and for income taxes is disclosed at the foot of the statement.'; };
if(typeof policiesHTML==='function'){ const _ph=policiesHTML; policiesHTML=function(){ const r=_ph.apply(this,arguments); if(!isUS()) return r;
  const re=/<h4>New standard applied: IFRS 18<\/h4>[\s\S]*?<h4>Classification of income and expenses<\/h4>\s*(<p>[\s\S]*?<\/p>)?/, p='<h4>Presentation</h4><p>'+esc(usPresPolicy())+'</p>';
  if(typeof r==='string') return r.replace(re,p);
  if(Array.isArray(r)){ const a=r.findIndex(x=>/New standard applied: IFRS 18/.test(String(x))), b=r.findIndex(x=>/Classification of income and expenses/.test(String(x))); if(a>=0&&b>=a){ const out=r.slice(); out.splice(a,b-a+2,p); return out; } }
  return r; }; }
if(typeof policyKeys==='function'){ const _pk=policyKeys; policyKeys=function(){ const k=_pk.apply(this,arguments); return isUS()?k.filter(x=>x!=='pol_ifrs18'&&x!=='pol_categories'):k; }; }
/* notes that exist only because of IFRS 18 are dropped, the rest renumbered and put in US terms */
if(typeof MODEL_POST!=='undefined'&&Array.isArray(MODEL_POST)) MODEL_POST.push(m=>{ if(!isUS()||!m||!Array.isArray(m.notes)) return;
  m.notes=m.notes.filter(n=>!['mpm','ifrs18'].includes(n.key));
  m.notes.forEach(n=>{ n.title=US_NOTE[n.title]||usText(n.title); (n.blocks||[]).forEach(b=>{ if(b.p) b.p=usText(b.p); if(b.table){ if(Array.isArray(b.table.head)) b.table.head=b.table.head.map(usText); (b.table.rows||[]).forEach(r=>{ if(r&&r.label) r.label=usText(r.label); }); } }); });
  let k=0; const no={}; m.notes.forEach(n=>{ if(n.no){ n.no=++k; no[n.key]=k; } }); m.noteNo=no; if(m.tokens){ Object.keys(m.tokens).filter(x=>/^note_/.test(x)).forEach(x=>delete m.tokens[x]); Object.keys(no).forEach(x=>m.tokens['note_'+x]=no[x]); } });

/* wording: applied to text only, never inside a tag, so ids and links keep working */
const US_TX=[
 [/Statement of profit or loss and other comprehensive income/g,'Statement of comprehensive income'],[/statement of profit or loss and other comprehensive income/g,'statement of comprehensive income'],
 [/Statement presenting comprehensive income/g,'Statement of comprehensive income'],[/Profit or loss and OCI/g,'Comprehensive income'],
 [/Statement of profit or loss/g,'Statement of income'],[/statement of profit or loss/g,'statement of income'],
 [/Statement of financial position/g,'Balance sheet'],[/statement of financial position/g,'balance sheet'],
 [/Statement of changes in equity/g,"Statement of stockholders' equity"],[/statement of changes in equity/g,"statement of stockholders' equity"],
 [/Profit \/ \(loss\) for the year/g,'Net income (loss)'],[/profit \/ \(loss\) for the year/g,'net income (loss)'],
 [/Profit for the year/g,'Net income'],[/profit for the year/g,'net income'],[/loss for the year/g,'net loss'],
 [/Profit before tax/g,'Income before income taxes'],[/profit before tax/g,'income before income taxes'],
 [/Operating profit/g,'Operating income'],[/operating profit/g,'operating income'],
 [/in profit or loss/g,'in net income'],[/profit or loss/g,'net income'],[/Profit or loss/g,'Income'],
 [/ as issued by the International Accounting Standards Board( \(IASB\))?/g,''], [/IFRS Accounting Standards/g,'US GAAP'],[/material accounting policy information/g,'significant accounting policies'],[/[Ee]vents after the reporting period/g,m=>m[0]==='E'?'Subsequent events':'subsequent events'],[/at the reporting date/g,'at the balance sheet date'],[/reporting date/g,'balance sheet date'],
 [/Non-controlling/g,'Noncontrolling'],[/non-controlling/g,'noncontrolling'],[/Non-current/g,'Noncurrent'],[/non-current/g,'noncurrent'],
 [/Inventories/g,'Inventory'],[/inventories/g,'inventory'],
 [/Trade and other receivables/g,'Accounts and other receivables'],[/trade and other receivables/g,'accounts and other receivables'],
 [/Trade and other payables/g,'Accounts payable and accrued liabilities'],[/trade and other payables/g,'accounts payable and accrued liabilities'],
 [/Trade receivables/g,'Accounts receivable'],[/trade receivables/g,'accounts receivable'],[/Trade payables/g,'Accounts payable'],[/trade payables/g,'accounts payable'],
 [/Share capital/g,'Common stock'],[/share capital/g,'common stock'],[/Share premium/g,'Additional paid-in capital'],[/share premium/g,'additional paid-in capital'],
 [/Shareholder/g,'Stockholder'],[/shareholder/g,'stockholder'],
 [/Finance costs/g,'Interest expense'],[/finance costs/g,'interest expense'],[/Cost of sales/g,'Cost of goods sold'],[/cost of sales/g,'cost of goods sold'],
 [/Revaluation reserve/g,'Accumulated other comprehensive income'],
 [/([Rr])ecognis/g,'$1ecogniz'],[/([Aa])mortis/g,'$1mortiz'],[/([Cc])apitalis/g,'$1apitaliz'],[/([Rr])ealis/g,'$1ealiz'],[/([Uu])tilis/g,'$1tiliz'],[/([Oo])rganis/g,'$1rganiz'],[/([Aa])uthoris/g,'$1uthoriz'],[/([Ss])ummaris/g,'$1ummariz'],
 [/([Jj])udgement/g,'$1udgment'],[/([Ll])abour/g,'$1abor'],[/([Ff])avour/g,'$1avor'],[/([Cc])heque/g,'$1heck'],[/([Pp])rogramme/g,'$1rogram'],[/([Cc])entre/g,'$1enter'],
 [/property, plant & equipment/g,'property, plant and equipment'],[/Property, plant & equipment/g,'Property, plant and equipment']];
const usText=t=>{ if(typeof t!=='string'||!t) return t; for(const [a,b] of US_TX) t=t.replace(a,b); return t; };
const usHtml=h=>typeof h==='string'?h.split(/(<[^>]*>)/).map((x,i)=>i%2?x:usText(x.replace(/&#39;/g,"'"))).join(''):h;

const US_PL={'Cost of sales':'Cost of goods sold','Selling and distribution expenses':'Selling expenses','Administrative expenses':'General and administrative expenses','Impairment losses on trade receivables':'Provision for credit losses','Operating profit':'Operating income','Investment income':'Interest and other investment income','Finance costs':'Interest expense','Profit before tax':'Income before income taxes','Income tax expense':'Provision for income taxes','Profit from continuing operations':'Income from continuing operations','Profit / (loss) from discontinued operations':'Income (loss) from discontinued operations, net of tax','Profit / (loss) for the year':'Net income (loss)','Profit / (loss) attributable to:':'Net income (loss) attributable to:','Owners of the parent':'Stockholders of the parent','Non-controlling interests':'Noncontrolling interests'};
const US_BS={'Property, plant & equipment':'Property, plant and equipment, net','Investment property':'Real estate held for investment','Intangible assets other than goodwill':'Intangible assets, net','Investments in associates and joint ventures':'Equity method investments','Deferred tax asset':'Deferred tax assets','Inventories':'Inventory','Trade and other receivables':'Accounts and other receivables, net','Current tax receivable':'Income taxes receivable','Non-current assets held for sale':'Assets held for sale','Share capital':'Common stock and additional paid-in capital','Revaluation reserve':'Accumulated other comprehensive income','Equity attributable to owners of the parent':"Total stockholders' equity attributable to the parent",'Non-controlling interests':'Noncontrolling interests','Deferred tax liability':'Deferred tax liabilities','Trade and other payables':'Accounts payable and accrued liabilities','Provisions':'Accrued and other liabilities','Interest payable':'Accrued interest','Current tax payable':'Income taxes payable'};
const US_CF={'Purchase of property, plant & equipment':'Purchases of property, plant and equipment','Proceeds from disposal of property, plant & equipment':'Proceeds from sale of property, plant and equipment','Purchase of intangible assets':'Purchases of intangible assets','Proceeds from disposal of intangible assets':'Proceeds from sale of intangible assets','(Purchase) / disposal of investments':'(Purchases) sales of investments, net','(Loans advanced) / repayments received':'(Loans advanced) repayments received, net','Acquisition of subsidiaries, net of cash acquired':'Acquisition of businesses, net of cash acquired','Proceeds from issue of shares':'Proceeds from issuance of common stock','Repayment of borrowings':'Repayments of borrowings','Payment of principal portion of lease liabilities':'Principal payments on lease liabilities','Dividends paid to non-controlling interests':'Distributions to noncontrolling interests'};
const US_NOTE={'Deferred tax':'Deferred income taxes','Income tax expense':'Income taxes','Provisions':'Accrued and other liabilities','Borrowings':'Debt','Events after the reporting period':'Subsequent events','Contingent liabilities':'Commitments and contingencies','Investment income':'Interest and other investment income','Basis of preparation and material accounting policy information':'Basis of presentation and summary of significant accounting policies','Share capital':'Common stock','Reserves':'Accumulated other comprehensive income'};
const US_TOC={'Profit or loss':'Income statement','Profit or loss and OCI':'Comprehensive income','Financial position':'Balance sheet','Changes in equity':"Stockholders' equity"};
const usR=(r,map)=>Object.assign({},r,{label:(map&&map[r.label])||usText(r.label),req:false});

function usPl(m){ const out=[]; let other=false;
  m.pl.forEach(r=>{ if(r.t==='cat') return; if(r.t==='total'&&/^Profit before financing and income taxes/.test(r.label||'')) return;
    if(!other&&/^(Investment income|Net investment expense)/.test(r.label||'')){ out.push({t:'head',label:'Other income (expense)'}); other=true; }
    out.push(usR(r,US_PL)); });
  return out; }
function usSofp(m,E){ const R=m.sofp, seg=[]; let cur=null; R.forEach(r=>{ if(r.t==='head'){ cur={head:r,rows:[]}; seg.push(cur); } else if(cur) cur.rows.push(r); });
  if(seg.length!==7) return R.map(r=>usR(r,US_BS));
  const co=!E||E.group==='company', EQ=co?"stockholders' equity":'equity', EQC=co?"Stockholders' equity":'Equity';
  const cut=s=>{ const i=s.rows.findIndex(r=>r.t==='sub'); return {lines:s.rows.slice(0,i<0?s.rows.length:i).map(r=>usR(r,US_BS)),sub:i<0?null:s.rows[i],rest:i<0?[]:s.rows.slice(i+1)}; };
  const nca=cut(seg[1]), ca=cut(seg[2]), ncl=cut(seg[5]), cl=cut(seg[6]);
  const eqRows=seg[4].rows.map((r,i,a)=>i===a.length-1&&r.t==='sub'?Object.assign({},r,{label:'Total '+EQ}):usR(r,US_BS));
  const S_=(s,label)=>s?[Object.assign({},s,{label})]:[];
  const grandA=ca.rest.find(r=>r.t==='grand'), totL=cl.rest.find(r=>r.t==='sub'), grandL=cl.rest.find(r=>r.t==='grand');
  const fixBorrow=(rows,label)=>rows.map(r=>r.label==='Borrowings'?Object.assign({},r,{label}):r);
  return [{t:'head',label:'ASSETS'},{t:'head',label:'Current assets'}].concat(ca.lines,S_(ca.sub,'Total current assets'),[{t:'head',label:'Noncurrent assets'}],nca.lines,S_(nca.sub,'Total noncurrent assets'),
    grandA?[Object.assign({},grandA,{label:'Total assets'})]:[],[{t:'sp'},{t:'head',label:'LIABILITIES AND '+EQ.toUpperCase()},{t:'head',label:'Current liabilities'}],
    fixBorrow(cl.lines,'Short-term borrowings and current portion of long-term debt'),S_(cl.sub,'Total current liabilities'),[{t:'head',label:'Noncurrent liabilities'}],fixBorrow(ncl.lines,'Long-term debt, less current portion'),S_(ncl.sub,'Total noncurrent liabilities'),
    totL?[Object.assign({},totL,{label:'Total liabilities'})]:[],[{t:'head',label:EQC}],eqRows,grandL?[Object.assign({},grandL,{label:'Total liabilities and '+EQ})]:[]); }
function usCfs(m){ const V=m.cfV, C=m.cfs, z=[0,0]; if(!V||!C) return C;
  const g=k=>V[k]||z, plv=re=>{ const r=m.pl.find(x=>re.test(x.label||'')&&x.t==='line'); return r&&r.v?r.v:z; };
  const ok=y=>y===0||!!m.pyCfOk, Y2=f=>[0,1].map(y=>ok(y)?f(y):0);
  const grand=m.pl.find(r=>r.t==='grand'), ni=Y2(y=>grand&&grand.v?+grand.v[y]||0:0), tax=plv(/^Income tax expense$/), fin=plv(/^Finance costs$/);
  const bs=l=>{ const r=m.sofp.find(x=>x.label===l&&x.t==='line'); return r&&r.v?r.v:[0,0,0]; }, n0=x=>+x||0;
  const dtl=bs('Deferred tax liability'), dta=bs('Deferred tax asset'), ctl=bs('Current tax payable'), cta=bs('Current tax receivable'), od=bs('Bank overdraft');
  const taxAll=Y2(y=>g('taxPaid')[y]-n0(tax[y]));                                   // tax paid less the charge: the movement in deferred and current tax balances together
  const cur=Y2(y=>(n0(ctl[y])-n0(cta[y]))-(n0(ctl[y+1])-n0(cta[y+1]))), def=Y2(y=>taxAll[y]-cur[y]);
  const split=[0,1].every(y=>!ok(y)||Math.abs(def[y]-((n0(dtl[y])-n0(dta[y]))-(n0(dtl[y+1])-n0(dta[y+1]))))<=Math.max(2,Math.abs(taxAll[y])*0.5)||Math.abs(def[y])<=2);
  const intAcc=Y2(y=>g('intPaid')[y]-n0(fin[y]));
  const odCh=Y2(y=>n0(od[y])-n0(od[y+1]));
  const netOp=Y2(y=>g('netOp')[y]+g('invInc')[y]+g('intPaid')[y]), netInv=Y2(y=>g('netInv')[y]-g('invInc')[y]), netFin=Y2(y=>g('netFin')[y]-g('intPaid')[y]+odCh[y]);
  const net=Y2(y=>netOp[y]+netInv[y]+netFin[y]), open=Y2(y=>g('open')[y]+n0(od[y+1])), close=Y2(y=>g('close')[y]+n0(od[y]));
  const L=(label,v,o)=>Object.assign({t:'line',label,v},o||{}), K=(label,k,o)=>L(label,g(k),o), nz=v=>v[0]||v[1];
  const out=[{t:'head',label:'Cash flows from operating activities'},L('Net income (loss)',ni,{req:true}),{t:'head',label:'Adjustments to reconcile net income (loss) to net cash from operating activities:',ind:1},
    K('Depreciation','dep',{ind:1}),K('Amortization of intangible assets','amort',{ind:1}),K('Impairment losses','imp',{ind:1}),K('(Gain) loss on disposal of property, plant and equipment','gain',{ind:1})];
  if(split) out.push(L('Deferred income taxes',def,{ind:1}));
  if(nz(g('ppa'))) out.push(K('Prior period adjustments','ppa',{ind:1}));
  if(nz(g('sbp'))) out.push(K('Stock-based compensation','sbp',{ind:1}));
  if(nz(g('ncOp'))) out.push(K('Other non-cash items','ncOp',{ind:1}));
  if(nz(g('fxCash'))) out.push(K('Foreign exchange (gains) losses on cash','fxCash',{ind:1}));
  out.push({t:'head',label:'Changes in operating assets and liabilities:',ind:1},K('Inventory','dInv',{ind:1}),K('Accounts and other receivables','dRec',{ind:1}),K('Accounts payable and accrued liabilities','dPay',{ind:1}),K('Accrued and other liabilities','prov',{ind:1}),
    L(split?'Income taxes payable':'Income taxes payable and deferred income taxes',split?cur:taxAll,{ind:1}),L('Accrued interest',intAcc,{ind:1}),
    {t:'total',label:'Net cash provided by (used in) operating activities',v:netOp});
  const iH=C.findIndex(r=>r.label==='Cash flows from investing activities'), fH=C.findIndex(r=>r.label==='Cash flows from financing activities'), own=new Set(Object.values(V));
  if(iH<0||fH<0) return C.map(r=>usR(r,US_CF));
  const iT=C.findIndex((r,k)=>k>iH&&r.t==='total'), fT=C.findIndex((r,k)=>k>fH&&r.t==='total');
  out.push({t:'head',label:'Cash flows from investing activities'}); C.slice(iH+1,iT).forEach(r=>{ if(own.has(r.v)&&r.v!==V.invInc) out.push(usR(r,US_CF)); });   // interest and dividends received are operating
  out.push({t:'total',label:'Net cash provided by (used in) investing activities',v:netInv},{t:'head',label:'Cash flows from financing activities'});
  C.slice(fH+1,fT).forEach(r=>{ if(r.v!==V.intPaid) out.push(usR(r,US_CF)); });                                                                                   // interest paid is operating
  if(nz(odCh)) out.push(L('Net change in bank overdrafts',odCh));
  out.push({t:'total',label:'Net cash provided by (used in) financing activities',v:netFin},{t:'sub',label:'Net increase (decrease) in cash and cash equivalents',v:net},L('Cash and cash equivalents at beginning of year',open));
  if(nz(g('fxEff'))) out.push(K('Effect of exchange rate changes on cash and cash equivalents','fxEff'));
  out.push({t:'grand',label:'Cash and cash equivalents at end of year',v:close,note:'cash'},{t:'sp'},{t:'head',label:'Supplemental disclosure of cash flow information'},
    L('Cash paid for interest',Y2(y=>-g('intPaid')[y]),{req:true}),L('Cash paid for income taxes',Y2(y=>-g('taxPaid')[y]),{req:true}));
  return out; }
function usViews(m){ if(m._us) return m._us; let E=null; try{ E=ET(); }catch(e){}
  const U={}; try{ U.pl=usPl(m); }catch(e){ U.pl=m.pl; } try{ U.sofp=usSofp(m,E); }catch(e){ U.sofp=m.sofp; } try{ U.cfs=usCfs(m); }catch(e){ U.cfs=m.cfs; }
  try{ U.oci=(m.ociRows||[]).map(r=>usR(r,US_PL)); }catch(e){ U.oci=m.ociRows; }
  try{ Object.defineProperty(m,'_us',{value:U,enumerable:false}); }catch(e){} return U; }
function usRows(rows){ if(!Array.isArray(rows)||!rows.length) return rows; let m; try{ m=model(); }catch(e){ return rows; } if(!m||!m.pl) return rows; const U=usViews(m);
  if(rows===m.pl) return U.pl; if(rows===m.sofp) return U.sofp; if(rows===m.cfs) return U.cfs; if(rows===m.ociRows) return U.oci;
  if(rows[0]===m.pl[0]&&rows.length>m.pl.length) return U.pl.concat([{t:'sp'}],U.oci.slice(1));   // one statement of comprehensive income
  return rows; }
if(typeof fsTable==='function'){ const _ft=fsTable; fsTable=function(rows,cols,o){ return isUS()?_ft(usRows(rows),cols,o):_ft(rows,cols,o); }; }
if(typeof statementAOA==='function'){ const _sa=statementAOA; statementAOA=function(title,rows,cols,notes){ if(!isUS()) return _sa(title,rows,cols,notes);
  const a=_sa(title,usRows(rows),cols,notes); a.forEach(r=>{ if(typeof r[0]==='string') r[0]=usText(r[0]); if(r._k==='hdr') for(let i=1;i<r.length;i++) r[i]=usText(r[i]); }); return a; }; }
if(typeof afsSections==='function'){ const _as=afsSections; afsSections=function(){ const r=_as.apply(this,arguments); if(!isUS()) return r; const arr=Array.isArray(r)?r:(r&&Array.isArray(r.out)?r.out:null); if(!arr) return r;
  const tx=o=>Object.assign({},o,{toc:US_TOC[o.toc]||usText(o.toc),html:usHtml(String(o.html||'').replace(/Prepared in accordance with IFRS Accounting Standards, including IFRS 18 <i>[^<]*<\/i>\./,'Prepared in accordance with '+US_NAME+'.').replace(/<div class="legend-req">\u25C6[^<]*<\/div>/g,''))});
  if(Array.isArray(r)) return arr.map(tx); r.out=arr.map(tx); return r; }; }
if(typeof entSubst==='function'){ const _es=entSubst; entSubst=function(t,E){ const x=_es(t,E); return E&&E.framework==='usgaap'&&typeof x==='string'?usText(x.replace(/in accordance with IFRS Accounting Standards/g,'in accordance with '+US_NAME)):x; }; }
if(typeof computeAnnual==='function'){ const _ca=computeAnnual; computeAnnual=function(s){ const m=_ca.apply(this,arguments);
  try{ if(isUS(s)&&m&&Array.isArray(m.issues)){ const rv=m.sofp.find(r=>r.label==='Revaluation reserve'); if(rv&&rv.v&&(Math.round(rv.v[0])||Math.round(rv.v[1]))) m.issues.push({lvl:'warn',msg:'There is a revaluation reserve. US GAAP does not allow property, plant and equipment or intangible assets to be revalued upward: reverse the revaluation, or confirm the balance is accumulated other comprehensive income.',go:'tb'});
      m.issues.push({lvl:'warn',msg:'US GAAP: the statements, leases and impairment tests follow US GAAP. The accounting policy notes and the note disclosures still carry IFRS wording and must be rewritten or reviewed before these statements are issued.'}); } }catch(e){}
  return m; }; }

/* ===== US GAAP, stage 2: measurement =====
   Leases (ASC 842): each lease is classified as operating or finance. A finance lease is accounted for as the engine
   already does (interest and amortization). An operating lease keeps the same liability, but its cost is one straight-line
   amount each month, all in operating expenses: the liability accretion plus whatever reduction of the right-of-use asset
   makes up the straight-line total. Its payments are operating cash flows.
   Impairment (ASC 360): step 1 compares the carrying amount with the undiscounted cash flows; only if that fails is a loss
   measured, as carrying amount less fair value. Revaluations are not posted. Journals and helper screens cite the
   Codification, and conditions US GAAP treats differently are raised as issues.
   Write-downs of stock or assets are not prevented from being reduced later: the screens say so. */
const usOn=()=>US_LOCK==='usgaap';
const US_REF=[[/\s*\((?:IFRS|IAS) \d+\.\d+[^)]*\)/g,''],[/IFRS helpers/g,'US GAAP helpers'],[/IFRS 16/g,'ASC 842'],[/IFRS 15/g,'ASC 606'],[/IFRS 18/g,'ASC 220'],[/IFRS 13/g,'ASC 820'],[/IFRS 10/g,'ASC 810'],[/IFRS 9/g,'ASC 326'],[/IFRS 5(?!\d)/g,'ASC 360 and ASC 205-20'],[/IFRS 3(?!\d)/g,'ASC 805'],[/IFRS 2(?!\d)/g,'ASC 718'],
 [/IAS 41/g,'ASC 905'],[/IAS 40/g,'ASC 360'],[/IAS 38/g,'ASC 350'],[/IAS 37/g,'ASC 450'],[/IAS 36/g,'ASC 360'],[/IAS 33/g,'ASC 260'],[/IAS 28/g,'ASC 323'],[/IAS 24/g,'ASC 850'],[/IAS 23/g,'ASC 835-20'],[/IAS 21/g,'ASC 830'],[/IAS 20/g,'ASC 832'],[/IAS 19/g,'ASC 715'],[/IAS 16/g,'ASC 360'],[/IAS 12/g,'ASC 740'],[/IAS 10/g,'ASC 855'],[/IAS 8(?!\d)/g,'ASC 250'],[/IAS 7(?!\d)/g,'ASC 230'],[/IAS 2(?!\d)/g,'ASC 330'],[/IAS 1(?!\d)/g,'ASC 205'],
 [/Expected credit losses/g,'Credit losses'],[/expected credit losses/g,'credit losses'],[/Fair value less costs of disposal/g,'Fair value'],[/fair value less costs of disposal/g,'fair value'],[/Value in use/g,'Undiscounted cash flows'],[/value in use/g,'undiscounted cash flows'],[/Recoverable amount/g,'Recoverability'],
 [/Net realisable value/g,'Net realizable value'],[/net realisable value/g,'net realizable value'],[/([Dd])epreciation - right-of-use assets/g,'Amortization of finance lease right-of-use assets'],[/Interest on lease liabilities/g,'Interest on finance lease liabilities']];
US_REF.push([/^IFRS$/,'US GAAP']); US_REF.forEach(x=>US_TX.push(x));

/* ---- leases ---- */
const usLeaseOp=l=>!!l&&l.usClass!=='finance';
if(typeof IFRS_ACCOUNTS!=='undefined'&&typeof IFRS_CLASSES!=='undefined'){ IFRS_CLASSES.push(['I-0503U','Operating lease cost','opex',{nature:'dep'}],['I-0504U','Operating lease cost','opex',{}]);
  IFRS_ACCOUNTS.usOpAmort=['IS-0521','Operating lease cost - reduction of right-of-use asset','I-0503U']; IFRS_ACCOUNTS.usOpAccr=['IS-0522','Operating lease cost - accretion of lease liability','I-0504U']; }
if(typeof leaseSchedule==='function'){ const _ls=leaseSchedule; leaseSchedule=function(l){ const s=_ls(l); if(!usOn()||!usLeaseOp(l)||!s||!Array.isArray(s.rows)||!s.rows.length) return s;
  const cuts=(l.mods||[]).filter(m=>m&&m.date&&m.date>l.start).map(m=>ymOf(m.date)).sort(); const segOf=ym=>cuts.filter(c=>c<=ym).length; const G={};   // the cost is straight-lined afresh from each modification
  s.rows.forEach((r,i)=>{ const k=segOf(r.ym); const g=G[k]||(G[k]={n:0,int:0,dep:0,last:i,d:0}); g.n++; g.int+=r.interest; g.dep+=r.dep; g.last=i; });
  const rows=s.rows.map((r,i)=>{ const g=G[segOf(r.ym)], sl=(g.int+g.dep)/g.n; const x=i===g.last?r2(g.dep-g.d):r2(sl-r.interest); g.d=r2(g.d+x); return Object.assign({},r,{dep:x}); });
  const g0=G[segOf(s.rows[0].ym)]; return Object.assign({},s,{rows,usOp:true,usCost:r2((g0.int+g0.dep)/g0.n)}); }; }
if(typeof leaseAccounts==='function'){ const _la=leaseAccounts; leaseAccounts=function(S0,l){ const a=_la(S0,l); if(!usOn()||!usLeaseOp(l)) return a; return Object.assign({},a,{dep:bkIfrsAcc(S0,'usOpAmort'),int:bkIfrsAcc(S0,'usOpAccr')}); }; }
if(typeof ixF==='function'){ const _ix=ixF; ixF=function(path,label,o){ const h=_ix(path,label,o); try{ if(usOn()&&path==='rate'&&typeof IX!=='undefined'&&IX&&IX.page==='leases'){ if(IX.rec&&!IX.rec.usClass) IX.rec.usClass='operating';
    return h+_ix('usClass','US GAAP classification',{sel:[['operating','Operating lease: one straight-line cost'],['finance','Finance lease: interest and amortization']],hint:'A finance lease is one that transfers ownership, has a purchase option you are reasonably certain to use, runs for the major part of the life of the asset, has payments worth substantially all of its fair value, or is for an asset so specialised that only you can use it. Every other lease is an operating lease.'}); } }catch(e){} return h; }; }
/* what operating leases did in each year shown: for the statement of cash flows */
function usLeaseYears(m){ const out={amort:[0,0],princ:[0,0],any:false,allOp:true}; try{ const B=S.books; const I=B&&B.enabled&&B.ifrs; const Ls=(I&&I.leases)||[];
  if(!Ls.length){ const v=S.settings?S.settings.usLeaseOp:undefined; const all=v===undefined||v===null||(!!v&&v!=='0'); out.unknown=true; out.allOp=all; return out; }
  const iso=e=>`${e.y}-${String(e.m).padStart(2,'0')}`; const ends=[0,1,2].map(y=>m.P.ends[y]?iso(m.P.ends[y]):'');
  Ls.forEach(l=>{ if(!l.start||!bkNum(l.payment)||!bkNum(l.term)) return; out.any=true; if(!usLeaseOp(l)){ out.allOp=false; return; } const s=leaseSchedule(l);
    s.rows.forEach(r=>{ [0,1].forEach(y=>{ if(r.ym<=ends[y]&&r.ym>ends[y+1]){ out.amort[y]+=r.dep; out.princ[y]+=(r.payStart+r.payEnd-r.interest); } }); }); });
  out.amort=out.amort.map(r2); out.princ=out.princ.map(r2); }catch(e){} return out; }
{ const _uc=usCfs; usCfs=function(m){ const rows=_uc(m); try{ const Y=usLeaseYears(m), V=m.cfV; if(!V||!Array.isArray(rows)) return rows; const ok=y=>y===0||!!m.pyCfOk;
    const lo=V.leaseOut||[0,0]; const mv=[0,1].map(y=>{ if(!ok(y)) return 0; const paid=Math.max(0,-(+lo[y]||0)); return Y.allOp?-paid:Y.unknown?0:-Math.min(paid,Math.max(0,Y.princ[y])); });   // every lease operating: all of it; a mix: what the operating schedules say   // operating lease principal: out of financing, into operating
    if(!mv[0]&&!mv[1]) return rows; const add=(lab,d)=>{ const r=rows.find(x=>x.label===lab); if(r) r.v=[0,1].map(y=>(+r.v[y]||0)+d[y]); return r; };
    const fi=rows.findIndex(r=>r.v===lo); if(fi>=0){ const left=[0,1].map(y=>lo[y]-mv[y]); if(left[0]||left[1]) rows[fi]=Object.assign({},rows[fi],{label:'Principal payments on finance lease liabilities',v:left}); else rows.splice(fi,1); }
    const wi=rows.findIndex(r=>r.label==='Accrued interest'); rows.splice(wi<0?rows.length:wi+1,0,{t:'line',label:'Operating lease liabilities',v:mv,ind:1});
    if(!Y.unknown&&(Y.amort[0]||Y.amort[1])){ const di=rows.findIndex(r=>r.label==='Depreciation'); if(di>=0){ const am=[0,1].map(y=>ok(y)?Y.amort[y]:0); rows[di]=Object.assign({},rows[di],{v:[0,1].map(y=>(+rows[di].v[y]||0)-am[y])}); rows.splice(di+1,0,{t:'line',label:'Noncash operating lease cost',v:am,ind:1}); } }
    add('Net cash provided by (used in) operating activities',mv); add('Net cash provided by (used in) financing activities',mv.map(x=>-x)); }catch(e){} return rows; }; }
{ const _us=usSofp; usSofp=function(m,E){ const rows=_us(m,E); try{ const Y=usLeaseYears(m); if(Y.allOp&&(Y.any||Y.unknown)) return rows.map(r=>r.label==='Right-of-use assets'?Object.assign({},r,{label:'Operating lease right-of-use assets'}):r.label==='Lease liabilities'?Object.assign({},r,{label:'Operating lease liabilities'}):r); }catch(e){} return rows; }; }
{ const _up=usPl; usPl=function(m){ const rows=_up(m), out=[]; rows.forEach(r=>{ const p=out[out.length-1]; if(p&&r.t==='line'&&p.t==='line'&&p.label===r.label&&r.label==='Operating lease cost') out[out.length-1]=Object.assign({},p,{v:p.v.map((x,i)=>(+x||0)+(+r.v[i]||0))}); else out.push(r); }); return out; }; }

/* ---- impairment: recoverability first, then fair value ---- */
if(typeof impCalc==='function'){ const _ic=impCalc; impCalc=function(t){ const c=_ic(t); if(!usOn()||!c) return c; const und=r2((t.cf||[]).map(num).reduce((a,b)=>a+b,0)), fv=num(t.fvlcd), pass=c.carrying<=und;
  let loss=(!c.rows.length||pass)?0:r2(Math.max(0,c.carrying-fv)), left=loss; const rows=c.rows.map(x=>Object.assign({},x,{alloc:0}));
  rows.filter(x=>x.gw).forEach(x=>{ x.alloc=r2(Math.min(left,x.carrying)); left=r2(left-x.alloc); }); const others=rows.filter(x=>!x.gw), base=others.reduce((s,x)=>s+x.carrying,0);
  others.forEach((x,i)=>{ x.alloc=i===others.length-1?left:r2(base?left*x.carrying/base:0); if(i<others.length-1) left=r2(left-x.alloc); });
  return Object.assign({},c,{viu:und,fv,rec:pass?und:fv,loss,rows,usPass:pass}); }; }

/* ---- helpers that post: no revaluations, Codification references ---- */
if(typeof IFRS_HELPERS!=='undefined'&&Array.isArray(IFRS_HELPERS)) IFRS_HELPERS.forEach(h=>{ const f=h[3]; if(typeof f!=='function') return; const isReval=typeof revalPlan==='function'&&f===revalPlan;
  h[3]=function(S0,upTo){ let p=f.apply(this,arguments); if(!usOn()||!Array.isArray(p)) return p; if(isReval) return [];
    p.forEach(j=>{ if(j&&typeof j.ref==='string') j.ref=usText(j.ref); (j&&j.lines||[]).forEach(l=>{ if(typeof l.desc==='string') l.desc=usText(l.desc); }); }); return p; }; });
if(typeof revalPlan==='function'){ const _rp=revalPlan; revalPlan=function(){ return usOn()?[]:_rp.apply(this,arguments); }; }
if(typeof computeAnnual==='function'){ const _c2=computeAnnual; computeAnnual=function(s){ const m=_c2.apply(this,arguments);
  try{ if(isUS(s)&&m&&Array.isArray(m.issues)){ const nz=l=>{ const r=m.sofp.find(x=>x.label===l&&x.t==='line'); return !!(r&&r.v&&(Math.round(r.v[0])||Math.round(r.v[1]))); }; const I=(S&&S.books&&S.books.ifrs)||{};
      const W=(msg,go)=>m.issues.push({lvl:'warn',msg,go});
      if((I.assets||[]).some(a=>(a.revals||[]).length)) W('Fixed assets with revaluations are in the register. Revaluations are not posted under US GAAP: remove them so the assets are carried at cost less depreciation and impairment.','assets');
      if(nz('Investment property')) W('Investment property: US GAAP has no fair value model for it. Carry it at cost less depreciation and impairment.','tb');
      if(nz('Biological assets')) W('Biological assets: US GAAP generally carries growing crops and livestock at cost, not at fair value. Check the measurement basis.','tb');
      if((I.assets||[]).some(a=>/develop/i.test(a.name||''))||(S.accounts||[]).some(a=>/development cost/i.test(a.desc||'')&&/^B/.test(a.cls||''))) W('Development costs appear to be capitalised. Under US GAAP research and development is expensed as incurred, except for qualifying software costs.','assets');
      if(nz('Goodwill')) m.issues.push({lvl:'info',msg:'Goodwill is not amortized. A private company may elect to amortize it on a straight line over ten years or less, and then tests it only when a triggering event occurs: to use the election, give the goodwill asset a useful life.'});
      const Y=usLeaseYears(m); if(Y.unknown&&nz('Lease liabilities')) m.issues.push({lvl:'info',msg:'Leases are presented as '+(Y.allOp?'operating':'finance')+' leases because there is no lease register in this file. Change this under Company settings, beside the basis of preparation.',go:'setup'}); } }catch(e){}
  return m; }; }

/* ---- the working screens: US terms, and a note where US GAAP works differently ---- */
const US_NOTES=[[/^#imptest\./,'US GAAP impairment test (ASC 360). Step 1: the carrying amount is compared with the sum of the undiscounted cash flows entered below; the growth and discount rate fields are not used. Step 2, only if step 1 fails: the loss is the carrying amount less fair value. An impairment loss is never reversed.'],
 [/^#leases/,'US GAAP (ASC 842): choose Operating or Finance for each lease. An operating lease shows one straight-line cost in operating expenses and its payments are operating cash flows. In the schedule beside an operating lease, Interest is the accretion of the liability and Depreciation is the reduction of the right-of-use asset; together they are the straight-line cost.'],
 [/^#nrv/,'US GAAP (ASC 330): a write-down sets a new cost for the item and is not reversed if prices recover. Do not lower a write-down once it has been recorded. Choose weighted average cost or LIFO on the Items page.'],
 [/^#(assets|fa)\b/,'US GAAP (ASC 360): assets are carried at cost less depreciation and impairment. Revaluations entered here are not posted.'],
 [/^#ecl/,'US GAAP (ASC 326): the allowance covers credit losses expected over the whole life of the receivables, including those not yet past due, adjusted for current conditions and reasonable forecasts. The rates below are applied the same way.']];

/* ---- stock costed last in, first out (US GAAP only) ----
   The stock ledger keeps one quantity and value per item. With LIFO chosen it also keeps the layers that make up that
   quantity, newest last. An issue is valued from the newest layers; after every movement the layers are brought back
   into line with the ledger's quantity and value, so returns, price differences and landed costs need no special cases.
   This is LIFO applied movement by movement (perpetual), not once a year. store/build_tools.py puts the three hooks
   into the store's copy of the engine. */
const usLifo=()=>{ try{ return usOn()&&!!(S&&S.books&&S.books.usCost==='lifo'); }catch(e){ return false; } };
if(typeof window!=='undefined') window.AFS_LIFO=function(S0,B){ if(!usOn()||!B||B.usCost!=='lifo') return null; const LY={}, seen={}; const r2_=x=>Math.round((+x||0)*100)/100;
  const tot=L=>L.reduce((a,l)=>[a[0]+l.q,a[1]+l.q*l.c],[0,0]);
  return { first:id=>!seen[id],
    open(id,s,avg){ seen[id]=true; LY[id]=s.qty>1e-9?[{q:s.qty,c:s.value/s.qty}]:[]; },
    issue(id,q,avg){ const L=LY[id]||[]; let left=q, v=0; for(let i=L.length-1;i>=0&&left>1e-9;i--){ const t=Math.min(left,L[i].q); v+=t*L[i].c; left-=t; } if(left>1e-9) v+=left*avg; return -r2_(v); },
    after(id,m,s,unit){ seen[id]=true; const L=LY[id]||(LY[id]=[]); if(s.qty<=1e-9){ L.length=0; return; } let Q=tot(L)[0];
      if(s.qty>Q+1e-9) L.push({q:s.qty-Q,c:isFinite(unit)?unit:0});
      else if(s.qty<Q-1e-9){ let cut=Q-s.qty; while(cut>1e-9&&L.length){ const l=L[L.length-1]; const t=Math.min(cut,l.q); l.q-=t; cut-=t; if(l.q<=1e-9) L.pop(); } }
      const T=tot(L), d=s.value-T[1]; if(L.length&&Math.abs(d)>0.004){ const l=L[L.length-1]; l.c+=d/l.q; } } }; };
if(typeof entSubst==='function'){ const _e3=entSubst; entSubst=function(t,E){ const x=_e3(t,E); return typeof x==='string'&&usLifo()?x.replace(/the weighted average cost formula/g,'the last-in, first-out (LIFO) method').replace(/weighted average cost/g,'last-in, first-out (LIFO) cost'):x; }; }
US_NOTES.push([/^#items(\b|$)/,'US GAAP: stock can be costed at weighted average cost or last in, first out (LIFO). Under LIFO each sale or issue is costed from the most recent purchases still on hand. Stock on LIFO is carried at the lower of cost or market. Changing the method recosts every movement in the file, so choose it before the first year is closed.']);
function usControls(){ try{ const main=document.getElementById('main'); if(!main||!usOn()) return; const h=location.hash||''; const fresh=()=>{ try{ _bkL=null; _bkKey=null; }catch(e){} try{ _M=null; }catch(e){} try{ if(typeof dirty==='function') dirty(); }catch(e){} try{ rerender(); }catch(e){} };
    if(/^#items(\b|$)/.test(h)&&!/^#items\./.test(h)&&!document.getElementById('us-cost')&&S.books&&S.books.enabled){ const n=main.querySelector(':scope > .us-note'); if(n){ const w=document.createElement('div'); w.setAttribute('style','margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap');
        w.innerHTML='<label for="us-cost" style="font-weight:600">Stock is costed at</label><select class="inp" id="us-cost" style="max-width:320px"><option value="avg">Weighted average cost</option><option value="lifo">Last in, first out (LIFO)</option></select>'; n.appendChild(w);
        const sel=w.querySelector('select'); sel.value=S.books.usCost==='lifo'?'lifo':'avg'; sel.addEventListener('change',()=>{ if(typeof licEditable==='function'&&!licEditable()&&!S.isSample){ sel.value=S.books.usCost==='lifo'?'lifo':'avg'; return; } S.books.usCost=sel.value; fresh(); }); } }
    const fw=document.getElementById('en-fw'); if(fw&&!document.getElementById('us-lease-def')){ const f=fw.closest('.field'); if(f){ const x=document.createElement('div'); x.className='field'; if(S.books&&S.books.enabled&&S.books.ifrs&&(S.books.ifrs.leases||[]).length) x.style.display='none';
        x.innerHTML='<label for="us-lease-def">Leases with no lease register entry are</label><select class="inp" id="us-lease-def"><option value="1">Operating leases</option><option value="">Finance leases</option></select>'; f.parentNode.insertBefore(x,f.nextSibling);
        if(!document.getElementById('us-dir-rep')){ const y=document.createElement('div'); y.className='field'; y.innerHTML='<label class="chk"><input type="checkbox" id="us-dir-rep"> Include a management report before the statements</label>'; x.parentNode.insertBefore(y,x.nextSibling); const cb=y.querySelector('input'); cb.checked=!!(S.settings&&S.settings.usDirReport); cb.addEventListener('change',()=>{ S.settings=S.settings||{}; S.settings.usDirReport=cb.checked; fresh(); }); }
        const sel=x.querySelector('select'); const v=S.settings?S.settings.usLeaseOp:undefined; sel.value=(v===undefined||v===null||(!!v&&v!=='0'))?'1':''; sel.addEventListener('change',()=>{ S.settings=S.settings||{}; S.settings.usLeaseOp=sel.value==='1'; fresh(); }); } } }catch(e){} }
function usDom(root){ if(!root) return; try{ const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{ const p=n.parentNode; if(p&&p.closest&&p.closest('[contenteditable],.us-note')) return NodeFilter.FILTER_REJECT; if(!p||/^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|CODE)$/.test(p.nodeName)&&p.nodeName!=='OPTION') return NodeFilter.FILTER_REJECT; return n.nodeValue&&n.nodeValue.length>3?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP; }}); const L=[]; let n; while((n=w.nextNode())) L.push(n);
    L.forEach(t=>{ const x=usText(t.nodeValue); if(x!==t.nodeValue) t.nodeValue=x; }); }catch(e){} }
function usNote(){ try{ const main=document.getElementById('main'); if(!main) return; const h=location.hash||'';
    const hit=US_NOTES.find(x=>x[0].test(h)); const old=main.querySelector(':scope > .us-note');
    if(!hit){ if(old) old.remove(); return; } if(old&&old.dataset.h===hit[1].slice(0,24)) return; if(old) old.remove();
    const d=document.createElement('div'); d.className='us-note'; d.dataset.h=hit[1].slice(0,24); d.setAttribute('style','margin:0 0 14px;padding:12px 16px;border:1px solid var(--line,#d5dbe5);border-left:4px solid var(--accent,#1b3a6b);border-radius:8px;background:var(--surface);font-size:.92rem;line-height:1.5');
    d.textContent=hit[1]; main.insertBefore(d,main.firstChild);
 }catch(e){} }
try{ if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){ let busy=false, due=false; const run=()=>{ due=false; if(!usOn()) return; busy=true; try{ usDom(document.body); usNote(); usControls(); }finally{ setTimeout(()=>{ busy=false; },0); } };
  const start=()=>{ new MutationObserver(()=>{ if(busy||due||!usOn()) return; due=true; setTimeout(run,30); }).observe(document.body,{childList:true,subtree:true,characterData:true}); if(usOn()) run(); };
  if(document.body) start(); else document.addEventListener('DOMContentLoaded',start); } }catch(e){}

/* ===== US GAAP, stage 3: policies, notes and the accountant's reports =====
   The default wording of every accounting policy is rewritten for US GAAP (a user's own text still wins). Notes lose the
   IFRS 18 category wording and gain what US GAAP asks for: lease cost by kind with the weighted average term and rate,
   the date through which subsequent events were evaluated, and the LIFO reserve. The review, audit and compilation
   reports are drafted on the US standards (SSARS and GAAS); they are drafts for the accountant, who issues the final
   wording. All of this text is a draft to be reviewed by someone who practises US GAAP. */
const usInv=()=>usLifo()?'Inventory is stated at the lower of cost or market. Cost is determined using the last-in, first-out (LIFO) method and includes the costs of purchase and conversion and other costs incurred in bringing the inventory to its present location and condition.'
  :'Inventory is stated at the lower of cost and net realizable value. Cost is determined using the weighted average cost method and includes the costs of purchase and conversion and other costs incurred in bringing the inventory to its present location and condition.';
const US_NARR={
 pol_basis:()=>"These financial statements have been prepared in accordance with accounting principles generally accepted in the United States of America (US GAAP), on the historical cost basis unless another basis is stated in the policies below. They are presented in {currencyName} ({symbol}), which is the company's functional currency. Preparing financial statements under US GAAP requires management to make estimates and assumptions that affect the reported amounts of assets, liabilities, revenue and expenses and the related disclosures. Actual results could differ from those estimates.",
 pol_revenue:()=>"Revenue is recognized when control of the promised goods or services passes to the customer, at the amount of consideration the company expects to be entitled to in exchange (ASC 606). For sales of goods this is generally on delivery. Revenue is stated net of sales taxes collected from customers, trade discounts and volume rebates.",
 pol_tax1:()=>"Income taxes are accounted for under the asset and liability method (ASC 740). The provision for income taxes comprises current tax, based on taxable income for the year at enacted tax rates, and deferred tax.",
 pol_tax2:()=>"Deferred tax assets and liabilities are recognized for the future tax consequences of temporary differences between the carrying amounts of assets and liabilities in the financial statements and their tax bases, and for tax loss and credit carryforwards. A valuation allowance is recorded to reduce deferred tax assets to the amount that is more likely than not to be realized.",
 pol_tax3:()=>"Deferred tax is measured at the enacted tax rates expected to apply when the temporary differences reverse, and the effect of a change in tax rates is recognized in income in the period that includes the enactment date. Deferred tax assets and liabilities are presented as noncurrent. A tax position is recognized only when it is more likely than not to be sustained on examination, and is then measured at the largest amount that is more than 50 percent likely to be realized.",
 pol_ppe:()=>"Property, plant and equipment is stated at cost less accumulated depreciation and impairment losses. Depreciation is provided on the straight-line method over the estimated useful lives of the assets, after deducting estimated residual values. Maintenance and repairs are expensed as incurred; major renewals and improvements are capitalized. The following annual rates are used:",
 pol_ppe2:()=>"Useful lives and residual values are reviewed when events or changes in circumstances indicate that they may have changed. A change is accounted for prospectively as a change in estimate.",
 pol_int:()=>"Intangible assets with finite lives are stated at cost less accumulated amortization and impairment losses and are amortized on the straight-line method over their estimated useful lives. Goodwill is not amortized; it is tested for impairment at least annually. The following annual rates are used:",
 pol_int2:()=>"The useful lives of intangible assets are reassessed when circumstances change, and any change is accounted for prospectively.",
 pol_imp1:()=>"Long-lived assets held and used, including property, plant and equipment, right-of-use assets and intangible assets with finite lives, are reviewed for impairment whenever events or changes in circumstances indicate that the carrying amount of an asset or asset group may not be recoverable (ASC 360). Recoverability is assessed by comparing the carrying amount with the undiscounted future cash flows expected from the use and eventual disposal of the asset group. If the carrying amount is not recoverable, an impairment loss is recognized for the amount by which the carrying amount exceeds fair value.",
 pol_imp2:()=>usLifo()?"Inventory is written down to market when market is below cost. Market is current replacement cost, limited to no more than net realizable value and no less than net realizable value reduced by a normal profit margin. A write-down establishes a new cost basis.":"Inventory is written down to net realizable value when that is below cost. Net realizable value is the estimated selling price in the ordinary course of business less reasonably predictable costs of completion, disposal and transportation. A write-down establishes a new cost basis.",
 pol_imp3:()=>"Impairment losses on long-lived assets held and used and on goodwill, and write-downs of inventory, are not reversed if values subsequently recover.",
 pol_lease1:()=>"The company determines at inception whether an arrangement is or contains a lease, and classifies each lease as an operating lease or a finance lease (ASC 842). A right-of-use asset and a lease liability are recognized at commencement, measured at the present value of the lease payments over the lease term, discounted at the rate implicit in the lease or, where that is not readily determinable, the company's incremental borrowing rate. For operating leases, lease cost is recognized on a straight-line basis over the lease term within operating expenses. For finance leases, the right-of-use asset is amortized on a straight-line basis and interest on the lease liability is recognized using the effective interest method.",
 pol_lease2:()=>"The company has elected not to recognize right-of-use assets and lease liabilities for leases with a term of 12 months or less. Payments on these leases are expensed on a straight-line basis over the lease term.",
 pol_inv:usInv,
 pol_rec:()=>"Accounts receivable are recorded at the invoiced amount, do not bear interest and are stated net of an allowance for credit losses. The allowance is management's estimate of the credit losses expected over the life of the receivables (ASC 326), based on historical loss experience by age of receivable, adjusted for current conditions and reasonable and supportable forecasts. Receivables are written off against the allowance when they are deemed uncollectible.",
 pol_pay:()=>"Accounts payable are obligations to pay for goods and services acquired in the ordinary course of business on normal credit terms. They do not bear interest and are stated at the amounts invoiced.",
 pol_prov:()=>"A liability for a loss contingency is accrued when it is probable that a liability has been incurred and the amount can be reasonably estimated (ASC 450). Where a range of loss can be estimated and no amount within it is a better estimate than any other, the minimum of the range is accrued. Loss contingencies that are reasonably possible are disclosed. Gain contingencies are not recognized until they are realized.",
 pol_borrow:()=>"Interest cost is expensed as incurred, except for interest incurred during the construction of qualifying assets, which is capitalized as part of the cost of those assets.",
 pol_loans:()=>"Borrowings are stated at the principal outstanding, net of unamortized debt issuance costs, which are amortized to interest expense over the term of the debt using the effective interest method. Bank overdrafts are presented as current liabilities and are not part of cash and cash equivalents.",
 pol_share:()=>"Common stock is recorded at par value, and amounts received above par are recorded as additional paid-in capital. Costs directly attributable to issuing stock are deducted from the proceeds.",
 pol_div:()=>"Dividends are recorded as a liability and a reduction of retained earnings when they are declared by the board of directors.",
 n_dt1:()=>"No valuation allowance has been recorded against deferred tax assets because, based on current and expected future taxable income, management considers it more likely than not that they will be realized.",
 n_dt2:()=>"Deferred tax assets and liabilities within the same tax jurisdiction are offset and presented as a single noncurrent amount in the balance sheet.",
 rev_1:()=>"We have reviewed the accompanying financial statements of {company}, which comprise the balance sheet as of {yearEnd}, the related statements of income, comprehensive income, stockholders' equity and cash flows for the year then ended, and the related notes. A review consists mainly of applying analytical procedures to management's financial data and making inquiries of management. It is substantially narrower in scope than an audit, whose objective is to express an opinion on the financial statements as a whole. Accordingly, we do not express such an opinion.",
 rev_2:()=>"Management is responsible for the preparation and fair presentation of these financial statements in accordance with accounting principles generally accepted in the United States of America. This includes designing, implementing and maintaining internal control relevant to preparing and fairly presenting financial statements that are free from material misstatement, whether due to fraud or error.",
 rev_3:()=>"Our responsibility is to conduct the review engagement in accordance with Statements on Standards for Accounting and Review Services issued by the Accounting and Review Services Committee of the AICPA. Those standards require us to perform procedures to obtain limited assurance as a basis for reporting whether we are aware of any material modifications that should be made to the financial statements for them to be in accordance with accounting principles generally accepted in the United States of America.",
 rev_4:()=>"We believe that the results of our procedures provide a reasonable basis for our conclusion. We are required to be independent of {company} and to meet our other ethical responsibilities, in accordance with the ethical requirements relevant to our review.",
 rev_5:()=>"Based on our review, we are not aware of any material modifications that should be made to the accompanying financial statements in order for them to be in accordance with accounting principles generally accepted in the United States of America."
};
if(typeof NARRATIVE_DEFAULTS!=='undefined') Object.keys(US_NARR).forEach(k=>{ const d=Object.getOwnPropertyDescriptor(NARRATIVE_DEFAULTS,k); const g=d&&d.get?d.get:(()=>d?d.value:'');
  Object.defineProperty(NARRATIVE_DEFAULTS,k,{configurable:true,enumerable:d?d.enumerable:true,get(){ try{ if(usOn()){ const t=US_NARR[k](); return /^rev_/.test(k)?t:entSubst(t,ET()); } }catch(e){} return g.call(this); }}); });
/* the sample company's narrative was written for IFRS: under US GAAP it shows the US defaults */
function usSampleNarr(){ try{ if(usOn()&&S&&S.isSample&&S.narr&&!S.narr.__us){ Object.keys(US_NARR).forEach(k=>{ delete S.narr[k]; }); Object.defineProperty(S.narr,'__us',{value:true,enumerable:false}); } }catch(e){} }
[[/, classified in the investing category:/g,':'],[/Expenses classified in the financing category:/g,'Interest expense comprises:'],[/ ?\((?:operating|investing|financing) category\)/g,''],[/,? in the (?:operating|investing|financing) category(?: of the statement of income)?/g,''],[/taxable net income/g,'taxable income'],[/taxable profits?/g,'taxable income'],
 [/Directors' responsibility for the financial statements/g,"Management's responsibility for the financial statements"],[/Independent reviewer's responsibility/g,"Accountant's responsibility"],[/Independent reviewer's report/g,"Independent accountant's review report"],[/Reviewer's report/g,'Review report'],[/^Conclusion$/g,"Accountant's conclusion"],
 [/including material accounting policy information/g,'including a summary of significant accounting policies'],[/as at /g,'as of '],[/ per cent/g,' percent']].forEach(x=>US_TX.push(x));
if(typeof policiesHTML==='function'){ const _p3=policiesHTML; policiesHTML=function(){ usSampleNarr(); const r=_p3.apply(this,arguments); if(!isUS()) return r; const fx=h=>typeof h==='string'?h.replace(/<h4>Provisions<\/h4>/,'<h4>Accrued liabilities and contingencies</h4>').replace(/<h4>Borrowing costs<\/h4>/,'<h4>Interest cost</h4>'):h; return Array.isArray(r)?r.map(fx):fx(r); }; }

/* lease cost, terms and rates for the leases note */
function usLeaseNote(m){ const out={has:false}; try{ const I=S.books&&S.books.enabled&&S.books.ifrs; const Ls=(I&&I.leases)||[]; if(!Ls.length) return out; const iso=e=>`${e.y}-${String(e.m).padStart(2,'0')}`; const ends=[0,1,2].map(y=>m.P.ends[y]?iso(m.P.ends[y]):'');
    const z=()=>[0,0]; const C={op:z(),finAm:z(),finInt:z()}; const W={op:{b:0,t:0,r:0},fin:{b:0,t:0,r:0}};
    Ls.forEach(l=>{ if(!l.start||!bkNum(l.payment)||!bkNum(l.term)) return; const s=leaseSchedule(l), op=usLeaseOp(l); out.has=true;
      s.rows.forEach((r,i)=>{ [0,1].forEach(y=>{ if(r.ym<=ends[y]&&r.ym>ends[y+1]){ if(op) C.op[y]+=r.dep+r.interest; else { C.finAm[y]+=r.dep; C.finInt[y]+=r.interest; } } });
        if(r.ym===ends[0]&&r.close>0.5){ const w=W[op?'op':'fin']; w.b+=r.close; w.t+=r.close*(s.rows.length-1-i); w.r+=r.close*bkNum(l.rate); } }); });
    out.C={op:C.op.map(r2),finAm:C.finAm.map(r2),finInt:C.finInt.map(r2)}; out.W=W; }catch(e){} return out; }
function usInvAt(L,iso){ let t=0; try{ (S.books.items||[]).filter(i=>i.type==='stock').forEach(i=>{ const h=(L.stockHist&&L.stockHist[i.id])||[]; let v=null; h.forEach(x=>{ if(x.date<=iso) v=x.value; }); if(v===null) v=h.length?r2(bkNum(i.openQty)*bkNum(i.openCost)):((L.stock[i.id]||{}).value||0); t+=v; }); }catch(e){} return r2(t); }
if(typeof MODEL_POST!=='undefined'&&Array.isArray(MODEL_POST)) MODEL_POST.push(m=>{ if(!isUS()||!m||!Array.isArray(m.notes)) return; const note=k=>m.notes.find(n=>n.key===k); const money=v=>(S.company.symbol||'')+fmtN(v);
  try{ const ev=note('events'); const d=S.company.approval; if(ev&&!ev.usDone){ ev.blocks=(ev.blocks||[]).concat([{p:'Management has evaluated subsequent events through '+(d?isoText(d):'[date]')+', the date on which the financial statements were available to be issued.'}]); ev.usDone=true; if(!ev.no){ ev.show=true; ev.no=999; } } }catch(e){}
  try{ const ln=note('leases'), Y=usLeaseNote(m); if(ln&&Y.has&&!ln.usDone){ const rows=[]; const add=(label,v)=>{ if(v[0]||v[1]) rows.push({label,v}); }; add('Operating lease cost',Y.C.op); add('Finance lease cost: amortization of right-of-use assets',Y.C.finAm); add('Finance lease cost: interest on lease liabilities',Y.C.finInt);
      const tot=[0,1].map(y=>rows.reduce((a,r)=>a+r.v[y],0)); const B=[{h:'Lease cost'}]; if(rows.length) B.push({table:{head:[m.P.lab[0],m.P.lab[1]],rows:rows.concat([{t:'total',label:'Total lease cost',v:tot}])}});
      const w=(x,lab)=>x.b>0.5?`${lab}: weighted average remaining lease term ${(x.t/x.b/12).toFixed(1)} years, weighted average discount rate ${(x.r/x.b).toFixed(1)} percent.`:''; const wt=[w(Y.W.op,'Operating leases'),w(Y.W.fin,'Finance leases')].filter(Boolean).join(' '); if(wt) B.push({p:wt});
      ln.blocks=(ln.blocks||[]).concat(B); ln.usDone=true; } }catch(e){}
  try{ const inv=note('inventories'); if(inv&&usLifo()&&!inv.usDone){ const B=S.books; const iso=e=>`${e.y}-${String(e.m).padStart(2,'0')}-${String(e.d).padStart(2,'0')}`; const d0=iso(m.P.ends[0]), d1=iso(m.P.ends[1]);
      const lifoL=bkLedger(S); B.usCost='avg'; let avgL; try{ avgL=bkLedger(S); }finally{ B.usCost='lifo'; }
      const r0=r2(usInvAt(avgL,d0)-usInvAt(lifoL,d0)), r1=r2(usInvAt(avgL,d1)-usInvAt(lifoL,d1)); const say=(r,lab)=>`${money(Math.abs(r))} ${r>=0?'higher':'lower'}${lab?' ('+lab+': ':''}`;
      inv.blocks=(inv.blocks||[]).concat([{p:`Inventory is costed using the last-in, first-out (LIFO) method. Had it been costed at weighted average cost, inventory would have been ${money(Math.abs(r0))} ${r0>=0?'higher':'lower'} at the balance sheet date (${m.P.lab[1]}: ${money(Math.abs(r1))} ${r1>=0?'higher':'lower'}).`}]); inv.usDone=true; } }catch(e){}
  try{ let k=0; const no={}; m.notes.forEach(n=>{ if(n.no){ n.no=++k; no[n.key]=k; } }); m.noteNo=no; if(m.tokens){ Object.keys(m.tokens).filter(x=>/^note_/.test(x)).forEach(x=>delete m.tokens[x]); Object.keys(no).forEach(x=>m.tokens['note_'+x]=no[x]); } }catch(e){} });
if(typeof computeAnnual==='function'){ const _c3=computeAnnual; computeAnnual=function(s){ usSampleNarr(); const m=_c3.apply(this,arguments);
  try{ if(isUS(s)&&m&&Array.isArray(m.issues)){ const i=m.issues.findIndex(x=>/^US GAAP: the statements, leases and impairment tests follow US GAAP/.test(x.msg||'')); if(i>=0) m.issues.splice(i,1); } }catch(e){} return m; }; }

/* The accountant's report on the US standards: SSARS for reviews and compilations, GAAS for audits. The engine builds the
   report from blocks (asBlocks) with its options: modified opinions, going concern, emphasis of matter, other information,
   hidden and edited paragraphs. All of that is kept. Under US GAAP only the default wording of each block changes; a
   paragraph the accountant has edited is left alone. */
const US_G='accounting principles generally accepted in the United States of America';
const US_AS={
 audit:{
  scope:(op,c)=>(op==='disclaimer'?'We were engaged to audit':'We have audited')+` the financial statements of ${c.name}, which comprise ${c.fs}.`,
  basis:(op,c)=>`We conducted our audit in accordance with auditing standards generally accepted in the United States of America (GAAS). Our responsibilities under those standards are described in the Auditor's responsibilities for the audit of the financial statements section of our report. We are required to be independent of ${c.name} and to meet our other ethical responsibilities, in accordance with the relevant ethical requirements relating to our audit. We believe that the audit evidence we have obtained is sufficient and appropriate to provide a basis for our ${c.ow==='opinion'?'audit opinion':c.ow}.`,
  resp_h:()=>'Responsibilities of management for the financial statements',
  resp:(op,c)=>`Management is responsible for the preparation and fair presentation of the financial statements in accordance with ${US_G}, and for the design, implementation and maintenance of internal control relevant to the preparation and fair presentation of financial statements that are free from material misstatement, whether due to fraud or error.\nIn preparing the financial statements, management is required to evaluate whether there are conditions or events, considered in the aggregate, that raise substantial doubt about the ability of ${c.name} to continue as a going concern for one year after the date that the financial statements are available to be issued.`,
  aud:(op,c)=>op==='disclaimer'?`Our responsibility is to conduct an audit of the financial statements in accordance with auditing standards generally accepted in the United States of America and to issue an auditor's report. However, because of the matter described in the Basis for disclaimer of opinion section of our report, we were not able to obtain sufficient appropriate audit evidence to provide a basis for an audit opinion on these financial statements.\nWe are required to be independent of ${c.name} and to meet our other ethical responsibilities, in accordance with the relevant ethical requirements relating to our audit.`
    :`Our objectives are to obtain reasonable assurance about whether the financial statements as a whole are free from material misstatement, whether due to fraud or error, and to issue an auditor's report that includes our opinion. Reasonable assurance is a high level of assurance but is not absolute assurance, and therefore is not a guarantee that an audit conducted in accordance with GAAS will always detect a material misstatement when it exists. The risk of not detecting a material misstatement resulting from fraud is higher than for one resulting from error, as fraud may involve collusion, forgery, intentional omissions, misrepresentations, or the override of internal control. Misstatements are considered material if there is a substantial likelihood that, individually or in the aggregate, they would influence the judgment made by a reasonable user based on the financial statements.\nIn performing an audit in accordance with GAAS, we:`,
  aud_list:(op,c)=>`Exercise professional judgment and maintain professional skepticism throughout the audit.\nIdentify and assess the risks of material misstatement of the financial statements, whether due to fraud or error, and design and perform audit procedures responsive to those risks, including examining, on a test basis, evidence regarding the amounts and disclosures in the financial statements.\nObtain an understanding of internal control relevant to the audit in order to design audit procedures that are appropriate in the circumstances, but not for the purpose of expressing an opinion on the effectiveness of the internal control of ${c.name}. Accordingly, no such opinion is expressed.\nEvaluate the appropriateness of accounting policies used and the reasonableness of significant accounting estimates made by management, as well as the overall presentation of the financial statements.\nConclude whether, in our judgment, there are conditions or events, considered in the aggregate, that raise substantial doubt about the ability of ${c.name} to continue as a going concern for a reasonable period of time.`,
  aud_comm:()=>'We are required to communicate with those charged with governance regarding, among other matters, the planned scope and timing of the audit, significant audit findings, and certain internal control related matters that we identified during the audit.',
  gc:(op,c)=>({h:'Substantial doubt about the ability to continue as a going concern',t:`The accompanying financial statements have been prepared assuming that ${c.name} will continue as a going concern. As discussed in note [x] to the financial statements, [describe the conditions or events], which raise substantial doubt about its ability to continue as a going concern. Management's plans in regard to these matters are also described in note [x]. The financial statements do not include any adjustments that might result from the outcome of this uncertainty. Our opinion is not modified with respect to this matter.`})
 },
 review:{
  intro:(op,c)=>`We have reviewed the accompanying financial statements of ${c.name}, which comprise ${c.fs}. A review includes primarily applying analytical procedures to management's financial data and making inquiries of management. A review is substantially less in scope than an audit, the objective of which is the expression of an opinion regarding the financial statements as a whole. Accordingly, we do not express such an opinion.`,
  resp_h:()=>"Management's responsibility for the financial statements",
  resp:()=>`Management is responsible for the preparation and fair presentation of these financial statements in accordance with ${US_G}. This includes the design, implementation and maintenance of internal control relevant to the preparation and fair presentation of financial statements that are free from material misstatement, whether due to fraud or error.`,
  rev_h:()=>"Accountant's responsibility",
  rev1:()=>`Our responsibility is to conduct the review engagement in accordance with Statements on Standards for Accounting and Review Services promulgated by the Accounting and Review Services Committee of the AICPA. Those standards require us to perform procedures to obtain limited assurance as a basis for reporting whether we are aware of any material modifications that should be made to the financial statements for them to be in accordance with ${US_G}. We believe that the results of our procedures provide a reasonable basis for our conclusion.`,
  rev2:(op,c)=>`We are required to be independent of ${c.name} and to meet our other ethical responsibilities, in accordance with the relevant ethical requirements related to our review.`,
  concl_h:(op)=>op==='unmodified'?"Accountant's conclusion":undefined,
  concl:(op,c)=>({unmodified:`Based on our review, we are not aware of any material modifications that should be made to the accompanying financial statements in order for them to be in accordance with ${US_G}.`,
    qualified:`Based on our review, except for the effects of the matter described in the Basis for qualified conclusion paragraph, we are not aware of any material modifications that should be made to the accompanying financial statements in order for them to be in accordance with ${US_G}.`,
    adverse:`Based on our review, because of the significance of the matter described in the Basis for adverse conclusion paragraph, the accompanying financial statements are not in accordance with ${US_G}.`}[op]),
  gc:(op,c)=>({h:'Substantial doubt about the ability to continue as a going concern',t:`The accompanying financial statements have been prepared assuming that ${c.name} will continue as a going concern. As discussed in note [x] to the financial statements, [describe the conditions or events], which raise substantial doubt about its ability to continue as a going concern. Management's plans in regard to these matters are also described in note [x]. The financial statements do not include any adjustments that might result from the outcome of this uncertainty. Our conclusion is not modified with respect to this matter.`})
 },
 compilation:{
  intro:(op,c)=>`Management is responsible for the accompanying financial statements of ${c.name}, which comprise ${c.fs}, in accordance with ${US_G}.`,
  perf:()=>'We have performed a compilation engagement in accordance with Statements on Standards for Accounting and Review Services promulgated by the Accounting and Review Services Committee of the AICPA. We did not audit or review the financial statements, nor were we required to perform any procedures to verify the accuracy or completeness of the information provided by management. Accordingly, we do not express an opinion, a conclusion, nor provide any form of assurance on these financial statements.',
  resp:()=>''
 }};
if(typeof asBlocks==='function'){ const _ab=asBlocks; asBlocks=function(S0){ const B=_ab.apply(this,arguments); try{ S0=S0||S; if(!isUS(S0)||!Array.isArray(B)) return B; const lv=asLevel(S0), U=US_AS[lv]; if(!U) return B;
    const A=asCfg(S0), x=asCtx(S0), op=A.op||'unmodified'; const ow={unmodified:'opinion',qualified:'qualified opinion',adverse:'adverse opinion',disclaimer:'disclaimer of opinion'}[op];
    const c=Object.assign({},x,{ow,fs:`the balance sheet as of ${x.ye}, the related statements of income, comprehensive income, stockholders' equity and cash flows for the year then ended, and the related notes to the financial statements`});
    B.forEach(b=>{ const f=U[b.key]; if(!f||A.text[lv+'/'+b.key]!==undefined) return; let v=f(op,c); if(v===undefined) return; if(v&&typeof v==='object'){ if(v.h&&b.h) b.h=v.h; v=v.t; } b.t=v; }); return B; }catch(e){ return B; } }; }
[[/statement presenting comprehensive income/g,'statement of comprehensive income'],[/International Standards on Auditing \(ISAs\)/g,'auditing standards generally accepted in the United States of America (GAAS)'],[/International Standards on Auditing/g,'auditing standards generally accepted in the United States of America'],[/\bISAs\b/g,'GAAS'],
 [/the International Ethics Standards Board for Accountants' International Code of Ethics for Professional Accountants \(including International Independence Standards\) \(IESBA Code\)/g,'the relevant ethical requirements relating to our engagement'],[/the IESBA International Code of Ethics for Professional Accountants/g,'the relevant ethical requirements'],
 [/its financial performance and cash flows for the year then ended/g,'the results of its operations and its cash flows for the year then ended'],[/or its financial performance and cash flows/g,'or the results of its operations or its cash flows'],
 [/Directors' responsibilities and approval/g,"Management's responsibility and approval"],[/The directors' report/g,"Management's report"],[/Directors' report/g,"Management's report"],[/directors' report/g,"management's report"]].forEach(x=>US_TX.push(x));
US_TX.push([/Independent accountant's compilation report/g,"Accountant's compilation report"]);


/* ---- every statement on one A4 page ----
   A statement (profit or loss, financial position, cash flows, a management accounts page) must never run over onto a second page, in the PDF,
   on the printer or in the report pack. Before a document goes to the PDF or the printer, each page that is taller than the paper is shrunk until
   it fits. Pages that already fit are left exactly as they are; the notes are meant to run over several pages and are left alone too. */
const FIT={p:{w:688,h:955},l:{w:1015,h:645}};
function fitPages(html,landscape){ try{
  if(typeof document==='undefined'||!document.body||typeof html!=='string'||html.indexOf('<section class="page')<0) return html;
  const K=landscape?FIT.l:FIT.p, doc=new DOMParser().parseFromString(html,'text/html');
  const css=[...doc.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\s*\{[^}]*\}/g,'').replace(/@page[^{]*\{[^}]*\}/g,'').replace(/(^|[}\s,])body\s*\{/g,'$1.afs-fit{');
  const host=document.createElement('div'); host.setAttribute('aria-hidden','true'); host.style.cssText='position:fixed;left:-30000px;top:0;visibility:hidden;pointer-events:none';
  const sh=host.attachShadow({mode:'open'}); sh.innerHTML='<style>'+css+'.afs-fit .page{padding:0!important;margin:0!important;width:'+K.w+'px!important;max-width:none!important;box-sizing:border-box}</style><div class="afs-fit" style="width:'+K.w+'px;padding:0;margin:0">'+doc.body.innerHTML+'</div>';
  document.body.appendChild(host);
  const z=[];
  try{ sh.querySelectorAll('section.page').forEach(s=>{ if(s.id==='afs-notes'){ z.push(0); return; } s.style.zoom='1'; let k=1;
      for(let i=0;i<5;i++){ const h=s.getBoundingClientRect().height; if(h<=K.h) break; k=Math.max(0.55,+(k*K.h/h*0.995).toFixed(4)); s.style.zoom=String(k); if(k<=0.55) break; }
      if(k<1) s.style.zoom='1';
      z.push(k<1?{k,h:Math.round(s.getBoundingClientRect().height)}:0); }); }
  finally{ host.remove(); }
  if(!z.some(Boolean)) return html;
  let i=-1; return html.replace(/<section class="page([^"]*)"([^>]*)>/g,(m,c,r)=>{ i++; const f=z[i]; if(!f||/style=/.test(r)) return m; return '<section class="page'+c+'"'+r+' style="zoom:'+f.k+'" data-fit="'+f.k+'/'+f.h+'">'; });
}catch(e){ return html; } }
if(typeof afsDocPrintHTML==='function'){ const _a=afsDocPrintHTML; afsDocPrintHTML=async function(){ return fitPages(await _a.apply(this,arguments),false); }; }
if(typeof maDocHTML==='function'){ const _m=maDocHTML; maDocHTML=function(){ return fitPages(_m.apply(this,arguments),true); }; }
/* The browser and the Android app turn each page into a picture, and a picture of CSS zoom loses the spaces between words: for them the shrunk page is scaled instead */
function fitToScale(html){ if(typeof html!=='string'||html.indexOf('data-fit="')<0) return html; let wrap=false;
  return html.replace(/<section class="page([^"]*)"([^>]*?) style="zoom:[\d.]+" data-fit="([\d.]+)\/(\d+)">|<\/section>/g,(m,c,r,k,h)=>{
    if(m==='</section>'){ if(wrap){ wrap=false; return m+'</div>'; } return m; }
    wrap=true; return '<div style="height:'+Math.round(h*k)+'px;page-break-after:always;break-after:page"><section class="page'+c+'"'+r+' style="box-sizing:border-box;width:'+(100/k).toFixed(3)+'%;transform:scale('+k+');transform-origin:0 0;page-break-after:auto;break-after:auto">'; }); }
if(typeof webDocPDF==='function'){ const _w=webDocPDF; webDocPDF=function(html){ const a=[].slice.call(arguments); a[0]=fitToScale(html); return _w.apply(this,a); }; }

window.AFS_ED_API={allowed,ED,region,term,ddGet,ddApply};
})();