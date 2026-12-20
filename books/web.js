/* ===== Web version =====
   Added to the engine only for the web build (store/build_tools.py webapp). The page in store/web/app signs the person in and
   chooses the rental, then starts the engine with window.AFS_WEB: the company's books (or, for a rental with no company yet,
   the choices made for the new one) and the functions that save to the server. This file does what the engine cannot do by
   itself: create the company on the server when the wizard finishes, and replace the Companies page, which in the browser
   version lists what is stored in the browser. One rental is one company, so the list is that one company. */
const WB=window.AFS_WEB;
async function webCreate(state){
  const s=bkNormalize(state); if(!s.company) return;
  const own=s.company.basis==='usgaap'||s.company.basis==='ifrs';   // a company file brought in from Windows keeps its own basis
  s.company.basis=own?s.company.basis:WB.basis; s.company.kind=WB.type;
  const t=(WB.types||{})[WB.type]||{}; if(Array.isArray(t.ops)&&t.ops.length) s.company.ops=t.ops.slice();
  s.books=s.books||{}; if(Array.isArray(t.verticals)&&t.verticals.length) s.books.verticals=t.verticals.slice();
  s.isSample=false;
  const r=await WB.create(Object.assign({format:CO_FORMAT,savedAt:new Date().toISOString()},s),s.company.name,s.company.basis);
  if(!r){ toast('The company could not be saved: '+(WB.err||'try again.')); return; }
  S=s; CO_ID=r.id; WB.data='created'; _M=null; _MA=null; bkInvalidate(); renderShell(); location.hash=S.books&&S.books.enabled?'dash':'home'; route();
}
{ const _cn=ACTS['co-new']; ACTS['co-new']=async function(){
    if(WB.data){ toast('Each rental is one company. To add another company, rent another system, then open it from your list.'); return; }
    const r=await _cn.apply(this,arguments);
    try{ if(WZ){ WZ.basis=WB.basis; WZ.country='OTHER'; if(WB.type==='npo'){ WZ.etype='npo'; WZ.vatReg=false; } } }catch(e){}
    return r; }; }
{ const _ci=ACTS['co-import']; ACTS['co-import']=function(){ if(WB.data){ toast('This rental already has its company.'); return; } return _ci.apply(this,arguments); }; }
PAGES.companies=async main=>{
  const u=WB.user||'';
  main.innerHTML=bkHead('Home','Your company','This company is kept safely on our server, saved as you work, and you can sign in from any computer or phone. Download a copy whenever you like: the file also opens in the Windows program.',
    `<button class="btn" data-act="co-export">Download this company</button><button class="btn" data-act="web-home">My companies</button><button class="btn" data-act="web-out">Sign out</button>`)
    +`<div class="steps cogrid"><div class="cocard cur"><span class="nm">${esc(S.company.name)}</span><span class="meta">${esc(WB.typeName||'')} · ${WB.basis==='usgaap'?'US GAAP':'IFRS'}</span><span class="meta">Signed in as ${esc(u)}</span><span>${pill('open','Open now')} ${WB.live===false?pill('neutral','View only'):''}</span></div></div>`
    +`<p class="small muted" style="max-width:640px;margin-top:14px">The kind of business and the basis of the books (IFRS or US GAAP) were chosen when this company was created and stay as they are. Each rental is one company: to run another company, rent another system.</p>`;
};
ACTS['web-home']=async()=>{ await saveNow(); WB.home(); };
ACTS['web-out']=async()=>{ await saveNow(); WB.signOut(); };
if(!WB.data){ location.hash='#wizard'; DEMO_T=Date.now()+86400000; }   // the placeholder company the wizard starts from is not shown as a demo

/* The US GAAP wording pass runs on page changes. Nudge the page once the company has opened so the
   menu and headings pick up the company's basis even when nothing else changes after the first draw. */
try{ [150,600,1500].forEach(ms=>setTimeout(()=>{ try{ const i=document.createElement('i'); i.hidden=true; document.body.appendChild(i); i.remove(); }catch(e){} },ms)); }catch(e){}

/* ===== Group accounts across the companies of one group =====
   Companies rented under the same group name can be pulled into the group consolidation: the other company's books are
   read from the server (read only) and become a subsidiary of this one, exactly as a Windows company file would. */
try{
  const hasGroup=()=>{ try{ return !!(WB.siblings&&WB.siblings.length)||!!(S&&S.group&&(S.group.entities||[]).length); }catch(e){ return false; } };
  const st=document.createElement('style'); st.id='web-group-nav'; document.head.appendChild(st);
  const navSync=()=>{ st.textContent=hasGroup()?'':'a[href="#group"],[data-p="group"]{display:none!important}'; };
  navSync(); setInterval(navSync,1000);
  const _ga=ACTS['grp-add'];
  ACTS['grp-add']=function(){ _ga.apply(this,arguments); try{
    const sib=WB.siblings||[]; const box=$('#modal .stack'); if(!box||!sib.length) return;
    box.insertAdjacentHTML('afterbegin',sib.map(x=>`<button class="cocard" data-act="grp-imp-web" data-id="${esc(x.id)}" style="text-align:left"><span class="nm">${icon('file','ic')} ${esc(x.name)}</span><span class="meta">A company in your group “${esc(WB.group)}”. Its books come across as they are now; reload whenever they change.</span></button>`).join('')); }catch(e){} };
  ACTS['grp-imp-web']=async a=>{ const id=a.dataset.id; try{
      toast('Reading the company…'); const o=await WB.fetchCompany(id); if(!o.company||!o.accounts) throw new Error('x'); delete o.format; delete o.savedAt;
      const s2=typeof bkNormalize==='function'?bkNormalize(o):o;
      if(s2.company.yearEnd.slice(5)!==S.company.yearEnd.slice(5)) toast('Note: '+s2.company.name+' has a different year end ('+fmtD(s2.company.yearEnd)+'). IFRS 10 allows up to three months’ difference, adjusted for significant transactions.');
      const imp=grpFromCompany(s2,S.company.yearEnd); const G=grpCfg(S); const ex=G.entities.find(e=>e.webId===id);
      if(ex&&!GRP_EDIT) GRP_EDIT=ex.id;
      grpSaveEntity(Object.assign({name:imp.name,source:'Web company '+s2.company.name,webId:id,importedAt:new Date().toISOString()},imp,{name:imp.name}));
      navSync();
    }catch(err){ console.error(err); toast('That company could not be read.'); } };
}catch(e){ console.error(e); }
