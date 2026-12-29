/* ===== Importing supplier invoices into Batch supplier bills (24 Dec 2026) =====
   For practices that extract purchase invoices outside this program (for example with AI) into a CSV or Excel file: Purchases ›
   Batch supplier bills › Import loads the file into the batch grid, where every line can be checked and corrected before posting.
   Columns are found by their headings. Lines with the same supplier, invoice number and date become one invoice with several lines.
   Suppliers are matched by code, VAT number, a name learnt from an earlier import, or name; those not found go to the
   Suspense supplier (code 9999) with the name from the file, and can be created in one click. Accounts are matched by code, a name
   learnt earlier, or name; those not found go to the Suspense account. VAT is checked against the rate, and the section 20 basics
   (supplier VAT number, full tax invoice over R5,000) are flagged. Invoices posted to the Suspense supplier can later be moved to
   the right supplier: a supplier return on Suspense and the same invoice on the supplier, so nothing posted is edited. */
(function(){
const U=window.IMPU; if(!U) return;
const COLS={
 supCode:/^(supplier ?(code|no|number|account|acc|id)|creditor ?(code|no|number|account|acc|id)|vendor ?(code|no|id))$/i,
 supName:/^(supplier|supplier ?name|creditor|creditor ?name|vendor|vendor ?name|name|from|seller|issued ?by|trading ?name)$/i,
 vatNo:/^((supplier|seller|vendor|creditor)'?s? ?vat ?(no|number|reg(istration)?( ?(no|number))?)?|vat ?(no|number|reg(istration)?( ?(no|number))?)|tax ?(no|number|id))$/i,
 invNo:/^(invoice|invoice ?(no|number|#|ref|reference)|their ?invoice ?(no|number)?|supplier ?(invoice|inv) ?(no|number|ref|reference)?|tax ?invoice ?(no|number)?|doc(ument)? ?(no|number)|ref|reference)$/i,
 date:/^(invoice ?date|date|doc(ument)? ?date|tax ?point|transaction ?date)$/i,
 due:/^(due|due ?date|payment ?due( ?date)?)$/i,
 desc:/^(desc|description|details?|narration|memo|item|line ?description)$/i,
 acc:/^(account|gl|gl ?(account|code)|ledger( ?account)?|expense ?account|allocation|account ?(code|no|number|name)|category)$/i,
 vatCode:/^(vat ?(code|type|rate|category)|tax ?(code|type|rate)|rate)$/i,
 excl:/^((amount|total|value) ?(excl|excluding|ex)\.?( ?vat)?|(excl|excluding)\.?( ?vat)?|net( ?amount)?|exclusive)$/i,
 vat:/^(vat|vat ?amount|tax|tax ?amount|input ?vat|vat ?value)$/i,
 incl:/^((amount|total|value) ?(incl|including|inc)\.?( ?vat)?|(incl|including)\.?( ?vat)?|total|gross|amount|inclusive|invoice ?total)$/i,
 ourVat:/^((recipient|our|buyer|customer|purchaser)'?s? ?vat ?(no|number)?)$/i,
 recipient:/^(recipient|recipient ?name|buyer|purchaser|bill ?to)$/i
};
const TPL=['Supplier code','Supplier name','Supplier VAT number','Invoice number','Invoice date','Due date','Description','Account','VAT code','Amount excl VAT','VAT amount','Amount incl VAT'];
const SAMPLE=[TPL,
 ['TEL001','Telkom SA SOC Ltd','4010101010','INV-883201','2027-01-05','2027-02-05','Fibre line January','IS-0375','S','869.57','130.43','1000.00'],
 ['','Office Mart Ltd','4123456789','OM-5521','2027-01-06','','Printer paper','Stationery','S','434.78','65.22','500.00'],
 ['','Office Mart Ltd','4123456789','OM-5521','2027-01-06','','Delivery','Stationery','S','86.96','13.04','100.00'],
 ['','New Supplier Plumbing','','PL-0042','2027-01-07','','Geyser repair','7100/000 Repairs','N','2300.00','0.00','2300.00']];
const norm=s=>String(s||'').toLowerCase().replace(/\(pty\)|\bpty\b|\bltd\b|\blimited\b|\bsoc\b|\bcc\b|\binc\b|[^a-z0-9]/g,'');
const vd=s=>String(s||'').replace(/\D/g,'');
function maps(){ const B=BKS(); B.impMap=B.impMap||{}; B.impMap.s=B.impMap.s||{}; B.impMap.a=B.impMap.a||{}; return B.impMap; }
function susp(make){ const B=BKS(); let s=B.suppliers.find(x=>x.suspense)||B.suppliers.find(x=>String(x.code||'')==='9999');
  if(!s&&make){ s=mNew('suppliers'); s.code='9999'; s.name='Suspense supplier (to allocate)'; s.suspense=true; s.notes='Invoices from suppliers not yet set up. Move them to the right supplier from Purchases › Batch supplier bills.'; B.suppliers.push(s); } return s||null; }
window.bimpSusp=susp;
function taxOf(cell,vatAmt,hasVatNo){ const B=BKS(); const codes=(B.taxCodes||[]).filter(c=>c.purchases); if(!B.vatRegistered) return 'N';
  const t=String(cell==null?'':cell).trim(); if(t){ const lc=t.toLowerCase(); let c=codes.find(x=>x.code.toLowerCase()===lc)||codes.find(x=>x.name.toLowerCase()===lc); if(c) return c.code;
    if(/exempt/.test(lc)) return 'E'; if(/zero|^0(\.0+)?\s*%?$/.test(lc)) return 'Z'; if(/capital/.test(lc)) return 'C'; if(/import/.test(lc)) return 'I'; if(/no ?vat|out ?of ?scope|n\/?a|none/.test(lc)) return 'N';
    const n=parseFloat(lc); if(!isNaN(n)&&n>0){ c=codes.find(x=>x.kind==='standard'&&Math.abs(+x.rate-n)<0.01); if(c) return c.code; } }
  if(vatAmt!=null) return vatAmt>0.004?'S':'N'; return hasVatNo?'S':'N'; }
function rateOf(code){ const c=(BKS().taxCodes||[]).find(x=>x.code===code); return c?+c.rate||0:0; }
function findSupp(code,name,vat){ const B=BKS(), M=maps(); const arr=(B.suppliers||[]).filter(x=>!x.suspense&&x.active!==false); const lc=s=>String(s||'').trim().toLowerCase();
  return (code&&arr.find(x=>lc(x.code)===lc(code)))||(vd(vat).length>=9&&arr.find(x=>vd(x.vatNo)===vd(vat)))||(name&&M.s[norm(name)]&&arr.find(x=>x.id===M.s[norm(name)]))||(name&&arr.find(x=>norm(x.name)===norm(name)))||null; }
function findAcc(t){ const M=maps(); const s=String(t||'').trim(); if(!s) return null; const lc=s.toLowerCase(); const A=S.accounts;
  return A.find(a=>String(a.acc).toLowerCase()===lc)||(M.a[norm(s)]&&A.find(a=>a.acc===M.a[norm(s)]))||A.find(a=>norm(a.desc)===norm(s))||A.find(a=>norm(a.acc+' '+a.desc)===norm(s))||null; }
function prepare(rows){ const B=BKS(), C=B.controls||{}; const hd=rows[0].map(h=>String(h).trim()); const col=U.mapCols(hd,COLS);
  if(col.supName===undefined&&col.supCode===undefined) throw new Error('The file needs a "Supplier name" or "Supplier code" column. Download the template to see the columns.');
  if(col.incl===undefined&&col.excl===undefined) throw new Error('The file needs an "Amount incl VAT" (or "Amount excl VAT") column.');
  const g=(r,k)=>col[k]===undefined?'':r[col[k]]; const za=B.country==='ZA'||B.country==='South Africa'; const myVat=vd(B.vatNo||'');
  const out=[], bad=[]; let sus=0, accSus=0, warnN=0;
  rows.slice(1).forEach((r,ix)=>{ const name=String(g(r,'supName')||'').trim(), code=String(g(r,'supCode')||'').trim(), vat=String(g(r,'vatNo')||'').trim();
    const inc0=col.incl!==undefined?U.numv(g(r,'incl')):null, exc=col.excl!==undefined?U.numv(g(r,'excl')):null, va=col.vat!==undefined?U.numv(g(r,'vat')):null;
    if(!name&&!code&&!inc0&&!exc) return;
    const date=U.dateOf(g(r,'date')); if(!date){ bad.push('Row '+(ix+2)+': no invoice date'); return; }
    const no=String(g(r,'invNo')||'').trim(); const s=findSupp(code,name,vat);
    const tax=taxOf(g(r,'vatCode'),va,!!vd(vat)||!!(s&&vd(s.vatNo))); const rate=rateOf(tax);
    let inc=inc0; if(!inc&&exc!=null) inc=r2(exc+(va!=null?va:exc*rate/100)); inc=r2(inc||0); if(!inc){ bad.push('Row '+(ix+2)+': no amount'); return; }
    const warn=[];
    if(va!=null&&rate>0){ const exp=r2(inc*rate/(100+rate)); if(Math.abs(exp-va)>0.05) warn.push('VAT on the file '+fmtM(va)+'; at '+rate+'% it is '+fmtM(exp)+'.'); }
    if(va!=null&&rate===0&&va>0.004) warn.push('The file shows VAT of '+fmtM(va)+' but the VAT code has no VAT.');
    if(B.vatRegistered&&rate>0){ const sv=vd(vat)||vd(s&&s.vatNo);
      if(!sv) warn.push('No supplier VAT number: input VAT needs a valid tax invoice'+(za?' (VAT Act s20)':'')+'.');
      else if(za&&!(sv.length===10&&sv[0]==='4')) warn.push('Supplier VAT number '+sv+' does not look valid (10 digits starting with 4).');
      if(s&&vd(vat)&&vd(s.vatNo)&&vd(vat)!==vd(s.vatNo)) warn.push('VAT number on the file differs from the supplier\'s ('+s.vatNo+').');
      if(za&&inc>5000){ if(col.ourVat!==undefined){ const ov=vd(g(r,'ourVat')); if(!ov) warn.push('Over R5,000: a full tax invoice must show your VAT number.'); else if(myVat&&ov!==myVat) warn.push('Recipient VAT number '+ov+' is not this company\'s.'); }
        else if(col.recipient!==undefined&&!String(g(r,'recipient')||'').trim()) warn.push('Over R5,000: a full tax invoice must show your name, address and VAT number.'); } }
    const ftxt=String(g(r,'acc')||'').trim(); const a=findAcc(ftxt); let acc=a?a.acc:''; let pacc='';
    if(!a){ if(ftxt){ acc=C.suspense||'BS-9999'; pacc=ftxt; accSus++; } else acc=C.purchases||''; }
    const row={supp:s?s.id:'',no,date,due:U.dateOf(g(r,'due'))||'',acc,tax,desc:String(g(r,'desc')||'').trim().slice(0,80),amount:String(inc),warn,imp:true,fname:name||code,facc:ftxt};
    if(!s){ row.paste=name||code; if(vat) row.pvat=vat; sus++; }
    if(pacc) row.pacc=pacc;
    if(warn.length) warnN++;
    row.grp=norm(code||name)+'|'+vd(vat)+'|'+no.toLowerCase()+'|'+date;
    out.push(row); });
  return {rows:out,bad,sus,accSus,warnN,col,hd}; }
let BIX=null;
function show(){ const x=BIX; const inv=new Set(x.rows.map(r=>r.grp)).size; const tot=r2(x.rows.reduce((t,r)=>t+num(r.amount),0)); const used=Object.keys(x.col).map(k=>esc(x.hd[x.col[k]])).join(', ');
  modal('Import supplier invoices',`<p>From <b>${esc(x.file)}</b>: <b>${inv}</b> invoice${inv===1?'':'s'} (${x.rows.length} line${x.rows.length===1?'':'s'}) totalling <b>${fmtM(tot)}</b>.</p>
  <ul class="small">${x.sus?`<li><b>${x.sus}</b> line${x.sus===1?'':'s'} from suppliers not found: they go to the <b>Suspense supplier (9999)</b>. Create the suppliers from the grid, or move the invoices later.</li>`:''}${x.accSus?`<li><b>${x.accSus}</b> line${x.accSus===1?'':'s'} with accounts not found: they go to <b>Suspense</b>. Choose the account in the grid; the program remembers it for the next import.</li>`:''}${x.warnN?`<li><b>${x.warnN}</b> line${x.warnN===1?'':'s'} with VAT warnings, shown under the description.</li>`:''}</ul>
  <p class="small muted">Columns used: ${used}. Nothing is posted yet: the lines go into the batch grid for you to check, then <b>Review and post</b>.</p>
  ${x.bad.length?`<div class="issue warn"><div><b>${x.bad.length} row${x.bad.length===1?'':'s'} skipped</b><div class="small">${x.bad.slice(0,6).map(esc).join('<br>')}${x.bad.length>6?'<br>…':''}</div></div></div>`:''}`,
  `<button class="btn" data-act="close-modal">Cancel</button>${x.rows.length?`<button class="btn pri" data-act="bimp-go">Put ${x.rows.length} line${x.rows.length===1?'':'s'} in the grid</button>`:''}`); }
ACTS['bimp-start']=()=>{ pickFile('.xlsx,.xls,.csv,.txt',file=>U.readRows(file,rows=>{ try{ BIX=prepare(rows); BIX.file=file.name; show(); }catch(e){ toast(e.message); } })); };
ACTS['bimp-go']=()=>{ const x=BIX; if(!x) return; let sp=null; if(x.rows.some(r=>!r.supp)){ sp=susp(true); x.rows.forEach(r=>{ if(!r.supp) r.supp=sp.id; }); }
  const st=btState('bill'); st.rows=st.rows.filter(r=>btUsed('bill',r)).concat(x.rows); st.errs=[]; BIX=null; closeModal(); dirty(); if(location.hash!=='#batchbill') go('batchbill'); else rerender(); toast(x.rows.length+' lines added to the batch. Check them, then Review and post.'); };
ACTS['bimp-tpl']=()=>offer('supplier-invoices-import-template.csv',TPL.map(U.csvC).join(',')+'\n');
ACTS['bimp-sample']=()=>offer('supplier-invoices-import-sample.csv',SAMPLE.map(r=>r.map(U.csvC).join(',')).join('\n')+'\n');
ACTS['bimp-mksup']=a=>{ const st=btState('bill'), r=st.rows[+a.dataset.i]; if(!r||!r.paste) return; const B=BKS(); const sp=susp(false);
  let s=findSupp('',r.paste,r.pvat); if(!s){ s=mNew('suppliers'); s.name=r.paste; if(r.pvat) s.vatNo=r.pvat; s.code=MCFG.suppliers.prefix+String(B.suppliers.length+1).padStart(3,'0'); B.suppliers.push(s); bkAudit('create','supplier',{no:s.code,id:s.id}); }
  let n=0; st.rows.forEach(x=>{ if(x.paste&&norm(x.paste)===norm(r.paste)&&(!x.supp||(sp&&x.supp===sp.id))){ x.supp=s.id; n++; } }); maps().s[norm(r.paste)]=s.id; dirty(); rerender(); toast(s.name+' set on '+n+' line'+(n===1?'':'s')+'.'); };
window.bimpRowNote=(r,i)=>{ if(!r.paste) return ''; const sp=susp(false); const onS=sp&&r.supp===sp.id; return `<div class="small muted" style="margin-top:3px">From file: ${esc(r.paste)}${r.pvat?' · VAT '+esc(r.pvat):''}${onS?` <button class="btn sm" data-act="bimp-mksup" data-i="${i}">Create supplier</button>`:''}</div>`; };
window.bimpAccNote=r=>{ const C=BKS().controls||{}; return `<div class="small muted" style="margin-top:3px">From file: ${esc(r.pacc)}${r.acc===(C.suspense||'BS-9999')?' (not found, in Suspense)':''}</div>`; };
window.bimpLearn=r=>{ if(!r||!r.imp) return; const M=maps(), C=BKS().controls||{}; const sp=susp(false); if(r.fname&&r.supp&&!(sp&&r.supp===sp.id)) M.s[norm(r.fname)]=r.supp; if(r.facc&&r.acc&&r.acc!==(C.suspense||'BS-9999')) M.a[norm(r.facc)]=r.acc; };
/* invoices posted to the Suspense supplier: move them to the right supplier without editing anything posted */
function onSusp(){ const sp=susp(false); if(!sp) return []; const L=L_(); const open=new Map(bkOpenItems(S,L,'s').filter(i=>i.type==='sinv').map(i=>[i.doc.id,i.open]));
  return docsOf('sinv').filter(d=>d.supp===sp.id&&d.status!=='draft'&&d.status!=='void').map(d=>({d,gross:bkDocTotals(BKS(),d).gross,open:open.has(d.id)?open.get(d.id):0})).filter(x=>x.open>0.004); }
let MV=null;
ACTS['bimp-move']=a=>{ const d=docBy('sinv',a.dataset.id); if(!d) return; const B=BKS(); const sp=susp(false); const cand=findSupp('',d.impName,d.impVat); MV={id:d.id};
  const opts=B.suppliers.filter(s=>s.active!==false&&!s.suspense).sort((x,y)=>String(x.name).localeCompare(String(y.name))).map(s=>`<option value="${esc(s.id)}"${cand&&cand.id===s.id?' selected':''}>${esc(s.name)}</option>`).join('');
  modal('Move to the right supplier',`<p>Invoice <b>${esc(d.ref||d.no)}</b> of ${fmtD(d.date)} for <b>${fmtM(bkDocTotals(B,d).gross)}</b>${d.impName?', from <b>'+esc(d.impName)+'</b> on the file':''}.</p>
   <div class="field"><label for="mv-s">Supplier</label><select class="inp" id="mv-s"><option value="">Choose…</option>${d.impName?`<option value="__new"${cand?'':' selected'}>Create "${esc(d.impName)}"</option>`:''}${opts}</select></div>
   <p class="small muted">AFSDraft posts a supplier return on the Suspense supplier and the same invoice on the supplier you choose, on the same date. Nothing posted is changed.</p>`,
   `<button class="btn" data-act="close-modal">Cancel</button><button class="btn pri" data-act="bimp-move-go">Move</button>`); };
ACTS['bimp-move-go']=()=>{ const B=BKS(); const d=MV&&docBy('sinv',MV.id); if(!d) return; const v=($('#mv-s')||{}).value; if(!v){ toast('Choose the supplier.'); return; } if(bkLocked(d.date)){ toast('That date is locked. Change the lock date first.'); return; }
  let s; if(v==='__new'){ s=mNew('suppliers'); s.name=d.impName; if(d.impVat) s.vatNo=d.impVat; s.code=MCFG.suppliers.prefix+String(B.suppliers.length+1).padStart(3,'0'); B.suppliers.push(s); } else s=B.suppliers.find(x=>x.id===v); if(!s) return;
  const g=bkDocTotals(B,d).gross; const cp=l=>Object.assign({},l);
  const ret={id:bkNewId('sret'),no:bkTakeNo('sret'),date:d.date,supp:d.supp,ref:'Moved to '+s.name,status:'posted',incl:d.incl,lines:(d.lines||[]).map(cp),alloc:[{doc:d.id,amount:g}],notes:'Invoice '+(d.ref||'')+' ('+d.no+') moved to '+s.name+'.',moved:d.id};
  const nw={id:bkNewId('sinv'),no:bkTakeNo('sinv'),date:d.date,due:d.due,supp:s.id,ref:d.ref,status:'posted',incl:d.incl,lines:(d.lines||[]).map(cp),notes:'Moved from the Suspense supplier ('+d.no+').',movedFrom:d.id};
  docsOf('sret').push(ret); docsOf('sinv').push(nw); d.movedTo=nw.id; bkAudit('create','sret',ret,g); bkAudit('create','sinv',nw,g); if(d.impName) maps().s[norm(d.impName)]=s.id;
  MV=null; closeModal(); dirty(); rerender(); toast('Moved to '+s.name+': '+nw.no+'.'); };
const BTN=`<button class="btn" data-act="bimp-start" title="Load supplier invoices from an Excel or CSV file">${icon('upload','ic sm')} Import</button><button class="btn" data-act="bimp-tpl" title="A blank file with the columns">Template</button><button class="btn" data-act="bimp-sample" title="A filled-in example">Sample file</button>`;
{ const _p=PAGES.batchbill; PAGES.batchbill=function(main){ const r=_p.apply(this,arguments); try{ const t=main.querySelector('.pagehead .tools'); if(t&&!t.querySelector('[data-act=bimp-start]')) t.insertAdjacentHTML('afterbegin',BTN);
  const L=onSusp(); if(L.length){ main.insertAdjacentHTML('beforeend',`<div class="card" style="margin-top:14px" id="bimp-susp"><div class="hd"><h2>On the Suspense supplier</h2><span class="pill warn">${L.length}</span></div><div class="bd"><p class="small muted">Posted invoices from suppliers that were not set up. Move each to the right supplier.</p><table class="rep"><thead><tr><th>Date</th><th>Document</th><th>Their invoice</th><th>Name on the file</th><th class="n">Amount</th><th></th></tr></thead><tbody>${L.map(x=>`<tr><td>${fmtD(x.d.date)}</td><td class="code">${esc(x.d.no)}</td><td>${esc(x.d.ref||'')}</td><td>${esc(x.d.impName||'')}${x.d.impVat?' <span class="small muted">VAT '+esc(x.d.impVat)+'</span>':''}</td><td class="n">${fmtM(x.gross)}</td><td><button class="btn sm" data-act="bimp-move" data-id="${esc(x.d.id)}">Move to supplier</button></td></tr>`).join('')}</tbody></table></div></div>`); } }catch(e){ console.error(e); } return r; }; }
{ const _s=PAGES.sinv; if(_s) PAGES.sinv=function(main,arg){ const r=_s.apply(this,arguments); try{ if(!arg){ const t=main.querySelector('.pagehead .tools'); if(t&&!t.querySelector('[href="#batchbill"]')) t.insertAdjacentHTML('afterbegin',`<a class="btn" href="#batchbill" title="Import supplier invoices from Excel or CSV, or capture many at once">${icon('upload','ic sm')} Import or batch</a>`); } }catch(e){ console.error(e); } return r; }; }
})();
