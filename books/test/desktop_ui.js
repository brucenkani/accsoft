// The desktop licence in a browser, on the live set-up: the firm sets prices, the home page and the Desktop app page show
// them, a solo owner buys through PayFast, sees the licence and computers, and the firm handles a review that was sent in.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const {execFileSync,spawn}=require('child_process'); const fs=require('fs'); const http=require('http'); const crypto=require('crypto');
const CFG='/home/claude/server/test/config_closed.php', DB='/tmp/claude-0/afs-closed.sqlite', ML='/tmp/claude-0/afs-closed-mail.log', U='http://localhost:8772/', B=U+'api/';
const sample=JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json','utf8'));
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{
  for(const f of [DB,DB+'-wal',DB+'-shm',ML]) try{ fs.unlinkSync(f); }catch(e){}
  const env=Object.assign({},process.env,{AFS_CONFIG:CFG}); const pw='correct horse battery';
  const sql=q=>execFileSync('php',['-r',`$d=new PDO('sqlite:${DB}');$d->exec(${JSON.stringify(q)});`]);
  execFileSync('php',['/home/claude/server/api/index.php','install'],{env});
  execFileSync('php',['-r',`$d=new PDO('sqlite:${DB}');$h=password_hash('${pw}',PASSWORD_DEFAULT);$t=time();
    $d->exec("INSERT INTO users (id,email,name,pass_hash,kind,is_admin,email_verified_at,created_at) VALUES ('ad000000000000000000000000000001','owner@firm.test','Firm Owner','$h','accountant',1,$t,$t)");
    $d->exec("INSERT INTO firms (id,name,owner_id,created_at) VALUES ('f0000000000000000000000000000001','Virtual Business Managers','ad000000000000000000000000000001',$t)");
    $d->exec("INSERT INTO firm_members (firm_id,user_id,role,created_at) VALUES ('f0000000000000000000000000000001','ad000000000000000000000000000001','owner',$t)");`]);
  let posted=null;
  const mock=http.createServer((q,res)=>{ let b=''; q.on('data',c=>b+=c); q.on('end',()=>{ if(q.url.startsWith('/eng/query/validate')){ res.end('VALID'); return; } if(q.url.startsWith('/eng/process')){ posted=Object.fromEntries(new URLSearchParams(b)); res.setHeader('Content-Type','text/html'); res.end('<h1>PayFast (test)</h1>'); return; } res.setHeader('Content-Type','application/json'); res.end('{"code":200,"status":"success","data":{"response":true}}'); }); });
  await new Promise(r=>mock.listen(8792,r)); try{ fs.rmSync('/tmp/claude-0/afs-closed-files',{recursive:true,force:true}); }catch(e){}
  const srv=spawn('php',['-S','localhost:8772','/home/claude/server/test/router.php'],{cwd:'/home/claude/site/public_html',env,stdio:'ignore'});
  const MID='10000100', MKEY='46f0cd694581a', PASS='jt7NOE43FZPn'; const enc=v=>encodeURIComponent(v).replace(/%20/g,'+').replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
  let pfn=7000; const paid=async(co,amount,token)=>{ const f={m_payment_id:co,pf_payment_id:String(++pfn),payment_status:'COMPLETE',item_name:'x',amount_gross:amount.toFixed(2),amount_fee:(-amount*0.035).toFixed(2),amount_net:(amount*0.965).toFixed(2),merchant_id:MID,token};
    const str=Object.entries(f).map(([k,v])=>k+'='+enc(String(v))).join('&'); const sig=crypto.createHash('md5').update(str+'&passphrase='+enc(PASS)).digest('hex'); return (await fetch(B+'pay/itn',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:str+'&signature='+sig})).status; };
  const b=await chromium.launch(); const errs=[];
  const signIn=async(ctx,email)=>{ const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto(U+'#signin'); await p.fill('input[name=email]',email); await p.fill('input[name=password]',pw); await p.click('button[type=submit]'); await p.waitForSelector('.um-btn',{timeout:15000}); return p; };
  try{
    for(let i=0;i<40;i++){ try{ const r=await fetch(B+'health'); if(r.ok) break; }catch(e){} await new Promise(r=>setTimeout(r,150)); }
    // the firm
    const oc=await b.newContext({viewport:{width:1300,height:900}}); const o=await signIn(oc,'owner@firm.test');
    await o.evaluate(a=>api('POST','firm/payfast',a),{merchant_id:MID,merchant_key:MKEY,passphrase:PASS,sandbox:true});
    await o.goto(U+'#firm-billing.desktop'); await o.waitForSelector('#vdf-o');
    ok(await o.locator('.adm-tabs a.on').count()===1&&/Desktop app/.test(await o.textContent('.adm-tabs a.on')),'Clients and billing has a Desktop app tab');
    ok(/On sale/.test(await o.textContent('#vdf-o'))&&await o.inputValue('#vdf-o [name=price]')==='4000','it starts on sale at the starting price');
    await o.check('#vdf-o [name=on]'); await o.fill('#vdf-o [name=price]','1800'); await o.fill('#vdf-o [name=supportPrice]','900'); await o.fill('#vdf-o [name=reviews]','2'); await o.click('#vdf-o button[type=submit]');
    await o.waitForFunction(()=>{ const e=document.querySelector('#vdf-o .ferr'); return e&&!e.hidden; }); ok(/cannot cost less/.test(await o.textContent('#vdf-o .ferr')),'a support price below the licence price is explained');
    await o.fill('#vdf-o [name=supportPrice]','4800'); await o.click('#vdf-o button[type=submit]'); await o.waitForFunction(()=>/On sale/.test((document.querySelector('#vdf-o')||{}).textContent||''));
    ok(true,'the owner puts the desktop app on sale');
    // the public pages
    const vc=await b.newContext({viewport:{width:1300,height:900}}); const v=await vc.newPage(); v.on('pageerror',e=>errs.push(e.message));
    await v.goto(U+'packages/'); await v.waitForFunction(()=>/R1 800/.test((document.querySelector('#pg-desk')||{}).textContent||''),null,{timeout:15000});
    const st=await v.textContent('#pg-desk'); ok(/R1 800/.test(st)&&/R4 800/.test(st)&&/2 reviews a year/.test(st),'the Packages page offers the desktop app with both prices');
    await v.goto(U); await v.waitForSelector('#vbm-win:not([hidden])'); ok(true,'the home page says the app is available for Windows'); await v.goto(U+'#desktop'); await v.waitForSelector('.vd-offer');
    ok(await v.locator('.vd-offer').count()===2&&/R1,800/.test(await v.textContent('.vd-offers'))&&/up to 3 Windows computers/.test(await v.textContent('.vd-offers')),'the Desktop app page explains both licences');
    if(process.env.SHOT) await v.screenshot({path:'/tmp/claude-0/shot_desk_out.png',fullPage:true});
    ok(/Nothing is sent anywhere until you press/.test(await v.textContent('.vd')),'and how working with the accountant works');
    await v.click('.vd-offer >> text=Create your account to buy'); await v.waitForSelector('form input[name=password]'); ok(/#signup/.test(v.url()),'buying starts with creating an account');
    await v.fill('input[name=name]','Dina Desk'); await v.fill('input[name=email]','dina@solo.test'); await v.fill('input[name=password]',pw); for(const c of await v.locator('form input[type=checkbox]').all()) await c.check(); await v.click('form button[type=submit]');
    await v.waitForFunction(()=>!/#signup/.test(location.hash),{timeout:15000}); sql("UPDATE users SET email_verified_at=1 WHERE email='dina@solo.test'");
    await v.goto(U+'#desktop'); await v.reload(); await v.waitForSelector('.vd-offer [data-act="vd-buy"]',{timeout:15000});
    ok(await v.locator('[data-act="vd-buy"]').count()===2,'signed in, both licences can be bought');
    await v.route('**/eng/process',r=>{ posted=Object.fromEntries(new URLSearchParams(r.request().postData()||'')); r.fulfill({contentType:'text/html',body:'<h1>PayFast (test)</h1>'}); });
    await v.click('.vd-offer.sup [data-act="vd-buy"]'); await v.waitForFunction(()=>/PayFast \(test\)/.test(document.body.textContent),{timeout:15000});
    ok(posted&&posted.amount==='4800.00'&&posted.frequency==='6'&&posted.recurring_amount==='4800.00'&&/#desktop\.paid$/.test(posted.return_url),'Buy sends her to PayFast for a yearly payment of the right amount');
    ok(await paid(posted.m_payment_id,4800,'tokUI')===200,'PayFast confirms the payment');
    await v.goto(U+'#desktop.paid'); await v.waitForSelector('.vb-co .vb-dl',{timeout:15000});
    const mine=await v.textContent('.vd'); ok(/Thank you/.test(mine)&&/With accountant support/.test(mine)&&/0 of 2 used/.test(mine)&&/Renews on/.test(mine),'back on the site her licence shows as active with two reviews');
    ok(/installer is being prepared/.test(mine),'with no installer published yet, the page says so instead of a dead link');
    ok(await v.locator('.vd-offers').count()===0,'and the offers are no longer pushed at her');
    await v.evaluate(()=>api('POST','licence',{deviceId:'a'.repeat(32),deviceName:'Front desk'})); await v.click('[data-act="vd-refresh"]'); await v.waitForFunction(()=>/Front desk/.test(document.getElementById('main').textContent));
    if(process.env.SHOT) await v.screenshot({path:'/tmp/claude-0/shot_desk_in.png',fullPage:true});
    ok(/1 of 3/.test(await v.textContent('.vd')),'a computer that signs in is listed against the licence');
    await v.click('[data-act="vd-release"]'); await v.click('[data-act="vd-release-go"]'); await v.waitForFunction(()=>/No computer has signed in yet/.test(document.getElementById('main').textContent)); ok(true,'and can be released');
    // a phone
    const pc=await b.newContext({viewport:{width:390,height:800},storageState:await vc.storageState()}); const ph=await pc.newPage(); ph.on('pageerror',e=>errs.push(e.message));
    await ph.goto(U+'#desktop'); await ph.waitForSelector('.vb-co .vb-dl',{timeout:15000}); if(process.env.SHOT) await ph.screenshot({path:'/tmp/claude-0/shot_phone.png',fullPage:true}); ok(await ph.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'the page fits a phone without sideways scrolling');
    // a review comes in from her computer
    const sent=await v.evaluate(d=>api('POST','desk/reviews',{data:d,coKey:'k1',note:'Please check my VAT.'}),Object.assign({},sample,{company:Object.assign({},sample.company,{name:'Dina Trading'})}));
    ok(sent.review&&sent.review.status==='sent','her computer sends a copy');
    await o.goto(U+'#firm-billing.desktop'); await o.reload(); await o.waitForSelector('article.vd-rv',{timeout:15000});
    const card=await o.textContent('article.vd-rv'); ok(/Dina Trading/.test(card)&&/Please check my VAT/.test(card)&&/Waiting for the accountant/.test(card),'the firm sees the review with her note');
    ok(/1/.test(await o.textContent('.adm-tabs a.on .cnt')),'and the tab counts it');
    ok(/Dina Desk/.test(await o.textContent('table.vb-t'))&&/0 of 3|1 of 3/.test(await o.textContent('table.vb-t')),'her licence is in the list');
    await o.fill('article.vd-rv .vd-reply textarea','Thanks Dina, I will look at this today.'); await o.click('article.vd-rv .vd-reply button'); await o.waitForFunction(()=>/I will look at this today/.test((document.querySelector('article.vd-rv .vd-thread')||{}).textContent||''));
    if(process.env.SHOT) await o.screenshot({path:'/tmp/claude-0/shot_firm.png',fullPage:true});
    ok(await o.locator('article.vd-rv .vd-thread li').count()===2,'the accountant replies in the thread');
    await o.click('[data-act="vdf-open"]'); await o.waitForFunction(()=>location.hash==='#jnl'&&document.querySelector('.topbar, .side, nav'),{timeout:20000});
    ok(/Dina Trading \(desktop copy/.test(await o.evaluate(()=>S.company.name)),'Open the copy puts the accountant inside a working copy, on Journals');
    await o.evaluate(()=>{ const a=S.accounts[0].acc, b=S.accounts[1].acc; S.books.docs.jnl.push({id:'jnlui1',no:bkTakeNo('jnl'),date:todayISO(),ref:'Accrual',status:'posted',lines:[{acc:a,desc:'Accrual',dr:750,cr:0,tax:''},{acc:b,desc:'Accrual',dr:0,cr:750,tax:''}]}); dirty(); });
    await o.waitForFunction(()=>typeof CO!=='undefined'&&CO&&!CO.pending&&CO.version>1,{timeout:20000});
    await o.goto(U+'#firm-billing.desktop'); await o.waitForSelector('article.vd-rv',{timeout:15000}); ok(/Being reviewed/.test(await o.textContent('article.vd-rv')),'the review shows as being reviewed');
    await o.click('[data-act="vdf-return"]'); await o.waitForSelector('#vdf-rf'); ok(/Accrual/.test(await o.textContent('#vdf-rf'))&&/R750/.test(await o.textContent('#vdf-rf')),'Send back previews the journal that will go to her');
    await o.fill('#vdf-rf textarea','One accrual to post. VAT agrees to the return.'); await o.click('[data-act="vdf-return-go"]'); await o.waitForFunction(()=>/Nothing is waiting for review/.test(document.getElementById('main').textContent),{timeout:15000});
    ok(/Finished reviews \(1\)/.test(await o.textContent('#main')),'after sending back it moves to finished reviews');
    const back=await v.evaluate(()=>api('GET','desk/reviews')); ok(back.reviews[0].status==='returned'&&back.reviews[0].result.journals.length===1&&back.reviews[0].result.journals[0].lines[0].dr===750&&back.reviews[0].messages.length===3,'her computer receives the journal, the note and the thread');
    await v.goto(U+'#desktop'); await v.waitForSelector('.vb-co .vb-dl'); ok(/1 of 2 used/.test(await v.textContent('.vd')),'and her page shows one review used');
    ok(errs.length===0,'no script errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  } finally { await b.close(); srv.kill(); mock.close(); }
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
