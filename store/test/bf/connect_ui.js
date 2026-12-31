// Browser test: Automations and Connected apps (31 Dec 2026). Site on :8770 (bash restart.sh), built site.
// The Automations page switches each job on and off and the figures reach the server; the month-end checklist adds its tasks once;
// payslips are emailed when a pay run is finalised; a key is created and shown once; an invoice handed in by another program
// arrives as a draft with the next number and nothing posted is touched; posting it sends a signed message to a notification address.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const {execFileSync}=require('child_process'); const fs=require('fs'), http=require('http'), crypto=require('crypto'); const U='http://localhost:8770/', A=U+'api/';
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const sql=q=>execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec(stream_get_contents(STDIN));`],{input:q});
const sqlv=q=>JSON.parse(execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');echo json_encode($p->query(stream_get_contents(STDIN))->fetchAll(PDO::FETCH_ASSOC));`],{input:q}).toString());
const sample=JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json','utf8'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ const st=Date.now().toString(36), em='auto'+st+'@biz.test';
  let r=await fetch(A+'auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-AFS':'1'},body:JSON.stringify({name:'Auto Owner',email:em,password:'correct horse battery'})}); const ck=/afs_sess=([^;]*)/.exec(r.headers.get('set-cookie'))[1];
  sql(`UPDATE users SET email_verified_at=1 WHERE email='${em}'`); const H={'Content-Type':'application/json','X-AFS':'1',Cookie:'afs_sess='+ck};
  const d=JSON.parse(JSON.stringify(sample)); d.company.name='Automation Test '+st; delete d.isSample;
  const cid=(await (await fetch(A+'companies',{method:'POST',headers:H,body:JSON.stringify({data:d})})).json()).id; ok(!!cid,'company created');
  const got=[]; const srv=http.createServer((q,s)=>{ let t=''; q.on('data',x=>t+=x); q.on('end',()=>{ const j=JSON.parse(t||'{}'); if(j.company&&j.company.id===cid) got.push({h:q.headers,raw:t,j}); s.writeHead(200); s.end('ok'); }); }); await new Promise(z=>srv.listen(8793,z));
  const b=await chromium.launch(); const c=await b.newContext({viewport:{width:1400,height:900}}); await c.addCookies([{name:'afs_sess',value:ck,url:U}]); await c.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://localhost:8770'}).catch(()=>{});
  const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(U); await p.waitForFunction(()=>typeof openCloudCompany==='function'&&typeof ME!=='undefined'&&!!ME,{timeout:25000});
  await p.evaluate(id=>openCloudCompany(id),cid); await p.waitForFunction(()=>typeof S!=='undefined'&&S&&S.books&&typeof CO!=='undefined'&&CO&&document.querySelector('#main'),{timeout:25000}); await p.waitForTimeout(1500);
  await p.click('[data-act="guide-x"]').catch(()=>{});
  const go=async h=>{ await p.evaluate(x=>{ location.hash=x; },h); await p.waitForTimeout(700); };
  const saved=async()=>{ await p.waitForFunction(()=>CO&&!CO.pending,{timeout:30000}); };

  /* ---------- the menu and the page ---------- */
  let q=await p.evaluate(()=>{ const M=menuModel().find(g=>g.id==='acct'); return M.cols[0].items.map(i=>i[0]); }); ok(q.includes('automate')&&q.includes('connect'),'Automations and Connected apps are in the Accounting menu');
  await go('automate'); q=await p.evaluate(()=>({cards:[...document.querySelectorAll('.au-card')].map(x=>x.dataset.au),on:[...document.querySelectorAll('.au-card input[data-auk]')].filter(x=>x.checked).length,h1:document.querySelector('.pagehead h1').textContent}));
  ok(q.h1==='Automations'&&q.cards.join()==='overdue,stmt,summary,slips,mend'&&q.on===0,'the page shows five automations, all off at first');
  ok(await p.evaluate(()=>!/Smart Invoice/.test(document.querySelector('#main').textContent)&&!/\b(We|Our)\b/.test(document.querySelector('#main').textContent)),'wording: no first person, no "Smart Invoice"');

  /* ---------- switching on: reminders, statements, summary ---------- */
  await p.click('.au-card[data-au="overdue"] input[data-auk]'); await p.waitForTimeout(400);
  ok(await p.evaluate(()=>S.books.auto.overdue.on===true&&document.querySelector('.au-card[data-au="overdue"]').classList.contains('on')&&/On/.test(document.querySelector('.au-card[data-au="overdue"] .au-sw').textContent)),'payment reminders switch on');
  await p.fill('#au-days','10, 3, 3, abc, 900, 21'); await p.dispatchEvent('#au-days','change'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>JSON.stringify(S.books.auto.overdue.days)==='[3,10,21]'&&document.querySelector('#au-days').value==='3, 10, 21'),'reminder days are cleaned and sorted: 3, 10, 21');
  await p.click('.au-card[data-au="stmt"] input[data-auk]'); await p.waitForTimeout(300); await p.selectOption('#au-sday','31'); await p.waitForTimeout(300);
  await p.click('.au-card[data-au="summary"] input[data-auk]'); await p.waitForTimeout(300); await p.selectOption('#au-freq','weekly'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{ const a=S.books.auto; return a.stmt.on&&a.stmt.day===31&&a.summary.on&&a.summary.freq==='weekly'; }),'statements (last day of the month) and a weekly summary switch on');
  await saved(); await p.waitForFunction(()=>true,{timeout:1000}); await wait(9000);
  let row=sqlv(`SELECT feed, cfg FROM auto_feed WHERE company_id='${cid}'`)[0]; ok(!!row,'the figures reached the server after the save');
  const feed=JSON.parse(row.feed), cfg=JSON.parse(row.cfg||'null');
  ok(feed.on.overdue.on&&feed.on.overdue.days.join()==='3,10,21'&&feed.on.stmt.day===31&&feed.on.summary.freq==='weekly'&&feed.co.name===d.company.name&&feed.co.cur==='K','the figures carry the settings, the company name and the currency sign');
  ok(cfg&&cfg.overdue.on===true&&cfg.stmt.on===true&&cfg.summary.freq==='weekly','the server keeps the company\'s own setting from the save');
  q=await p.evaluate(()=>{ const L=bkLedgerCached(S); const it=bkOpenItems(S,L,'c'); const by={}; it.forEach(i=>{ by[i.contact]=r2((by[i.contact]||0)+i.open); }); const tot=r2(it.reduce((s,i)=>s+i.open,0)); const top=Object.keys(by).sort((a,b)=>by[b]-by[a])[0]; return {tot,top,bal:by[top],n:Object.keys(by).filter(k=>Math.abs(by[k])>0.004).length}; });
  ok(feed.sum.debtors===q.tot&&feed.cust.length>0&&feed.cust[0].id===q.top&&feed.cust[0].bal===q.bal&&feed.cust[0].open.length>0&&feed.cust.every(x=>x.open.every(o=>o.open>0)),'what customers owe in the figures equals the screens: total '+q.tot+', largest '+q.bal);
  ok(feed.cust.every(x=>Math.abs(x.open.reduce((s,o)=>s+o.open,0)-x.age.reduce((s,v)=>s+v,0))<0.02||x.bal<x.open.reduce((s,o)=>s+o.open,0)),'each customer\'s unpaid invoices agree with the ageing');
  ok(feed.idx.inv.length===0,'invoice lists are not sent until a program is connected');
  r=await (await fetch(A+'companies/'+cid+'/auto',{headers:H})).json(); ok(r.feedAt>0&&Array.isArray(r.log),'the page can read what was sent');
  /* switching off reaches the server too */
  await p.click('.au-card[data-au="stmt"] input[data-auk]'); await p.waitForTimeout(300); await saved(); await wait(10000);
  row=sqlv(`SELECT feed, cfg FROM auto_feed WHERE company_id='${cid}'`)[0]; ok(JSON.parse(row.cfg).stmt.on===false&&JSON.parse(row.feed).on.stmt.on===false,'switching statements off reaches the server');

  /* ---------- month-end checklist ---------- */
  const t0=await p.evaluate(()=>bizData().tasks.length);
  await p.click('.au-card[data-au="mend"] input[data-auk]'); await p.waitForTimeout(900);
  q=await p.evaluate(()=>{ const t=bizData().tasks.filter(x=>/^mend:/.test(x.auto||'')); const today=todayISO(); const end=monthEnd(+today.slice(0,4),+today.slice(5,7)); return {n:t.length,due:t.every(x=>x.due>end),titles:t.map(x=>x.title),expect:today>=addDays(end,-5)||+today.slice(8,10)<=10,made:Object.keys(S.books.auto.mend.made)}; });
  if(q.expect){ ok(q.n>=5&&q.n<=7&&q.due&&q.titles.some(t=>/Reconcile every bank/.test(t))&&q.titles.some(t=>/Count stock/.test(t))&&q.titles.some(t=>/pay run/.test(t)),'the month-end checklist adds its tasks ('+q.n+') with due dates after the month end, including stock and payroll for this company'); }
  else ok(q.n===0,'outside the last five days of the month no tasks are added yet');
  const n1=q.n; await p.evaluate(()=>{ auMonthEnd(); auMonthEnd(); }); await go('dash'); await go('automate');
  ok(await p.evaluate(n=>bizData().tasks.filter(x=>/^mend:/.test(x.auto||'')).length===n,n1),'the checklist is added once for a month, not again');
  ok(await p.evaluate(a=>bizData().tasks.length===a.t0+a.n1,{t0,n1}),'other tasks are untouched');

  /* ---------- payslips when a pay run is finalised ---------- */
  q=await p.evaluate(()=>{ window.__mail=0; window.__real=ACTS['pr-mail-go']; ACTS['pr-mail-go']=()=>{ window.__mail++; }; const run=S.books.docs.payrun.slice().sort((a,b)=>a.period<b.period?1:-1)[0]; run.status='draft'; delete run.mailed; delete run.paid; PRF={key:run.id}; ACTS['pr-final'](); return {st:run.status,emails:run.lines.filter(l=>{ const e=S.books.employees.find(x=>x.id===l.emp); return e&&/@/.test(e.email||''); }).length}; });
  await p.waitForTimeout(900); ok(q.st==='final'&&await p.evaluate(()=>window.__mail)===0,'with the payslip automation off, finalising a pay run emails nothing');
  await go('automate'); await p.click('.au-card[data-au="slips"] input[data-auk]'); await p.waitForTimeout(300);
  q=await p.evaluate(()=>{ const run=S.books.docs.payrun.slice().sort((a,b)=>a.period<b.period?1:-1)[0]; S.books.employees.forEach((e,i)=>{ if(i<2) e.email='emp'+i+'@example.com'; }); run.status='draft'; delete run.mailed; PRF={key:run.id}; window.__mail=0; ACTS['pr-final'](); return run.status; });
  await p.waitForTimeout(1200); ok(q==='final'&&await p.evaluate(()=>window.__mail)===1,'with it on, finalising a pay run emails the payslips once');
  q=await p.evaluate(()=>{ const run=S.books.docs.payrun.slice().sort((a,b)=>a.period<b.period?1:-1)[0]; run.mailed={at:'x',n:2}; run.status='draft'; PRF={key:run.id}; window.__mail=0; ACTS['pr-final'](); return 1; });
  await p.waitForTimeout(900); ok(await p.evaluate(()=>window.__mail)===0,'a pay run whose payslips were already emailed is not emailed again');
  await p.evaluate(()=>{ ACTS['pr-mail-go']=window.__real; PRF=null; });

  /* ---------- connected apps: a key ---------- */
  await go('connect'); await p.waitForSelector('[data-act="cn-key-new"]',{timeout:15000});
  ok(await p.evaluate(()=>/No keys yet/.test(document.querySelector('#main').textContent)&&/never post, change or delete/.test(document.querySelector('#main').textContent)&&/\/api\/v1$/.test(document.querySelector('#cn-base').textContent)),'the page explains what other programs can and cannot do, and shows the address');
  await p.click('[data-act="cn-key-new"]'); await p.click('[data-act="cn-key-go"]'); await p.waitForTimeout(300); ok(await p.evaluate(()=>!!document.querySelector('#cnk-n')),'a key needs a name first');
  await p.fill('#cnk-n','Online shop'); await p.click('[data-act="cn-key-go"]'); await p.waitForSelector('#cnk-v',{timeout:10000});
  const key=await p.inputValue('#cnk-v'); ok(/^bf_[a-f0-9]{48}$/.test(key)&&await p.evaluate(()=>/only time/.test(document.querySelector('#modal').textContent)),'the key is shown once, with a warning to copy it now');
  await p.click('[data-act="cn-key-done"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(k=>{ const t=document.querySelector('#main').textContent; return /Online shop/.test(t)&&t.includes('bf_…'+k.slice(-4))&&!t.includes(k)&&S.books.auto.api===true; },key),'afterwards only the name and last four characters show, and the company is marked as connected');
  await saved(); await wait(8000);
  const K={'Content-Type':'application/json','X-API-Key':key};
  r=await (await fetch(A+'v1/invoices?limit=5',{headers:K})).json(); q=await p.evaluate(()=>{ const d=S.books.docs.inv.filter(x=>x.status!=='draft'&&x.status!=='void').sort((a,b)=>a.date<b.date?1:-1)[0]; return {n:S.books.docs.inv.filter(x=>x.status!=='draft'&&x.status!=='void').length,first:r2(bkFxTotals(S.books,d).gross),date:d.date}; });
  ok(r.total===Math.min(q.n,1000)&&r.data.length===5&&r.data[0].date===q.date&&typeof r.data[0].total==='number'&&['paid','open','overdue'].includes(r.data[0].status),'once connected, the other program reads the invoices with totals ('+r.total+')');
  r=await (await fetch(A+'v1/customers?limit=500',{headers:K})).json(); q=await p.evaluate(()=>{ const it=bkOpenItems(S,bkLedgerCached(S),'c'); const by={}; it.forEach(i=>{ by[i.contact]=r2((by[i.contact]||0)+i.open); }); return by; });
  ok(r.data.every(x=>Math.abs((x.balance||0)-(q[x.id]||0))<0.006),'customer balances read from outside equal the screens');

  /* ---------- an invoice handed in arrives as a draft ---------- */
  const before=await p.evaluate(()=>({posted:JSON.stringify(S.books.docs.inv.filter(x=>x.status!=='draft')),n:S.books.docs.inv.length,next:bkNextNo('inv'),cust:S.books.customers.length,sn:S.books.docs.sinv.length,snext:bkNextNo('sinv')}));
  const today=await p.evaluate(()=>todayISO());
  r=await fetch(A+'v1/invoices',{method:'POST',headers:K,body:JSON.stringify({reference:'WEB-9',date:today,customer:{name:'Web Shop Buyer',email:'buyer@shop.example',tpin:'1000000009'},notes:'Paid online',lines:[{itemCode:'oj1',quantity:3,unitPrice:30},{description:'Delivery',unitPrice:50,vat:false}]})}); const in1=(await r.json()).id; ok(r.status===202,'the shop hands in an order');
  r=await fetch(A+'v1/bills',{method:'POST',headers:K,body:JSON.stringify({reference:'BILL-5',date:today,supplier:{name:sample.books.suppliers[0].name},supplierInvoiceNumber:'PS-1001',lines:[{description:'Paper',quantity:10,unitPrice:45,account:'NOPE-1'},{description:'Ink',unitPrice:100,account:'IS-0299'}]})}); const in2=(await r.json()).id;
  r=await fetch(A+'v1/invoices',{method:'POST',headers:K,body:JSON.stringify({reference:'OLD-1',date:'2020-01-01',customer:{name:'Too Early'},lines:[{description:'x',unitPrice:1}]})}); const in3=(await r.json()).id;
  await p.click('[data-act="cn-pull"]'); await p.waitForFunction(()=>S.books.docs.inv.some(x=>x.ext==='WEB-9'),{timeout:15000}); await saved(); await wait(3500);
  q=await p.evaluate(()=>{ const d=S.books.docs.inv.find(x=>x.ext==='WEB-9'); const c=S.books.customers.find(x=>x.id===d.cust); const s=S.books.docs.sinv.find(x=>x.ext==='BILL-5'); const T=bkDocTotals(S.books,d);
    return {no:d.no,st:d.status,c:c.name,ce:c.email,tp:c.vatNo,item:d.lines[0].item,desc:d.lines[0].desc,acc:d.lines[0].acc,tax:d.lines.map(l=>l.tax),gross:T.gross,net:T.net,notes:d.notes,due:d.due,date:d.date,
      sno:s&&s.no,sst:s&&s.status,sref:s&&s.ref,sacc:s&&s.lines.map(l=>l.acc),ssupp:s&&s.supp,sus:S.books.controls.suspense,early:S.books.docs.inv.some(x=>x.ext==='OLD-1'),cust:S.books.customers.length,posted:JSON.stringify(S.books.docs.inv.filter(x=>x.status!=='draft')),n:S.books.docs.inv.length}; });
  ok(q.st==='draft'&&q.no===before.next&&q.n===before.n+1,'the order is a draft invoice with the next number '+q.no);
  ok(q.posted===before.posted,'no posted invoice was touched');
  ok(q.c==='Web Shop Buyer'&&q.ce==='buyer@shop.example'&&q.tp==='1000000009'&&q.cust===before.cust+1,'the new customer was added with email and TPIN');
  ok(q.item==='I1'&&q.desc==='Orange juice 1L'&&q.acc==='IS-0105'&&q.tax[0]==='S'&&q.tax[1]!=='S'&&q.net===140&&Math.abs(q.gross-154.4)<0.005&&q.notes==='Paid online','the item code picked the item, its account and VAT; the delivery line carries no VAT: net 140.00, total 154.40');
  ok(q.sst==='draft'&&q.sno===before.snext&&q.sref==='PS-1001'&&q.ssupp===sample.books.suppliers[0].id&&q.sacc[0]===q.sus&&q.sacc[1]==='IS-0299','the supplier invoice is a draft on the existing supplier; an account that does not exist goes to Suspense');
  ok(!q.early,'an invoice dated before the books start is not taken in');
  r=await (await fetch(A+'v1/inbox/'+in1,{headers:K})).json(); ok(r.status==='done'&&r.number===q.no,'the shop can see its order became draft '+q.no);
  r=await (await fetch(A+'v1/inbox/'+in3,{headers:K})).json(); ok(r.status==='rejected'&&/books start date/.test(r.note),'and is told why the early one was not taken in');
  await p.click('[data-act="cn-pull"]'); await p.waitForTimeout(2500); ok(await p.evaluate(n=>S.books.docs.inv.length===n,q.n),'checking again takes nothing in twice');
  await p.waitForFunction(()=>/Taken in/.test(document.querySelector('#main').textContent)&&/Not taken in/.test(document.querySelector('#main').textContent),{timeout:10000}).catch(()=>{});
  ok(await p.evaluate(()=>{ const t=document.querySelector('#main').textContent; return /WEB-9/.test(t)&&/Taken in/.test(t)&&/Not taken in/.test(t)&&/books start date/.test(t); }),'the page lists what came in and what happened to each');
  await go('inv'); ok(await p.evaluate(no=>document.querySelector('#main').textContent.includes(no),q.no),'the draft shows in the invoice list');

  /* ---------- a notification when the draft is posted ---------- */
  await go('connect'); await p.click('[data-act="cn-hook-new"]'); await p.fill('#cnh-u','ftp://nope'); await p.click('[data-act="cn-hook-go"]'); await p.waitForTimeout(200); ok(await p.evaluate(()=>!!document.querySelector('#cnh-u')),'an address that is not https is refused on the page');
  await p.fill('#cnh-u','http://localhost:8793/hook'); await p.click('[data-act="cn-hook-go"]'); await p.waitForSelector('#cnh-s',{timeout:10000}); const secret=await p.inputValue('#cnh-s'); ok(/^bfs_/.test(secret),'the address is added and the signing secret shown once');
  await p.click('[data-act="cn-key-done"]'); await p.waitForTimeout(400); await p.click('[data-act="cn-hook-test"]'); await p.waitForTimeout(1500); ok(got.length===1&&got[0].j.type==='test'&&await p.evaluate(()=>/Working/.test(document.querySelector('#main').textContent)),'"Send a test" delivers a test message and the address shows as working');
  const n0=got.length; const gross=q.gross, no=q.no;
  await p.evaluate(()=>{ const d=S.books.docs.inv.find(x=>x.ext==='WEB-9'); d.status='posted'; bkInvalidate(); dirty(); }); await saved();
  for(let i=0;i<40&&got.length<n0+1;i++) await wait(500);
  const m=got.slice(n0).map(x=>x).find(x=>x.j.type==='invoice.posted');
  ok(!!m&&m.j.data.number===no&&m.j.data.customer.name==='Web Shop Buyer'&&Math.abs(m.j.data.total-gross)<0.005&&m.j.data.outstanding===m.j.data.total&&m.j.company.id===cid,'posting the invoice sends one message with its number, customer and total '+gross);
  ok(!!m&&m.h['x-bizfin-signature']==='sha256='+crypto.createHmac('sha256',secret).update(m.raw).digest('hex'),'the message is signed with the secret');

  /* ---------- a phone ---------- */
  const ph=await b.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true}); await ph.addCookies([{name:'afs_sess',value:ck,url:U}]); const pp=await ph.newPage(); pp.on('pageerror',e=>errs.push('phone: '+e.message));
  await pp.goto(U); await pp.waitForFunction(()=>typeof openCloudCompany==='function'&&typeof ME!=='undefined'&&!!ME,{timeout:25000}); await pp.evaluate(id=>openCloudCompany(id),cid); await pp.waitForFunction(()=>typeof S!=='undefined'&&S&&S.books&&document.querySelector('#main'),{timeout:25000}); await pp.waitForTimeout(1200);
  for(const h of ['automate','connect']){ await pp.evaluate(x=>{ location.hash=x; },h); await pp.waitForTimeout(1800); const o=await pp.evaluate(()=>({over:document.documentElement.scrollWidth-window.innerWidth,cards:document.querySelectorAll('#main .card').length})); ok(o.over<=1&&o.cards>=3,'on a phone the '+h+' page fits the screen ('+o.cards+' cards, overflow '+o.over+')'); }
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close(); srv.close(); console.log(fails?('FAILED '+fails):'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
