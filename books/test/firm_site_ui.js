// The firm's website in a browser, on the live set-up (invitation only): home page, consultation form, invitation-only sign-up,
// the firm's Website page, a client writing a testimonial from the emailed link, and it appearing on the home page once published.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const {execFileSync,spawn}=require('child_process'); const fs=require('fs'); const http=require('http'); const crypto=require('crypto');
const CFG='/home/claude/server/test/config_closed.php', DB='/tmp/claude-0/afs-closed.sqlite', ML='/tmp/claude-0/afs-closed-mail.log', U='http://localhost:8772/';
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const mails=()=>fs.existsSync(ML)?fs.readFileSync(ML,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
(async()=>{
  for(const f of [DB,DB+'-wal',DB+'-shm',ML]) try{ fs.unlinkSync(f); }catch(e){}
  const env=Object.assign({},process.env,{AFS_CONFIG:CFG}); const pw='correct horse battery';
  execFileSync('php',['/home/claude/server/api/index.php','install'],{env});
  execFileSync('php',['-r',`$d=new PDO('sqlite:${DB}');$h=password_hash('${pw}',PASSWORD_DEFAULT);$t=time();
    $d->exec("INSERT INTO users (id,email,name,pass_hash,kind,is_admin,email_verified_at,created_at) VALUES ('ad000000000000000000000000000001','owner@firm.test','Firm Owner','$h','accountant',1,$t,$t)");
    $d->exec("INSERT INTO firms (id,name,owner_id,created_at) VALUES ('f0000000000000000000000000000001','Virtual Business Managers','ad000000000000000000000000000001',$t)");
    $d->exec("INSERT INTO firm_members (firm_id,user_id,role,created_at) VALUES ('f0000000000000000000000000000001','ad000000000000000000000000000001','owner',$t)");`]);
  const mock=http.createServer((q,res)=>{ let b=''; q.on('data',c=>b+=c); q.on('end',()=>{ if(q.url.startsWith('/eng/query/validate')){ res.end('VALID'); return; } res.setHeader('Content-Type','application/json'); res.end('{"code":200,"status":"success","data":{"response":true}}'); }); });
  await new Promise(r=>mock.listen(8792,r)); try{ fs.rmSync('/tmp/claude-0/afs-closed-files',{recursive:true,force:true}); }catch(e){}
  const srv=spawn('php',['-S','localhost:8772','/home/claude/server/test/router.php'],{cwd:'/home/claude/site/public_html',env,stdio:'ignore'});
  const b=await chromium.launch(); const errs=[];
  try{
    for(let i=0;i<40;i++){ try{ const r=await fetch(U+'api/health'); if(r.ok) break; }catch(e){} await new Promise(r=>setTimeout(r,150)); }
    const visitor=await b.newContext({viewport:{width:1300,height:900}}); const p=await visitor.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U); await p.waitForSelector('.vbm-sec');
    ok(/100% virtual/.test(await p.textContent('.vbm-hero')),'the home page says the firm is 100% virtual');
    ok(await p.locator('.vbm-shots .vbm-bd').count()===3&&/VAT201 filed for you/.test(await p.textContent('.vbm-shots'))&&await p.evaluate(()=>{ const h=document.querySelector('.vbm-shots').getBoundingClientRect(), t=document.querySelector('.vbm-he > :first-child').getBoundingClientRect(); return innerWidth<981||Math.abs(h.top-t.top)<12; }),'the hero pictures fill their column from the top, with three badges saying what the firm does');
    ok(await p.locator('.lp-top .lp-cta a[href="#signin"]').isVisible(),'Client sign in is in the header');
    ok(!(await p.evaluate(()=>document.body.innerText)).match(/Start free trial|days free/i),'no trial offer on the page');
    const n0=+(await p.textContent('#vy-n')); await p.click('label:has(#vy-emp)'); const n1=+(await p.textContent('#vy-n')); ok(n0>n1&&n1>0,'switching off staff removes the payroll deadlines ('+n0+' to '+n1+')');
    { const ab=await visitor.newPage(); await ab.goto(U+'about/'); await ab.waitForTimeout(900); ok(await ab.locator('#pg-quotes-sec').isHidden(),'no testimonials section while there are none'); await ab.close(); }
    await p.click('#vbm-f button[type=submit]'); ok(await p.locator('#ve-name').isVisible()&&await p.evaluate(()=>document.activeElement.name==='name'),'an empty form says what is missing and moves to the field');
    await p.fill('#vbm-f [name=name]','Pat Prospect'); await p.fill('#vbm-f [name=email]','pat@newco.test'); await p.selectOption('#vbm-f [name=need]','Payroll'); await p.click('#vbm-f button[type=submit]');
    await p.waitForSelector('#vbm-msg.ok'); ok(/Thank you, Pat/.test(await p.textContent('#vbm-msg')),'the consultation request is confirmed on the page');
    await p.waitForSelector('#vbm-hp:not([hidden])'); ok(/Bookkeeper/.test(await p.textContent('#vbm-hp'))&&/R500/.test(await p.textContent('#vbm-hp')),'the home page shows the starting packages and prices');
    // the firm owner
    const firm=await b.newContext({viewport:{width:1300,height:900}}); const o=await firm.newPage(); o.on('pageerror',e=>errs.push(e.message));
    await o.goto(U+'#signin'); await o.fill('input[name=email]','owner@firm.test'); await o.fill('input[name=password]',pw); await o.click('button[type=submit]'); await o.waitForSelector('.um-btn',{timeout:15000});
    await o.goto(U+'#website'); await o.waitForSelector('#tst-inv');
    ok(/Pat Prospect/.test(await o.textContent('#main'))&&/Payroll/.test(await o.textContent('#main')),'the owner sees the consultation request');
    await o.fill('#tst-inv [name=name]','Cleo Client'); await o.fill('#tst-inv [name=email]','cleo@shop.test'); await o.click('#tst-inv button'); await o.waitForFunction(()=>/Link sent/.test(document.getElementById('main').textContent));
    const m=mails().filter(x=>x.to==='cleo@shop.test'&&x.url&&x.url.includes('#testimonial/')).pop(); ok(!!m,'the client is emailed a testimonial link');
    // the client, not signed in
    const cl=await b.newContext({viewport:{width:390,height:800}}); const c=await cl.newPage(); c.on('pageerror',e=>errs.push(e.message));
    await c.goto(m.url.replace(/^https?:\/\/[^/]+/,'http://localhost:8772')); await c.waitForSelector('textarea[name=text]');
    ok((await c.inputValue('input[name=name]'))==='Cleo Client','the form opens without signing in, with the name filled in');
    await c.fill('textarea[name=text]','I have never been to their office and never needed to. Everything is online and I always know where I stand.'); await c.check('input[name=rating][value="5"]'); await c.fill('input[name=business]','Cleo\'s Shop'); await c.check('input[name=consent]'); await c.click('button[type=submit]');
    await c.waitForSelector('.okbox'); ok(/Thank you, Cleo/.test(await c.textContent('.okbox')),'the client is thanked');
    await p.goto(U+'about/'); await p.waitForTimeout(900); ok(await p.locator('#pg-quotes-sec').isHidden(),'it is not on the website before the firm publishes it');
    await o.reload(); await o.waitForSelector('[data-act="web-tst"][data-s="published"]'); await o.click('[data-act="web-tst"][data-s="published"]'); await o.waitForFunction(()=>/On the website/.test(document.getElementById('main').textContent));
    await p.goto(U+'about/'); await p.waitForSelector('#pg-quotes-sec:not([hidden])',{timeout:8000}).catch(()=>{});
    const q=await p.textContent('#pg-quotes-sec'); ok(/never been to their office/.test(q)&&/Cleo Client/.test(q)&&/Cleo's Shop/.test(q)&&!/cleo@shop/.test(q),'once published it shows on the About page, without the email address');
    ok(await p.locator('#pg-quotes-sec .stars[aria-label="5 out of 5 stars"]').count()===1,'with its star rating described for screen readers');
    // legal pages, tools and blog speak for a firm, not for software on sale
    await p.goto(U+'#terms'); await p.waitForSelector('article.legal'); let lt=await p.evaluate(()=>document.querySelector('article.legal').innerText);
    ok(/engagement letter/.test(lt)&&/100% virtual/.test(lt)&&/no trial period/.test(lt)&&/PayFast/.test(lt)&&/stop the monthly payment yourself/.test(lt)&&/one business on up to three computers/.test(lt)&&!/free trial|Zambia|coupon/i.test(lt),'the terms are a client agreement: monthly packages through PayFast, no trial, stop any time');
    await p.goto(U+'#privacy'); await p.waitForFunction(()=>/Privacy Policy/.test(document.querySelector('article.legal h1').textContent)); lt=await p.evaluate(()=>document.querySelector('article.legal').innerText);
    ok(/Information Officer: Bruce Nkani/.test(lt)&&/hello@bizmanager\.co\.za/.test(lt)&&/368 Oak Ave/.test(lt)&&/PayFast/.test(lt)&&/never see or store/.test(lt)&&!/VAT number|Lenco|ZRA/i.test(lt),'the privacy policy names the Information Officer, the registered address and PayFast, and no VAT number');
    await p.goto(U); await p.waitForSelector('.vbm-sec'); ok(!/368 Oak Ave/.test(await p.evaluate(()=>document.body.innerText))&&/chartered accountants/i.test(await p.textContent('.vbm')),'the home page says chartered accountants and does not show the street address');
    for(const u of ['tools/paye-calculator/','tools/invoice-generator/','blog/','blog/what-a-virtual-accountant-does/']){ const r=await p.goto(U+u); const t=await p.evaluate(()=>document.body.innerText);
      ok(r.status()===200&&/Book a (free )?consultation|Contact us/.test(t)&&!/free trial|Start your|Pricing|Save in BizManager/i.test(t),u+' offers a consultation, not a trial'); }
    // basics of accessibility on the home page
    await p.goto(U); await p.waitForSelector('.vbm-sec');
    const a11y=await p.evaluate(()=>{ const hs=[...document.querySelectorAll('.vbm h1,.vbm h2,.vbm h3')].map(h=>+h.tagName[1]); let skip=false; for(let i=1;i<hs.length;i++) if(hs[i]-hs[i-1]>1) skip=true;
      const unl=[...document.querySelectorAll('.vbm input:not([type=hidden]),.vbm select,.vbm textarea')].filter(e=>!e.closest('label')&&!e.getAttribute('aria-label')).length;
      return {h1:document.querySelectorAll('.vbm h1').length,skip,unl,lang:document.documentElement.lang}; });
    ok(a11y.h1===1&&!a11y.skip&&a11y.unl===0,'one main heading, headings in order, every field labelled');
    ok(errs.length===0,'no page errors '+errs.slice(0,3).join(' | '));
    // ---- packages, registering a business, paying ----
    await o.goto(U+'#firm-billing.packages'); await o.waitForSelector('#fb-pk'); ok(await o.locator('.vb-pk').count()===3&&await o.inputValue('.vb-pk [name=name]')==='Bookkeeper','the three starting packages are there to edit');
    await o.evaluate(()=>api('POST','firm/packages',{packages:[]})); await o.reload(); await o.waitForSelector('#fb-pk'); await o.waitForTimeout(500);
    ok(/PayFast is not set up yet/.test(await o.textContent('#main'))&&/No package is on offer yet/.test(await o.textContent('#main')),'the firm is told what is still missing');
    await o.fill('.vb-pk [name=name]','Bookkeeping'); await o.fill('.vb-pk [name=price]','1500'); await o.fill('.vb-pk [name=blurb]','Your books kept every month'); await o.fill('.vb-pk [name=includes]','Bank reconciliation\nMonthly reports');
    await o.click('[data-act="fb-pk-add"]'); const r2=o.locator('.vb-pk').nth(1); await r2.locator('[name=name]').fill('Full finance function'); await r2.locator('[name=price]').fill('4500'); await r2.locator('[name=includes]').fill('Bookkeeping\nPayroll\nTax');
    await o.click('#fb-pk button[type=submit]'); await o.waitForFunction(()=>document.querySelectorAll('.vb-pk').length===2&&document.querySelector('.vb-pk').dataset.id);
    await o.goto(U+'#firm-billing.payfast'); await o.waitForSelector('#fb-pf'); await o.fill('#fb-pf [name=merchant_id]','10000100'); await o.fill('#fb-pf [name=merchant_key]','46f0cd694581a'); await o.fill('#fb-pf [name=passphrase]','jt7NOE43FZPn'); await o.check('#fb-pf [name=sandbox]'); await o.click('#fb-pf button[type=submit]');
    await o.waitForFunction(()=>/Test mode/.test((document.querySelector('#fb-pf .pill')||{}).textContent||'')); ok(await o.inputValue('#fb-pf [name=passphrase]')==='','PayFast is saved in test mode and the passphrase is not shown again');
    await p.goto(U+'packages/'); await p.waitForFunction(()=>/Full finance function/.test((document.querySelector('#pg-pks')||{}).textContent||'')); const pt=await p.textContent('body'); ok(/Bookkeeping/.test(pt)&&/R1 500/.test(pt)&&/no trial/i.test(pt),'the Packages page shows the firm\'s packages and says there is no trial');
    // a newcomer registers
    const nc=await b.newContext({viewport:{width:1300,height:900}}); const n=await nc.newPage(); n.on('pageerror',e=>errs.push(e.message));
    await n.goto(U+'#signup'); await n.waitForSelector('.auth-card input[name=password]'); ok(/Register your business/.test(await n.textContent('.auth-card h1'))&&!(await n.locator('input[name=kind]').count())&&/no trial/i.test(await n.textContent('.auth-card')),'anyone can register their business; no practice option, no trial');
    await n.fill('input[name=name]','Nomsa Newco'); await n.fill('input[name=email]','nomsa@newco.test'); await n.fill('input[name=password]',pw); await n.check('input[name=terms]'); await n.click('.auth-card button[type=submit]'); await n.waitForSelector('.um-btn',{timeout:15000});
    const vm=mails().filter(x=>x.to==='nomsa@newco.test'&&x.url&&/#verify\//.test(x.url)).pop(); await n.goto(vm.url.replace(/^https?:\/\/[^/]+/,'http://localhost:8772')); await n.waitForTimeout(1500);
    await n.goto(U+'#companies'); await n.waitForSelector('#ob-f',{timeout:15000}); ok(/set up your business/i.test(await n.textContent('.ob-h h1'))&&await n.locator('.ob-p').count()===2,'after confirming her email she lands on the set-up page with the packages');
    // the certificate: a PDF made here with the words a CIPC certificate carries
    const pdfB64=await n.evaluate(async()=>{ if(!window.jspdf){ await new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='/assets/jspdf.umd.min.js'; s.onload=res; s.onerror=rej; document.head.appendChild(s); }); }
      const doc=new window.jspdf.jsPDF(); const L=['Companies and Intellectual Property Commission','Certificate issued by the Commissioner of Companies','Registration Number: 2020 / 123456 / 07','Enterprise Name: NEWCO TRADING','Enterprise Type: Private Company','Enterprise Status: In Business','Registration Date: 02/03/2020','Financial Year End: June','Tax Number: 9123456789','Registered Address','12 LONG STREET','SANDTON','GAUTENG','2196','Postal Address','PO BOX 1','Active Directors / Officers','Surname and First Names   Type   ID Number','NEWCO, NOMSA   Director   8001010000000','DLAMINI, SIPHO   Director   7902020000000']; L.forEach((t,i)=>doc.text(t,20,20+i*9)); return doc.output('datauristring').split(',')[1]; });
    await n.setInputFiles('#ob-file',{name:'COR14.3.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdfB64,'base64')});
    await n.waitForFunction(()=>/filled in|could not read/.test(document.getElementById('ob-certst').textContent),null,{timeout:60000});
    const got=await n.evaluate(()=>{ const f=document.getElementById('ob-f'); return {name:f.elements.name.value,reg:f.elements.regNo.value,date:f.elements.regDate.value,type:f.elements.type.value,ye:f.elements.yearEnd.value,addr:f.elements.address.value,tax:f.elements.taxNo.value,dir:f.elements.directors.value,st:document.getElementById('ob-certst').textContent}; });
    ok(got.name==='NEWCO TRADING'&&got.reg==='2020/123456/07'&&got.date==='2020-03-02'&&/Private/.test(got.type)&&got.ye==='6'&&/12 LONG STREET, SANDTON/.test(got.addr)&&got.tax==='9123456789'&&/NEWCO, NOMSA; DLAMINI, SIPHO/.test(got.dir),'the certificate fills in name, number, date, type, year end, address, tax number and directors '+JSON.stringify(got).slice(0,260));
    ok(fs.readdirSync('/tmp/claude-0/afs-closed-files/certs').length===1,'and the certificate is kept on file, outside the website folder');
    await n.click('button[data-go="pay"]'); await n.waitForSelector('#ob-f .ferr:not([hidden])'); ok(/phone/i.test(await n.textContent('#ob-f .ferr')),'a missing phone number is asked for in words');
    await n.fill('#ob-f [name=phone]','082 111 2222'); let posted=null; await n.route('**/eng/process',r=>{ posted=r.request().postData(); r.fulfill({status:200,contentType:'text/html',body:'<h1>PayFast test page</h1>'}); });
    await n.click('button[data-go="pay"]'); await n.waitForFunction(()=>/PayFast test page/.test(document.body.textContent),null,{timeout:15000});
    const pq=new URLSearchParams(posted); ok(pq.get('amount')==='1500.00'&&pq.get('subscription_type')==='1'&&pq.get('recurring_amount')==='1500.00'&&/Bookkeeping for NEWCO TRADING/.test(pq.get('item_name')),'Pay sends her to PayFast for R1 500 a month');
    const enc=v=>encodeURIComponent(v).replace(/%20/g,'+').replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase()); const F={m_payment_id:pq.get('m_payment_id'),pf_payment_id:'770001',payment_status:'COMPLETE',item_name:'x',amount_gross:'1500.00',amount_fee:'-52.50',amount_net:'1447.50',merchant_id:'10000100',token:'tokUI'};
    const str=Object.entries(F).map(([k,v])=>k+'='+enc(v)).join('&'); await fetch(U+'api/pay/itn',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:str+'&signature='+crypto.createHash('md5').update(str+'&passphrase='+enc('jt7NOE43FZPn')).digest('hex')});
    await n.goto(U+'#billing.paid'); await n.waitForSelector('[data-act="ob-open"]',{timeout:15000}); ok(/Payment received/.test(await n.textContent('.ob-done')),'back from PayFast she is told the payment is in');
    await n.click('[data-act="ob-open"]'); await n.waitForFunction(()=>location.hash==='#wizard'); await n.waitForTimeout(600); const wz=await n.evaluate(()=>[...document.querySelectorAll('#main input')].map(i=>i.value).join('|'));
    ok(/NEWCO TRADING/.test(wz)&&/2020\/123456\/07/.test(wz),'and the new-company page opens with her business name and registration number filled in');
    await o.goto(U+'#firm-billing.registrations'); await o.waitForSelector('.adm-tabs'); const rg=await o.textContent('#main'); ok(/NEWCO TRADING/.test(rg)&&/Paid, company not opened yet/.test(rg)&&/Nomsa Newco/.test(rg),'the firm sees the paid registration');
    ok(errs.length===0,'no page errors in the billing flow '+errs.slice(0,3).join(' | '));
  } finally { await b.close(); srv.kill(); mock.close(); }
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})();
