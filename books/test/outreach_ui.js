// Outreach in a browser: the administrator writes to one business from the firm's mailbox; preview, words, test, send, history.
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
    const c=await b.newContext({viewport:{width:1360,height:900}}); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.goto(U+'#signin'); await p.fill('input[name=email]','owner@firm.test'); await p.fill('input[name=password]',pw); await p.click('form button[type=submit]'); await p.waitForFunction(()=>!/#signin/.test(location.hash),{timeout:15000});
    await p.goto(U+'#admin-outreach'); await p.waitForSelector('#ou-to',{timeout:15000});
    ok(await p.locator('h1',{hasText:'Outreach'}).count()===1,'the Outreach page opens from the administrator tabs');
    ok(await p.locator('[data-act="ou-aud"]').count()===0&&!/accountant or firm/i.test(await p.textContent('main')),'there is no choice of audience: businesses only');
    ok(await p.locator('a[href="#admin-outreach"]').count()>=1,'and it has a tab');
    await p.fill('#ou-to','owner@bakery.test'); await p.fill('#ou-first','Thandi'); await p.fill('#ou-co','Thandi Bakery'); await p.waitForTimeout(1500);
    const fr=p.frameLocator('#ou-if'); await fr.locator('text=Hi Thandi,').waitFor({timeout:8000});
    ok(/on the side of Thandi Bakery/.test(await fr.locator('body').innerText()),'the preview fills in the business');
    ok(/See our packages/.test(await fr.locator('body').innerText()),'and offers the packages');
    if(process.env.SHOT) await p.screenshot({path:process.env.SHOT});
    const n0=mails().length; await p.click('[data-act="ou-send"]:not([data-v="test"])'); await p.waitForSelector('[data-act="ou-go"]');
    await p.click('[data-act="ou-go"]');
    await p.waitForFunction(()=>document.querySelector('#ou-to')&&document.querySelector('#ou-to').value==='',{timeout:15000});
    const m=mails().slice(n0).find(x=>x.to==='owner@bakery.test'); ok(!!m&&m.kind==='outreach','the email goes out: '+(m&&m.subject));
    await p.waitForSelector('table.rep td >> text=owner@bakery.test',{timeout:8000}); ok(true,'and is listed in the history');
    await p.fill('#ou-to','owner@bakery.test'); await p.waitForTimeout(1200); ok(/emailed this address/.test(await p.textContent('#ou-chk')),'typing the same address again warns that it was already approached');
    // WhatsApp picture
    await p.click('[data-act="ou-ch"][data-k="wa"]'); await p.waitForSelector('#ou-wa'); await p.waitForSelector('#ou-wa-card canvas',{timeout:15000});
    ok(await p.evaluate(()=>{ const c=document.querySelector('#ou-wa-card canvas'); return c.width===1080&&c.height===1350; }),'the WhatsApp picture is drawn, 1080 by 1350');
    await p.fill('#ou-wa','082 123 4567'); await p.fill('#ou-first','Sipho'); await p.fill('#ou-co','Sipho Motors'); await p.waitForTimeout(900);
    ok(/Hi Sipho, this is Firm from Virtual Business Managers/.test(await p.textContent('#ou-wa-msg'))&&/Sipho Motors/.test(await p.textContent('#ou-wa-msg')),'the message preview fills in the names');
    ok(/\+27821234567: not messaged before/.test(await p.textContent('#ou-chk')),'the number is checked as it is typed');
    ok(/\/sample-reports\//.test(await p.textContent('#ou-wa-msg')),'the message links to the sample reports');
    ok(/BizManager-sample-reports\.pdf$/.test(await p.getAttribute('.ou-pack a[download]','href')),'the sample report pack can be downloaded to attach');
    const px=()=>p.evaluate(()=>{ const c=document.querySelector('#ou-wa-card canvas'); return [...c.getContext('2d').getImageData(300,900,60,60).data].reduce((a,b)=>a+b,0); }); const px0=await px();
    await p.click('[data-act="ou-wa-pic"][data-p="reports"]'); await p.waitForSelector('#ou-wa-card canvas',{timeout:15000}); await p.waitForTimeout(300);
    ok(await p.getAttribute('[data-act="ou-wa-pic"][data-p="reports"]','aria-pressed')==='true'&&(await px())!==px0&&await p.inputValue('#ou-wa')==='082 123 4567','the picture of the reports can be chosen instead, keeping what was typed');
    if(process.env.SHOT) await p.screenshot({path:process.env.SHOT.replace('.png','-wa2.png'),fullPage:true});
    await p.click('[data-act="ou-wa-pic"][data-p="intro"]'); await p.waitForSelector('#ou-wa-card canvas',{timeout:15000}); await p.waitForTimeout(600);
    if(process.env.SHOT) await p.screenshot({path:process.env.SHOT.replace('.png','-wa.png'),fullPage:true});
    const size=await p.evaluate(async()=>{ const b=await outrWaBlob(); return [b.type,b.size]; }); ok(size[0]==='image/png'&&size[1]>100000,'the picture exports as a PNG: '+size[1]+' bytes');
    await c.route(/wa\.me|whatsapp\.com/,r=>r.fulfill({status:200,contentType:'text/html',body:'<title>WhatsApp</title>ok'}));
    await p.click('[data-act="ou-wa-send"]'); await p.waitForSelector('[data-act="ou-wa-go"]'); const [pop]=await Promise.all([c.waitForEvent('page'),p.click('[data-act="ou-wa-go"]')]);
    await p.waitForFunction(()=>document.querySelector('#ou-wa')&&document.querySelector('#ou-wa').value==='',{timeout:15000}); await pop.waitForTimeout(800);
    ok(/wa\.me\/27821234567|whatsapp\.com\/send/.test(pop.url()),'WhatsApp opens on that number: '+pop.url().slice(0,60)); await pop.close();
    await p.waitForSelector('[data-act="ou-wa-stop"][data-to="27821234567"]'); ok(true,'and the number is in the history with a way to record that they asked to stop');
    ok(!errs.length,'no script errors '+errs.join(' | '));
  } finally { await b.close(); srv.kill(); mock.close(); }
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})();
