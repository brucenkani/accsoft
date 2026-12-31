/* ===== Trust Accounting & Law Firms =====
   The trust layer of the Trust Accounting & Law Firms system (store/catalog.py, id "trust"). It runs only in that system.
   It is for any business that holds money for clients and must account for it separately from its own: law firms and conveyancers first,
   and also estate and letting agents, escrow and collection agents, and anyone who keeps client funds.
   The trust bank account is a bank account of the books, and the money owed to clients is one liability account, so the firm's own accounts, payroll,
   tax and statements work as usual beside it. What this file adds is the client-by-client ledger on top of those two accounts:
   matters, receipts into trust, payments out, fee transfers against a fee note, time and costs, fee notes, and the three-way reconciliation.
   Everything is generic: no country, law society, rule book or tax is built in. The words (client, matter, fee earner), the kinds of matter,
   the time unit, the rates, the taxes and the extra fields are all the firm's own, from Customise and Trust settings. */
(function(){
const ED=window.AFS_EDITION; const VID='trust'; if(!ED||(ED.id!==VID&&ED.id!=='erp')) return;
/* In the trust system this layer is always on. In the All-in-One ERP it is on for a company that has switched it on (Specialist modules), and off everywhere else. */
const ON=()=>ED.id===VID||!!(window.AFS_VERT&&window.AFS_VERT.on(VID));

/* ---------- data ---------- */
const KINDS0='Conveyancing\nLitigation\nCommercial\nEstates and wills\nFamily\nOther';
const DEF={client:'Client',matter:'Matter',earner:'Fee earner',kinds:KINDS0,unit:6,defRate:0,dormant:180,bank:'',trustBank:'',trustAcc:'',feeAcc:'',feeTax:'',seq:{mat:0,trn:0,tim:0,rec:0}};
const KEYS=['matters','earners','ledger','work','recons'];
const CL=()=>{ const B=BKS(); const c=B.trust||(B.trust={}); KEYS.forEach(k=>{ if(!Array.isArray(c[k])) c[k]=[]; }); c.cfg=Object.assign({},DEF,c.cfg||{}); c.cfg.seq=Object.assign({mat:0,trn:0,tim:0,rec:0},c.cfg.seq||{});
  const g=c.cfg; if(!g.trustAcc&&(S.accounts||[]).some(a=>a.acc==='BS-1340')) g.trustAcc='BS-1340';
  if(!g.trustBank){ const b=(B.banks||[]).find(x=>x.acc==='BS-BT'); if(b) g.trustBank=b.id; }
  return c; };
const CFG=()=>CL().cfg;
const nm=v=>Math.round((parseFloat(String(v==null?'0':v).replace(/[^0-9.\-]/g,''))||0)*100)/100;
const today=()=>todayISO();
const addDays=(iso,n)=>{ const d=new Date(iso+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const diffDays=(a,b)=>Math.round((new Date(a+'T00:00:00Z')-new Date(b+'T00:00:00Z'))/86400000);
const monthStart=iso=>iso.slice(0,8)+'01';
const byId=(a,id)=>a.find(x=>x.id===id);
const cust=id=>byId(BKS().customers,id);
const matOf=id=>byId(CL().matters,id);
const earnOf=id=>byId(CL().earners,id);
const takeSeq=(k,prefix)=>{ const c=CFG(); c.seq[k]=(c.seq[k]||0)+1; return prefix+String(c.seq[k]).padStart(4,'0'); };
const accOpts=(sel,roles)=>{ const cls=new Map((S.classes||[]).map(c=>[c.code,c.role])); return '<option value=""></option>'+S.accounts.filter(a=>!roles||roles.includes(cls.get(a.cls))).map(a=>`<option value="${esc(a.acc)}"${a.acc===sel?' selected':''}>${esc(a.acc+' '+a.desc)}</option>`).join(''); };
const bankOpts=sel=>'<option value=""></option>'+BKS().banks.map(b=>`<option value="${esc(b.id)}"${b.id===sel?' selected':''}>${esc(b.name)}</option>`).join('');
const taxOpts=sel=>((BKS().taxCodes)||[]).filter(t=>t.sales!==false).map(t=>`<option value="${esc(t.code)}"${t.code===sel?' selected':''}>${esc(t.code+' '+(t.rate||0)+'%')}</option>`).join('');
const fld=(id,label,inner,wide)=>`<div class="field${wide?' wide':''}"><label for="${id}">${esc(label)}</label>${inner}</div>`;
const inp=(id,name,val,ph,extra)=>`<input class="inp" id="${id}" name="${name}" value="${esc(val==null?'':val)}" placeholder="${esc(ph||'')}" ${extra||''}>`;
const sel=(id,name,opts)=>`<select class="inp" id="${id}" name="${name}">${opts}</select>`;
const mOpt=(arr,cur,none)=>(none?`<option value="">${esc(none)}</option>`:'')+arr.map(([v,l])=>`<option value="${esc(v)}"${v===cur?' selected':''}>${esc(l)}</option>`).join('');
const needBooks=()=>!!(S&&S.books&&S.books.enabled);
const fv=f=>Object.fromEntries(new FormData(f));
const kv=(k,v)=>v?`<div><div class="small muted">${esc(k)}</div><div>${v}</div></div>`:'';
const nilTax=()=>{ const B=BKS(); return (B.taxCodes.find(t=>t.kind==='none')||B.taxCodes.find(t=>!bkNum(t.rate))||{}).code||'N'; };
try{ [['matters','Matters'],['earners','Fee earners']].forEach(p=>{ if(typeof CF_FOR!=='undefined'&&!CF_FOR.some(x=>x[0]===p[0])) CF_FOR.push(p); }); }catch(e){}
const cfHTML=(kind,rec)=>{ try{ const d=cfDefs(kind); if(!d.length) return ''; const cf=(rec&&rec.cf)||{}; return d.map(f=>fld('cf-'+f.id,f.label+(f.req?' *':''),cfInput(f,cf[f.id],false))).join(''); }catch(e){ return ''; } };
const cfRead=(form,kind,rec)=>{ try{ rec.cf=rec.cf||{}; form.querySelectorAll('[data-cf]').forEach(el=>{ rec.cf[el.dataset.cf]=el.value; }); return cfDefs(kind).filter(f=>f.req&&!String(rec.cf[f.id]==null?'':rec.cf[f.id]).trim()).map(f=>f.label); }catch(e){ return []; } };
const plural=w=>/y$/i.test(w)?w.slice(0,-1)+'ies':w+'s';
const W_=()=>{ const c=CFG(); return {cl:c.client,cls:plural(c.client),m:c.matter,ms:plural(c.matter),fe:c.earner,fes:plural(c.earner)}; };
const kinds=()=>String(CFG().kinds||'').split('\n').map(x=>x.trim()).filter(Boolean);

/* ---------- the trust ledger ---------- */
const SIGN={rcv:1,xin:1,pay:-1,fee:-1,xout:-1};
const TYPENAME={rcv:'Received into trust',pay:'Paid out of trust',fee:'Fees transferred to the firm',xin:'Moved in from another '+'matter',xout:'Moved out to another matter'};
const live=e=>!e.void;
const entriesOf=(mid,upto)=>CL().ledger.filter(e=>live(e)&&(!mid||e.matter===mid)&&(!upto||e.date<=upto));
const balOf=(mid,upto)=>r2(entriesOf(mid,upto).reduce((s,e)=>s+SIGN[e.type]*e.amount,0));
const totalTrust=upto=>r2(entriesOf('',upto).reduce((s,e)=>s+(e.type==='xin'||e.type==='xout'?0:SIGN[e.type]*e.amount),0));
const lastMove=mid=>{ const e=entriesOf(mid).sort((a,b)=>a.date<b.date?1:-1)[0]; return e?e.date:''; };
const gl=(acc,date)=>bkAccBalance(L_(),acc,date||'');
const glBank=date=>{ const b=byId(BKS().banks,CFG().trustBank); return b?gl(b.acc,date):0; };
const glOwed=date=>r2(-gl(CFG().trustAcc,date));
const setupOK=()=>{ const c=CFG(); return !!(c.trustBank&&c.trustAcc); };
const needSetup=main=>{ if(setupOK()) return false; main.innerHTML=bkHead('Trust','Set up the trust account','The trust account is kept apart from the firm\'s own money.','')+`<div class="card"><div class="bd"><p>Before money can be received into trust, the books need a <b>trust bank account</b> and an account for <b>money held for clients</b>. They are created for you.</p><button class="btn pri" data-act="ts-setup">Set up the trust account</button> <a class="btn" href="#trust-settings">Choose my own accounts</a></div></div>`; return true; };
ACTS['ts-setup']=()=>{ const B=BKS(), c=CFG(); const ensure=(acc,desc,cls)=>{ if(!S.accounts.some(a=>a.acc===acc)) S.accounts.push({acc,desc,cls}); };
  if(!(S.classes||[]).some(x=>x.code==='B-13TG')) S.classes.push({code:'B-13TG',desc:'Money held for clients',role:'pay',cat:'bs',fn:'',nature:''});
  ensure('BS-BT','Trust bank account','B-06G'); ensure('BS-1340','Money held for clients','B-13TG');
  let b=B.banks.find(x=>x.acc==='BS-BT'); if(!b){ b={id:bkNewId('B'),name:'Trust bank account',acc:'BS-BT',type:'bank'}; B.banks.push(b); }
  c.trustBank=b.id; c.trustAcc='BS-1340'; dirty(); bkInvalidate(); rerender(); toast('The trust account is ready.'); };
const bankName=id=>(byId(BKS().banks,id)||{}).name||'';

/* a movement of trust money is one line in the client ledger and one document in the books */
const postBank=(dir,date,amount,payee,ref)=>{ const B=BKS(), c=CFG(); const d={id:bkNewId('bnk'),no:bkTakeNo('bank'),date,bank:c.trustBank,dir,payee:payee||'',ref:ref||'',lines:[{acc:c.trustAcc,desc:ref||'Client trust money',amount,tax:nilTax()}],status:'posted',trust:true}; docsOf('bank').push(d); bkAudit('add','bank',d,amount); return d; };
const addEntry=(o)=>{ const C=CL(); const e=Object.assign({id:bkNewId('TL'),no:takeSeq('trn','TRN')},o); C.ledger.push(e); return e; };
const lockMsg=date=>bkLocked(date)?'That date is in a locked period.':'';
const matTitle=m=>m?(m.no+' · '+((cust(m.client)||{}).name||'')+' · '+m.title):'';

/* =====================================================================================================================
   Settings
   ===================================================================================================================== */
PAGES['trust-settings']=main=>{ const c=CFG();
  main.innerHTML=bkHead('Trust','Trust settings','Your words, your defaults and the accounts the trust account uses. Nothing here is tied to a country or a law society.','')+
  `<div class="card"><form class="form" id="ts-f" novalidate style="padding:18px 22px">
   <h3 style="margin:0 0 10px">What you call things</h3>
   ${fld('ts-cl','A client is called',inp('ts-cl','client',c.client))}${fld('ts-m','A matter is called',inp('ts-m','matter',c.matter))}${fld('ts-fe','A fee earner is called',inp('ts-fe','earner',c.earner))}
   ${fld('ts-k','Kinds of matter (one on each line)',`<textarea class="inp" id="ts-k" name="kinds" rows="6">${esc(c.kinds)}</textarea>`,true)}
   <h3 style="margin:18px 0 10px">Time and fees</h3>
   ${fld('ts-u','Time is recorded in units of (minutes)',inp('ts-u','unit',c.unit,'','inputmode="numeric"'))}${fld('ts-r','Usual hourly rate',inp('ts-r','defRate',c.defRate,'','inputmode="decimal"'))}
   ${fld('ts-d','A balance with no movement for this many days is flagged as dormant',inp('ts-d','dormant',c.dormant,'','inputmode="numeric"'))}${fld('ts-ft','Tax on fee notes',sel('ts-ft','feeTax',mOpt(((BKS().taxCodes)||[]).filter(t=>t.sales!==false).map(t=>[t.code,t.code+' '+(t.rate||0)+'%']),c.feeTax,'No tax')))}
   <h3 style="margin:18px 0 10px">Accounts</h3>
   ${fld('ts-tb','The trust bank account',sel('ts-tb','trustBank',bankOpts(c.trustBank)),true)}
   ${fld('ts-ta','Money held for clients (the account that always equals what clients are owed)',sel('ts-ta','trustAcc',accOpts(c.trustAcc,['pay'])),true)}
   ${fld('ts-bk','The firm\'s own bank account that receives fees moved out of trust',sel('ts-bk','bank',bankOpts(c.bank)),true)}
   ${fld('ts-fa','Fee income account',sel('ts-fa','feeAcc',accOpts(c.feeAcc,['revenue','opinc'])),true)}
   <p class="small muted wide">Trust money must never be used for the firm's own spending. The program stops a payment or a fee transfer that is more than a client's balance.</p>
   </form><div class="actionbar" style="padding:12px 22px"><button class="btn pri" data-act="ts-save">Save settings</button></div></div>`; };
ACTS['ts-save']=()=>{ const f=$('#ts-f'); const v=fv(f); const c=CFG(); ['client','matter','earner'].forEach(k=>{ c[k]=String(v[k]||'').trim()||DEF[k]; });
  c.kinds=String(v.kinds||'').split('\n').map(x=>x.trim()).filter(Boolean).join('\n')||KINDS0; c.unit=Math.max(1,Math.round(nm(v.unit))||6); c.defRate=Math.max(0,nm(v.defRate)); c.dormant=Math.max(1,Math.round(nm(v.dormant))||180);
  c.feeTax=v.feeTax||''; c.trustBank=v.trustBank||''; c.trustAcc=v.trustAcc||''; c.bank=v.bank||''; c.feeAcc=v.feeAcc||''; dirty(); bkInvalidate(); toast('Saved.'); };

/* =====================================================================================================================
   Fee earners
   ===================================================================================================================== */
PAGES['trust-earners']=main=>{ const C=CL(), W=W_(); const m0=monthStart(today());
  listPage(main,{eyebrow:'Firm',title:W.fes,sub:'The people who record time and own matters. Each has an hourly rate that is offered when they record time.',
    tools:`<button class="btn pri" data-act="fe-edit">New ${esc(W.fe.toLowerCase())}</button>`,rows:C.earners.slice().sort((a,b)=>a.name.localeCompare(b.name)),text:p=>p.name+' '+(p.role||''),href:()=>'trust-earners',
    cols:[{h:'Name',f:p=>`<b>${esc(p.name)}</b>${p.active===false?' '+pill('neutral','Inactive'):''}<div class="small muted">${esc(p.role||'')}</div>`},{h:'Hourly rate',n:1,v:p=>p.rate||0,f:p=>fmtM(p.rate||0)},
      {h:'Hours this month',n:1,v:p=>hoursOf(p.id,m0),f:p=>hoursOf(p.id,m0)},{h:'Unbilled value',n:1,v:p=>unbilledOf(p.id),f:p=>fmtM(unbilledOf(p.id))},{h:'',f:p=>`<button class="btn sm ghost" data-act="fe-edit" data-id="${esc(p.id)}">Edit</button>`}],
    emptyTitle:'No '+W.fes.toLowerCase()+' yet',emptyBody:'Add the lawyers and staff who record time.',emptyBtn:`<button class="btn pri" data-act="fe-edit">New ${esc(W.fe.toLowerCase())}</button>`}); };
const hoursOf=(id,from)=>r2(CL().work.filter(w=>w.earner===id&&w.type==='time'&&w.date>=from).reduce((s,w)=>s+nm(w.hours),0));
const unbilledOf=id=>r2(CL().work.filter(w=>w.earner===id&&!w.inv).reduce((s,w)=>s+workValue(w),0));
const workValue=w=>w.type==='time'?r2(nm(w.hours)*nm(w.rate)):nm(w.amount);
ACTS['fe-edit']=a=>{ const p=byId(CL().earners,a.dataset.id)||{id:'',name:'',role:'',rate:CFG().defRate,active:true}; const W=W_();
  modal(p.id?'Edit '+W.fe.toLowerCase():'New '+W.fe.toLowerCase(),`<form class="form" id="fe-f" novalidate>${fld('fe-n','Name',inp('fe-n','name',p.name),true)}${fld('fe-r','Role',inp('fe-r','role',p.role,'Partner, associate, paralegal…'))}${fld('fe-h','Hourly rate',inp('fe-h','rate',p.rate,'','inputmode="decimal"'))}
   ${cfHTML('earners',p)}<label class="chk"><input type="checkbox" name="active"${p.active!==false?' checked':''}> Active (an inactive one is not offered when recording time)</label></form>`,
   `<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="fe-save" data-id="${esc(p.id)}">Save</button>`); };
ACTS['fe-save']=a=>{ const f=$('#fe-f'), v=fv(f), L=CL().earners; const name=String(v.name||'').trim(); if(!name) return formErr(f,'Enter a name.'); let p=byId(L,a.dataset.id)||{id:bkNewId('FE'),cf:{}}; const m=cfRead(f,'earners',p); if(m.length) return formErr(f,'Fill in: '+m.join(', ')+'.');
  Object.assign(p,{name,role:String(v.role||'').trim(),rate:Math.max(0,nm(v.rate)),active:!!f.querySelector('[name=active]').checked}); if(!byId(L,p.id)) L.push(p); dirty(); closeModal(); rerender(); toast('Saved.'); };

/* =====================================================================================================================
   Matters
   ===================================================================================================================== */
const feeNotes=mid=>docsOf('inv').filter(d=>d.matter===mid&&d.status!=='void'&&d.status!=='draft');
let OPEN_M=null; const openOf=()=>{ OPEN_M=new Map(); bkOpenItems(S,L_(),'c').forEach(i=>{ if(i.type==='inv') OPEN_M.set(i.doc.id,i.open); }); return OPEN_M; };
const feesOwed=(mid,M)=>{ const m=M||openOf(); return r2(feeNotes(mid).reduce((s,d)=>s+(m.get(d.id)||0),0)); };
const unbilledMat=mid=>r2(CL().work.filter(w=>w.matter===mid&&!w.inv).reduce((s,w)=>s+workValue(w),0));
const matPill=m=>m.status==='closed'?pill('neutral','Closed'):pill('ok','Open');
PAGES['trust-matters']=main=>{ const C=CL(), W=W_(); if(needSetup(main)) return; const M=openOf();
  const rows=C.matters.map(m=>Object.assign({},m,{cname:(cust(m.client)||{}).name||'',bal:balOf(m.id),ub:unbilledMat(m.id),owed:feesOwed(m.id,M)})).sort((a,b)=>b.no.localeCompare(a.no));
  listPage(main,{eyebrow:W.ms,title:W.ms,sub:'Every '+W.m.toLowerCase()+', what is held in trust for it, work not yet billed and fees still owed. Open one to see its whole story.',
    tools:`<button class="btn pri" data-act="mt-edit">New ${esc(W.m.toLowerCase())}</button>`,rows,text:m=>[m.no,m.cname,m.title,m.kind].join(' '),href:m=>'trust-matter.'+m.id,total:m=>m.bal,
    filters:[['all','All'],['open','Open',m=>m.status!=='closed'],['held','Money in trust',m=>m.bal>0.004],['ub','Work to bill',m=>m.ub>0.004],['owed','Fees owed',m=>m.owed>0.004],['closed','Closed',m=>m.status==='closed']],defFilter:'open',
    cols:[{h:'Ref',f:m=>`<span class="code">${esc(m.no)}</span>`},{h:W.cl,f:m=>esc(m.cname),cls:'strong'},{h:W.m,f:m=>esc(m.title)+(m.kind?`<div class="small muted">${esc(m.kind)}</div>`:'')},{h:W.fe,f:m=>esc((earnOf(m.earner)||{}).name||''),cls:'dim'},
      {h:'In trust',n:1,v:m=>m.bal,f:m=>m.bal?`<b>${fmtM(m.bal)}</b>`:''},{h:'Work to bill',n:1,v:m=>m.ub,f:m=>m.ub?fmtM(m.ub):''},{h:'Fees owed',n:1,v:m=>m.owed,f:m=>m.owed?fmtM(m.owed):''},{h:'Status',f:m=>matPill(m)}],
    emptyTitle:'No '+W.ms.toLowerCase()+' yet',emptyBody:'Open a '+W.m.toLowerCase()+' for each piece of work. Money received for it is then kept in its own trust ledger.',emptyBtn:`<button class="btn pri" data-act="mt-edit">New ${esc(W.m.toLowerCase())}</button>`}); };
ACTS['mt-edit']=a=>{ const C=CL(), W=W_(); const m=byId(C.matters,a.dataset.id)||{id:'',client:'',title:'',kind:kinds()[0]||'',earner:((C.earners.find(x=>x.active!==false))||{}).id||'',opened:today(),notes:''};
  const cs=BKS().customers.filter(c=>c.active!==false).sort((x,y)=>x.name.localeCompare(y.name));
  modal(m.id?'Edit '+W.m.toLowerCase():'New '+W.m.toLowerCase(),`<form class="form" id="mt-f" novalidate>
   ${fld('mt-c',W.cl,`<select class="inp" id="mt-c" name="client" ${m.id?'disabled':''}>${m.id?'':'<option value="">Choose, or add a new one below</option>'}${cs.map(c=>`<option value="${esc(c.id)}"${c.id===m.client?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`,true)}
   ${m.id?'':fld('mt-nc','Or the name of a new '+W.cl.toLowerCase(),inp('mt-nc','newClient',''),true)}
   ${fld('mt-t','What it is about',inp('mt-t','title',m.title,'e.g. Purchase of 12 Oak Road'),true)}
   ${fld('mt-k','Kind',sel('mt-k','kind',mOpt(kinds().map(k=>[k,k]),m.kind)))}${fld('mt-e',W.fe,sel('mt-e','earner',mOpt(C.earners.filter(x=>x.active!==false||x.id===m.earner).map(x=>[x.id,x.name]),m.earner,'None')))}
   ${fld('mt-o','Opened',inp('mt-o','opened',m.opened,'','type="date"'))}${fld('mt-s','Status',sel('mt-s','status',mOpt([['open','Open'],['closed','Closed']],m.status||'open')))}
   ${fld('mt-n','Notes',`<textarea class="inp" id="mt-n" name="notes" rows="2">${esc(m.notes||'')}</textarea>`,true)}${cfHTML('matters',m)}</form>`,
   `<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="mt-save" data-id="${esc(m.id)}">Save</button>`); };
ACTS['mt-save']=a=>{ const f=$('#mt-f'), v=fv(f), C=CL(), W=W_(); let m=byId(C.matters,a.dataset.id); const title=String(v.title||'').trim(); if(!title) return formErr(f,'Say what the '+W.m.toLowerCase()+' is about.');
  let client=m?m.client:v.client; if(!m){ const nn=String(v.newClient||'').trim(); if(!client&&!nn) return formErr(f,'Choose the '+W.cl.toLowerCase()+' or enter a new name.'); if(!client){ const B=BKS(); let n=B.customers.filter(c=>String(c.code||'').startsWith('CLI')).length+1; let code='CLI'+String(n).padStart(3,'0'); while(B.customers.some(c=>c.code===code)) code='CLI'+String(++n).padStart(3,'0'); const nc={id:bkNewId('C'),code,name:nn,contact:'',email:'',phone:'',vatNo:'',address:'',terms:0,creditLimit:0,active:true,notes:''}; B.customers.push(nc); client=nc.id; } }
  const isNew=!m; if(isNew){ m={id:bkNewId('MT'),no:takeSeq('mat','MAT'),cf:{}}; } const miss=cfRead(f,'matters',m); if(miss.length) return formErr(f,'Fill in: '+miss.join(', ')+'.');
  if(!isNew&&v.status==='closed'&&m.status!=='closed'&&balOf(m.id)>0.004) return formErr(f,'Money is still held in trust for this '+W.m.toLowerCase()+' ('+fmtM(balOf(m.id))+'). Pay it out or move it before closing.');
  Object.assign(m,{client,title,kind:v.kind||'',earner:v.earner||'',opened:v.opened||today(),status:v.status==='closed'?'closed':'open',notes:String(v.notes||'').trim()}); if(isNew) C.matters.push(m); bkInvalidate(); dirty(); closeModal(); rerender(); toast('Saved.'); };
PAGES['trust-matter']=(main,arg)=>{ const C=CL(), W=W_(); const m=arg&&matOf(arg); if(!m){ location.hash='trust-matters'; return; } const M=openOf(); const bal=balOf(m.id); const ub=unbilledMat(m.id); const owed=feesOwed(m.id,M); const c=cust(m.client)||{};
  const led=C.ledger.filter(e=>e.matter===m.id).sort((a,b)=>a.date===b.date?a.no.localeCompare(b.no):a.date<b.date?-1:1); let run=0;
  const rows=led.map(e=>{ if(live(e)) run=r2(run+SIGN[e.type]*e.amount); return `<tr${e.void?' style="opacity:.55;text-decoration:line-through"':''}><td>${esc(fmtD(e.date))}</td><td><span class="code">${esc(e.no)}</span></td><td>${esc(TYPENAME[e.type]||e.type)}${e.void?' '+pill('err','Reversed'):''}<div class="small muted">${esc([e.party,e.ref].filter(Boolean).join(' · '))}</div></td><td class="n">${SIGN[e.type]>0?fmtM(e.amount):''}</td><td class="n">${SIGN[e.type]<0?fmtM(e.amount):''}</td><td class="n">${e.void?'':fmtM(run)}</td><td>${e.void||m.status==='closed'?'':`<button class="btn sm ghost" data-act="tl-rev" data-id="${esc(e.id)}">Reverse</button>`}</td></tr>`; }).join('');
  const work=C.work.filter(w=>w.matter===m.id).sort((a,b)=>a.date<b.date?1:-1); const fn=feeNotes(m.id);
  main.innerHTML=bkHead(W.m,esc(m.title),esc(m.no)+' · '+esc(c.name||'')+' · '+(m.kind||'')+' · '+esc((earnOf(m.earner)||{}).name||''),`<a class="btn" href="#trust-matters">All ${esc(W.ms.toLowerCase())}</a><button class="btn" data-act="mt-edit" data-id="${esc(m.id)}">Edit</button><button class="btn" data-act="mt-print" data-id="${esc(m.id)}">Print trust statement</button>`)+
  `<div class="card"><div class="bd" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px">${kv('Held in trust',`<b style="font-size:1.3em">${fmtM(bal)}</b>`)}${kv('Work not yet billed',fmtM(ub))}${kv('Fees still owed',owed?`<b>${fmtM(owed)}</b>`:'Nothing owed')}${kv('Status',matPill(m))}${kv('Opened',esc(fmtD(m.opened)))}${kv('Phone',esc(c.phone||''))}${kv('Email',esc(c.email||''))}</div>${m.notes?`<div class="bd" style="padding-top:0"><div class="small muted">Notes</div>${esc(m.notes)}</div>`:''}</div>
   ${m.status==='closed'?'':`<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0"><button class="btn pri" data-act="tl-rcv" data-m="${esc(m.id)}">Receive money into trust</button><button class="btn" data-act="tl-pay" data-m="${esc(m.id)}"${bal>0.004?'':' disabled'}>Pay out of trust</button><button class="btn" data-act="tl-fee" data-m="${esc(m.id)}"${bal>0.004&&owed>0.004?'':' disabled'}>Pay a fee note from trust</button><button class="btn" data-act="tl-move" data-m="${esc(m.id)}"${bal>0.004?'':' disabled'}>Move to another ${esc(W.m.toLowerCase())}</button><button class="btn" data-act="wk-time" data-m="${esc(m.id)}">Record time</button><button class="btn" data-act="wk-cost" data-m="${esc(m.id)}">Add a cost</button><button class="btn" data-act="fn-new" data-m="${esc(m.id)}"${ub>0.004?'':' disabled'}>Bill the work</button></div>`}
   <section class="card" style="margin-top:6px"><div class="bd"><h2 style="margin-top:0">Trust ledger</h2>${led.length?`<div class="tblwrap"><table class="grid"><thead><tr><th>Date</th><th>No.</th><th>What</th><th class="n">In</th><th class="n">Out</th><th class="n">Balance</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="muted">Nothing has been received for this '+esc(W.m.toLowerCase())+' yet.</p>'}</div></section>
   <section class="card" style="margin-top:18px"><div class="bd"><h2 style="margin-top:0">Fee notes</h2>${fn.length?`<div class="tblwrap"><table class="grid"><thead><tr><th>Fee note</th><th>Date</th><th class="n">Amount</th><th class="n">Still owed</th></tr></thead><tbody>${fn.map(d=>`<tr><td><span class="code">${esc(d.no)}</span></td><td>${esc(fmtD(d.date))}</td><td class="n">${fmtM(bkDocTotals(BKS(),d).gross)}</td><td class="n">${M.get(d.id)>0.004?'<b>'+fmtM(M.get(d.id))+'</b>':pill('ok','Paid')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No fee notes yet.</p>'}</div></section>
   <section class="card" style="margin-top:18px"><div class="bd"><h2 style="margin-top:0">Time and costs</h2>${work.length?`<div class="tblwrap"><table class="grid"><thead><tr><th>Date</th><th>${esc(W.fe)}</th><th>What was done</th><th class="n">Hours</th><th class="n">Value</th><th>Status</th><th></th></tr></thead><tbody>${work.map(w=>`<tr><td>${esc(fmtD(w.date))}</td><td>${esc((earnOf(w.earner)||{}).name||'')}</td><td>${esc(w.desc||'')}${w.type==='cost'?' '+pill('neutral','Cost'):''}</td><td class="n">${w.type==='time'?nm(w.hours):''}</td><td class="n">${fmtM(workValue(w))}</td><td>${w.inv?pill('ok','Billed'):pill('neutral','To bill')}</td><td>${w.inv?'':`<button class="btn sm ghost" data-act="wk-del" data-id="${esc(w.id)}">Delete</button>`}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No time or costs recorded.</p>'}</div></section>`; };

/* =====================================================================================================================
   Money into and out of trust
   ===================================================================================================================== */
const activeMats=()=>CL().matters.filter(m=>m.status!=='closed');
const matSel=(id,name,cur)=>sel(id,name,mOpt(activeMats().map(m=>[m.id,matTitle(m)]),cur,'Choose'));
const needMoney=()=>{ if(!setupOK()){ toast('Set up the trust account first.'); return false; } return true; };
ACTS['tl-rcv']=a=>{ if(!needMoney()) return; const W=W_(); const cur=a&&a.dataset&&a.dataset.m||'';
  modal('Receive money into trust',`<form class="form" id="tr-f" novalidate>${fld('tr-m',W.m,matSel('tr-m','matter',cur),true)}${fld('tr-d','Date received',inp('tr-d','date',today(),'','type="date"'))}${fld('tr-a','Amount',inp('tr-a','amount','','','inputmode="decimal"'))}
   ${fld('tr-p','Received from',inp('tr-p','party',''),true)}${fld('tr-r','Reference or what it is for',inp('tr-r','ref',''),true)}<p class="small muted wide">The money goes into the trust bank account and is credited to this ${esc(W.m.toLowerCase())} only.</p></form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="tl-rcv-go">Receive</button>`); };
ACTS['tl-rcv-go']=()=>{ const f=$('#tr-f'), v=fv(f); const m=matOf(v.matter); const amt=nm(v.amount); if(!m) return formErr(f,'Choose the '+W_().m.toLowerCase()+'.'); if(!(amt>0)) return formErr(f,'Enter an amount above zero.'); if(!v.date) return formErr(f,'Enter the date.'); const lk=lockMsg(v.date); if(lk) return formErr(f,lk);
  const ref=String(v.ref||'').trim(); const d=postBank('in',v.date,amt,String(v.party||'').trim(),(m.no+' '+ref).trim()); addEntry({type:'rcv',date:v.date,matter:m.id,amount:amt,party:String(v.party||'').trim(),ref,doc:d.id});
  bkInvalidate(); dirty(); closeModal(); rerender(); toast('Received into trust.'); };
ACTS['tl-pay']=a=>{ if(!needMoney()) return; const W=W_(); const cur=a&&a.dataset&&a.dataset.m||'';
  modal('Pay out of trust',`<form class="form" id="tp-f" novalidate>${fld('tp-m',W.m,matSel('tp-m','matter',cur),true)}${fld('tp-d','Date',inp('tp-d','date',today(),'','type="date"'))}${fld('tp-a','Amount',inp('tp-a','amount','','','inputmode="decimal"'))}
   ${fld('tp-p','Paid to',inp('tp-p','party',''),true)}${fld('tp-r','Reason',inp('tp-r','ref',''),true)}<div class="field wide small muted" id="tp-b"></div></form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="tl-pay-go">Pay</button>`);
  const f=$('#tp-f'); const show=()=>{ const m=matOf(f.elements.matter.value); $('#tp-b').innerHTML=m?`Held in trust for this ${esc(W.m.toLowerCase())}: <b>${fmtM(balOf(m.id))}</b>. A payment can never be more than this.`:''; }; show(); f.elements.matter.addEventListener('change',show); };
ACTS['tl-pay-go']=()=>{ const f=$('#tp-f'), v=fv(f); const m=matOf(v.matter); const amt=nm(v.amount); if(!m) return formErr(f,'Choose the '+W_().m.toLowerCase()+'.'); if(!(amt>0)) return formErr(f,'Enter an amount above zero.'); if(!v.date) return formErr(f,'Enter the date.'); if(!String(v.party||'').trim()) return formErr(f,'Say who is being paid.'); const lk=lockMsg(v.date); if(lk) return formErr(f,lk);
  const bal=balOf(m.id,''); if(amt>bal+0.004) return formErr(f,'Only '+fmtM(bal)+' is held in trust for this '+W_().m.toLowerCase()+'. A payment out of trust cannot be more than that.');
  const ref=String(v.ref||'').trim(); const d=postBank('out',v.date,amt,String(v.party||'').trim(),(m.no+' '+ref).trim()); addEntry({type:'pay',date:v.date,matter:m.id,amount:amt,party:String(v.party||'').trim(),ref,doc:d.id});
  bkInvalidate(); dirty(); closeModal(); rerender(); toast('Paid out of trust.'); };
ACTS['tl-move']=a=>{ const W=W_(); const m=matOf(a.dataset.m); modal('Move trust money to another '+W.m.toLowerCase(),`<form class="form" id="tm-f" novalidate><input type="hidden" name="from" value="${esc(m.id)}"><p class="wide" style="margin:0">From <b>${esc(matTitle(m))}</b>, which holds <b>${fmtM(balOf(m.id))}</b>.</p>${fld('tm-t','To',sel('tm-t','to',mOpt(activeMats().filter(x=>x.id!==m.id).map(x=>[x.id,matTitle(x)]),'','Choose')),true)}${fld('tm-d','Date',inp('tm-d','date',today(),'','type="date"'))}${fld('tm-a','Amount',inp('tm-a','amount','','','inputmode="decimal"'))}${fld('tm-r','Reason',inp('tm-r','ref',''),true)}<p class="small muted wide">No money leaves the trust bank account. Only the client ledgers change, and both are recorded.</p></form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="tl-move-go">Move</button>`); };
ACTS['tl-move-go']=()=>{ const f=$('#tm-f'), v=fv(f); const a=matOf(v.from), b=matOf(v.to); const amt=nm(v.amount); if(!b) return formErr(f,'Choose where the money goes.'); if(!(amt>0)) return formErr(f,'Enter an amount above zero.'); if(!v.date) return formErr(f,'Enter the date.'); const lk=lockMsg(v.date); if(lk) return formErr(f,lk);
  if(!String(v.ref||'').trim()) return formErr(f,'Say why the money is being moved.'); if(amt>balOf(a.id)+0.004) return formErr(f,'Only '+fmtM(balOf(a.id))+' is held for the first one.');
  const pair=bkNewId('PX'); const ref=String(v.ref||'').trim(); addEntry({type:'xout',date:v.date,matter:a.id,amount:amt,ref:ref+' (to '+b.no+')',pair}); addEntry({type:'xin',date:v.date,matter:b.id,amount:amt,ref:ref+' (from '+a.no+')',pair});
  dirty(); closeModal(); rerender(); toast('Moved.'); };
const transferFee=(m,inv,amt,date,bank)=>{ const B=BKS(), c=CFG(); const d=postBank('out',date,amt,'Own account: fees',m.no+' fees '+inv.no); const r={id:bkNewId('rcp'),no:bkTakeNo('rcp'),date,cust:inv.cust,bank,amount:amt,ref:'From trust: '+m.no,status:'posted',alloc:[{doc:inv.id,amount:amt}],matter:m.id,trust:true}; docsOf('rcp').push(r); bkAudit('add','rcp',r,amt);
  return addEntry({type:'fee',date,matter:m.id,amount:amt,party:'Own account',ref:'Fee note '+inv.no,doc:d.id,rcp:r.id,inv:inv.id}); };
ACTS['tl-fee']=a=>{ if(!needMoney()) return; const c=CFG(), W=W_(); const m=matOf(a.dataset.m); if(!c.bank) return toast('Choose the firm\'s own bank account in Trust settings first.'); const M=openOf(); const fn=feeNotes(m.id).filter(d=>(M.get(d.id)||0)>0.004); if(!fn.length) return toast('No fee note is waiting to be paid.');
  const bal=balOf(m.id); modal('Pay a fee note from trust',`<form class="form" id="tf-f" novalidate><input type="hidden" name="matter" value="${esc(m.id)}"><p class="wide" style="margin:0">Held in trust for this ${esc(W.m.toLowerCase())}: <b>${fmtM(bal)}</b>.</p>
   ${fld('tf-n','Fee note',sel('tf-n','inv',mOpt(fn.map(d=>[d.id,d.no+' · '+fmtD(d.date)+' · owed '+fmtM(M.get(d.id))]),fn[0].id)),true)}${fld('tf-d','Date',inp('tf-d','date',today(),'','type="date"'))}${fld('tf-a','Amount',inp('tf-a','amount',Math.min(bal,M.get(fn[0].id)),'','inputmode="decimal"'))}
   <p class="small muted wide">The money moves from the trust bank account to the firm's own bank account and is set against the fee note. It can only be done for a fee note already sent to the client.</p></form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="tl-fee-go">Move the fees</button>`);
  const f=$('#tf-f'); f.elements.inv.addEventListener('change',()=>{ f.elements.amount.value=Math.min(bal,M.get(f.elements.inv.value)||0); }); };
ACTS['tl-fee-go']=()=>{ const f=$('#tf-f'), v=fv(f); const m=matOf(v.matter); const inv=byId(docsOf('inv'),v.inv); const amt=nm(v.amount); const M=openOf(); if(!inv) return formErr(f,'Choose the fee note.'); if(!(amt>0)) return formErr(f,'Enter an amount above zero.'); if(!v.date) return formErr(f,'Enter the date.'); const lk=lockMsg(v.date); if(lk) return formErr(f,lk);
  if(amt>(M.get(inv.id)||0)+0.004) return formErr(f,'The fee note only has '+fmtM(M.get(inv.id)||0)+' still owing.'); if(amt>balOf(m.id)+0.004) return formErr(f,'Only '+fmtM(balOf(m.id))+' is held in trust for this '+W_().m.toLowerCase()+'.');
  transferFee(m,inv,amt,v.date,CFG().bank); bkInvalidate(); dirty(); closeModal(); rerender(); toast('Fees moved out of trust.'); };
ACTS['tl-rev']=a=>{ const e=byId(CL().ledger,a.dataset.id); if(!e) return; modal('Reverse this entry?',`<p>${esc(TYPENAME[e.type])} of <b>${fmtM(e.amount)}</b> on ${esc(fmtD(e.date))} (${esc(e.no)}) will be struck out of the ledger and its entries in the books cancelled. The entry stays visible, marked as reversed.</p>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri danger" data-act="tl-rev-go" data-id="${esc(e.id)}">Reverse</button>`); };
ACTS['tl-rev-go']=a=>{ const C=CL(); const e=byId(C.ledger,a.dataset.id); if(!e||e.void) return closeModal(); if(bkLocked(e.date)||bkLocked(today())){ closeModal(); return toast('That date is in a locked period.'); }
  if(SIGN[e.type]>0&&balOf(e.matter)-e.amount<-0.004){ closeModal(); return toast('That money has been paid out already. The balance would go below nil.'); }
  const grp=e.pair?C.ledger.filter(x=>x.pair===e.pair):[e]; if(e.pair){ const inE=grp.find(x=>x.type==='xin'); if(inE&&balOf(inE.matter)-inE.amount<-0.004){ closeModal(); return toast('The receiving '+W_().m.toLowerCase()+' has used that money.'); } }
  grp.forEach(x=>{ x.void=true; x.voidDate=today(); [x.doc,x.rcp].forEach((id,i)=>{ if(!id) return; const d=byId(docsOf(i?'rcp':'bank'),id); if(d){ d.status='void'; bkAudit('void',i?'rcp':'bank',d); } }); });
  bkInvalidate(); dirty(); closeModal(); rerender(); toast('Reversed.'); };

/* =====================================================================================================================
   Time, costs and fee notes
   ===================================================================================================================== */
const wkForm=(kind,m)=>{ const C=CL(), W=W_(), c=CFG(); const fe=C.earners.filter(x=>x.active!==false); const e0=fe.find(x=>x.id===m.earner)||fe[0]||{};
  return `<form class="form" id="wk-f" novalidate><input type="hidden" name="matter" value="${esc(m.id)}"><input type="hidden" name="type" value="${kind}">${fld('wk-d','Date',inp('wk-d','date',today(),'','type="date"'))}${kind==='time'?fld('wk-e',W.fe,sel('wk-e','earner',mOpt(fe.map(x=>[x.id,x.name]),e0.id||'','Choose'))):''}
   ${kind==='time'?fld('wk-h','Hours (units of '+c.unit+' minutes)',inp('wk-h','hours','','','inputmode="decimal"'))+fld('wk-r','Rate',inp('wk-r','rate',e0.rate||c.defRate||'','','inputmode="decimal"')):fld('wk-a','Amount',inp('wk-a','amount','','','inputmode="decimal"'))}
   ${fld('wk-w','What was done',inp('wk-w','desc',''),true)}</form>`; };
ACTS['wk-time']=a=>{ if(!CL().earners.some(x=>x.active!==false)) return toast('Add a '+W_().fe.toLowerCase()+' first (Firm › '+W_().fes+').'); const m=matOf(a.dataset.m); modal('Record time',wkForm('time',m),`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="wk-save">Save</button>`);
  const f=$('#wk-f'); f.elements.earner.addEventListener('change',()=>{ const e=earnOf(f.elements.earner.value); if(e) f.elements.rate.value=e.rate||''; }); };
ACTS['wk-cost']=a=>{ const m=matOf(a.dataset.m); modal('Add a cost',wkForm('cost',m),`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="wk-save">Save</button>`); };
ACTS['wk-save']=()=>{ const f=$('#wk-f'), v=fv(f); const m=matOf(v.matter); const t=v.type==='cost'?'cost':'time'; if(!String(v.desc||'').trim()) return formErr(f,'Say what was done.'); if(!v.date) return formErr(f,'Enter the date.');
  const w={id:bkNewId('WK'),no:takeSeq('tim','TIM'),matter:m.id,type:t,date:v.date,desc:String(v.desc).trim(),earner:v.earner||m.earner||''};
  if(t==='time'){ const h=nm(v.hours); if(!(h>0)) return formErr(f,'Enter the hours.'); if(!v.earner) return formErr(f,'Choose who did the work.'); w.hours=h; w.rate=nm(v.rate); } else { const am=nm(v.amount); if(!(am>0)) return formErr(f,'Enter the amount.'); w.amount=am; }
  CL().work.push(w); dirty(); closeModal(); rerender(); toast('Saved.'); };
ACTS['wk-del']=a=>{ const L=CL().work; const i=L.findIndex(x=>x.id===a.dataset.id); if(i>=0&&!L[i].inv) L.splice(i,1); dirty(); rerender(); };
PAGES['trust-work']=main=>{ const C=CL(), W=W_(); if(needSetup(main)) return; const rows=C.work.map(w=>Object.assign({},w,{mat:(matOf(w.matter)||{}),val:workValue(w)})).sort((a,b)=>a.date<b.date?1:-1);
  listPage(main,{eyebrow:'Fees',title:'Time and costs',sub:'Everything recorded against '+W.ms.toLowerCase()+', billed or not. Record time from the '+W.m.toLowerCase()+' page, and bill it there as a fee note.',
    tools:'',rows,text:w=>[w.desc,w.mat.no,w.mat.title,(cust(w.mat.client)||{}).name,(earnOf(w.earner)||{}).name].join(' '),href:w=>'trust-matter.'+w.matter,total:w=>w.val,
    filters:[['all','All'],['tb','To bill',w=>!w.inv],['billed','Billed',w=>!!w.inv],['time','Time',w=>w.type==='time'],['cost','Costs',w=>w.type==='cost']],defFilter:'tb',
    cols:[{h:'Date',f:w=>esc(fmtD(w.date)),v:w=>w.date},{h:W.m,f:w=>`<b>${esc(w.mat.no||'')}</b> ${esc((cust(w.mat.client)||{}).name||'')}<div class="small muted">${esc(w.mat.title||'')}</div>`},{h:W.fe,f:w=>esc((earnOf(w.earner)||{}).name||''),cls:'dim'},{h:'What was done',f:w=>esc(w.desc)},
      {h:'Hours',n:1,v:w=>w.type==='time'?nm(w.hours):0,f:w=>w.type==='time'?nm(w.hours):''},{h:'Value',n:1,v:w=>w.val,f:w=>fmtM(w.val)},{h:'Status',f:w=>w.inv?pill('ok','Billed'):pill('neutral','To bill')}],
    emptyTitle:'Nothing recorded',emptyBody:'Open a '+W.m.toLowerCase()+' and record time or a cost.',emptyBtn:'<a class="btn pri" href="#trust-matters">Go to '+esc(W.ms.toLowerCase())+'</a>'}); };
ACTS['fn-new']=a=>{ const m=matOf(a.dataset.m), c=CFG(); const open=CL().work.filter(w=>w.matter===m.id&&!w.inv).sort((x,y)=>x.date<y.date?-1:1); const bal=balOf(m.id);
  modal('Bill the work',`<form class="form" id="fn-f" novalidate><input type="hidden" name="matter" value="${esc(m.id)}"><div class="field wide"><div class="tblwrap"><table class="grid"><thead><tr><th></th><th>Date</th><th>What</th><th class="n">Value</th></tr></thead><tbody>${open.map(w=>`<tr><td><input type="checkbox" name="w_${esc(w.id)}" checked></td><td>${esc(fmtD(w.date))}</td><td>${esc(w.desc)}${w.type==='time'?' <span class="small muted">('+nm(w.hours)+' h)</span>':''}</td><td class="n">${fmtM(workValue(w))}</td></tr>`).join('')}</tbody></table></div></div>
   ${fld('fn-d','Fee note date',inp('fn-d','date',today(),'','type="date"'))}${fld('fn-t','Payment terms (days)',inp('fn-t','terms',(cust(m.client)||{}).terms||30,'','inputmode="numeric"'))}
   ${bal>0.004&&c.bank?`<label class="chk wide"><input type="checkbox" name="fromTrust"> Pay it from the money held in trust for this ${esc(W_().m.toLowerCase())} (${fmtM(bal)} available)</label>`:''}</form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="fn-go">Create fee note</button>`); };
ACTS['fn-go']=()=>{ const f=$('#fn-f'), v=fv(f), C=CL(), B=BKS(), c=CFG(); const m=matOf(v.matter); const ws=C.work.filter(w=>w.matter===m.id&&!w.inv&&v['w_'+w.id]); if(!ws.length) return formErr(f,'Tick at least one line to bill.'); if(!v.date) return formErr(f,'Enter the date.'); const lk=lockMsg(v.date); if(lk) return formErr(f,lk);
  const acc=c.feeAcc||B.controls.sales; const tax=c.feeTax||nilTax(); const lines=ws.map(w=>w.type==='time'?{desc:fmtD(w.date)+' · '+((earnOf(w.earner)||{}).name||'')+' · '+w.desc,qty:nm(w.hours),price:nm(w.rate),tax,acc}:{desc:fmtD(w.date)+' · '+w.desc,qty:1,price:nm(w.amount),tax,acc});
  const cs=cust(m.client); const inv={id:bkNewId('inv'),no:bkTakeNo('inv'),date:v.date,cust:m.client,lines,due:addDays(v.date,Math.max(0,Math.round(nm(v.terms)))),ref:m.no+' · '+m.title,status:'posted',matter:m.id,fee:true}; docsOf('inv').push(inv); bkAudit('add','inv',inv,bkDocTotals(B,inv).gross); ws.forEach(w=>{ w.inv=inv.id; });
  let msg='Fee note '+inv.no+' created.'; if(v.fromTrust&&c.bank){ const gross=bkDocTotals(B,inv).gross; const amt=Math.min(gross,balOf(m.id)); if(amt>0.004){ bkInvalidate(); transferFee(m,inv,amt,v.date,c.bank); msg+=' '+fmtM(amt)+' was moved from trust.'; } }
  bkInvalidate(); dirty(); closeModal(); rerender(); toast(msg); };
PAGES['trust-fees']=main=>{ const W=W_(); if(needSetup(main)) return; const M=openOf(); const rows=docsOf('inv').filter(d=>d.matter&&d.status!=='void'&&d.status!=='draft').map(d=>{ const m=matOf(d.matter)||{}; return {id:d.id,no:d.no,date:d.date,due:d.due,m,cname:(cust(d.cust)||{}).name||'',gross:bkDocTotals(BKS(),d).gross,open:M.get(d.id)||0}; }).sort((a,b)=>a.date<b.date?1:-1);
  listPage(main,{eyebrow:'Fees',title:'Fee notes',sub:'Every fee note raised from a '+W.m.toLowerCase()+', and what is still owed. Pay one from trust on the '+W.m.toLowerCase()+' page, or record the client\'s payment under Sales.',tools:'',rows,text:r=>[r.no,r.cname,r.m.title].join(' '),href:r=>'trust-matter.'+(r.m.id||''),total:r=>r.open,
    filters:[['all','All'],['owed','Still owed',r=>r.open>0.004],['paid','Paid',r=>r.open<=0.004],['late','Overdue',r=>r.open>0.004&&r.due&&r.due<today()]],defFilter:'owed',
    cols:[{h:'Fee note',f:r=>`<span class="code">${esc(r.no)}</span>`},{h:'Date',f:r=>esc(fmtD(r.date)),v:r=>r.date},{h:W.cl,f:r=>esc(r.cname),cls:'strong'},{h:W.m,f:r=>esc((r.m.no||'')+' '+(r.m.title||'')),cls:'dim'},{h:'Amount',n:1,v:r=>r.gross,f:r=>fmtM(r.gross)},{h:'Still owed',n:1,v:r=>r.open,f:r=>r.open>0.004?`<b>${fmtM(r.open)}</b>`:pill('ok','Paid')}],
    emptyTitle:'No fee notes yet',emptyBody:'Bill recorded time and costs from a '+W.m.toLowerCase()+'.',emptyBtn:''}); };
PAGES['trust-ledger']=main=>{ const W=W_(); if(needSetup(main)) return; const rows=CL().ledger.map(e=>Object.assign({},e,{m:matOf(e.matter)||{},sg:SIGN[e.type]})).sort((a,b)=>a.date===b.date?b.no.localeCompare(a.no):a.date<b.date?1:-1);
  listPage(main,{eyebrow:'Trust account',title:'Trust ledger',sub:'Every movement of client money, newest first. A reversed entry stays here, struck through, so the record is complete.',tools:`<button class="btn pri" data-act="tl-rcv">Receive money</button><button class="btn" data-act="tl-pay">Pay out</button>`,rows,text:e=>[e.no,e.party,e.ref,e.m.no,e.m.title,(cust(e.m.client)||{}).name].join(' '),href:e=>'trust-matter.'+(e.m.id||''),
    filters:[['all','All'],['rcv','Received',e=>e.type==='rcv'&&!e.void],['pay','Paid out',e=>e.type==='pay'&&!e.void],['fee','Fees',e=>e.type==='fee'&&!e.void],['mv','Moved',e=>(e.type==='xin'||e.type==='xout')&&!e.void],['rev','Reversed',e=>!!e.void]],defFilter:'all',
    cols:[{h:'Date',f:e=>esc(fmtD(e.date)),v:e=>e.date},{h:'No.',f:e=>`<span class="code">${esc(e.no)}</span>`},{h:W.m,f:e=>esc((e.m.no||'')+' '+((cust(e.m.client)||{}).name||'')),cls:'strong'},{h:'What',f:e=>esc(TYPENAME[e.type]||e.type)+(e.void?' '+pill('err','Reversed'):'')+`<div class="small muted">${esc([e.party,e.ref].filter(Boolean).join(' · '))}</div>`},
      {h:'In',n:1,v:e=>e.sg>0&&!e.void?e.amount:0,f:e=>e.sg>0?fmtM(e.amount):''},{h:'Out',n:1,v:e=>e.sg<0&&!e.void?e.amount:0,f:e=>e.sg<0?fmtM(e.amount):''}],
    emptyTitle:'No trust movements yet',emptyBody:'Receive money for a '+W.m.toLowerCase()+' to start the trust ledger.',emptyBtn:'<button class="btn pri" data-act="tl-rcv">Receive money</button>'}); };

/* printed statement of trust money for one matter */
ACTS['mt-print']=a=>{ const m=matOf(a.dataset.m); const co=S.company||{}; const led=CL().ledger.filter(e=>e.matter===m.id&&live(e)).sort((x,y)=>x.date===y.date?x.no.localeCompare(y.no):x.date<y.date?-1:1); let run=0;
  const html=`<!doctype html><meta charset="utf-8"><title>Trust statement ${esc(m.no)}</title><style>body{font:14px system-ui,sans-serif;margin:32px;color:#111}h1{font-size:22px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{padding:6px 8px;border-bottom:1px solid #ccc;text-align:left}.n{text-align:right}.k{color:#555}</style><h1>Statement of money held in trust</h1><div class="k">${esc(co.name||'')}</div><p>${esc(W_().cl)}: <b>${esc((cust(m.client)||{}).name||'')}</b><br>${esc(W_().m)}: <b>${esc(m.no)} · ${esc(m.title)}</b><br>As at ${esc(fmtD(today()))}</p><table><tr><th>Date</th><th>Details</th><th class="n">Received</th><th class="n">Paid</th><th class="n">Balance</th></tr>${led.map(e=>{ run=r2(run+SIGN[e.type]*e.amount); return `<tr><td>${esc(fmtD(e.date))}</td><td>${esc(TYPENAME[e.type])}${e.ref?' · '+esc(e.ref):''}</td><td class="n">${SIGN[e.type]>0?fmtM(e.amount):''}</td><td class="n">${SIGN[e.type]<0?fmtM(e.amount):''}</td><td class="n">${fmtM(run)}</td></tr>`; }).join('')}<tr><th colspan="4">Held in trust</th><th class="n">${fmtM(run)}</th></tr></table>`;
  const w=window.open('','_blank'); if(w){ w.document.write(html); w.document.close(); w.focus(); setTimeout(()=>w.print(),250); } else toast('Allow pop-ups to print.'); };

/* =====================================================================================================================
   Reconciliation: the trust bank, the books and the clients must all agree
   ===================================================================================================================== */
let RC=null; const rcNew=()=>({date:today(),stmt:'',dep:[],out:[],note:''});
const rcSum=l=>r2(l.reduce((s,x)=>s+nm(x.amount),0));
PAGES['trust-recon']=main=>{ if(needSetup(main)) return; const C=CL(); if(!RC) RC=rcNew(); const r=RC; const bank=glBank(r.date), owed=glOwed(r.date), clients=totalTrust(r.date), stmt=nm(r.stmt); const adj=r2(stmt+rcSum(r.dep)-rcSum(r.out));
  const chk=(ok,txt)=>`<div class="issue ${ok?'ok':'warn'}" role="note" style="margin:6px 0"><b>${ok?'Agrees':'Does not agree'}:</b> ${txt}</div>`;
  const filled=String(r.stmt).trim()!=='';
  main.innerHTML=bkHead('Trust account','Three-way reconciliation','The bank statement, the books and the clients\' own balances must all show the same amount. Do this every month.','')+
  `<div class="card"><div class="bd form" style="padding:14px 22px">${fld('rc-d','Reconcile as at',inp('rc-d','date',r.date,'','type="date"'))}${fld('rc-s','Balance on the bank statement',inp('rc-s','stmt',r.stmt,'','inputmode="decimal"'))}</div></div>
   <div class="card" style="margin-top:14px"><div class="bd"><h3 style="margin-top:0">Differences between the statement and the books</h3>
   <div class="small muted">Deposits you have recorded that the bank has not yet shown</div>${rcList('dep',r.dep)}<div class="small muted" style="margin-top:10px">Payments you have recorded that the bank has not yet paid</div>${rcList('out',r.out)}
   <p style="margin:12px 0 0">Statement balance <b>${fmtM(stmt)}</b> plus deposits <b>${fmtM(rcSum(r.dep))}</b> less payments <b>${fmtM(rcSum(r.out))}</b> = <b>${fmtM(adj)}</b></p></div></div>
   <div class="card" style="margin-top:14px"><div class="bd"><h3 style="margin-top:0">The three amounts</h3><div class="tblwrap"><table class="grid"><tbody><tr><td>1. Trust bank account, adjusted statement</td><td class="n"><b>${filled?fmtM(adj):'enter the statement balance'}</b></td></tr><tr><td>2. Trust bank account in the books</td><td class="n"><b>${fmtM(bank)}</b></td></tr><tr><td>3. Money held for clients in the books</td><td class="n"><b>${fmtM(owed)}</b></td></tr><tr><td>4. Total of the client ledgers</td><td class="n"><b>${fmtM(clients)}</b></td></tr></tbody></table></div>
   ${filled?chk(Math.abs(adj-bank)<0.005,'the adjusted statement and the trust bank account in the books ('+fmtM(adj-bank)+' difference).'):''}${chk(Math.abs(bank-owed)<0.005,'the trust bank account and the money held for clients ('+fmtM(bank-owed)+' difference).')}${chk(Math.abs(owed-clients)<0.005,'the books and the total of the client ledgers ('+fmtM(owed-clients)+' difference).')}
   <label class="field wide" style="display:block;margin-top:10px"><span class="small muted">Note</span><textarea class="inp" id="rc-n" rows="2">${esc(r.note||'')}</textarea></label>
   <div class="actionbar" style="padding:12px 0 0"><button class="btn pri" data-act="trc-save"${filled?'':' disabled'}>Save this reconciliation</button></div></div></div>
   <section class="card" style="margin-top:18px"><div class="bd"><h2 style="margin-top:0">Saved reconciliations</h2>${C.recons.length?`<div class="tblwrap"><table class="grid"><thead><tr><th>As at</th><th>Saved</th><th class="n">Statement</th><th class="n">Adjusted</th><th class="n">Clients</th><th>Result</th></tr></thead><tbody>${C.recons.slice().sort((a,b)=>a.date<b.date?1:-1).map(x=>`<tr><td>${esc(fmtD(x.date))}</td><td>${esc(fmtD(x.saved))}</td><td class="n">${fmtM(x.stmt)}</td><td class="n">${fmtM(x.adj)}</td><td class="n">${fmtM(x.clients)}</td><td>${x.ok?pill('ok','Agreed'):pill('err','Difference')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">None saved yet.</p>'}</div></section>`; };
const rcList=(k,l)=>`<div>${l.map((x,i)=>`<div style="display:flex;gap:8px;align-items:center;margin:4px 0"><span style="flex:1">${esc(x.desc||'')}</span><b>${fmtM(x.amount)}</b><button class="btn sm ghost" data-act="trc-rm" data-k="${k}" data-i="${i}" aria-label="Remove">Remove</button></div>`).join('')}<button class="btn sm" data-act="trc-add" data-k="${k}">Add</button></div>`;
document.addEventListener('change',e=>{ const el=e.target; if(!el||cur!=='trust-recon'||!RC) return; if(el.id==='rc-d'){ RC.date=el.value||today(); rerender(); } else if(el.id==='rc-s'){ RC.stmt=el.value; rerender(); } else if(el.id==='rc-n') RC.note=el.value; });
ACTS['trc-add']=a=>{ const k=a.dataset.k; modal(k==='dep'?'Deposit not yet at the bank':'Payment not yet paid by the bank',`<form class="form" id="ri-f" novalidate>${fld('ri-d','What it is',inp('ri-d','desc',''),true)}${fld('ri-a','Amount',inp('ri-a','amount','','','inputmode="decimal"'))}</form>`,`<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="rc-add-go" data-k="${k}">Add</button>`); };
ACTS['rc-add-go']=a=>{ const f=$('#ri-f'), v=fv(f); if(!(nm(v.amount)>0)) return formErr(f,'Enter an amount above zero.'); RC[a.dataset.k].push({desc:String(v.desc||'').trim(),amount:nm(v.amount)}); closeModal(); rerender(); };
ACTS['trc-rm']=a=>{ RC[a.dataset.k].splice(+a.dataset.i,1); rerender(); };
ACTS['trc-save']=()=>{ const r=RC, C=CL(); const bank=glBank(r.date), owed=glOwed(r.date), clients=totalTrust(r.date); const adj=r2(nm(r.stmt)+rcSum(r.dep)-rcSum(r.out)); const ok=Math.abs(adj-bank)<0.005&&Math.abs(bank-owed)<0.005&&Math.abs(owed-clients)<0.005;
  C.recons.push({id:bkNewId('RC'),no:takeSeq('rec','REC'),date:r.date,saved:today(),stmt:nm(r.stmt),adj,bank,owed,clients,ok,dep:r.dep.slice(),out:r.out.slice(),note:r.note||''}); bkAudit('add','trust',{id:'reconciliation',no:r.date}); RC=null; dirty(); rerender(); toast(ok?'Saved. All three agree.':'Saved, with a difference. Look into it before the next month.'); };

/* =====================================================================================================================
   Reports
   ===================================================================================================================== */
const REP={from:'',to:''}; const repRange=()=>{ if(!REP.to) REP.to=today(); if(!REP.from) REP.from=monthStart(today()); return REP; };
const repBar=()=>{ const r=repRange(); return `<div class="card" style="margin-bottom:14px"><div class="bd form" style="padding:12px 22px;display:flex;gap:12px;align-items:end;flex-wrap:wrap"><div class="field"><label for="rp-f">From</label><input class="inp" type="date" id="rp-f" value="${esc(r.from)}"></div><div class="field"><label for="rp-t">To</label><input class="inp" type="date" id="rp-t" value="${esc(r.to)}"></div><button class="btn sm" data-act="tr-rp-month">This month</button></div></div>`; };
document.addEventListener('change',e=>{ const el=e.target; if(el&&(el.id==='rp-f'||el.id==='rp-t')&&/^trust-/.test(cur)){ if(el.id==='rp-f') REP.from=el.value; else REP.to=el.value; rerender(); } });
ACTS['tr-rp-month']=()=>{ REP.from=monthStart(today()); REP.to=today(); rerender(); };
const tbl=(heads,rows,foot)=>`<div class="tblwrap"><table class="grid"><thead><tr>${heads.map(h=>`<th class="${h[1]?'n':''}">${esc(h[0])}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${heads.length}" class="muted">Nothing to show.</td></tr>`}${foot||''}</tbody></table></div>`;
const AS={d:''}; document.addEventListener('change',e=>{ const el=e.target; if(el&&el.id==='rp-as'&&/^trust-/.test(cur)){ AS.d=el.value; rerender(); } });
PAGES['trust-balances']=main=>{ if(needSetup(main)) return; const W=W_(), c=CFG(); const d=AS.d||today(); const rows=CL().matters.map(m=>({m,bal:balOf(m.id,d),last:(entriesOf(m.id,d).sort((a,b)=>a.date<b.date?1:-1)[0]||{}).date||''})).filter(x=>Math.abs(x.bal)>0.004).sort((a,b)=>(cust(a.m.client)||{}).name.localeCompare((cust(b.m.client)||{}).name));
  const tot=r2(rows.reduce((s,x)=>s+x.bal,0)); const dorm=x=>x.last&&diffDays(d,x.last)>c.dormant;
  main.innerHTML=bkHead('Trust reports','Client trust balances','What is held for each '+W.cl.toLowerCase()+' and '+W.m.toLowerCase()+', as at any date. Balances with no movement for '+c.dormant+' days are flagged.','')+
  `<div class="card" style="margin-bottom:14px"><div class="bd form" style="padding:12px 22px"><div class="field"><label for="rp-as">As at</label><input class="inp" type="date" id="rp-as" value="${esc(d)}"></div></div></div>
   <div class="card"><div class="bd">${tbl([[W.cl,0],[W.m,0],['Last movement',0],['Held in trust',1],['',0]],rows.map(x=>`<tr class="click" data-href="trust-matter.${esc(x.m.id)}"><td>${esc((cust(x.m.client)||{}).name||'')}</td><td>${esc(x.m.no+' '+x.m.title)}</td><td>${esc(x.last?fmtD(x.last):'')}</td><td class="n${x.bal<0?' neg':''}">${fmtM(x.bal)}</td><td>${dorm(x)?'<span class="pill warn">Dormant</span>':''}${x.m.status==='closed'&&x.bal>0.004?' '+pill('err','Closed with money held'):''}</td></tr>`),`<tr><td colspan="3"><b>Total held for clients</b></td><td class="n"><b>${fmtM(tot)}</b></td><td></td></tr>`)}</div></div>
   <div class="card" style="margin-top:14px"><div class="bd"><p style="margin:0">The books show <b>${fmtM(glOwed(d))}</b> owed to clients and <b>${fmtM(glBank(d))}</b> in the trust bank account. ${Math.abs(tot-glOwed(d))<0.005?'The client ledgers agree with the books.':'<span class="neg">The client ledgers differ from the books by '+fmtM(tot-glOwed(d))+'.</span>'}</p></div></div>`; };
PAGES['trust-cashbook']=main=>{ if(needSetup(main)) return; const r=repRange(); const open=totalTrust(addDays(r.from,-1)); let run=open; const es=CL().ledger.filter(e=>live(e)&&e.type!=='xin'&&e.type!=='xout'&&e.date>=r.from&&e.date<=r.to).sort((a,b)=>a.date===b.date?a.no.localeCompare(b.no):a.date<b.date?-1:1); let ti=0,to=0;
  const rows=es.map(e=>{ const s=SIGN[e.type]; run=r2(run+s*e.amount); if(s>0) ti+=e.amount; else to+=e.amount; const m=matOf(e.matter)||{}; return `<tr><td>${esc(fmtD(e.date))}</td><td><span class="code">${esc(e.no)}</span></td><td>${esc((m.no||'')+' '+((cust(m.client)||{}).name||''))}<div class="small muted">${esc(TYPENAME[e.type]+(e.party?' · '+e.party:'')+(e.ref?' · '+e.ref:''))}</div></td><td class="n">${s>0?fmtM(e.amount):''}</td><td class="n">${s<0?fmtM(e.amount):''}</td><td class="n">${fmtM(run)}</td></tr>`; });
  main.innerHTML=bkHead('Trust reports','Trust cash book','Every receipt and payment of the trust account in the period, with the running balance.','')+repBar()+`<div class="card"><div class="bd"><p style="margin:0 0 10px">Balance brought forward: <b>${fmtM(open)}</b></p>${tbl([['Date',0],['No.',0],['Details',0],['Received',1],['Paid',1],['Balance',1]],rows,`<tr><td colspan="3"><b>Totals and balance carried forward</b></td><td class="n"><b>${fmtM(ti)}</b></td><td class="n"><b>${fmtM(to)}</b></td><td class="n"><b>${fmtM(run)}</b></td></tr>`)}</div></div>`; };
PAGES['trust-billing']=main=>{ if(needSetup(main)) return; const r=repRange(), W=W_(); const by={}; CL().work.filter(w=>w.date>=r.from&&w.date<=r.to).forEach(w=>{ const o=by[w.earner]||(by[w.earner]={h:0,v:0,b:0}); if(w.type==='time') o.h+=nm(w.hours); const v=workValue(w); o.v+=v; if(w.inv) o.b+=v; });
  const ids=Object.keys(by).sort((a,b)=>by[b].v-by[a].v); const t=ids.reduce((s,k)=>({h:s.h+by[k].h,v:s.v+by[k].v,b:s.b+by[k].b}),{h:0,v:0,b:0});
  main.innerHTML=bkHead('Trust reports','Work and billing by '+W.fe.toLowerCase(),'Hours and value recorded in the period, how much has been billed and how much is still to bill.','')+repBar()+`<div class="card"><div class="bd">${tbl([[W.fe,0],['Hours',1],['Value recorded',1],['Billed',1],['Still to bill',1]],ids.map(k=>`<tr><td>${esc((earnOf(k)||{name:'(removed)'}).name)}</td><td class="n">${r2(by[k].h)}</td><td class="n">${fmtM(by[k].v)}</td><td class="n">${fmtM(by[k].b)}</td><td class="n">${fmtM(by[k].v-by[k].b)}</td></tr>`),`<tr><td><b>Total</b></td><td class="n"><b>${r2(t.h)}</b></td><td class="n"><b>${fmtM(t.v)}</b></td><td class="n"><b>${fmtM(t.b)}</b></td><td class="n"><b>${fmtM(t.v-t.b)}</b></td></tr>`)}</div></div>`; };

/* =====================================================================================================================
   Home, menu, access and the report builder
   ===================================================================================================================== */
const strip=()=>{ if(!needBooks()||!setupOK()) return ''; const C=CL(), W=W_(); const M=openOf(); const t=today(); const held=totalTrust(); const open=C.matters.filter(m=>m.status!=='closed').length; const ub=r2(C.work.filter(w=>!w.inv).reduce((s,w)=>s+workValue(w),0)); let owed=0; C.matters.forEach(m=>{ owed+=feesOwed(m.id,M); });
  const rc=C.recons.slice().sort((a,b)=>a.date<b.date?1:-1)[0]; const age=rc?diffDays(t,rc.date):null; const dorm=C.matters.filter(m=>{ const b=balOf(m.id); const l=lastMove(m.id); return b>0.004&&l&&diffDays(t,l)>C.cfg.dormant; }).length;
  const tile=(h,big,small,cls)=>`<a class="ed-tile" href="#${h}" style="text-decoration:none"><span class="ed-tt"><b style="font-size:1.4em"${cls?` class="${cls}"`:''}>${big}</b><small>${esc(small)}</small></span></a>`;
  return `<div class="ed-tiles" style="margin:0 0 18px">${tile('trust-balances',fmtM(held),'held in trust for clients')}${tile('trust-matters',open,W.ms.toLowerCase()+' open')}${tile('trust-work',fmtM(ub),'work not yet billed')}${tile('trust-fees',fmtM(owed),'fees still owed')}${tile('trust-recon',rc?(rc.ok?'Agreed':'Difference'):'None',rc?'last reconciled '+age+' days ago':'no reconciliation yet',(!rc||age>35||!rc.ok)?'neg':'')}${tile('trust-balances',dorm,'dormant balances',dorm?'neg':'')}</div>`; };
if(typeof PAGES!=='undefined'&&PAGES.dash){ const _d=PAGES.dash; PAGES.dash=function(main){ const r=_d.apply(this,arguments); try{ const h=ON()?strip():''; if(h){ const host=document.createElement('div'); host.innerHTML=h; const anchor=main.firstElementChild; if(anchor) anchor.after(host); else main.appendChild(host); } }catch(e){ console.error(e); } return r; }; }
{ const _mg=menuModel; menuModel=function(){ const M=_mg.apply(this,arguments); try{ if(ON()&&S&&S.books&&S.books.enabled&&!M.some(g=>g.id==='trmat')){ const W=W_(); const g=[
    {id:'trmat',label:W.ms,cols:[{h:W.ms+' and fees',items:[['trust-matters',W.ms,'Each piece of work and what is held for it','doc'],['trust-work','Time and costs','Record, then bill','receipt'],['trust-fees','Fee notes','Billed and still owed','check']]}]},
    {id:'trtrust',label:'Trust account',cols:[{h:'Client money',items:[['trust-ledger','Trust ledger','Every receipt, payment and fee transfer','bank'],['trust-recon','Reconciliation','Bank, books and clients agree','check'],['trust-balances','Client balances','What is held for each client','table']]}]},
    {id:'trfirm',label:'Firm',cols:[{h:'Your firm',items:[['trust-earners',W.fes,'Who records time and their rates','person'],['trust-settings','Trust settings','Your words, accounts and defaults','gear']]}]},
    {id:'trreps',label:'Trust reports',cols:[{h:'Reports',items:[['trust-cashbook','Trust cash book','Receipts and payments with balance','cash'],['trust-balances','Client balances','As at any date, dormant flagged','table'],['trust-billing','Work and billing','By '+W.fe.toLowerCase(),'chart']]}]}];
    const i=M.findIndex(x=>x.id==='edcust'); if(i>=0) M.splice(i,0,...g); else M.push(...g); } }catch(e){} return M; }; }
if(typeof ACC_PAGE_FIX!=='undefined'){ ['trust-matters','trust-matter','trust-work','trust-fees'].forEach(p=>{ ACC_PAGE_FIX[p]='sales'; }); ['trust-ledger','trust-recon'].forEach(p=>{ ACC_PAGE_FIX[p]='cash'; }); ['trust-earners','trust-settings'].forEach(p=>{ ACC_PAGE_FIX[p]='settings'; }); ['trust-balances','trust-cashbook','trust-billing'].forEach(p=>{ ACC_PAGE_FIX[p]='reports'; }); }
/* the report builder can list matters and trust ledger entries, with the firm's own extra fields as columns */
try{ if(typeof RB_SRC!=='undefined'){ RB_SRC.push(['matters','Matters'],['trustledger','Trust ledger']);
  const _rc=rbCols; rbCols=function(src){ if(src!=='matters'&&src!=='trustledger') return _rc.apply(this,arguments); const cols=[]; const add=(k,label,get,o)=>cols.push(Object.assign({k,label,get},o||{}));
    if(src==='matters'){ add('no','Ref',r=>r.no); add('client','Client',r=>(cust(r.client)||{}).name); add('title','Matter',r=>r.title); add('kind','Kind',r=>r.kind||''); add('earner','Fee earner',r=>(earnOf(r.earner)||{}).name); add('opened','Opened',r=>r.opened); add('status','Status',r=>r.status==='closed'?'Closed':'Open'); add('bal','Held in trust',r=>balOf(r.id),{num:true}); add('ub','Work to bill',r=>unbilledMat(r.id),{num:true}); cfDefs('matters').forEach(f=>add('cf:'+f.id,f.label,r=>(r.cf||{})[f.id]==null?'':(r.cf||{})[f.id],{num:f.type==='number'})); }
    else { add('no','No.',r=>r.no); add('date','Date',r=>r.date); add('matter','Matter',r=>(matOf(r.matter)||{}).no); add('client','Client',r=>(cust((matOf(r.matter)||{}).client)||{}).name); add('type','Type',r=>TYPENAME[r.type]||r.type); add('party','Party',r=>r.party||''); add('ref','Reference',r=>r.ref||''); add('in','Received',r=>SIGN[r.type]>0&&!r.void?r.amount:0,{num:true}); add('out','Paid',r=>SIGN[r.type]<0&&!r.void?r.amount:0,{num:true}); add('rev','Reversed',r=>r.void?'Yes':''); }
    return cols; };
  const _rn=rbRun; rbRun=function(){ const B=BKS(); const s=RB&&RB.src; if(s!=='matters'&&s!=='trustledger') return _rn.apply(this,arguments); const key=s==='matters'?'matters':'ledger'; B.docs[s]=CL()[key]; try{ return _rn.apply(this,arguments); } finally{ delete B.docs[s]; } }; } }catch(e){ console.error(e); }

})();
