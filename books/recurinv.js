/* ===== Recurring invoices =====
   (23 Dec 2026, asked for by a client moving from Pastel Partner.) A recurring invoice is a template: a customer, invoice lines and a
   schedule (every 1, 2, 3, 6 or 12 months, from a first date, optionally to a last date). A customer may have as many as needed, each
   billed on its own. On each due date an ordinary invoice is made from it, posted or left as a draft, numbered in the invoice sequence,
   and followed by approvals like any other invoice. Dates on or before the lock date are not billed. Templates can also be imported. */
(function(){
const EVERY=[[1,'Every month'],[2,'Every 2 months'],[3,'Every quarter'],[6,'Every 6 months'],[12,'Every year']];
const RB=()=>{ const B=BKS(); if(!Array.isArray(B.recurInv)) B.recurInv=[]; return B.recurInv; };
let RIF=null;
const evL=n=>(EVERY.find(e=>e[0]===+n)||[0,'Every '+n+' months'])[1];
function riLine(B){ return {item:'',desc:'',acc:B.controls.sales,qty:1,price:0,disc:0,tax:B.vatRegistered?'S':'N'}; }
function riNew(cust){ const B=BKS(); return {id:bkNewId('R'),name:'',cust:cust||'',every:1,next:todayISO()<B.startDate?B.startDate:todayISO(),end:'',post:true,paused:false,ref:'',notes:'',lines:[riLine(B)],made:[]}; }
function riNet(t){ return (t.lines||[]).reduce((a,l)=>a+r2(num(l.qty)*num(l.price)*(1-num(l.disc)/100)),0); }
function custName(id){ const c=BKS().customers.find(x=>x.id===id); return c?c.name:''; }
/* make the invoices that are due */
function riRun(){ if(typeof S==='undefined'||!S||S.isSample||!S.books||!S.books.enabled) return 0; const B=S.books; if(!Array.isArray(B.recurInv)||!B.recurInv.length) return 0;
  try{ if(typeof accLevel==='function'&&accLevel('sales')!=='edit') return 0; if(typeof licEditable==='function'&&!licEditable()) return 0; }catch(e){}
  const today=todayISO(); let n=0, made=[];
  B.recurInv.forEach(t=>{ if(t.paused||!t.next||!t.cust) return; const c=B.customers.find(x=>x.id===t.cust); if(!c) return; const lines=(t.lines||[]).filter(l=>(l.item||l.acc)&&(num(l.price)||num(l.qty))); if(!lines.length) return;
    for(let g=0;g<60&&t.next<=today&&(!t.end||t.next<=t.end);g++){ const date=t.next;
      t.next=isoAddMonths(date,Math.max(1,+t.every||1));
      if(date<B.startDate||bkLocked(date)) continue;
      const key=t.id+'@'+date; if((B.docs.inv||[]).some(d=>d.rinv===key)) continue;
      const d=newDoc('inv',{date,due:addDays(date,+c.terms||30),cust:c.id,ref:t.ref||t.name||'',notes:t.notes||'',lines:clone(lines),rinv:key});
      d.no=bkTakeNo('inv'); d.status=t.post?'posted':'draft'; d.alloc=[]; docsOf('inv').push(d);
      try{ bkAudit('create','inv',d,bkDocTotals(B,d).gross); }catch(e){}
      try{ if(t.post&&typeof apprAfterSave==='function') apprAfterSave('inv',d.id); }catch(e){}
      (t.made=t.made||[]).push({date,id:d.id}); if(t.made.length>36) t.made=t.made.slice(-36); made.push(d.id); n++; } });
  if(n){ B.recurMade=(B.recurMade||[]).concat(made).slice(-200); dirty(); setTimeout(()=>toast(n+' recurring invoice'+(n===1?'':'s')+' made.'),300);
    /* fiscal devices (ZIMRA, ZRA Smart Invoice and the like): a posted invoice is sent exactly as when it is posted by hand; any not sent wait in the fiscal queue */
    try{ if(typeof fiscalOn==='function'&&fiscalOn(B)&&B.fiscal&&B.fiscal.auto&&typeof fiscalise==='function'){ const ids=made.filter(id=>{ const d=(B.docs.inv||[]).find(x=>x.id===id); return d&&d.status==='posted'; });
      (async()=>{ for(const id of ids){ try{ await fiscalise('inv',id); }catch(e){ console.error(e); } } })(); } }catch(e){ console.error(e); } }
  return n; }
window.riRun=riRun;
let RI_LAST=null; { const _r=route; route=function(){ try{ if(typeof S!=='undefined'&&S&&S!==RI_LAST){ RI_LAST=S; riRun(); } }catch(e){ console.error(e); } return _r.apply(this,arguments); }; }
/* list */
PAGES.rinv=(main,arg)=>{ if(arg) return riForm(main,arg); const B=BKS(); const rows=RB().slice().sort((a,b)=>(custName(a.cust)+a.name).localeCompare(custName(b.cust)+b.name));
  const recent=(B.recurMade||[]).map(id=>(B.docs.inv||[]).find(d=>d.id===id)).filter(Boolean).filter(d=>d.date>=addDays(todayISO(),-31));
  listPage(main,{eyebrow:'Sales',title:'Recurring invoices',sub:'Bill customers on a schedule. A customer can have as many recurring invoices as needed, each with its own lines and dates.',
    tools:`<a class="btn pri" href="#rinv.new">New recurring invoice</a><button class="btn" data-act="ri-imp">${icon('upload','ic sm')} Import</button><button class="btn" data-act="ri-tpl">Template</button><button class="btn" data-act="ri-run">Bill what is due</button>`,
    pre:recent.length?`<div class="issue info" style="margin-bottom:12px"><div><b>${recent.length} invoice${recent.length===1?'':'s'} made from recurring invoices in the last month.</b> <a href="#inv">Open the invoices</a> to check or email them.</div></div>`:'',
    rows,text:t=>custName(t.cust)+' '+t.name,href:t=>'rinv.'+t.id,total:t=>riNet(t),
    filters:[['all','All'],['active','Active',t=>!t.paused&&(!t.end||t.next<=t.end)],['paused','Paused',t=>!!t.paused]],
    cols:[{h:'Customer',f:t=>`<b>${esc(custName(t.cust)||'(no customer)')}</b><div class="small muted">${esc(t.name||'')}</div>`},{h:'How often',f:t=>esc(evL(t.every)),cls:'dim'},
      {h:'Next invoice',f:t=>t.paused?pill('neutral','Paused'):(t.end&&t.next>t.end?pill('neutral','Finished'):fmtD(t.next))},{h:'Made as',f:t=>t.post?'Posted':'Draft',cls:'dim'},{h:'Made',n:1,f:t=>String((t.made||[]).length)},{h:'Amount excl. VAT',n:1,f:t=>fmtM(riNet(t))}],
    emptyTitle:'No recurring invoices yet',emptyBody:'Set up an invoice once and it is made on every due date. Or import them from Excel.',emptyBtn:'<a class="btn pri" href="#rinv.new">New recurring invoice</a>'}); };
/* form */
function riForm(main,arg){ const B=BKS(); if(!RIF||RIF.key!==arg){ const ex=arg==='new'?null:RB().find(x=>x.id===arg); if(arg!=='new'&&!ex){ main.innerHTML=emptyState('Not found','',`<a class="btn" href="#rinv">Back</a>`); return; }
    RIF={key:arg,isNew:!ex,t:ex?clone(ex):riNew(typeof PREFILL_RI!=='undefined'&&PREFILL_RI?PREFILL_RI.cust:''),err:{}}; if(!ex&&window.PREFILL_RI){ Object.assign(RIF.t,window.PREFILL_RI); window.PREFILL_RI=null; } }
  const t=RIF.t, E=RIF.err; const fe=k=>E[k]?`<span class="fielderr">${esc(E[k])}</span>`:'';
  const lines=t.lines.map((l,i)=>`<tr><td class="c-item">${cbx('item','ri.l.'+i+'.item',l.item,{ph:'Item (optional)'})}</td><td><input class="inp" data-ri="l.${i}.desc" value="${esc(l.desc||'')}" placeholder="Description"></td><td class="c-acc">${cbx('accnc','ri.l.'+i+'.acc',l.acc)}</td><td class="c-q"><input class="inp num" data-ri="l.${i}.qty" value="${esc(l.qty)}"></td><td class="c-p"><input class="inp num" data-ri="l.${i}.price" value="${esc(l.price)}"></td><td><select class="inp" data-ri="l.${i}.tax">${B.taxCodes.filter(x=>x.sales!==false).map(x=>`<option value="${esc(x.code)}"${x.code===l.tax?' selected':''}>${esc(x.code)}</option>`).join('')}</select></td><td class="n">${fmtM(r2(num(l.qty)*num(l.price)))}</td><td>${t.lines.length>1?`<button class="btn sm ghost rm" data-act="ri-rm" data-i="${i}">✕</button>`:''}</td></tr>`).join('');
  main.innerHTML=`<div class="pagehead" style="margin-bottom:12px"><div><div class="eyebrow"><a href="#rinv" style="text-decoration:none">Recurring invoices</a></div><h1>${esc(RIF.isNew?'New recurring invoice':(custName(t.cust)+(t.name?' · '+t.name:'')))}</h1></div></div>
  <div class="docform"><div class="bd" style="padding:20px 22px"><div class="form">
    <div class="field"><label>Customer</label>${cbx('cust','ri.cust',t.cust)}${fe('cust')}</div>
    <div class="field"><label for="ri-name">Name (to tell this one apart)</label><input class="inp" id="ri-name" data-ri="name" value="${esc(t.name||'')}" placeholder="For example: Unit 4 rent, or Support contract"></div>
    <div class="field"><label for="ri-every">How often</label><select class="inp" id="ri-every" data-ri="every">${EVERY.map(([k,l])=>`<option value="${k}"${+t.every===k?' selected':''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label for="ri-next">Next invoice date</label><input class="inp" type="date" id="ri-next" data-ri="next" value="${esc(t.next||'')}">${fe('next')}</div>
    <div class="field"><label for="ri-end">Last invoice date (optional)</label><input class="inp" type="date" id="ri-end" data-ri="end" value="${esc(t.end||'')}"></div>
    <div class="field"><label for="ri-ref">Reference on the invoice</label><input class="inp" id="ri-ref" data-ri="ref" value="${esc(t.ref||'')}" placeholder="Leave blank to use the name"></div>
    <div class="field wide"><label for="ri-notes">Notes on the invoice</label><input class="inp" id="ri-notes" data-ri="notes" value="${esc(t.notes||'')}"></div>
  </div>
  <div class="tblwrap" style="margin-top:14px"><table class="lines"><thead><tr><th>Item</th><th>Description</th><th>Account</th><th class="n">Qty</th><th class="n">Price excl. VAT</th><th>VAT</th><th class="n">Amount</th><th></th></tr></thead><tbody>${lines}</tbody><tfoot><tr><td colspan="6">Total excl. VAT</td><td class="n">${fmtM(riNet(t))}</td><td></td></tr></tfoot></table></div>${fe('lines')}
  <button class="btn sm" data-act="ri-add" style="margin:8px 0">+ Add line</button>
  <div style="margin-top:10px"><label class="chk"><input type="checkbox" data-ri="post" ${t.post?'checked':''}> Post each invoice (untick to make drafts you check and post yourself)</label><label class="chk" style="margin-top:6px"><input type="checkbox" data-ri="paused" ${t.paused?'checked':''}> Paused</label></div>
  ${(t.made||[]).length?`<h3 style="font-size:14px;margin:18px 0 6px">Invoices made</h3><table class="rep"><tbody>${t.made.slice(-12).reverse().map(m=>{ const d=(B.docs.inv||[]).find(x=>x.id===m.id); return d?`<tr class="click" data-href="inv.${d.id}"><td>${fmtD(m.date)}</td><td><span class="code">${esc(d.no)}</span></td><td>${pill(d.status,d.status==='posted'?'Posted':d.status)}</td></tr>`:''; }).join('')}</tbody></table>`:''}
  </div><div class="actionbar">${!RIF.isNew?`<div class="left"><button class="btn ghost danger" data-act="ri-del">Delete</button></div>`:''}<a class="btn" href="#rinv">Cancel</a><button class="btn pri" data-act="ri-save">Save</button></div></div>
  <p class="hint" style="margin-top:10px">On each due date an invoice is made from this and numbered in your invoice sequence. Dates on or before the lock date are skipped. Changing this changes only invoices made from now on.</p>`; }
document.addEventListener('input',e=>{ const k=e.target.dataset&&e.target.dataset.ri; if(!k||!RIF) return; const v=e.target.type==='checkbox'?e.target.checked:e.target.value; const p=k.split('.');
  if(p[0]==='l'){ RIF.t.lines[+p[1]][p[2]]=['qty','price'].includes(p[2])?v:v; } else RIF.t[k]=k==='every'?+v:v; });
document.addEventListener('change',e=>{ const k=e.target.dataset&&e.target.dataset.ri; if(!k||!RIF) return; if(e.target.type==='checkbox'){ RIF.t[k]=e.target.checked; } if(/^l\.\d+\.(qty|price)$/.test(k)) rerender(); });
document.addEventListener('cbx',e=>{ const n=e.detail&&e.detail.name; if(!n||!/^ri\./.test(n)||!RIF) return; const p=n.split('.'); if(p[1]==='cust'){ RIF.t.cust=e.detail.value; return; }
  const l=RIF.t.lines[+p[2]]; l[p[3]]=e.detail.value; if(p[3]==='item'){ const it=BKS().items.find(x=>x.id===e.detail.value); if(it){ l.desc=it.desc; l.price=it.salePrice||0; l.acc=it.salesAcc||BKS().controls.sales; l.tax=it.taxSale||l.tax; } rerender(); } });
ACTS['ri-add']=()=>{ RIF.t.lines.push(riLine(BKS())); rerender(); };
ACTS['ri-rm']=a=>{ RIF.t.lines.splice(+a.dataset.i,1); rerender(); };
ACTS['ri-save']=()=>{ const t=RIF.t, E={}; const B=BKS(); if(!t.cust||!B.customers.some(c=>c.id===t.cust)) E.cust='Choose the customer.'; if(!t.next) E.next='Enter the date of the next invoice.';
  t.lines=t.lines.filter(l=>l.item||l.desc||num(l.price)); if(!t.lines.length){ t.lines=[riLine(B)]; E.lines='Add at least one line with a price.'; } t.lines.forEach(l=>{ if(!l.acc&&!l.item) l.acc=B.controls.sales; });
  RIF.err=E; if(Object.keys(E).length){ rerender(); toast('Check the highlighted fields.'); return; }
  const arr=RB(); const i=arr.findIndex(x=>x.id===t.id); const c=clone(t); if(i>=0) arr[i]=c; else arr.push(c); RIF=null; dirty(); const n=riRun(); toast('Recurring invoice saved.'+(n?'':'')); go('rinv'); };
ACTS['ri-del']=()=>modal('Delete this recurring invoice?','<p>No more invoices will be made from it. Invoices already made stay as they are.</p>','<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri danger" data-act="ri-del-go">Delete</button>');
ACTS['ri-del-go']=()=>{ const arr=RB(); const i=arr.findIndex(x=>x.id===RIF.t.id); if(i>=0) arr.splice(i,1); RIF=null; closeModal(); dirty(); go('rinv'); };
ACTS['ri-run']=()=>{ const n=riRun(); if(!n) toast('Nothing is due yet.'); rerender(); };
/* "Make recurring" on a saved invoice */
{ const _df=typeof drawDocForm==='function'?drawDocForm:null; if(_df){ drawDocForm=function(){ const r=_df.apply(this,arguments); try{ if(FORM&&FORM.type==='inv'&&!FORM.isNew&&FORM.doc.cust){ const bar=document.querySelector('.docform .actionbar .left')||document.querySelector('.docform .actionbar'); if(bar&&!bar.querySelector('[data-act=ri-from]')) bar.insertAdjacentHTML('beforeend','<button class="btn" data-act="ri-from" title="Bill this customer the same invoice on a schedule">Make recurring</button>'); } }catch(e){} return r; }; } }
ACTS['ri-from']=()=>{ const d=FORM.doc; const B=BKS(); window.PREFILL_RI={cust:d.cust,ref:d.ref||'',notes:d.notes||'',next:isoAddMonths(d.date,1),lines:clone(d.lines||[]).map(l=>({item:l.item||'',desc:l.desc||'',acc:l.acc||B.controls.sales,qty:l.qty,price:l.price,disc:l.disc||0,tax:l.tax||'N'}))}; RIF=null; FORM=null; go('rinv.new'); };
/* import */
const RC={cust:/^(customer|customer name|account|customer code|name)$/i,name:/^(recurring name|name of recurring|contract|description of contract|group|template)$/i,desc:/^(desc|description|line|line description|item description)$/i,item:/^(item|item code|sku|product code)$/i,
  acc:/^(account|gl|gl account|sales account|account code)$/i,qty:/^(qty|quantity)$/i,price:/^(price|unit price|amount|price excl\.? vat|amount excl\.? vat)$/i,tax:/^(vat|vat code|tax|tax code)$/i,every:/^(every|frequency|how often|months|interval)$/i,next:/^(next|next date|next invoice|next invoice date|start|start date|first date)$/i,end:/^(end|end date|last date|last invoice date)$/i,post:/^(post|status)$/i};
const freq=v=>{ v=String(v||'').toLowerCase().trim(); if(!v) return 1; if(/^\d+$/.test(v)) return Math.max(1,+v); return /year|annual/.test(v)?12:/half|6/.test(v)?6:/quarter|3/.test(v)?3:/2|two|bi/.test(v)?2:1; };
const dOf=v=>{ if(!v) return ''; if(v instanceof Date&&!isNaN(v)) return v.toISOString().slice(0,10); v=String(v).trim(); let m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(v); if(m) return m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'); m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/.exec(v); if(m) return (m[3].length===2?'20'+m[3]:m[3])+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'); return ''; };
let RIX=null;
ACTS['ri-tpl']=()=>offer('recurring-invoices-import-template.csv','Customer,Recurring name,Description,Item code,Account,Quantity,Price excl VAT,VAT code,Every (months),Next invoice date,Last invoice date\n');
ACTS['ri-imp']=()=>pickFile('.xlsx,.xls,.csv,.txt',file=>{ const r=new FileReader(); r.onload=()=>{ try{ if(typeof XLSX==='undefined') throw new Error('The spreadsheet reader did not load. Check your connection and reload.');
  const wb=XLSX.read(new Uint8Array(r.result),{type:'array',cellDates:true}); const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''}).filter(x=>x.some(v=>String(v).trim())); if(rows.length<2) throw new Error('The file has no rows under a heading row.');
  const hd=rows[0].map(h=>String(h).trim()); const col={}; Object.entries(RC).forEach(([k,re])=>{ const i=hd.findIndex((h,ix)=>re.test(h)&&!Object.values(col).includes(ix)); if(i>=0) col[k]=i; });
  if(col.cust===undefined||col.price===undefined) throw new Error('The file needs a "Customer" column and a "Price" column.');
  const B=BKS(); const lc=s=>String(s||'').trim().toLowerCase(); const g=(row,k)=>col[k]===undefined?'':row[col[k]]; const groups=new Map(), bad=[], newC=new Set();
  rows.slice(1).forEach((row,ix)=>{ const cn=String(g(row,'cust')||'').trim(); const price=typeof g(row,'price')==='number'?g(row,'price'):parseFloat(String(g(row,'price')).replace(/[^\d.-]/g,'')); if(!cn&&!price) return; if(!cn){ bad.push('Row '+(ix+2)+': no customer'); return; } if(isNaN(price)){ bad.push('Row '+(ix+2)+': no price'); return; }
    const c=B.customers.find(x=>lc(x.code)===lc(cn)||lc(x.name)===lc(cn)); if(!c) newC.add(cn);
    const nm=String(g(row,'name')||'').trim(); const key=lc(cn)+'|'+lc(nm)+'|'+freq(g(row,'every'))+'|'+dOf(g(row,'next'));
    let t=groups.get(key); if(!t){ t=riNew(''); t._cn=cn; t.name=nm; t.every=freq(g(row,'every')); t.next=dOf(g(row,'next'))||t.next; t.end=dOf(g(row,'end')); const ps=lc(g(row,'post')); t.post=!/draft|no/.test(ps); t.lines=[]; groups.set(key,t); }
    const it=g(row,'item')?B.items.find(x=>lc(x.code)===lc(g(row,'item'))):null; const accv=String(g(row,'acc')||'').trim(); const acc=accv?(S.accounts.find(a=>lc(a.acc)===lc(accv)||lc(a.desc)===lc(accv))||{}).acc:'';
    const tx=String(g(row,'tax')||'').trim().toUpperCase(); t.lines.push({item:it?it.id:'',desc:String(g(row,'desc')||'').trim()||(it?it.desc:''),acc:acc||(it&&it.salesAcc)||B.controls.sales,qty:num(g(row,'qty'))||1,price:Math.round(price*100)/100,disc:0,tax:B.taxCodes.some(x=>x.code===tx)?tx:(it&&it.taxSale)||(B.vatRegistered?'S':'N')}); });
  RIX={list:[...groups.values()],newC:[...newC],bad};
  modal('Import recurring invoices',`<p>From <b>${esc(file.name)}</b>: <b>${RIX.list.length}</b> recurring invoice${RIX.list.length===1?'':'s'} for <b>${new Set(RIX.list.map(t=>lc(t._cn))).size}</b> customer${RIX.list.length===1?'':'s'}${RIX.newC.length?`, with <b>${RIX.newC.length}</b> new customer${RIX.newC.length===1?'':'s'} to add`:''}. Rows for the same customer, name, frequency and date become one invoice with several lines.</p><p class="small muted">Columns used: ${Object.keys(col).map(k=>esc(hd[col[k]])).join(', ')}.</p>${RIX.bad.length?`<div class="issue warn"><div><b>${RIX.bad.length} row${RIX.bad.length===1?'':'s'} skipped</b><div class="small">${RIX.bad.slice(0,6).map(esc).join('<br>')}</div></div></div>`:''}<p class="small">Invoices whose next date has already passed are made as soon as you import.</p>`,
   `<button class="btn" data-act="close-modal">Cancel</button>${RIX.list.length?`<button class="btn pri" data-act="ri-imp-go">Import ${RIX.list.length}</button>`:''}`); }catch(e){ toast(e.message||'That file could not be read.'); } }; r.readAsArrayBuffer(file); });
ACTS['ri-imp-go']=()=>{ const x=RIX; if(!x) return; const B=BKS(); const lc=s=>String(s||'').trim().toLowerCase(); const made=new Map();
  x.list.forEach(t=>{ let c=B.customers.find(y=>lc(y.code)===lc(t._cn)||lc(y.name)===lc(t._cn))||made.get(lc(t._cn)); if(!c){ c=mNew('customers'); c.name=t._cn; B.customers.push(c); made.set(lc(t._cn),c); } t.cust=c.id; delete t._cn; RB().push(t); });
  RIX=null; closeModal(); dirty(); const n=riRun(); toast(x.list.length+' recurring invoice'+(x.list.length===1?'':'s')+' imported.'+(n?' '+n+' invoice'+(n===1?'':'s')+' made.':'')); rerender(); };
/* menu */
{ const _mm=menuModel; menuModel=function(){ const M=_mm.apply(this,arguments); try{ const g=M.find(x=>x.id==='sales'); const col=g&&g.cols&&g.cols[0]; if(col&&!col.items.some(i=>i[0]==='rinv')){ const at=col.items.findIndex(i=>i[0]==='inv'); col.items.splice(at+1,0,['rinv','Recurring invoices','Billed on a schedule, as many per customer as you need','cal']); } }catch(e){} return M; }; }
})();
