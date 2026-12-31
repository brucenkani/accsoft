// Browser test: the CRM (31 Dec 2026). Site on :8770 (bash restart.sh), built site.
// A lead is added, followed up, converted to a customer and a deal; the deal gets a normal quote and is won when its invoice is
// posted; the board, activities, customer view, reports and settings work; the figures agree with the books; access is enforced on
// the page and on the server; leads arrive from a connected app; and the CRM's own automations run once, never twice.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const {execFileSync}=require('child_process'); const fs=require('fs'), http=require('http'); const U='http://localhost:8770/', A=U+'api/';
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const sql=q=>execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec(stream_get_contents(STDIN));`],{input:q});
const sqlv=q=>JSON.parse(execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');echo json_encode($p->query(stream_get_contents(STDIN))->fetchAll(PDO::FETCH_ASSOC));`],{input:q}).toString());
const sample=JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json','utf8'));
const mails=()=>fs.existsSync('/tmp/claude-0/afs-mail.log')?fs.readFileSync('/tmp/claude-0/afs-mail.log','utf8').trim().split('\n').filter(Boolean).map(l=>{ try{ return JSON.parse(l); }catch(e){ return {}; } }):[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ const st=Date.now().toString(36), em='crm'+st+'@biz.test', em2='rep'+st+'@biz.test', pw='correct horse battery';
  const reg=async(name,email)=>{ const r=await fetch(A+'auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-AFS':'1'},body:JSON.stringify({name,email,password:pw})}); sql(`UPDATE users SET email_verified_at=1 WHERE email='${email}'`); return /afs_sess=([^;]*)/.exec(r.headers.get('set-cookie'))[1]; };
  const ck=await reg('Olivia Owner',em), ck2=await reg('Ravi Rep',em2); const H={'Content-Type':'application/json','X-AFS':'1',Cookie:'afs_sess='+ck}, H2={'Content-Type':'application/json','X-AFS':'1',Cookie:'afs_sess='+ck2};
  const d=JSON.parse(JSON.stringify(sample)); d.company.name='CRM Test '+st; delete d.isSample;
  const cid=(await (await fetch(A+'companies',{method:'POST',headers:H,body:JSON.stringify({data:d})})).json()).id; ok(!!cid,'company created');
  const got=[]; const srv=http.createServer((q,s)=>{ let t=''; q.on('data',x=>t+=x); q.on('end',()=>{ const j=JSON.parse(t||'{}'); if(j.company&&j.company.id===cid) got.push(j); s.writeHead(200); s.end('ok'); }); }); await new Promise(z=>srv.listen(8794,z));
  const b=await chromium.launch(); const errs=[];
  const open=async(cookie,vp)=>{ const c=await b.newContext({viewport:vp||{width:1400,height:950},isMobile:!!(vp&&vp.width<500),hasTouch:!!(vp&&vp.width<500)}); await c.addCookies([{name:'afs_sess',value:cookie,url:U}]); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U); await p.waitForFunction(()=>typeof openCloudCompany==='function'&&typeof ME!=='undefined'&&!!ME,{timeout:25000}); await p.evaluate(id=>openCloudCompany(id),cid); await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.books&&typeof CO!=='undefined'&&CO&&document.querySelector('#main'),{timeout:25000}); await p.waitForTimeout(1500); await p.click('[data-act="guide-x"]').catch(()=>{}); return p; };
  const p=await open(ck);
  const go=async(h,pg)=>{ await (pg||p).evaluate(x=>{ location.hash=x; },h); await (pg||p).waitForTimeout(600); };
  const saved=async(pg)=>{ await (pg||p).waitForFunction(()=>CO&&!CO.pending,{timeout:30000}); };
  const txt=()=>p.evaluate(()=>document.querySelector('#main').textContent);

  /* ---------- menu and first look ---------- */
  let q=await p.evaluate(()=>{ const M=menuModel(); const i=M.findIndex(g=>g.id==='crm'); return {i,after:M[i-1]&&M[i-1].id,items:i>=0?[].concat(...M[i].cols.map(c=>c.items.map(x=>x[0]))):[]}; });
  ok(q.i>0&&q.after==='sales'&&q.items.join()==='crm,crm-pipe,crm-leads,crm-deals,crm-acts,crm-cust,crm-rep,crm-set','CRM has its own menu after Sales, with eight pages');
  await go('crm'); ok(/Sales today/.test(await txt())&&await p.evaluate(()=>document.querySelectorAll('#main .kpi').length===5),'the CRM opens on "Sales today" with five figures');
  ok(await p.evaluate(()=>!S.books.crm||JSON.stringify(S.books.crm.leads)==='[]'),'a real company starts with an empty CRM (the demo company alone gets examples)');

  /* ---------- a lead, and its first follow-up ---------- */
  await go('crm-leads'); await p.click('[data-act="crm-lead-new"]:visible'); await p.click('[data-act="crm-form-save"]:visible'); ok(/person or the business/.test(await p.textContent('#cf-err')),'a lead needs a name');
  await p.fill('#cf-name','Chola Banda'); await p.fill('#cf-company','Example Catering Limited'); await p.fill('#cf-phone','0970 123 456'); await p.fill('#cf-email','not-an-email'); await p.click('[data-act="crm-form-save"]:visible'); ok(/email address is not valid/.test(await p.textContent('#cf-err')),'a wrong email address is refused');
  await p.fill('#cf-email','chola@example.co.zm'); await p.selectOption('#cf-source','Referral'); await p.fill('#cf-value','45,000'); await p.fill('#cf-notes','Wants monthly supply.'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(400);
  q=await p.evaluate(()=>{ crmAuto(true); const c=S.books.crm, l=c.leads[0]; const a=c.acts.filter(x=>x.rel&&x.rel.id===l.id); return {n:c.leads.length,l,a,me:accMyKey(),tm:addDays(todayISO(),1)}; });
  ok(q.n===1&&q.l.value===45000&&q.l.status==='new'&&q.l.owner===q.me&&q.l.source==='Referral','the lead is saved with its value, source and owner');
  ok(q.a.length===1&&q.a[0].auto==='newLead'&&q.a[0].due===q.tm&&!q.a[0].done&&/First contact with Chola Banda/.test(q.a[0].subject),'a "First contact" follow-up is planned for tomorrow by itself');
  await p.evaluate(()=>{ crmAuto(true); crmAuto(true); }); ok(await p.evaluate(()=>S.books.crm.acts.length)===1,'the follow-up is made once, not again');
  const leadId=q.l.id; await go('crm-leads'); ok(/Example Catering Limited/.test(await txt())&&/Referral/.test(await txt()),'the lead shows in the list');
  await go('crm-leads.'+leadId); await p.click('[data-act="crm-act-new"]:visible'); await p.selectOption('#cf-type','call'); await p.fill('#cf-subject','Introduced the price list'); await p.selectOption('#cf-done','1'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(300);
  ok(await p.evaluate(id=>{ const c=S.books.crm; return c.leads.find(l=>l.id===id).status==='working'&&c.acts.some(a=>a.subject==='Introduced the price list'&&a.done); },leadId),'logging a call moves the lead to "In contact"');

  /* ---------- convert to a customer and a deal ---------- */
  const c0=await p.evaluate(()=>S.books.customers.length);
  await p.click('[data-act="crm-lead-conv"]:visible'); ok(await p.inputValue('#cf-value')==='45000'&&/Add Example Catering Limited as a new customer/.test(await p.textContent('#cf-cust')),'converting offers to add the business as a customer, with the value carried over');
  await p.fill('#cf-title','Monthly catering supply'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(700);
  q=await p.evaluate(id=>{ const c=S.books.crm, l=c.leads.find(x=>x.id===id), dl=c.deals[0]; const cu=S.books.customers.find(x=>x.id===dl.cust); return {ls:l.status,dl,cu,cn:S.books.customers.length,hash:location.hash,moved:c.acts.filter(a=>a.rel.t==='deal'&&a.rel.id===dl.id&&!a.done).length}; },leadId);
  ok(q.ls==='converted'&&q.cn===c0+1&&q.cu.name==='Example Catering Limited'&&q.cu.email==='chola@example.co.zm'&&q.cu.contact==='Chola Banda','the lead became a customer with its contact details');
  ok(q.dl.title==='Monthly catering supply'&&q.dl.value===45000&&q.dl.status==='open'&&q.dl.stage==='qual'&&q.dl.lead===leadId&&q.hash==='#crm-deals.'+q.dl.id,'and a deal in the first stage, which opens');
  ok(q.moved===1,'the open follow-up moved from the lead to the deal');
  const dealId=q.dl.id, custId=q.cu.id;

  /* ---------- a quote for the deal, then its invoice: the deal is won by itself ---------- */
  await p.click('[data-act="crm-deal-doc"][data-t="quote"]:visible'); await p.waitForTimeout(600);
  q=await p.evaluate(()=>({hash:location.hash,cust:FORM&&FORM.doc.cust,deal:FORM&&FORM.doc.deal,type:FORM&&FORM.type})); ok(q.hash==='#quote.new'&&q.type==='quote'&&q.cust===custId&&q.deal===dealId,'"New quote" opens a normal quote for the customer, tied to the deal');
  await p.evaluate(()=>{ FORM.doc.lines=[{item:'',desc:'Catering, monthly',acc:S.books.controls.sales,qty:2,price:20000,disc:0,tax:'S'}]; ACTS['doc-save']({dataset:{st:'sent'}}); }); await p.waitForTimeout(1200);
  q=await p.evaluate(id=>{ const c=S.books.crm, dl=c.deals.find(x=>x.id===id); const qt=S.books.docs.quote.find(x=>x.deal===id); const f=c.acts.find(a=>a.auto==='quote'&&a.rel.id===id); return {qt:qt&&{id:qt.id,no:qt.no,st:qt.status},stage:dl.stage,f:f&&{s:f.subject,due:f.due},d3:addDays(todayISO(),3)}; },dealId);
  ok(q.qt&&q.stage==='prop','saving the quote moves the deal to "Proposal sent"');
  ok(q.f&&q.f.s==='Follow up quote '+q.qt.no&&q.f.due===q.d3,'and plans a follow-up on the quote in 3 days');
  await go('crm-deals.'+dealId); ok((await txt()).includes(q.qt.no)&&/Quotes and invoices/.test(await txt()),'the deal lists its quote');
  const posted0=await p.evaluate(()=>JSON.stringify(S.books.docs.inv.filter(x=>x.status!=='draft')));
  await go('quote.'+q.qt.id); await p.waitForTimeout(300); await p.click('[data-act="doc-convert"]'); await p.waitForTimeout(700);
  ok(await p.evaluate(()=>FORM&&FORM.type==='inv'&&FORM.doc.from&&FORM.doc.from.type==='quote'),'the quote converts to an invoice in the usual way');
  await p.evaluate(()=>{ ACTS['doc-save']({dataset:{st:'posted'}}); }); await p.waitForTimeout(1500);
  q=await p.evaluate(id=>{ const c=S.books.crm, dl=c.deals.find(x=>x.id===id); const inv=S.books.docs.inv.find(x=>x.from&&x.from.type==='quote'&&S.books.docs.quote.find(y=>y.id===x.from.id&&y.deal===id)); const T=inv?bkFxTotals(S.books,inv):{}; return {st:dl.status,val:dl.value,closed:dl.closed,inv:inv&&{no:inv.no,st:inv.status,date:inv.date},net:T.net,note:c.acts.some(a=>a.rel.id===id&&/^Won: invoice/.test(a.subject)),openAuto:c.acts.filter(a=>a.rel.id===id&&!a.done&&a.auto).length}; },dealId);
  ok(q.inv&&q.inv.st==='posted'&&q.st==='won'&&q.val===40000&&q.net===40000&&q.closed===q.inv.date,'posting the invoice marks the deal as won at the invoiced amount (40,000 before VAT) on the invoice date');
  ok(q.note&&q.openAuto===0,'the win is noted on the deal and its automatic follow-ups are closed');
  ok(await p.evaluate(()=>JSON.stringify(S.books.docs.inv.filter(x=>x.status!=='draft')).length)>posted0.length&&await p.evaluate(z=>JSON.stringify(S.books.docs.inv.filter(x=>x.status!=='draft')).startsWith(z.slice(0,-1)),posted0),'no earlier posted invoice was touched');
  await saved();

  /* ---------- the board ---------- */
  await go('crm-pipe'); await p.click('[data-act="crm-deal-new"]:visible'); await p.click('[data-act="crm-form-save"]:visible'); ok(/Give the deal a name/.test(await p.textContent('#cf-err')),'a deal needs a name');
  await p.fill('#cf-title','Branch fit-out'); await p.click('[data-act="crm-form-save"]:visible'); ok(/Choose the customer/.test(await p.textContent('#cf-err')),'and a customer');
  await p.evaluate(()=>{ const box=document.querySelector('#crm-form .cbx'); cbxPick(box,S.books.customers[0].id); }); await p.fill('#cf-value','140000'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(600);
  const deal2=await p.evaluate(()=>S.books.crm.deals.find(x=>x.title==='Branch fit-out').id);
  await p.evaluate(()=>{ const c=S.books.crm; c.deals.push({id:'CDx3',title:'Standing order',cust:S.books.customers[1].id,value:60000,stage:'neg',status:'open',close:addDays(todayISO(),10),owner:'',created:new Date().toISOString(),moved:todayISO()}); dirty(); }); await go('crm-pipe');
  q=await p.evaluate(()=>({cols:[...document.querySelectorAll('.crm-col')].map(c=>[c.dataset.stage,c.querySelectorAll('.crm-card').length,c.querySelector('header span').textContent]),k:[...document.querySelectorAll('#main .kpi .val')].map(x=>x.textContent)}));
  ok(q.cols.length===3&&q.cols[0][1]===1&&q.cols[2][1]===1&&q.k[0]==='2'&&/200,000/.test(q.k[1])&&/73,000/.test(q.k[2]),'the board shows open deals by stage; total 200,000 and weighted forecast 73,000 (140,000 × 20% + 60,000 × 75%)');
  await p.click(`.crm-card[data-deal="${deal2}"] [data-act="crm-deal-move"][data-d="1"]:visible`); await p.waitForTimeout(300);
  ok(await p.evaluate(id=>S.books.crm.deals.find(x=>x.id===id).stage==='prop',deal2),'the arrow moves a deal to the next stage');
  await p.evaluate(id=>{ const card=document.querySelector(`.crm-card[data-deal="${id}"]`), col=document.querySelector('.crm-col[data-stage="neg"]'); const dt=new DataTransfer(); card.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt})); col.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); col.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); },deal2); await p.waitForTimeout(300);
  ok(await p.evaluate(id=>S.books.crm.deals.find(x=>x.id===id).stage==='neg',deal2),'dragging a card to another column moves the deal');
  await p.selectOption('#crm-who',await p.evaluate(()=>accMyKey())); await p.waitForTimeout(300); ok(await p.evaluate(()=>document.querySelectorAll('.crm-card').length)===1,'the board can show one person\'s deals');
  await p.selectOption('#crm-who',''); await p.waitForTimeout(200);
  /* lost, with a reason */
  await go('crm-deals.CDx3'); await p.click('[data-act="crm-deal-lost"]:visible'); await p.selectOption('#cf-lost','Price'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{ const x=S.books.crm.deals.find(d=>d.id==='CDx3'); return x.status==='lost'&&x.lost==='Price'&&x.closed===todayISO(); }),'a deal is marked lost with its reason');
  await p.click('[data-act="crm-deal-reopen"]:visible'); await p.waitForTimeout(200); await p.click('[data-act="crm-deal-stage"][data-s="qual"]:visible'); await p.waitForTimeout(200); ok(await p.evaluate(()=>{ const x=S.books.crm.deals.find(d=>d.id==='CDx3'); return x.status==='open'&&x.stage==='qual'; }),'a deal can be reopened and its stage set from the deal page');

  /* ---------- activities and the customer view ---------- */
  await go('crm-cust.'+custId); q=await p.evaluate(id=>{ const it=bkOpenItems(S,bkLedgerCached(S),'c').filter(i=>i.contact===id); return {bal:r2(it.reduce((s,i)=>s+i.open,0)),k:[...document.querySelectorAll('#main .kpi')].map(x=>x.textContent)}; },custId);
  ok(q.bal===46400&&/46,400/.test(q.k[0])&&/40,000/.test(q.k[1])&&/1 invoice/.test(q.k[2]),'the customer view shows what is owed (46,400 with VAT) and sales (40,000) from the books');
  ok(/Monthly catering supply/.test(await txt())&&/Won/.test(await txt()),'with the customer\'s deals beside it');
  await p.click('[data-act="crm-reach"][data-h="email"]:visible').catch(()=>{}); await p.waitForTimeout(700);
  ok(await p.evaluate(id=>S.books.crm.acts.some(a=>a.rel.t==='cust'&&a.rel.id===id&&a.type==='email'&&a.done),custId),'pressing Email notes the email on the customer');
  await p.evaluate(()=>{ location.hash='customers.'+S.books.customers[0].id; }); await p.waitForTimeout(700); ok(await p.evaluate(()=>!!document.querySelector('.pagehead .tools a[data-crm]')),'the normal customer record has a "CRM view" button');
  await go('crm-acts'); await p.click('[data-act="crm-act-new"]:visible'); await p.fill('#cf-subject','Call the buyer'); await p.click('[data-act="crm-form-save"]:visible'); await p.waitForTimeout(300);
  const n1=await p.evaluate(()=>S.books.crm.acts.filter(a=>!a.done).length); await p.click('#main [data-act="crm-act-done"]'); await p.waitForTimeout(300); ok(await p.evaluate(()=>S.books.crm.acts.filter(a=>!a.done).length)===n1-1,'"Done" ticks off a follow-up');
  await go('crm'); ok(/My follow-ups/.test(await txt())&&/Closing in the next 30 days/.test(await txt()),'"Sales today" lists follow-ups and deals closing soon');

  /* ---------- reports ---------- */
  await go('crm-rep'); q=await p.evaluate(()=>{ const od=S.books.crm.deals.filter(d=>d.status==='open'); return {t:document.querySelector('#main').textContent,sum:od.reduce((s,d)=>s+d.value,0),n:od.length,cards:document.querySelectorAll('#main .card').length}; });
  ok(q.cards===6&&q.t.includes('Pipeline by stage')&&q.t.includes('Forecast by expected closing month')&&q.t.includes('Won and lost')&&q.t.includes('Where leads come from')&&q.t.includes('Why deals are lost'),'six sales reports show');
  ok(q.t.includes('K'+q.sum.toLocaleString('en-US'))&&/100%/.test(q.t)&&/Referral/.test(q.t),'the pipeline total equals the open deals ('+q.sum+'), with the win rate and the lead source');

  /* ---------- settings: stages, targets, what happens by itself ---------- */
  await go('crm-set'); await p.click('[data-act="crm-stage-add"]:visible'); await p.waitForTimeout(200); await p.fill('[data-crms="3"][data-f="name"]','Contract out'); await p.dispatchEvent('[data-crms="3"][data-f="name"]','change'); await p.waitForTimeout(200); await p.fill('[data-crms="3"][data-f="p"]','150'); await p.dispatchEvent('[data-crms="3"][data-f="p"]','change'); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>{ const s=S.books.crm.stages; return s.length===4&&s[3].name==='Contract out'&&s[3].p===100; }),'a stage is added and its chance of winning kept within 0 to 100');
  await p.evaluate(()=>{ S.books.crm.deals.find(d=>d.id==='CDx3').stage=S.books.crm.stages[3].id; }); await go('crm-set'); await p.click('[data-act="crm-stage-del"][data-k="3"]:visible'); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>S.books.crm.stages.length===3&&S.books.crm.deals.find(d=>d.id==='CDx3').stage==='neg'),'removing a stage moves its deals to the stage before');
  const me=await p.evaluate(()=>accMyKey()); await p.fill(`[data-crmt="${me}"]`,'100000'); await p.dispatchEvent(`[data-crmt="${me}"]`,'change'); await p.waitForTimeout(200); await go('crm-rep');
  ok(/40%/.test(await txt())&&await p.evaluate(k=>S.books.crm.targets[k]===100000,me),'a monthly target shows on the reports: 40,000 won against 100,000 is 40%');
  /* a deal gone quiet */
  q=await p.evaluate(id=>{ const c=S.books.crm, dl=c.deals.find(x=>x.id===id); dl.moved=addDays(todayISO(),-20); dl.created=addDays(todayISO(),-30)+'T08:00:00Z'; c.acts=c.acts.filter(a=>!(a.rel&&a.rel.id===id)); crmAuto(true); const a=c.acts.filter(x=>x.rel&&x.rel.id===id); crmAuto(true); crmAuto(true); return {a,n:c.acts.filter(x=>x.rel&&x.rel.id===id).length}; },deal2);
  ok(q.a.length===1&&q.a[0].auto==='stale'&&q.n===1,'a deal with no activity for 14 days gets one follow-up, once');
  /* customers who stopped buying */
  await go('crm-set'); await p.click('[data-crma="winback"]'); await p.waitForTimeout(500); await p.fill('[data-crmd="winback"]','5'); await p.dispatchEvent('[data-crmd="winback"]','change'); await p.waitForTimeout(300);
  q=await p.evaluate(()=>{ crmAuto(true); const c=S.books.crm; const w=c.acts.filter(a=>a.auto==='winback'); crmAuto(true); const cnt={}, last={}; S.books.docs.inv.forEach(x=>{ if(x.status==='draft'||x.status==='void') return; cnt[x.cust]=(cnt[x.cust]||0)+1; if(!last[x.cust]||x.date>last[x.cust]) last[x.cust]=x.date; }); const open=new Set(c.deals.filter(d=>d.status==='open').map(d=>d.cust)); const exp=Object.keys(last).filter(id=>cnt[id]>=2&&last[id]<=addDays(todayISO(),-5)&&!open.has(id)&&S.books.customers.find(x=>x.id===id&&!x.pos&&x.active!==false)).length;
    return {n:w.length,again:c.acts.filter(a=>a.auto==='winback').length,exp:Math.min(20,exp),rel:w.every(a=>a.rel.t==='cust')}; });
  ok(q.n===q.exp&&q.again===q.n&&q.rel,'customers with no invoice for the chosen days get one check-in each ('+q.n+'), not repeated, and not those with an open deal');
  /* the emails' settings reach the server */
  await go('crm-set'); await p.click('[data-crma="weekly"]'); await p.waitForTimeout(300); await p.click('[data-crma="daily"]'); await p.waitForTimeout(300); await saved(); await wait(10000);
  let row=sqlv(`SELECT feed, cfg FROM auto_feed WHERE company_id='${cid}'`)[0]; const feed=row?JSON.parse(row.feed):{}; const cfg=row?JSON.parse(row.cfg||'{}'):{};
  ok(row&&feed.crm&&feed.crm.open===2&&feed.crm.stages.length===3&&feed.crm.on.weekly===true&&feed.on.crm.daily===true&&cfg.crm&&cfg.crm.weekly===true&&cfg.crm.daily===true,'switching on the CRM emails sends the pipeline figures and the setting to the server');
  ok(feed.crm.reps.length>=1&&feed.crm.reps[0].email===em&&feed.crm.reps[0].due.length>0,'each person\'s due follow-ups are in the figures');

  /* ---------- leads from a connected app, and messages out ---------- */
  await go('connect'); await p.waitForSelector('[data-act="cn-key-new"]'); await p.click('[data-act="cn-key-new"]'); await p.fill('#cnk-n','Website form'); await p.click('[data-act="cn-key-go"]'); await p.waitForSelector('#cnk-v'); const key=await p.inputValue('#cnk-v'); await p.click('[data-act="cn-key-done"]');
  const K={'Content-Type':'application/json','X-API-Key':key};
  let r=await fetch(A+'companies/'+cid+'/connect/hooks',{method:'POST',headers:H,body:JSON.stringify({url:'http://localhost:8794/h',events:['lead.created','deal.won','deal.lost']})}); ok(r.status===200,'a notification address for leads and deals is accepted');
  r=await fetch(A+'v1/leads',{method:'POST',headers:K,body:JSON.stringify({company:''})}); ok(r.status===400,'a lead from outside needs a name');
  r=await fetch(A+'v1/leads',{method:'POST',headers:K,body:JSON.stringify({name:'Web Visitor',company:'Example Lodge',email:'stay@example.co.zm',phone:'0960000000',source:'Website form',notes:'Asked for a call back',value:12000,reference:'FORM-77'})}); const li=(await r.json()).id; ok(r.status===202,'a website form hands in a lead');
  r=await fetch(A+'v1/leads',{method:'POST',headers:K,body:JSON.stringify({name:'Web Visitor',reference:'FORM-77'})}); ok((await r.json()).duplicate===true,'the same form entry is not taken twice');
  await p.evaluate(()=>cnPull(true)); await p.waitForFunction(()=>S.books.crm.leads.some(l=>l.ext==='FORM-77'),{timeout:15000}); await saved(); await wait(3000);
  q=await p.evaluate(()=>{ const c=S.books.crm, l=c.leads.find(x=>x.ext==='FORM-77'); return {l,src:c.sources.includes('Website form'),f:c.acts.some(a=>a.rel&&a.rel.id===l.id&&a.auto==='newLead')}; });
  ok(q.l.company==='Example Lodge'&&q.l.status==='new'&&q.l.value===12000&&q.l.owner===''&&q.src&&q.f,'it arrives as a new, unassigned lead with its source, and gets its first follow-up');
  r=await (await fetch(A+'v1/inbox/'+li,{headers:K})).json(); ok(r.status==='done','the form can see the lead was taken in');
  r=await (await fetch(A+'v1/leads?status=new',{headers:K})).json(); ok(r.total===1&&r.data[0].company==='Example Lodge'&&r.data[0].reference==='FORM-77','leads can be read from outside');
  r=await (await fetch(A+'v1/deals?status=won',{headers:K})).json(); ok(r.total===1&&r.data[0].title==='Monthly catering supply'&&r.data[0].value===40000&&r.data[0].customer==='Example Catering Limited'&&r.data[0].owner===em,'and deals, with stage, value and owner');
  await go('crm-deals.'+deal2); await p.click('[data-act="crm-deal-won"]:visible'); await p.fill('#cf-value','135000'); await p.click('[data-act="crm-form-save"]:visible'); await saved(); for(let i=0;i<40&&!got.some(x=>x.type==='deal.won'&&x.data.title==='Branch fit-out');i++) await wait(500);
  const w=got.find(x=>x.type==='deal.won'&&x.data.title==='Branch fit-out'), lc=got.find(x=>x.type==='lead.created'&&x.data.company==='Example Lodge');
  ok(!!w&&w.data.value===135000&&w.data.customer.name===sample.books.customers[0].name&&w.data.owner===em,'marking a deal won sends one "deal won" message with its value and customer');
  ok(!!lc&&lc.data.source==='Website form','and the new lead sent a "lead added" message');
  ok(got.filter(x=>x.type==='deal.won'&&x.data.title==='Branch fit-out').length===1,'nothing is sent twice');

  /* ---------- import ---------- */
  await go('crm-leads'); const n0=await p.evaluate(()=>S.books.crm.leads.length);
  await p.evaluate(()=>{ window.__rows=[['Name','Company','Phone','Email','Source','Value','Notes'],['Mwila Banda','Example Stores Limited','0970000001','mwila@example.co.zm','Trade fair','25,000','Quote for 20 units'],['','', '','','','',''],['Web Visitor','Example Lodge','0960000000','stay@example.co.zm','','',''],['Second Person','','0970000002','','Referral','','']]; });
  await p.evaluate(()=>{ const U=window.IMPU; const real=U.readRows; U.readRows=(f,cb)=>cb(window.__rows.filter(x=>x.some(v=>String(v).trim()))); const oc=HTMLInputElement.prototype.click; HTMLInputElement.prototype.click=function(){ if(this.type==='file'){ Object.defineProperty(this,'files',{value:[new File(['x'],'leads.csv')]}); this.onchange(); } else oc.call(this); }; ACTS['crm-lead-imp'](); HTMLInputElement.prototype.click=oc; U.readRows=real; }); await p.waitForTimeout(400);
  ok(/2 leads to add/.test(await p.textContent('#modal'))&&/1 already in the list/.test(await p.textContent('#modal')),'the import previews 2 new leads and leaves out the one already there');
  await p.click('[data-act="crm-lead-imp-go"]:visible'); await p.waitForTimeout(500); ok(await p.evaluate(n=>{ const c=S.books.crm; return c.leads.length===n+2&&c.leads.some(l=>l.company==='Example Stores Limited'&&l.value===25000&&l.source==='Trade fair')&&c.sources.includes('Trade fair'); },n0),'the leads are imported with value and source');
  await saved();

  /* ---------- access ---------- */
  await go('access'); await p.waitForTimeout(1500); ok(/CRM/.test(await txt())||await p.evaluate(()=>ACC_AREAS.some(a=>a[0]==='crm'&&a[1]==='CRM')&&!!ACC_PRESETS.rep),'Users and permissions has a CRM line and a "Sales rep" profile');
  r=await fetch(A+'companies/'+cid+'/invite',{method:'POST',headers:H,body:JSON.stringify({email:em2,role:'bookkeeper'})}); const tok=/invite\/([a-f0-9]{48})/.exec(mails().filter(m=>m.to===em2&&/invite\//.test(m.url||'')).pop().url)[1]; await fetch(A+'invites/'+tok+'/accept',{method:'POST',headers:H2});
  const p2=await open(ck2);
  q=await p2.evaluate(()=>({lv:accLevel('crm'),menu:menuModel().some(g=>g.id==='crm')})); ok(q.lv==='view'&&q.menu,'a bookkeeper sees the CRM, view only, by default');
  await go('crm-leads',p2); const before=await p2.evaluate(()=>JSON.stringify(S.books.crm)); const vis=await p2.locator('#main [data-act="crm-lead-new"]:visible, #main [data-act="crm-lead-imp"]:visible').count(); await p2.evaluate(()=>{ ACTS['crm-lead-new']({dataset:{}}); }); await p2.waitForTimeout(300);
  ok(vis===0&&await p2.evaluate(()=>!document.querySelector('#crm-form'))&&await p2.evaluate(z=>JSON.stringify(S.books.crm)===z,before),'they cannot add a lead, and looking changed nothing in the company');
  await go('crm-pipe',p2); await go('crm-set',p2); await go('crm-rep',p2); await go('crm',p2);
  await go('customers',p2); await p2.evaluate(()=>{ S.books.customers[0].phone='0211 999 000'; bkInvalidate(); dirty(); }); await saved(p2); await p2.waitForTimeout(800);
  let g=await (await fetch(A+'companies/'+cid,{headers:H})).json(); ok(g.data.books.customers[0].phone==='0211 999 000','after looking at the CRM, their own work still saves (the CRM is not touched by a viewer)');
  const put=async(hd,fn)=>{ const x=await (await fetch(A+'companies/'+cid,{headers:hd})).json(); fn(x.data); const y=await fetch(A+'companies/'+cid,{method:'PUT',headers:hd,body:JSON.stringify({data:x.data,baseVersion:x.version})}); return {s:y.status,j:await y.json().catch(()=>({}))}; };
  r=await put(H2,dd=>{ dd.books.crm.leads.push({id:'CLhack',name:'Sneaky',status:'new',created:'2026-12-31T00:00:00Z'}); }); ok(r.s===403&&/CRM/.test(r.j.error||''),'the server refuses a CRM change from someone with view only: "'+(r.j.error||'').slice(0,60)+'"');
  /* no access at all */
  const setRule=async areas=>{ const s=await put(H,dd=>{ dd.access=dd.access||{}; dd.access.users=dd.access.users||{}; dd.access.users['e:'+em2]={areas}; }); if(s.s!==200) throw new Error('rule not saved '+s.s); };
  await setRule({sales:'edit',purchases:'edit',banking:'edit',inventory:'edit',payroll:'none',pos:'edit',accounting:'view',reports:'view',settings:'none'});
  await p2.reload(); await p2.waitForFunction(()=>typeof openCloudCompany==='function'&&typeof ME!=='undefined'&&!!ME,{timeout:25000}); await p2.evaluate(id=>openCloudCompany(id),cid); await p2.waitForFunction(()=>typeof S!=='undefined'&&S&&S.books&&CO&&document.querySelector('#main'),{timeout:25000}); await p2.waitForTimeout(1200);
  await go('crm',p2); q=await p2.evaluate(()=>({lv:accLevel('crm'),menu:menuModel().some(g=>g.id==='crm'),t:document.querySelector('#main').textContent})); ok(q.lv==='none'&&!q.menu&&/do not have access/.test(q.t),'someone whose permissions leave the CRM out has no CRM menu and cannot open its pages');
  /* the Sales rep profile */
  await setRule({sales:'edit',crm:'edit',purchases:'none',banking:'none',inventory:'view',payroll:'none',pos:'none',accounting:'none',reports:'none',settings:'none'});
  await p2.reload(); await p2.waitForFunction(()=>typeof openCloudCompany==='function'&&typeof ME!=='undefined'&&!!ME,{timeout:25000}); await p2.evaluate(id=>openCloudCompany(id),cid); await p2.waitForFunction(()=>typeof S!=='undefined'&&S&&S.books&&CO&&document.querySelector('#main'),{timeout:25000}); await p2.waitForTimeout(1200);
  await go('crm-leads',p2); await p2.click('[data-act="crm-lead-new"]:visible'); await p2.fill('#cf-name','Rep Lead'); await p2.click('[data-act="crm-form-save"]:visible'); await saved(p2); await p2.waitForTimeout(800);
  for(let k=0;k<30;k++){ g=await (await fetch(A+'companies/'+cid,{headers:H})).json(); if(g.data.books.crm.leads.some(l=>l.name==='Rep Lead')) break; await wait(500); }
  ok(g.data.books.crm.leads.some(l=>l.name==='Rep Lead'&&l.owner==='e:'+em2),'a sales rep can add a lead, and it saves as theirs');
  q=await p2.evaluate(()=>({pur:menuModel().some(g=>g.id==='purch'),pay:menuModel().some(g=>g.id==='pay')})); ok(!q.pur&&!q.pay,'a sales rep sees no Purchases or Payroll');
  r=await put(H2,dd=>{ dd.books.suppliers[0].name='Changed by rep'; }); ok(r.s===403,'and the server refuses a change outside their areas');

  /* ---------- the morning email of follow-ups ---------- */
  const tzFor=()=>{ const h=new Date().getUTCHours(); let off=0; while(((h+off)%24+24)%24<8||((h+off)%24+24)%24>21) off++; return off===0?'UTC':'Etc/GMT-'+off; }; const tz=tzFor(); const tdy=new Intl.DateTimeFormat('en-CA',{timeZone:tz}).format(new Date());
  const f2=JSON.parse(JSON.stringify(feed)); f2.tz=tz; f2.crm.reps=[{email:em,name:'Olivia Owner',due:[{what:'Call: Ring the buyer',when:tdy,who:'Example Catering Limited'}]},{email:'stranger@elsewhere.example',name:'Stranger',due:[{what:'Call: x',when:tdy,who:'y'}]}];
  await fetch(A+'companies/'+cid+'/auto/feed',{method:'POST',headers:H,body:JSON.stringify({feed:f2})});
  const cronKey=execFileSync('php',['-r','$c=require "/home/claude/server/test/config.php"; echo substr(hash("sha256","afs-cron|".hash("sha256","afs-vault|".$c["secret"],true)),0,32);']).toString(); const m0=mails().length;
  await fetch(A+'cron?k='+cronKey); const mm=mails().slice(m0).filter(m=>String(m.from||'').includes('CRM Test '+st));
  ok(mm.some(m=>m.to===em&&/1 follow-up/.test(m.subject))&&!mails().slice(m0).some(m=>m.to==='stranger@elsewhere.example'),'the morning email goes to a person of the company with follow-ups due, and never to an address outside the company');
  const isMon=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'}).format(new Date())==='Mon'; ok(mm.some(m=>/^Sales pipeline/.test(m.subject))===isMon,'the weekly pipeline email goes out on Mondays only (today it '+(isMon?'did':'did not')+')');
  await fetch(A+'cron?k='+cronKey); ok(mails().slice(m0).filter(m=>m.to===em&&/follow-up/.test(m.subject)).length===1,'and not twice in a day');

  /* ---------- a phone ---------- */
  const pp=await open(ck,{width:390,height:800});
  for(const h of ['crm','crm-pipe','crm-leads','crm-deals.'+dealId,'crm-acts','crm-cust.'+custId,'crm-rep','crm-set']){ await pp.evaluate(x=>{ location.hash=x; },h); await pp.waitForTimeout(900); const o=await pp.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); ok(o<=1,'on a phone '+h.split('.')[0]+' fits the screen (overflow '+o+')'); }
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close(); srv.close(); console.log(fails?('FAILED '+fails):'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
