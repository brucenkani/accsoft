/* ===== Automations (31 Dec 2026) =====
   Five ready-made jobs a user switches on with a tick. Nothing here needs another program.
     1. Payment reminders: customers are emailed when an invoice is overdue by the chosen numbers of days.
     2. Monthly statements: customers who owe something are emailed a statement on the chosen day of the month.
     3. Business summary: the owner and administrators are emailed the figures every morning, or on Mondays.
     4. Payslips: when a pay run is finalised, each employee with an email address is sent their payslip.
     5. Month-end checklist: near each month end the closing tasks are put on the Tasks page.
   1 to 3 are sent by the server's daily run from a small set of figures ("the feed") that this file works out and sends after a
   save: who owes what, what is due, the week's totals. The same figures let connected apps (connect.js) read invoices with their
   totals. 4 and 5 happen here, while someone is working in the company. Balances come from bkOpenItems, as on the screens. */
(function(){
const AU_DEF=()=>({overdue:{on:false,days:[7,14,30]},stmt:{on:false,day:1},summary:{on:false,freq:'daily'},slips:{on:false},mend:{on:false,made:{}},api:false});
function AU(){ const B=BKS(); const d=AU_DEF(); const a=B.auto&&typeof B.auto==='object'?B.auto:(B.auto={}); Object.keys(d).forEach(k=>{ if(a[k]===undefined) a[k]=d[k]; else if(d[k]&&typeof d[k]==='object') a[k]=Object.assign({},d[k],a[k]); }); return a; }
window.AU=AU;
/* where the books are kept online: the web version (its own server calls) or, in BizFin-style hosting, a signed-in cloud company */
const lyWeb=()=>!!(window.AFS_WEB&&window.AFS_WEB.call&&window.AFS_WEB.id);
const lyCo=()=>lyWeb()?{id:window.AFS_WEB.id,pending:false,role:'owner'}:(typeof CO!=='undefined'?CO:null);
const lyOnline=()=>lyWeb()?window.AFS_WEB.live!==false:(typeof mvOnline==='function'&&mvOnline()&&!window.AFS_SELFHOST);
const lyApi=(m,p,b)=>lyWeb()?window.AFS_WEB.call(m,p.replace(/^companies\/[^/]+\//,''),b):api(m,p,b);
function bkCanServerMail(){ return lyWeb()?window.AFS_WEB.live!==false:true; }
window.lyWeb=lyWeb; window.lyCo=lyCo; window.lyOnline=lyOnline; window.lyApi=lyApi; if(typeof window.bkCanServerMail!=='function') window.bkCanServerMail=bkCanServerMail;
if(window.AFS_WEB&&window.AFS_WEB.save&&!window.AFS_WEB.__ly){ const _ws=window.AFS_WEB.save; window.AFS_WEB.__ly=1; window.AFS_WEB.save=function(){ const r=_ws.apply(this,arguments); try{ Promise.resolve(r).then(ok=>{ if(ok&&typeof auSoon==='function') auSoon(); }); }catch(e){} return r; }; }
const auOnline=()=>lyOnline()&&!(typeof PMB!=='undefined'&&PMB&&S===PMB.st);
const auServerOn=a=>!!(a.overdue.on||a.stmt.on||a.summary.on||(typeof window.crmMailOn==='function'&&window.crmMailOn()));   // the CRM's emails ride on the same figures (crm.js)
const emailOk=e=>/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(String(e||''));

/* ---------- the figures sent to the server ---------- */
function auFeed(){ const B=S.books, A=AU(), today=todayISO(), L=bkLedgerCached(S);
  const cn={}; (B.customers||[]).forEach(c=>{ cn[c.id]=c; }); const sn={}; (B.suppliers||[]).forEach(s=>{ sn[s.id]=s; });
  const ci=bkOpenItems(S,L,'c'), si=bkOpenItems(S,L,'s'); const ag=bkAging(ci,today).rows;
  const by={}; const bal={}, sbal={}; const openOf={};
  ci.forEach(i=>{ bal[i.contact]=r2((bal[i.contact]||0)+i.open); if(i.doc&&i.doc.id&&(i.type==='inv'||i.type==='obc')) openOf[i.doc.id]=i.open;
    if(i.open>0.004&&i.sign===1){ (by[i.contact]=by[i.contact]||[]).push({id:i.doc.id+(i.type==='jnl'?':'+i.date:''),no:i.doc.no||(i.type==='obc'?'Opening balance':'Journal'),date:i.date,due:i.due||i.date,total:r2(i.total),open:r2(i.open)}); } });
  si.forEach(i=>{ sbal[i.contact]=r2((sbal[i.contact]||0)+i.open); if(i.doc&&i.doc.id&&(i.type==='sinv'||i.type==='obs')) openOf[i.doc.id]=i.open; });
  const cust=Object.keys(by).filter(id=>cn[id]&&!cn[id].pos).map(id=>({id,name:cn[id].name||'',email:emailOk(cn[id].email)?String(cn[id].email).trim():'',bal:r2(bal[id]||0),age:(ag[id]||[0,0,0,0,0]).slice(0,5),open:by[id].sort((a,b)=>a.due<b.due?-1:1).slice(0,60)}))
    .sort((a,b)=>b.bal-a.bal).slice(0,500);
  Object.keys(bal).forEach(k=>{ if(Math.abs(bal[k])<0.005) delete bal[k]; }); Object.keys(sbal).forEach(k=>{ if(Math.abs(sbal[k])<0.005) delete sbal[k]; });
  /* the week and the month */
  const live=d=>d.status!=='draft'&&d.status!=='void'; const from7=addDays(today,-6), m0=today.slice(0,8)+'01';
  let sales7=0, salesMonth=0, in7=0, out7=0;
  const net=(t,d)=>{ try{ return bkFxTotals(B,d).net; }catch(e){ return 0; } };
  (B.docs.inv||[]).filter(live).forEach(d=>{ if(d.date>today) return; const v=d.date>=m0||d.date>=from7?net('inv',d):0; if(d.date>=from7) sales7+=v; if(d.date>=m0) salesMonth+=v; });
  (B.docs.crn||[]).filter(live).forEach(d=>{ if(d.date>today) return; const v=d.date>=m0||d.date>=from7?net('crn',d):0; if(d.date>=from7) sales7-=v; if(d.date>=m0) salesMonth-=v; });
  (B.docs.rcp||[]).filter(live).forEach(d=>{ if(d.date>=from7&&d.date<=today) in7+=bkNum(d.amount); });
  (B.docs.spay||[]).filter(live).forEach(d=>{ if(d.date>=from7&&d.date<=today) out7+=bkNum(d.amount); });
  let bank=0; (B.banks||[]).forEach(b=>{ if(b.acc) bank+=bkAccBalance(L,b.acc,today); });
  const sumOpen=(a,late)=>r2(a.reduce((s,i)=>s+((!late||(i.open>0&&i.due&&i.due<today))?i.open:0),0));
  const late=ci.filter(i=>i.open>0.004&&i.sign===1&&i.due&&i.due<today).sort((a,b)=>b.open-a.open).slice(0,5).map(i=>({name:(cn[i.contact]||{}).name||'',no:i.doc.no||'',due:i.due,open:r2(i.open)}));
  /* the lists connected apps read: the newest 1,000 posted invoices and supplier invoices, with totals and what is still owing */
  const idx=(t,pk,names)=>(B.docs[t]||[]).filter(live).slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,1000).map(d=>{ let T={net:0,tax:0,gross:0}; try{ T=bkFxTotals(B,d); }catch(e){} const o=r2(Math.max(0,openOf[d.id]||0));
    return {id:d.id,number:d.no||'',date:d.date,dueDate:d.due||d.date,partyId:d[pk]||'',party:(names[d[pk]]||{}).name||'',reference:String(d.ref||'').slice(0,100),net:r2(T.net),vat:r2(T.tax),total:r2(T.gross),outstanding:o,status:o<=0.004?'paid':((d.due||d.date)<today?'overdue':'open')}; });
  let tz=''; try{ tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''; }catch(e){}
  const b=(B.banks||[]).find(x=>x.id===((B.docTheme||{}).bank||''))||(B.banks||[]).find(x=>x.type==='bank');
  const bankTxt=b?[S.company.name,b.bank||b.name||'','Account '+(b.number||''),b.branch?'Branch code '+b.branch:''].filter(x=>x&&x!=='Account ').join('\n'):'';
  const F={v:1,tz,co:{name:S.company.name||'',email:emailOk(S.company.email)?S.company.email:'',cur:typeof cur$==='function'?cur$():'K',bank:bankTxt},
    on:{overdue:{on:!!A.overdue.on,days:(A.overdue.days||[]).map(Number).filter(n=>n>=1&&n<=365).slice(0,5)},stmt:{on:!!A.stmt.on,day:+A.stmt.day||1},summary:{on:!!A.summary.on,freq:A.summary.freq==='weekly'?'weekly':'daily'}},
    cust:(A.overdue.on||A.stmt.on)?cust:[],bal,sbal,crm:typeof window.crmFeed==='function'?window.crmFeed():null,
    sum:{sales7:r2(sales7),salesMonth:r2(salesMonth),in7:r2(in7),out7:r2(out7),bank:r2(bank),debtors:sumOpen(ci),debtorsOverdue:sumOpen(ci,true),creditors:sumOpen(si),creditorsOverdue:sumOpen(si,true),late},
    idx:A.api?{inv:idx('inv','cust',cn),bill:idx('sinv','supp',sn)}:{inv:[],bill:[]}};
  if(F.crm&&F.crm.on){ F.on.crm={daily:!!F.crm.on.daily,weekly:!!F.crm.on.weekly}; } return F; }
window.auFeed=auFeed;
let AU_T=null, AU_LAST='', AU_BUSY=false, AU_CO='', AU_FORCE=false;
async function auSend(force){ try{ if(!auOnline()||!S||!S.books||!S.books.enabled||S.isSample||!canEdit()) return false; const A=AU(); force=force||AU_FORCE; if(!force&&!auServerOn(A)&&!A.api&&!AU_LAST) return false;
    if(AU_BUSY) return false; if(lyCo()&&lyCo().pending) { auSoon(); return false; }
    if(AU_CO!==lyCo().id){ AU_CO=lyCo().id; AU_LAST=''; }
    const f=auFeed(); const h=JSON.stringify(f); if(h===AU_LAST&&!force) return true; AU_BUSY=true;
    try{ await lyApi('POST','companies/'+lyCo().id+'/auto/feed',{feed:f}); AU_LAST=h; AU_FORCE=false; return true; } finally{ AU_BUSY=false; }
  }catch(e){ console.error(e); return false; } }
function auSoon(ms){ clearTimeout(AU_T); AU_T=setTimeout(()=>auSend(false),ms||6000); }
window.auSoon=auSoon; window.auSend=auSend;
/* after every save to the server, send the figures if they changed */
if(typeof cloudSaveNow==='function'){ const _c=cloudSaveNow; cloudSaveNow=async function(){ const r=await _c.apply(this,arguments); try{ if(lyCo()&&!lyCo().pending) auSoon(); }catch(e){} return r; }; }

/* ---------- 4. payslips when a pay run is finalised ---------- */
if(ACTS['pr-final']){ const _f=ACTS['pr-final']; ACTS['pr-final']=function(){ let d=null, was=''; try{ d=prDoc(); was=d?d.status:''; }catch(e){} const r=_f.apply(this,arguments);
  try{ if(d&&was==='draft'&&d.status==='final'&&!d.mailed&&AU().slips.on&&auOnline()&&typeof bkCanServerMail==='function'&&bkCanServerMail()&&bkMailCo()){ const B=BKS();
      const n=d.lines.filter(l=>{ const e=B.employees.find(x=>x.id===l.emp); return e&&emailOk(e.email); }).length;
      if(n) setTimeout(()=>{ try{ toast('Emailing '+n+' payslip'+(n===1?'':'s')+'…'); ACTS['pr-mail-go']({}); }catch(e){ console.error(e); } },500);
      else toast('Pay run finalised. No employee on it has an email address, so no payslips were emailed.'); } }catch(e){ console.error(e); }
  return r; }; }

/* ---------- 5. month-end checklist ---------- */
function auMonthEnd(){ try{ if(typeof S==='undefined'||!S||S.isSample||!S.books||!S.books.enabled||!canEdit()) return 0; const A=AU(); if(!A.mend.on) return 0; const b=bizData(); if(b.private) return 0;
    const today=todayISO(); const B=S.books; const ym=today.slice(0,7); const end=monthEnd(+ym.slice(0,4),+ym.slice(5,7));
    /* from five days before the month end; and for last month, up to the 10th, if it was missed */
    const todo=[]; if(today>=addDays(end,-5)) todo.push([ym,end]); const prevEnd=addDays(ym+'-01',-1), pym=prevEnd.slice(0,7); if(+today.slice(8,10)<=10) todo.push([pym,prevEnd]);
    let n=0; A.mend.made=A.mend.made&&typeof A.mend.made==='object'?A.mend.made:{};
    todo.forEach(([m,me])=>{ if(A.mend.made[m]||me<B.startDate||(A.mend.since&&m<A.mend.since)) return; const lab=typeof periodLabel==='function'?periodLabel(m):m;
      const T=[['Reconcile every bank and cash account to its statement for '+lab,3],['Enter supplier invoices still outstanding for '+lab,3],['Review what customers owe and follow up overdue invoices',4]];
      if((B.items||[]).some(i=>i&&i.type==='stock'&&i.active!==false)) T.push(['Count stock and post adjustments for '+lab,2]);
      if((B.employees||[]).some(e=>e&&e.active!==false&&!e.end)) T.push(['Check the '+lab+' pay run is finalised and paid',2]);
      T.push(['Post month-end journals for '+lab+': accruals, prepayments and depreciation',5]); T.push(['Review the '+lab+' management accounts, then lock the month',7]);
      T.forEach(([title,days])=>{ b.tasks.push({id:pmId(),done:false,created:today,title,due:addDays(me,days),repeat:'none',who:'',notes:'Created by the month-end checklist automation.',auto:'mend:'+m}); n++; });
      A.mend.made[m]=today; });
    Object.keys(A.mend.made).sort().slice(0,-24).forEach(k=>delete A.mend.made[k]);
    if(n){ bizChanged(); toast('The month-end checklist was added to Tasks: '+n+' tasks.'); } return n; }catch(e){ console.error(e); return 0; } }
window.auMonthEnd=auMonthEnd;
let AU_S=null; { const _r=route; route=function(){ const x=_r.apply(this,arguments); try{ if(typeof S!=='undefined'&&S&&S!==AU_S){ AU_S=S; setTimeout(()=>{ auMonthEnd(); const A=S&&S.books&&S.books.enabled?AU():null; if(A&&(auServerOn(A)||A.api)) auSoon(4000); },900); } }catch(e){ console.error(e); } return x; }; }

/* ---------- the page ---------- */
if(typeof ACC_PAGE_FIX!=='undefined') ACC_PAGE_FIX.automate='settings';
{ const _mm=menuModel; menuModel=function(){ const M=_mm.apply(this,arguments); try{ const acct=M.find(g=>g.id==='acct'); if(acct&&!acct.cols[0].items.some(i=>i[0]==='automate')) acct.cols[0].items.push(['automate','Automations','Reminders, statements and payslips sent for you','run']); }catch(e){} return M; }; }
let AU_STAT=null, AU_STAT_CO='';
function auCard(k,title,what,on,opts,note){ return `<div class="card au-card${on?' on':''}" data-au="${k}"><div class="hd"><h2>${esc(title)}</h2><label class="au-sw"><input type="checkbox" data-auk="${k}" aria-label="${esc(title)}" ${on?'checked':''}> ${on?'On':'Off'}</label></div><div class="bd"><p>${what}</p>${opts||''}${note?`<p class="small muted au-note">${note}</p>`:''}</div></div>`; }
PAGES.automate=main=>{ const A=AU(), B=BKS(); const online=auOnline(); const mailOk=online&&typeof bkCanServerMail==='function'&&bkCanServerMail();
  const noMail=(B.customers||[]).filter(c=>c&&!c.pos&&c.active!==false&&!emailOk(c.email)).length, allC=(B.customers||[]).filter(c=>c&&!c.pos&&c.active!==false).length;
  const empNo=(B.employees||[]).filter(e=>e&&e.active!==false&&!e.end&&!emailOk(e.email)).length;
  const days=(A.overdue.days||[]).join(', ');
  const dayOpt=Array.from({length:28},(_,i)=>i+1).map(n=>`<option value="${n}" ${+A.stmt.day===n?'selected':''}>${n}</option>`).join('')+`<option value="31" ${+A.stmt.day>=29?'selected':''}>Last day</option>`;
  const off=!online?`<div class="issue info" style="margin-bottom:14px"><div><b>The emailed automations work when the company is kept online.</b> ${typeof DESKTOP!=='undefined'&&DESKTOP?'This company is kept on this computer. The month-end checklist works here; reminders, statements, the summary and payslips are emailed from the online version.':'Sign in and open a company kept online to switch them on.'}</div></div>`:'';
  const dis=online?'':'disabled';
  main.innerHTML=bkHead('Accounting','Automations','Jobs Accounting Software does without being asked. Switch on the ones that suit the business; each can be switched off again at any time.')+off+`<div class="au-grid">`
   +auCard('overdue','Payment reminders to customers','When an invoice is overdue, the customer is emailed a reminder listing what is overdue and how to pay. A customer gets one email for all their overdue invoices.',A.overdue.on,
     `<div class="field au-f"><label for="au-days">Remind when overdue by (days)</label><input class="inp" id="au-days" value="${esc(days)}" inputmode="numeric" placeholder="7, 14, 30" ${dis}><span class="hint">Up to five numbers, with commas. Each invoice is reminded once at each.</span></div>`,
     allC?`${noMail?`<b>${noMail}</b> of ${allC} customers ${noMail===1?'has':'have'} no email address and will not be reminded. `:''}Replies go to ${esc(emailOk(S.company.email)?S.company.email:'the company owner')}.`:'')
   +auCard('stmt','Monthly statements to customers','Once a month every customer who owes something is emailed a statement: each unpaid invoice, the ageing and how to pay.',A.stmt.on,
     `<div class="field au-f"><label for="au-sday">Send on day of the month</label><select class="inp" id="au-sday" ${dis}>${dayOpt}</select></div>`,'Customers with nothing owing, or no email address, are left out.')
   +auCard('summary','Business summary by email','The owner and administrators get the figures by email in the morning: sales, money in and out, bank and cash, what customers owe and what is owed to suppliers, with the largest overdue invoices.',A.summary.on,
     `<div class="field au-f"><label for="au-freq">How often</label><select class="inp" id="au-freq" ${dis}><option value="daily" ${A.summary.freq!=='weekly'?'selected':''}>Every morning</option><option value="weekly" ${A.summary.freq==='weekly'?'selected':''}>Mondays</option></select></div>`,'The figures are as the books were last saved.')
   +auCard('slips','Payslips when a pay run is finalised','When a pay run is finalised, each employee is emailed their own payslip as a PDF straight away.',A.slips.on,'',(B.employees||[]).length?(empNo?`<b>${empNo}</b> employee${empNo===1?' has':'s have'} no email address and will be left out.`:'Every active employee has an email address.'):'')
   +auCard('mend','Month-end checklist','Five days before each month end the closing tasks are put on the Tasks page with due dates: bank reconciliations, supplier invoices, debtors, stock, payroll, journals and the management accounts. With task reminder emails on, the people responsible are reminded.',A.mend.on,'','The tasks are added the next time someone opens the company on or after that day. Tax deadlines are already on the Tasks page.')
   +`</div><div class="card" style="margin-top:16px"><div class="hd"><h2>What was sent</h2></div><div class="bd" id="au-log"><p class="muted">${online?'Loading…':'Nothing is sent from a company kept on this computer.'}</p></div></div>`
   +`<p class="small muted" style="margin-top:12px">Reminders, statements and the summary go out once a day after 7 in the morning. Emails to customers come from ${esc(S.company.name)}, and at most 150 are sent a day. To link other programs, see <a href="#connect">Connected apps</a>.</p>`;
  if(!mailOk&&online){ const l=main.querySelector('#au-log'); if(l) l.innerHTML='<p class="muted">This server cannot send email yet.</p>'; }
  if(online){ const id=lyCo().id; const show=d=>{ const l=document.getElementById('au-log'); if(!l||cur!=='automate') return; const rows=(d.log||[]).map(x=>`<tr><td>${esc(new Date(x.created_at*1000).toLocaleString([], {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}))}</td><td>${esc(x.detail||'')}</td></tr>`).join('');
      l.innerHTML=rows?`<div class="tblwrap"><table class="grid nosmart"><thead><tr><th>When</th><th>What</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="muted">Nothing has been sent yet.</p>'; };
    if(AU_STAT&&AU_STAT_CO===id) show(AU_STAT); lyApi('GET','companies/'+id+'/auto').then(d=>{ AU_STAT=d; AU_STAT_CO=id; show(d); }).catch(()=>{ const l=document.getElementById('au-log'); if(l&&!AU_STAT) l.innerHTML='<p class="muted">The list could not be loaded.</p>'; }); } };
function auChanged(msg){ AU_FORCE=true; dirty(); if(msg) toast(msg); rerender(); auSoon(2500); }
window.auForce=()=>{ AU_FORCE=true; auSoon(1500); };
document.addEventListener('change',e=>{ const t=e.target; if(!t||cur!=='automate') return; const A=AU();
  if(t.dataset&&t.dataset.auk){ const k=t.dataset.auk, on=t.checked; if(!canEdit()){ t.checked=!on; toast('Only someone who can change company settings can switch automations.'); return; }
    if(on&&k!=='mend'&&!auOnline()){ t.checked=false; toast('This one is emailed from the online version of Accounting Software.'); return; }
    if(on&&(k==='overdue'||k==='stmt')&&!(BKS().customers||[]).some(c=>c&&!c.pos&&emailOk(c.email))){ t.checked=false; modal('No customer has an email address','<p>Reminders and statements are sent by email. Add an email address to at least one customer first, under <b>Sales › Customers</b>.</p>','<button class="btn pri" data-act="close-modal">Close</button>'); return; }
    A[k].on=on; if(k==='mend'&&on){ A.mend.since=todayISO().slice(0,7); } if(k==='slips'&&on) A.slips.since=todayISO();
    const L={overdue:'Payment reminders',stmt:'Monthly statements',summary:'The business summary',slips:'Emailing payslips',mend:'The month-end checklist'}[k];
    auChanged(L+(on?' switched on.':' switched off.')); if(k==='mend'&&on) setTimeout(auMonthEnd,300); return; }
  if(t.id==='au-days'){ const n=[...new Set(String(t.value).split(/[^0-9]+/).map(Number).filter(x=>x>=1&&x<=365))].sort((a,b)=>a-b).slice(0,5); if(!n.length){ toast('Enter at least one number of days, such as 7.'); t.value=(A.overdue.days||[]).join(', '); return; } A.overdue.days=n; auChanged('Reminder days saved: '+n.join(', ')+'.'); }
  if(t.id==='au-sday'){ A.stmt.day=Math.max(1,Math.min(31,+t.value||1)); auChanged('Statement day saved.'); }
  if(t.id==='au-freq'){ A.summary.freq=t.value==='weekly'?'weekly':'daily'; auChanged('Saved.'); } });
})();
