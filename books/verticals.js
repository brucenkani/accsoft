/* ===== Specialist modules: the All-in-One ERP carries every system =====
   The standalone systems for Healthcare & Clinics, Trust Accounting & Law Firms, Hotels & Guest Houses, Schools & Nurseries and
   Non-profit & NGO each add screens of their own on top of the common books. The All-in-One ERP holds all of them, so a business
   that is a clinic, a law firm, a guest house, a school or a non-profit finds exactly the same screens, words and reports there.
   They are switched on company by company (Specialist modules), so a trading company's menu is not cluttered with hotel rooms.
   A non-profit company has Grants & funds on from the start. Switching a module off only hides it: the records stay in the company file.
   Loaded after the layers, in the ERP only. */
(function(){
const ED=window.AFS_EDITION; if(!ED||ED.id!=='erp') return;
const LIST=[
  {id:'clinic',name:'Healthcare & Clinics',first:'clinic-appts',icon:'adjust',blurb:'Patients, appointments, visits billed in one step, claims to medical aids and insurers and what they pay, practitioners and their fee shares, medicine batches with expiry.'},
  {id:'trust',name:'Trust Accounting & Law Firms',first:'trust-matters',icon:'bank',blurb:'Matters, a trust ledger that cannot overdraw, fee transfers, time and costs billed to the client, trust reconciliation and balances.'},
  {id:'hotel',name:'Hotels & Guest Houses',first:'hotel-calendar',icon:'doc',blurb:'Room calendar, bookings, guest folio, deposits, check-in and check-out, housekeeping and occupancy.'},
  {id:'school',name:'Schools & Nurseries',first:'school-students',icon:'users',blurb:'Students in classes, the parents who pay, fee schedules, one-click term billing with sibling and bursary discounts, and fees owed.'},
  {id:'npo',name:'Non-profit & NGO',first:'funds',icon:'check',blurb:'Grants and programmes, restricted and accumulated funds, transfers between funds, and statements in income-and-expenditure words.'}
];
/* the report builder sources each module adds */
const SRC={clinic:['patients','visits'],trust:['matters','trustledger'],hotel:['reservations'],school:['students']};
const ALLSRC=(typeof RB_SRC!=='undefined'&&Array.isArray(RB_SRC))?RB_SRC.slice():null;
const nonprofit=()=>{ try{ return !!(S&&S.company&&ET().nonprofit); }catch(e){ return false; } };
const chosen=()=>{ const b=S&&S.books; return b&&Array.isArray(b.verticals)?b.verticals:[]; };
const auto=id=>id==='npo'&&nonprofit();
const on=id=>{ if(!S||!S.books||!S.books.enabled) return false; return auto(id)||chosen().includes(id); };
window.AFS_VERT={on,list:LIST};

function syncSources(){ if(!ALLSRC) return; const hide=new Set([].concat(...Object.values(SRC)));
  const keep=ALLSRC.filter(e=>!hide.has(e[0])||Object.keys(SRC).some(v=>on(v)&&SRC[v].includes(e[0])));
  RB_SRC.length=0; keep.forEach(e=>RB_SRC.push(e)); }

/* ---- menu: one entry, "Specialist", placed before the groups the switched-on modules add ---- */
{ const _mg=menuModel; menuModel=function(){ const M=_mg.apply(this,arguments); try{ syncSources();
    if(S&&S.books&&S.books.enabled&&!M.some(g=>g.id==='edvert')){ const g={id:'edvert',label:'Specialist',link:'verticals'}; const first=M.findIndex(x=>['clfront','trmat','hofront','scpeople','edfunds'].includes(x.id)); if(first>=0) M.splice(first,0,g); else M.push(g); } }catch(e){} return M; }; }

PAGES.verticals=main=>{
  const nOn=LIST.filter(v=>on(v.id)).length;
  const card=v=>{ const isOn=on(v.id), au=auto(v.id);
    return `<div class="card" style="margin-bottom:14px"><div class="bd" style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap">
      <span class="ed-ic">${icon(v.icon)}</span>
      <div style="flex:1 1 320px;min-width:0"><h2 style="margin:0 0 4px">${esc(v.name)}</h2><p class="muted" style="margin:0 0 6px">${esc(v.blurb)}</p>
        <p class="small" style="margin:0"><b>${isOn?'On for this company':'Off for this company'}</b>${au?' (this company is a non-profit, so it is on from the start)':''}</p></div>
      <div class="tools">${isOn?`<a class="btn pri" href="#${v.first}">Open</a>${au?'':`<button class="btn" data-act="vt-off" data-v="${v.id}">Switch off</button>`}`:`<button class="btn pri" data-act="vt-on" data-v="${v.id}">Switch on</button>`}</div>
    </div></div>`; };
  main.innerHTML=bkHead('Specialist','Specialist modules','Some kinds of business need screens of their own: patients and claims, trust money, bookings, students and fees, grants and funds. Switch on the ones this company needs. Everything else stays as it is.','')
    +`<div style="max-width:900px">${LIST.map(card).join('')}<p class="small muted">${nOn?'':'None are switched on for this company yet. '}Switching a module off only hides it: nothing you have recorded is deleted, and it is all there when you switch it on again. These are the same screens, words and reports as in the stand-alone systems for each kind of business, and the same company file opens in both.</p></div>`; };

ACTS['vt-on']=a=>{ const v=a.dataset.v; const b=S.books; b.verticals=Array.isArray(b.verticals)?b.verticals:[]; if(!b.verticals.includes(v)) b.verticals.push(v); try{ dirty(); }catch(e){} try{ renderShell(); }catch(e){} const m=LIST.find(x=>x.id===v); toast((m?m.name:'Module')+' is on. Look for it in the menu.'); rerender(); };
ACTS['vt-off']=a=>{ const v=a.dataset.v; const b=S.books; b.verticals=(Array.isArray(b.verticals)?b.verticals:[]).filter(x=>x!==v); try{ dirty(); }catch(e){} try{ renderShell(); }catch(e){} toast('Switched off. Your records are kept.'); rerender(); };
syncSources();
})();
