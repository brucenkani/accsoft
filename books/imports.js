/* ===== Importing customers, suppliers, items and unpaid opening invoices from Excel or CSV =====
   (23 Dec 2026, for businesses moving in from another system.) Each list page gets an Import button: download the template or use any
   export with a heading row; columns are found by their headings. Existing records (same code, or same name when there is no code)
   are updated, never duplicated; blank cells leave a field as it is. Nothing changes until the preview is confirmed. */
(function(){
const COLS={
 contact:{code:/^(code|account|acc(ount)? ?(no|number|code)|customer ?code|supplier ?code|id)$/i,name:/^(name|customer|supplier|customer name|supplier name|company|business name|trading name|display name)$/i,
  contact:/^(contact|contact person|contact name|attention|first name)$/i,email:/^(e-?mail|email address)$/i,phone:/^(phone|tel|telephone|mobile|cell|cellphone|phone number)$/i,
  vatNo:/^(vat|vat ?(no|number|reg(istration)?( ?no)?)|tax ?(no|number|id)|tpin)$/i,address:/^(address|physical address|postal address|street|address line 1|billing address)$/i,
  terms:/^(terms|payment terms|terms ?\(days\)|days|credit terms)$/i,creditLimit:/^(credit ?limit|limit)$/i,notes:/^(notes?|comments?)$/i},
 items:{code:/^(code|item ?code|sku|product ?code|stock ?code)$/i,desc:/^(desc|description|name|item|item name|product|product name)$/i,type:/^(type|item type|stock or service)$/i,
  unit:/^(unit|uom|unit of measure)$/i,salePrice:/^(sale ?price|selling ?price|price|unit price|sales price)$/i,costPrice:/^(cost|cost ?price|purchase ?price|buying price)$/i,
  reorder:/^(reorder|reorder level|minimum|min stock)$/i,openQty:/^(qty|quantity|on hand|qty on hand|quantity on hand|opening qty|opening quantity|stock on hand)$/i,openCost:/^(unit cost|opening cost|average cost|avg cost)$/i},
 ob:{who:/^(customer|supplier|name|account|code|customer name|supplier name)$/i,date:/^(date|invoice date|doc(ument)? date)$/i,ref:/^(ref|reference|invoice|invoice ?(no|number)|document|doc ?(no|number))$/i,
  due:/^(due|due date)$/i,amount:/^(amount|amount owing|balance|outstanding|amount outstanding|open amount)$/i}
};
const TPL={customers:['Code','Name','Contact person','Email','Phone','VAT number','Address','Terms (days)','Credit limit','Notes'],
 suppliers:['Code','Name','Contact person','Email','Phone','VAT number','Address','Terms (days)','Notes'],
 items:['Code','Description','Type (stock or service)','Unit','Selling price','Cost price','Reorder level','Quantity on hand','Unit cost'],
 obc:['Customer','Invoice date','Reference','Due date','Amount owing'], obs:['Supplier','Invoice date','Reference','Due date','Amount owing']};
const csvC=v=>{ const s=String(v==null?'':v); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
let IMPX=null;
const numv=v=>{ if(typeof v==='number') return v; v=String(v||'').replace(/[^\d.,()-]/g,''); const neg=/^\(.*\)$/.test(v); v=v.replace(/[()]/g,''); if(/,\d{1,2}$/.test(v)&&!/\./.test(v)) v=v.replace(/\./g,'').replace(',','.'); else v=v.replace(/,/g,''); const n=parseFloat(v); return isNaN(n)?0:(neg?-n:n); };
const pad=n=>String(n).padStart(2,'0');
const dateOf=v=>{ if(!v) return ''; if(v instanceof Date&&!isNaN(v)) return v.getFullYear()+'-'+pad(v.getMonth()+1)+'-'+pad(v.getDate()); v=String(v).trim(); let m=/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(v); if(m) return m[1]+'-'+pad(m[2])+'-'+pad(m[3]);
  m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/.exec(v); if(m){ const y=m[3].length===2?'20'+m[3]:m[3]; return y+'-'+pad(m[2])+'-'+pad(m[1]); } if(/^\d{5}$/.test(v)){ const d=new Date(Date.UTC(1899,11,30)+(+v)*864e5); return d.toISOString().slice(0,10); } const t=Date.parse(v); return isNaN(t)?'':new Date(t).toISOString().slice(0,10); };
function readRows(file,cb){ const r=new FileReader(); r.onload=()=>{ try{ if(typeof XLSX==='undefined') throw new Error('The spreadsheet reader did not load. Check your connection and reload.');
  const wb=XLSX.read(new Uint8Array(r.result),{type:'array',cellDates:true}); const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''}).filter(x=>x.some(v=>String(v).trim()));
  if(rows.length<2) throw new Error('The file has no rows under a heading row.'); cb(rows); }catch(e){ toast(e.message||'That file could not be read. Save it as .xlsx or .csv and try again.'); } }; r.readAsArrayBuffer(file); }
function mapCols(hd,spec){ const col={}; Object.entries(spec).forEach(([k,re])=>{ const i=hd.findIndex((h,ix)=>re.test(String(h).trim())&&!Object.values(col).includes(ix)); if(i>=0) col[k]=i; }); return col; }
function findContact(arr,code,name){ const lc=s=>String(s||'').trim().toLowerCase(); return (code&&arr.find(c=>lc(c.code)===lc(code)))||(name&&arr.find(c=>lc(c.name)===lc(name)))||null; }
function prepare(kind,rows){ const B=BKS(); const hd=rows[0].map(h=>String(h).trim());
  if(kind==='obc'||kind==='obs'){ const col=mapCols(hd,COLS.ob); if(col.who===undefined||col.amount===undefined) throw new Error('The file needs a "'+(kind==='obc'?'Customer':'Supplier')+'" column and an "Amount owing" column.');
    const arr=B[kind==='obc'?'customers':'suppliers']; const ob=addDays(B.startDate,-1); const out=[], newC=new Map(), bad=[];
    rows.slice(1).forEach((r,i)=>{ const who=String(r[col.who]||'').trim(), amt=Math.round(numv(r[col.amount])*100)/100; if(!who&&!amt) return;
      if(!who){ bad.push('Row '+(i+2)+': no '+(kind==='obc'?'customer':'supplier')); return; } if(!amt){ bad.push('Row '+(i+2)+': no amount'); return; }
      let date=col.date!==undefined?dateOf(r[col.date]):''; if(!date) date=ob; if(date>ob){ bad.push('Row '+(i+2)+': dated '+date+', after the opening date '+ob); return; }
      let due=col.due!==undefined?dateOf(r[col.due]):''; if(!due) due=addDays(date,30);
      const c=findContact(arr,who,who); if(!c&&!newC.has(who.toLowerCase())) newC.set(who.toLowerCase(),who);
      out.push({who,c,date,due,ref:col.ref!==undefined?String(r[col.ref]||'').trim():'',amount:amt}); });
    return {kind,col,hd,rows:out,newC:[...newC.values()],bad}; }
  const spec=kind==='items'?COLS.items:COLS.contact; const col=mapCols(hd,spec); const key=kind==='items'?'desc':'name';
  if(col[key]===undefined&&col.code===undefined) throw new Error('The file needs a "'+(kind==='items'?'Description':'Name')+'" column (or a "Code" column).');
  const arr=B[MCFG[kind].arr]; const seen=new Set(); const out=[], bad=[];
  rows.slice(1).forEach((r,i)=>{ const g=k=>col[k]===undefined?'':r[col[k]]; const code=String(g('code')||'').trim(), nm=String(g(key)||'').trim(); if(!code&&!nm) return;
    const ex=kind==='items'?((code&&arr.find(x=>String(x.code||'').toLowerCase()===code.toLowerCase()))||(!code&&nm&&arr.find(x=>String(x.desc||'').toLowerCase()===nm.toLowerCase()))||null):findContact(arr,code,code?'':nm);
    const k=(code||nm).toLowerCase(); if(seen.has(k)){ bad.push('Row '+(i+2)+': '+(code||nm)+' appears twice; the first is used'); return; } seen.add(k);
    if(!ex&&!nm){ bad.push('Row '+(i+2)+': '+code+' has no '+(kind==='items'?'description':'name')); return; }
    const f={}; Object.keys(spec).forEach(k=>{ if(col[k]===undefined) return; let v=g(k); if(v===''||v==null) return;
      if(['terms','creditLimit','salePrice','costPrice','reorder','openQty','openCost'].includes(k)) v=numv(v); else if(k==='type') v=/serv/i.test(String(v))?'service':'stock'; else v=String(v).trim(); f[k]=v; });
    out.push({ex,f}); });
  return {kind,col,hd,rows:out,bad}; }
function start(kind){ pickFile('.xlsx,.xls,.csv,.txt',file=>readRows(file,rows=>{ try{ IMPX=prepare(kind,rows); IMPX.file=file.name; show(); }catch(e){ toast(e.message); } })); }
function show(){ const x=IMPX, ob=x.kind==='obc'||x.kind==='obs'; const lbl=ob?(x.kind==='obc'?'customer balances':'supplier balances'):MCFG[x.kind].plural.toLowerCase();
  const nNew=ob?x.rows.length:x.rows.filter(r=>!r.ex).length, nUpd=ob?0:x.rows.length-nNew, tot=ob?x.rows.reduce((a,r)=>a+r.amount,0):0;
  const used=Object.keys(x.col).map(k=>esc(x.hd[x.col[k]])).join(', ');
  const list=(ob?x.rows.slice(0,12).map(r=>`<tr><td>${esc(r.who)}${r.c?'':' '+pill('info','New')}</td><td>${fmtD(r.date)}</td><td>${esc(r.ref)}</td><td class="n">${fmtM(r.amount)}</td></tr>`)
     :x.rows.slice(0,12).map(r=>`<tr><td>${esc(r.f.code||(r.ex&&r.ex.code)||'')}</td><td>${esc(r.f.name||r.f.desc||(r.ex&&(r.ex.name||r.ex.desc))||'')}</td><td>${r.ex?pill('neutral','Update'):pill('info','New')}</td></tr>`)).join('');
  modal('Import '+lbl,`<p>From <b>${esc(x.file)}</b>: ${ob?`<b>${nNew}</b> unpaid invoice${nNew===1?'':'s'} totalling <b>${fmtM(tot)}</b>${x.newC.length?`, with <b>${x.newC.length}</b> new ${x.kind==='obc'?'customer':'supplier'}${x.newC.length===1?'':'s'} to add`:''}`:`<b>${nNew}</b> new and <b>${nUpd}</b> to update`}.</p>
    <p class="small muted">Columns used: ${used||'none'}.${ob?'':' Blank cells leave a field as it is.'}</p>
    ${x.rows.length?`<div class="tblwrap" style="max-height:260px;overflow:auto"><table class="grid"><tbody>${list}</tbody></table></div>${x.rows.length>12?`<p class="small muted">…and ${x.rows.length-12} more.</p>`:''}`:''}
    ${x.bad.length?`<div class="issue warn" style="margin-top:10px"><div><b>${x.bad.length} row${x.bad.length===1?'':'s'} skipped</b><div class="small">${x.bad.slice(0,6).map(esc).join('<br>')}${x.bad.length>6?'<br>…':''}</div></div></div>`:''}`,
   `<button class="btn" data-act="close-modal">Cancel</button>${x.rows.length?`<button class="btn pri" data-act="imx-go">Import ${x.rows.length}</button>`:''}`); }
function newContact(kind,name){ const r=mNew(kind); r.name=name; BKS()[MCFG[kind].arr].push(r); return r; }
ACTS['imx-go']=()=>{ const x=IMPX; if(!x) return; const B=BKS(); let n=0;
  if(x.kind==='obc'||x.kind==='obs'){ const ck=x.kind==='obc'?'customers':'suppliers'; const made=new Map();
    x.rows.forEach(r=>{ let c=r.c||findContact(B[ck],r.who,r.who)||made.get(r.who.toLowerCase()); if(!c){ c=newContact(ck,r.who); made.set(r.who.toLowerCase(),c); }
      const d={id:bkNewId(x.kind),no:bkTakeNo(x.kind),date:r.date,due:r.due,ref:r.ref||'Balance brought forward',amount:r.amount,status:'posted'}; d[x.kind==='obc'?'cust':'supp']=c.id; docsOf(x.kind).push(d); n++; }); }
  else { const arr=B[MCFG[x.kind].arr];
    x.rows.forEach(r=>{ if(r.ex){ Object.assign(r.ex,r.f); } else { const rec=mNew(x.kind); Object.assign(rec,r.f); if(x.kind!=='items'&&!r.f.code) rec.code=MCFG[x.kind].prefix+String(arr.length+1).padStart(3,'0'); if(x.kind==='items'&&!rec.code) rec.code='IT'+String(arr.length+1).padStart(3,'0'); arr.push(rec); } n++; }); }
  IMPX=null; closeModal(); dirty(); rerender(); toast(n+' imported.'); };
window.IMPU={readRows,mapCols,numv,dateOf,csvC};
ACTS['imx-start']=a=>start(a.dataset.k);
ACTS['imx-tpl']=a=>{ const k=a.dataset.k; offer({customers:'customers',suppliers:'suppliers',items:'items',obc:'customer-opening-balances',obs:'supplier-opening-balances'}[k]+'-import-template.csv',TPL[k].map(csvC).join(',')+'\n'); };
const BTN=k=>`<button class="btn" data-act="imx-start" data-k="${k}" title="Load from an Excel or CSV file">${icon('upload','ic sm')} Import</button><button class="btn" data-act="imx-tpl" data-k="${k}" title="A blank file with the right columns">Template</button>`;
['customers','suppliers','items'].forEach(k=>{ const _p=PAGES[k]; PAGES[k]=function(main,arg){ const r=_p.apply(this,arguments); try{ if(!arg){ const t=main.querySelector('.pagehead .tools'); if(t&&!t.querySelector('[data-act=imx-start]')) t.insertAdjacentHTML('beforeend',BTN(k)); } }catch(e){ console.error(e); } return r; }; });
{ const _o=PAGES.opening; PAGES.opening=function(main){ const r=_o.apply(this,arguments); try{ ['obc','obs'].forEach(k=>{ const b=main.querySelector(`[data-act="ob-add"][data-t="${k}"]`); if(b&&!main.querySelector(`[data-act=imx-start][data-k=${k}]`)) b.insertAdjacentHTML('afterend',' '+BTN(k).replace(/class="btn"/g,'class="btn sm"').replace(/Import</,'Import from Excel<')); }); }catch(e){ console.error(e); } return r; }; }
})();
