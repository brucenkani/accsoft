/* ===== Importing historical transactions (take-on detail) as journals (28 Dec 2026) =====
   Accounting › Journals › Import transactions loads a general-ledger transaction listing exported from the old system (for
   example Pastel's account transactions) from CSV or Excel. Lines with the same reference and date become one journal; each must
   balance. Accounts are matched by code, a name learnt earlier, or name; any not found are listed in the preview with a box to
   choose the Account (Suspense by default), and the choice is remembered. Lines on the trade debtors or creditors control
   account carry the customer or supplier, matched by code or name, created if not found, or put on a "History take-on" customer or
   supplier. Dates before the books' start date or in a locked period, unbalanced entries and entries already imported are left out
   and listed. Nothing is posted until Import is clicked. */
(function(){
const U=window.IMPU; if(!U) return;
const COLS={
 date:/^(date|transaction ?date|trans\.? ?date|posting ?date|tx ?date|entry ?date)$/i,
 ref:/^(ref|reference|journal|journal ?(no|number|ref)|doc(ument)? ?(no|number|ref)?|batch( ?(no|number))?|entry ?(no|number)?|transaction ?(no|number|id)|voucher( ?(no|number))?)$/i,
 acc:/^(account|acc|gl|gl ?(account|code)|ledger( ?account)?|account ?(code|no|number))$/i,
 accName:/^(account ?(name|description)|gl ?(name|description))$/i,
 desc:/^(desc|description|details?|narration|memo|comment)$/i,
 dr:/^(debit|debits|dr|debit ?amount)$/i,
 cr:/^(credit|credits|cr|credit ?amount)$/i,
 amt:/^(amount|value|movement|net|net ?amount)$/i,
 pCode:/^((customer|supplier|debtor|creditor|party|contact)( ?(\/|or) ?(supplier|creditor))? ?(code|account|acc|no|number|id))$/i,
 pName:/^((customer|supplier|debtor|creditor|party|contact)( ?(\/|or) ?(supplier|creditor))?( ?name)?)$/i
};
const TPL=['Date','Reference','Account','Account name','Description','Debit','Credit','Customer or supplier code','Customer or supplier name'];
const SAMPLE=[TPL,
 ['2026-03-31','JNL0001','IS-0375','Telephone & Internet','March telephone accrual','1200.00','','',''],
 ['2026-03-31','JNL0001','2400/000','Accruals','March telephone accrual','','1200.00','',''],
 ['2026-04-05','IN000123','','Trade debtors','Invoice IN000123','5750.00','','ABC001','ABC Traders'],
 ['2026-04-05','IN000123','1000/000','Sales','Invoice IN000123','','5000.00','',''],
 ['2026-04-05','IN000123','9500/000','VAT output','Invoice IN000123','','750.00','',''],
 ['2026-04-10','PV0042','','Trade creditors','Payment to Office Mart','2300.00','','OFF001','Office Mart Ltd'],
 ['2026-04-10','PV0042','8400/000','Bank','Payment to Office Mart','','2300.00','','']];
const norm=s=>String(s||'').toLowerCase().replace(/\(pty\)|\bpty\b|\bltd\b|\blimited\b|\bsoc\b|\bcc\b|\binc\b|[^a-z0-9]/g,'');
function maps(){ const B=BKS(); B.impMap=B.impMap||{}; B.impMap.s=B.impMap.s||{}; B.impMap.a=B.impMap.a||{}; B.impMap.c=B.impMap.c||{}; return B.impMap; }
function findAcc(code,name){ const M=maps(), A=S.accounts, lc=s=>String(s||'').trim().toLowerCase(), C=BKS().controls||{};
  const c=lc(code), n=String(name||'').trim();
  const byName=t=>{ if(!t) return null; const k=norm(t); if(/^tradedebtors?$|^debtorscontrol$|^accountsreceivable$/.test(k)&&C.debtors) return A.find(a=>a.acc===C.debtors); if(/^tradecreditors?$|^creditorscontrol$|^accountspayable$/.test(k)&&C.creditors) return A.find(a=>a.acc===C.creditors); if(/^(vat|vatoutput|vatinput|outputvat|inputvat|vatcontrol|vatpayable)$/.test(k)&&C.vat) return A.find(a=>a.acc===C.vat); return (M.a[k]&&A.find(a=>a.acc===M.a[k]))||A.find(a=>norm(a.desc)===k)||null; };
  return (c&&A.find(a=>lc(a.acc)===c))||(c&&M.a[norm(code)]&&A.find(a=>a.acc===M.a[norm(code)]))||(code&&n&&M.a[norm(code+' '+n)]&&A.find(a=>a.acc===M.a[norm(code+' '+n)]))||byName(n)||(c&&byName(code))||(code&&n&&A.find(a=>norm(a.acc+' '+a.desc)===norm(code+' '+n)))||null; }
function findParty(side,code,name){ const B=BKS(), M=maps(); const arr=side==='c'?B.customers:B.suppliers; const lc=s=>String(s||'').trim().toLowerCase();
  return (code&&arr.find(x=>lc(x.code)===lc(code)))||(name&&M[side==='c'?'c':'s'][norm(name)]&&arr.find(x=>x.id===M[side==='c'?'c':'s'][norm(name)]))||(name&&arr.find(x=>norm(x.name)===norm(name)))||null; }
let HX=null;
function prepare(rows){ const B=BKS(), C=B.controls||{}; const hd=rows[0].map(h=>String(h).trim()); const col=U.mapCols(hd,COLS);
  if(col.date===undefined) throw new Error('The file needs a "Date" column. Download the template to see the columns.');
  if(col.acc===undefined&&col.accName===undefined) throw new Error('The file needs an "Account" (or "Account name") column.');
  if(col.dr===undefined&&col.cr===undefined&&col.amt===undefined) throw new Error('The file needs "Debit" and "Credit" columns, or a signed "Amount" column (debits positive).');
  const g=(r,k)=>col[k]===undefined?'':r[col[k]]; const lines=[], skipped=[];
  rows.slice(1).forEach((r,ix)=>{ const code=String(g(r,'acc')||'').trim(), an=String(g(r,'accName')||'').trim(); let dr=0,cr=0;
    if(col.dr!==undefined||col.cr!==undefined){ dr=U.numv(g(r,'dr'))||0; cr=U.numv(g(r,'cr'))||0; if(dr<0){ cr+=-dr; dr=0; } if(cr<0){ dr+=-cr; cr=0; } } else { const a=U.numv(g(r,'amt'))||0; if(a>=0) dr=a; else cr=-a; }
    if(!code&&!an&&!dr&&!cr) return; const date=U.dateOf(g(r,'date')); if(!date){ skipped.push('Row '+(ix+2)+': no date'); return; }
    if(!dr&&!cr) return;
    lines.push({row:ix+2,date,ref:String(g(r,'ref')||'').trim(),code,an,key:code||an,desc:String(g(r,'desc')||'').trim().slice(0,120),dr:r2(dr),cr:r2(cr),pCode:String(g(r,'pCode')||'').trim(),pName:String(g(r,'pName')||'').trim()}); });
  // accounts
  const unknown=new Map();
  lines.forEach(l=>{ const a=findAcc(l.code,l.an); if(a) l.acc=a.acc; else { const k=norm(l.key); if(!unknown.has(k)) unknown.set(k,{label:[l.code,l.an].filter(Boolean).join(' '),n:0,amt:0,acc:C.suspense||'BS-9999'}); const u=unknown.get(k); u.n++; u.amt=r2(u.amt+l.dr-l.cr); l.ukey=k; } });
  // journals: same reference and date
  const J=new Map(); lines.forEach(l=>{ const k=(l.ref||'')+'|'+l.date; if(!J.has(k)) J.set(k,{ref:l.ref,date:l.date,lines:[]}); J.get(k).lines.push(l); });
  return {lines,skipped,unknown,J:[...J.values()],col,hd}; }
function check(x,opt){ const B=BKS(), C=B.controls||{}; const out={ok:[],bad:[],dup:[],pre:[],lock:[],newC:new Set(),newS:new Set(),takeC:0,takeS:0};
  const prior=new Set(docsOf('jnl').filter(d=>d.hist&&d.status!=='void').map(d=>(d.ref||'')+'|'+d.date+'|'+r2((d.lines||[]).reduce((t,l)=>t+num(l.dr),0))));
  x.J.forEach(j=>{ const dr=r2(j.lines.reduce((t,l)=>t+l.dr,0)), cr=r2(j.lines.reduce((t,l)=>t+l.cr,0)); j.dr=dr; j.diff=r2(dr-cr);
    if(prior.has((j.ref||'')+'|'+j.date+'|'+dr)) return out.dup.push(j);
    if(B.startDate&&j.date<B.startDate) return out.pre.push(j);
    if(bkLocked(j.date)) return out.lock.push(j);
    if(Math.abs(j.diff)>0.004&&!opt.susp) return out.bad.push(j);
    j.lines.forEach(l=>{ const acc=l.acc||(x.unknown.get(l.ukey)||{}).acc; const side=acc===C.debtors?'c':acc===C.creditors?'s':''; if(!side) return;
      if(!findParty(side,l.pCode,l.pName)){ if(l.pCode||l.pName){ (side==='c'?out.newC:out.newS).add(l.pName||l.pCode); } else { if(side==='c') out.takeC++; else out.takeS++; } } });
    out.ok.push(j); });
  return out; }
function opts(sel){ return S.accounts.slice().sort((a,b)=>String(a.acc).localeCompare(String(b.acc))).map(a=>`<option value="${esc(a.acc)}"${a.acc===sel?' selected':''}>${esc(a.acc+' '+a.desc)}</option>`).join(''); }
function show(){ const x=HX; const o=check(x,x.opt); const n=o.ok.reduce((t,j)=>t+j.lines.length,0); const tot=r2(o.ok.reduce((t,j)=>t+j.dr,0)); const ds=o.ok.map(j=>j.date).sort();
  const list=(arr,f)=>arr.slice(0,6).map(f).join('<br>')+(arr.length>6?'<br>… and '+(arr.length-6)+' more':'');
  const unk=[...x.unknown.entries()];
  modal('Import transactions',`<p>From <b>${esc(x.file)}</b>: <b>${o.ok.length}</b> journal${o.ok.length===1?'':'s'} (${n} lines)${ds.length?', '+fmtD(ds[0])+' to '+fmtD(ds[ds.length-1]):''}, debits <b>${fmtM(tot)}</b>.</p>
  ${unk.length?`<h3 style="margin:10px 0 4px">Accounts to match (${unk.length})</h3><p class="small muted">These accounts from the file are not in this company. Choose where each goes; the program remembers it for the next import.</p><div style="max-height:260px;overflow:auto"><table class="rep"><thead><tr><th>On the file</th><th class="n">Lines</th><th class="n">Net</th><th>Account</th></tr></thead><tbody>${unk.map(([k,u])=>`<tr><td>${esc(u.label)}</td><td class="n">${u.n}</td><td class="n">${fmtM(u.amt)}</td><td><select class="inp" data-hxa="${esc(k)}" aria-label="Account for ${esc(u.label)}">${opts(u.acc)}</select></td></tr>`).join('')}</tbody></table></div>`:''}
  <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" data-hxo="susp"${x.opt.susp?' checked':''}> Post the difference on an unbalanced entry to Suspense</label>
  <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-hxo="mk"${x.opt.mk?' checked':''}> Create customers and suppliers that are not found</label>
  ${o.newC.size||o.newS.size?`<p class="small">${x.opt.mk?'New':'Not found'}: ${[...o.newC].length} customer${o.newC.size===1?'':'s'}, ${[...o.newS].length} supplier${o.newS.size===1?'':'s'}${x.opt.mk?'':' (their lines go to the History take-on customer or supplier)'}.</p>`:''}
  ${o.takeC||o.takeS?`<p class="small">${o.takeC+o.takeS} control-account line${o.takeC+o.takeS===1?'':'s'} name no customer or supplier: they go to a <b>History take-on</b> customer or supplier.</p>`:''}
  ${o.bad.length?`<div class="issue warn"><div><b>${o.bad.length} unbalanced entr${o.bad.length===1?'y':'ies'} left out</b><div class="small">${list(o.bad,j=>esc((j.ref||'(no reference)')+' '+fmtD(j.date)+': out by '+fmtM(j.diff)))}</div></div></div>`:''}
  ${o.pre.length?`<div class="issue warn"><div><b>${o.pre.length} entr${o.pre.length===1?'y':'ies'} before the books' start date (${fmtD(BKS().startDate)}) left out</b><div class="small">Bring in balances at the start date with Opening balances, or move the start date in Company settings.</div></div></div>`:''}
  ${o.lock.length?`<div class="issue warn"><div><b>${o.lock.length} entr${o.lock.length===1?'y':'ies'} in a locked period left out</b></div></div>`:''}
  ${o.dup.length?`<div class="issue"><div><b>${o.dup.length} entr${o.dup.length===1?'y':'ies'} already imported, skipped</b></div></div>`:''}
  ${x.skipped.length?`<p class="small muted">${x.skipped.length} row${x.skipped.length===1?'':'s'} skipped: ${list(x.skipped,esc)}</p>`:''}
  <p class="small muted">Each entry becomes a posted journal marked "Imported history", with the reference and date from the file. Lines on the debtors or creditors control account are posted to the customer or supplier. VAT returns for these months are not changed: they were filed from the old system.</p>`,
  `<button class="btn" data-act="close-modal">Cancel</button>${o.ok.length?`<button class="btn pri" data-act="hx-go">Import ${o.ok.length} journal${o.ok.length===1?'':'s'}</button>`:''}`);
  const m=$('#modal'); if(m){ m.querySelectorAll('[data-hxa]').forEach(s=>s.addEventListener('change',()=>{ const u=x.unknown.get(s.dataset.hxa); if(u) u.acc=s.value; show(); }));
    m.querySelectorAll('[data-hxo]').forEach(c=>c.addEventListener('change',()=>{ x.opt[c.dataset.hxo]=c.checked; show(); })); } }
ACTS['hx-start']=()=>{ pickFile('.xlsx,.xls,.csv,.txt',file=>U.readRows(file,rows=>{ try{ HX=prepare(rows); HX.file=file.name; HX.opt={susp:false,mk:true}; show(); }catch(e){ toast(e.message); } })); };
ACTS['hx-tpl']=()=>offer('transactions-import-template.csv',TPL.map(U.csvC).join(',')+'\n');
ACTS['hx-sample']=()=>offer('transactions-import-sample.csv',SAMPLE.map(r=>r.map(U.csvC).join(',')).join('\n')+'\n');
function takeOn(side){ const B=BKS(); const arr=side==='c'?B.customers:B.suppliers; let p=arr.find(x=>x.histTakeOn); if(!p){ p=mNew(side==='c'?'customers':'suppliers'); p.name='History take-on ('+(side==='c'?'customers':'suppliers')+')'; p.histTakeOn=true; p.notes='Balances from imported history with no customer or supplier named. Allocate or journal them to the right accounts.'; arr.push(p); } return p; }
ACTS['hx-go']=()=>{ const x=HX; if(!x) return; const B=BKS(), C=B.controls||{}, M=maps(); const o=check(x,x.opt); let n=0, tot=0, made={c:0,s:0};
  x.unknown.forEach((u,k)=>{ if(u.acc&&u.acc!==(C.suspense||'BS-9999')) M.a[k]=u.acc; });
  o.ok.forEach(j=>{ const L=j.lines.map(l=>{ const acc=l.acc||(x.unknown.get(l.ukey)||{}).acc||C.suspense||'BS-9999'; const ln={acc,desc:l.desc,dr:l.dr,cr:l.cr,tax:''};
      const side=acc===C.debtors?'c':acc===C.creditors?'s':''; if(side){ let p=findParty(side,l.pCode,l.pName);
        if(!p&&(l.pCode||l.pName)&&x.opt.mk){ p=mNew(side==='c'?'customers':'suppliers'); p.name=l.pName||l.pCode; if(l.pCode) p.code=l.pCode; (side==='c'?B.customers:B.suppliers).push(p); made[side]++; }
        if(!p) p=takeOn(side); else if(l.pName) M[side][norm(l.pName)]=p.id; ln.party=side+':'+p.id; } return ln; });
    if(Math.abs(j.diff)>0.004){ L.push({acc:C.suspense||'BS-9999',desc:'Difference on imported entry '+(j.ref||''),dr:j.diff<0?-j.diff:0,cr:j.diff>0?j.diff:0,tax:''}); }
    const d={id:bkNewId('jnl'),no:bkTakeNo('jnl'),date:j.date,ref:j.ref||('Imported '+fmtD(j.date)),status:'posted',hist:true,lines:L};
    docsOf('jnl').push(d); bkAudit('add','jnl',d,j.dr); n++; tot=r2(tot+j.dr); });
  HX=null; bkInvalidate(); dirty(); closeModal(); rerender(); toast(n+' journal'+(n===1?'':'s')+' imported, debits '+fmtM(tot)+(made.c||made.s?'; '+made.c+' customers and '+made.s+' suppliers created':'')+'.'); };
{ const _j=PAGES.jnl; if(_j) PAGES.jnl=function(main,arg){ const r=_j.apply(this,arguments); try{ if(!arg){ const t=main.querySelector('.pagehead .tools'); if(t&&!t.querySelector('[data-act=hx-start]')) t.insertAdjacentHTML('afterbegin',`<button class="btn" data-act="hx-start" title="Bring in transactions from your old system (CSV or Excel)">${icon('upload','ic sm')} Import transactions</button><button class="btn" data-act="hx-tpl">Template</button><button class="btn" data-act="hx-sample">Sample file</button>`); } }catch(e){ console.error(e); } return r; }; }
})();
