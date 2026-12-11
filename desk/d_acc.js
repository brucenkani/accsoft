// The desktop app with a yearly licence and accountant support (Electron on Linux), against the live set-up on :8772:
// sign in, licence for one business, Send to my accountant, messages, and applying the journals that come back.
const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const {execFileSync,spawn}=require('child_process'); const fs=require('fs'), path=require('path'), http=require('http'), crypto=require('crypto'), os=require('os');
const CFG='/home/claude/server/test/config_closed.php', DB='/tmp/claude-0/afs-closed.sqlite', ML='/tmp/claude-0/afs-closed-mail.log', B='http://localhost:8772/api/';
const SETDIR=path.join(os.homedir(),'.config/BizManager'), SET=SETDIR+'/settings.json';
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
function client(){ let cookie=''; return {req:async(method,p,body)=>{ const h={'Content-Type':'application/json','X-AFS':'1'}; if(cookie) h.Cookie=cookie; const r=await fetch(B+p,{method,headers:h,body:body?JSON.stringify(body):undefined}); const sc=r.headers.get('set-cookie'); if(sc){ const m=/afs_sess=([^;]*)/.exec(sc); if(m) cookie=m[1]?'afs_sess='+m[1]:''; } let j=null; try{ j=await r.json(); }catch(e){} return {s:r.status,j}; }}; }
(async()=>{
  for(const f of [DB,DB+'-wal',DB+'-shm',ML]) try{ fs.unlinkSync(f); }catch(e){}
  const env0=Object.assign({},process.env,{AFS_CONFIG:CFG}); const pass='correct horse battery';
  const sql=q=>execFileSync('php',['-r',`$d=new PDO('sqlite:${DB}');$d->exec(${JSON.stringify(q)});`]);
  execFileSync('php',['/home/claude/server/api/index.php','install'],{env:env0});
  execFileSync('php',['-r',`$d=new PDO('sqlite:${DB}');$h=password_hash('${pass}',PASSWORD_DEFAULT);$t=time();
    $d->exec("INSERT INTO users (id,email,name,pass_hash,kind,is_admin,email_verified_at,created_at) VALUES ('ad000000000000000000000000000001','owner@firm.test','Firm Owner','$h','accountant',1,$t,$t)");
    $d->exec("INSERT INTO firms (id,name,owner_id,created_at) VALUES ('f0000000000000000000000000000001','Virtual Business Managers','ad000000000000000000000000000001',$t)");
    $d->exec("INSERT INTO firm_members (firm_id,user_id,role,created_at) VALUES ('f0000000000000000000000000000001','ad000000000000000000000000000001','owner',$t)");`]);
  const mock=http.createServer((q,res)=>{ let b=''; q.on('data',c=>b+=c); q.on('end',()=>{ if(q.url.startsWith('/eng/query/validate')){ res.end('VALID'); return; } res.setHeader('Content-Type','application/json'); res.end('{"code":200,"status":"success","data":{"response":true}}'); }); });
  await new Promise(r=>mock.listen(8792,r)); try{ fs.rmSync('/tmp/claude-0/afs-closed-files',{recursive:true,force:true}); }catch(e){}
  const srv=spawn('php',['-S','localhost:8772','/home/claude/server/test/router.php'],{cwd:'/home/claude/site/public_html',env:env0,stdio:'ignore'});
  const MID='10000100', MKEY='46f0cd694581a', PASS='jt7NOE43FZPn'; const enc=v=>encodeURIComponent(v).replace(/%20/g,'+').replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
  let pfn=9000; const paid=async(co,amount,token)=>{ const f={m_payment_id:co,pf_payment_id:String(++pfn),payment_status:'COMPLETE',item_name:'x',amount_gross:amount.toFixed(2),amount_fee:'-1.00',amount_net:(amount-1).toFixed(2),merchant_id:MID,token};
    const str=Object.entries(f).map(([k,v])=>k+'='+enc(String(v))).join('&'); const sig=crypto.createHash('md5').update(str+'&passphrase='+enc(PASS)).digest('hex'); return (await fetch(B+'pay/itn',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:str+'&signature='+sig})).status; };
  let app=null;
  try{
    for(let i=0;i<40;i++){ try{ const r=await fetch(B+'health'); if(r.ok) break; }catch(e){} await new Promise(r=>setTimeout(r,150)); }
    const O=client(), D=client(); let r;
    await O.req('POST','auth/login',{email:'owner@firm.test',password:pass}); await O.req('POST','firm/payfast',{merchant_id:MID,merchant_key:MKEY,passphrase:PASS,sandbox:true});
    await O.req('POST','firm/desktop',{on:true,price:1800,supportPrice:4800,reviews:2});
    await D.req('POST','auth/register',{name:'Dina Desk',email:'dina@solo.test',password:pass,terms:true}); sql("UPDATE users SET email_verified_at=1 WHERE email='dina@solo.test'");
    const key=(await O.req('GET','desk/pubkey')).j.key;
    // a clean app: no licence, no sign-in, pointed at the test website
    fs.mkdirSync(SETDIR,{recursive:true}); let s={}; try{ s=JSON.parse(fs.readFileSync(SET,'utf8')); }catch(e){} for(const k of ['licence','cloudToken','cloudUser','licError','licChecked','licVerify','licDesk']) delete s[k]; s.cloudServer='http://localhost:8772'; fs.writeFileSync(SET,JSON.stringify(s,null,2));
    const env=Object.assign({},process.env,{AFS_TEST_LICENCE_PK:key,AFS_TEST_NOAUTH:'1',AFS_UPDATE_SERVER:'http://localhost:8792',AFS_UPDATE_DRYRUN:'1'});
    app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app'],env}); const w=await app.firstWindow(); const errs=[]; w.on('pageerror',e=>errs.push(e.message));
    await w.waitForTimeout(3000);
    await w.evaluate(()=>{ location.hash='licence'; }); await w.waitForSelector('#lic-in',{timeout:15000});
    const lp=await w.textContent('#main'); ok(!/free trial|7 days free|Choose a plan/i.test(lp),'the Licence page offers no trial and no plans');
    ok(/desktop licence/i.test(lp),'it talks about the desktop licence');
    await w.fill('#lic-in input[name=email]','dina@solo.test'); await w.fill('#lic-in input[name=password]',pass); await w.click('#lic-in button[type=submit]'); await w.waitForFunction(()=>typeof LICD!=='undefined'&&LICD&&LICD.signedIn,{timeout:20000}); await w.waitForTimeout(1500);
    ok(await w.evaluate(()=>LICD&&!LICD.ok),'signed in without a licence, the computer is not licensed');
    ok(/no desktop licence on this account/i.test(await w.evaluate(()=>LICD.reason||'')),'and it says to buy one on the website');
    r=await D.req('POST','desk/licence/pay',{}); await paid(r.j.id,1800,'tokA');
    await w.evaluate(()=>ACTS['lic-check']({})); await w.waitForFunction(()=>LICD&&LICD.ok,{timeout:20000});
    ok(await w.evaluate(()=>LICD.plan==='desktop'&&LICD.limits.companies===1&&!LICD.support&&LICD.daysLeft>=364),'after buying, Check now licenses it for one business for a year');
    // her own company file
    await w.evaluate(async()=>{ const p=await window.desktop.newCompanyPath('Dina Trading'); const d=JSON.parse(JSON.stringify(sampleBooksState())); d.isSample=false; d.company.name='Dina Trading'; S=bkNormalize(d); CO_PATH=p; window._sv=await window.desktop.saveCompany(p,companyText()); _M=null; _MA=null; bkInvalidate(); renderShell(); location.hash='accountant'; });
    await w.waitForFunction(()=>/Work with a chartered accountant|Send a copy for review/.test(document.getElementById('main').textContent),{timeout:20000});
    ok(await w.locator('.topbar a[href="#accountant"]').count()>=1,'Send to my accountant is in the Accounting menu');
    ok(/Add accountant support/.test(await w.textContent('#main'))&&await w.locator('#vda-f').count()===0,'with the plain licence, the page explains accountant support instead of a send button');
    r=await D.req('POST','desk/licence/pay',{support:true}); await paid(r.j.id,r.j.firstPayment,'tokB');
    await w.click('[data-act="lic-check-acc"]'); await w.waitForSelector('#vda-f',{timeout:20000});
    ok(/2 of 2 reviews left/.test(await w.textContent('#main')),'with support added, two reviews are available');
    ok(await w.evaluate(()=>LICD.support===true),'and the licence on the computer says so');
    const jn0=await w.evaluate(()=>S.books.docs.jnl.length);
    await w.fill('#vda-f textarea','Please post my year-end accruals.'); await w.click('#vda-f button[type=submit]'); await w.waitForFunction(()=>/Waiting for the accountant/.test(document.getElementById('main').textContent),{timeout:30000});
    ok(/Please post my year-end accruals/.test(await w.textContent('.vd-thread'))&&/1 of 2 reviews left/.test(await w.textContent('#main')),'Send to my accountant sends the copy with her note');
    ok(await w.locator('#vda-f').count()===0&&/working on the copy you sent/.test(await w.textContent('#main')),'while it is out, a second copy cannot be sent');
    // the firm works on the copy
    r=await O.req('GET','firm/desk-reviews'); const rv=r.j.reviews[0]; ok(rv&&rv.company==='Dina Trading'&&rv.size>10000,'the firm has the copy ('+Math.round((rv||{}).size/1024)+' KB)');
    r=await O.req('POST','firm/desk-reviews/'+rv.id+'/open',{}); const wc=r.j.companyId; r=await O.req('GET','companies/'+wc); const data=r.j.data;
    ok(r.s===200&&data.books.docs.jnl.length===jn0,'opened as a working copy with the same journals');
    data.accounts.push({acc:'ZZ-9001',desc:'Accrued audit fees',cls:data.accounts[0].cls||''}); const a1=data.accounts[0].acc;
    data.books.docs.jnl.push({id:'jnl_acc_1',no:'JNL9001',date:data.books.startDate,ref:'Year-end accrual',status:'posted',lines:[{acc:a1,desc:'Audit fee accrual',dr:5000,cr:0,tax:''},{acc:'ZZ-9001',desc:'Audit fee accrual',dr:0,cr:5000,tax:''}]});
    r=await O.req('PUT','companies/'+wc,{data,baseVersion:r.j.version}); ok(r.s===200,'the accountant posts an accrual on a new account');
    await O.req('POST','firm/desk-reviews/'+rv.id+'/return',{note:'One accrual posted. Everything else agrees.'});
    // back on her computer
    await w.click('nav a[href="#accountant"], a[href="#accountant"]').catch(()=>{}); await w.evaluate(()=>ACTS['vda-refresh']()); await w.waitForSelector('[data-act="vda-apply"]',{timeout:20000});
    const back=await w.textContent('#main'); ok(/Back from the accountant/.test(back)&&/One accrual posted/.test(back)&&/Year-end accrual/.test(back)&&/Accrued audit fees/.test(back)&&/5[ ,]?000/.test(back),'the review comes back with the note and the journal laid out to read');
    await w.screenshot({path:'/tmp/claude-0/shot_acc.png',fullPage:true});
    await w.click('[data-act="vda-apply"]'); await w.waitForFunction(()=>/Adjustments applied/.test(document.getElementById('main').textContent),{timeout:20000});
    const st=await w.evaluate(()=>{ const j=S.books.docs.jnl.filter(d=>d.byAccountant); return {n:S.books.docs.jnl.length,j:j.length,ref:j[0]&&j[0].ref,no:j[0]&&j[0].no,acc:S.accounts.some(a=>a.acc==='ZZ-9001'),bal:(()=>{ try{ const L=bkLedgerCached(S); return L.lines.filter(l=>l.acc==='ZZ-9001').reduce((s,l)=>s+l.amt,0); }catch(e){ return 'err '+e.message; } })()}; });
    ok(st.n===jn0+1&&st.j===1&&st.ref==='Year-end accrual'&&st.acc&&/^\D+\d+$/.test(st.no||''),'Apply posts the journal with the next journal number and adds the account');
    ok(st.bal===-5000,'the new account carries the credit in the ledger ('+st.bal+')');
    await w.waitForTimeout(1200); const file=JSON.parse(fs.readFileSync(await w.evaluate(()=>CO_PATH),'utf8')); ok(file.books.docs.jnl.some(d=>d.byAccountant)&&file.accounts.some(a=>a.acc==='ZZ-9001'),'and it is saved in her company file');
    r=await O.req('GET','firm/desk-reviews'); ok(r.j.reviews[0].status==='applied','the firm sees that she applied it');
    ok(await w.locator('[data-act="vda-apply"]').count()===0,'it cannot be applied twice');
    await w.fill('.vd-reply textarea','Thank you, applied.'); await w.click('.vd-reply button'); await w.waitForFunction(()=>/Thank you, applied/.test((document.querySelector('.vd-thread')||{}).textContent||''),{timeout:20000});
    r=await O.req('GET','firm/desk-reviews'); ok(r.j.reviews[0].messages.some(m=>m.from==='user'&&/Thank you, applied/.test(m.body)),'her reply reaches the firm');
    if(await w.locator('#vda-f').count()!==1) console.log((await w.textContent('#main')).slice(0,500)); ok(await w.locator('#vda-f').count()===1,'and she can send the next copy');
    ok(errs.length===0,'no script errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  } catch(e){ console.log('  FAIL (stopped) '+e.message.split('\n')[0]); fails++; try{ const w=app&&app.windows()[0]; if(w){ await w.screenshot({path:'/tmp/claude-0/shot_acc_fail.png'}); console.log((await w.textContent('#main')).slice(0,600)); } }catch(x){} }
  finally { try{ if(app) await app.close(); }catch(e){} srv.kill(); mock.close(); }
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})();
