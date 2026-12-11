// Browser test: import PDF bank statements on the web app (site on :8770). The statements are made up by harness/mkstm.py (Zambian bank layouts).
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const D='/tmp/claude-0/stm/'; const exp=JSON.parse(fs.readFileSync(D+'expected.json','utf8'));
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const shot=(p,n)=>p.screenshot({path:'/tmp/claude-0/bill/'+n+'.png',fullPage:true});
(async()=>{ const b=await chromium.launch(); const c=await b.newContext({viewport:{width:1400,height:900}}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const U=process.env.U||'http://localhost:8770/';
  await p.goto(U+'#signup'); await p.waitForTimeout(1200);
  await p.fill('input[name=name]','Statement Tester'); await p.fill('input[name=email]','st'+Date.now()+'@x.test'); await p.fill('input[name=password]','correct horse battery'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  require('child_process').execFileSync('php',['-r',"$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec('UPDATE users SET email_verified_at=1');"]); await p.reload(); await p.waitForTimeout(2000);   // accounts confirm their email before working
  await p.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await p.waitForTimeout(2500);
  await p.evaluate(a=>{ BKS().banks[0].number=a; BKS().banks[0].bank='Zanaco'; dirty(); },exp.zanaco_2026_03.account);   // the first bank account is the Zanaco account on the statements
  const pick=async files=>{ await p.evaluate(()=>location.hash='stmtimport'); await p.waitForTimeout(600); const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#st-drop')]); await fc.setFiles(files.map(f=>D+f)); };
  const waitRead=async()=>{ for(let i=0;i<60;i++){ await p.waitForTimeout(500); if(!(await p.evaluate(()=>STMT.files.some(f=>f.status==='reading')))) return; } };
  const card=name=>p.locator('.st-card',{hasText:name});
  // three months of Zanaco, the same month twice, and a statement from another bank
  await pick(['zanaco_2026_02.pdf','zanaco_2026_03.pdf','zanaco_2026_04.pdf','zanaco_2026_03.pdf','stanbic_2026_03.pdf']); await waitRead();
  for(const f of ['zanaco_2026_02','zanaco_2026_04','stanbic_2026_03']) ok((await card(f+'.pdf').first().locator('.st-banner').textContent()).includes('Reconciled. All '+exp[f].n+' transactions'),f+': reconciled, all '+exp[f].n+' transactions read');
  // "Which account is which": the Zanaco statements are matched by their account number; each account is confirmed before importing
  ok(await p.evaluate(a=>(STMT.map['n:'+a]||{}).choice==='B1',exp.zanaco_2026_03.account),'Zanaco statements matched to the Zanaco bank account by account number');
  ok(await p.locator('[data-act=st-import]').isDisabled(),'import waits until every account is confirmed');
  await p.selectOption(`select[data-stmap="n:${exp.stanbic_2026_03.account}"]`,'B2'); await p.waitForTimeout(300);
  for(let i=0;i<3&&await p.locator('[data-act=st-map-ok]').count();i++){ await p.locator('[data-act=st-map-ok]').first().click(); await p.waitForTimeout(300); }
  ok(await p.evaluate(()=>STMT.files.filter(f=>/zanaco/.test(f.name)).every(f=>f.bank==='B1')&&STMT.files.find(f=>/stanbic/.test(f.name)).bank==='B2'),'confirmed: Zanaco into the first bank account, Stanbic into the second');
  const plan=await p.textContent('#st-plan');
  ok(/Follows on from the previous statement/.test(plan),'continuity between the monthly statements is confirmed');
  ok(new RegExp(exp.zanaco_2026_03.n+' transactions appear in more than one statement').test(plan),'the month uploaded twice is imported once');
  ok(/February 2026/.test(plan)&&/March 2026/.test(plan)&&/April 2026/.test(plan)&&/Year ended 31 Dec 2026/.test(plan),'transactions placed in their months and financial year');
  const nImp=exp.zanaco_2026_02.n+exp.zanaco_2026_03.n+exp.zanaco_2026_04.n+exp.stanbic_2026_03.n;
  ok((await p.textContent('[data-act=st-import]')).includes('Import '+nImp+' transactions'),'import button counts '+nImp+' transactions');
  await shot(p,'s1-plan');
  const before=await p.evaluate(()=>(BKS().feed.B1||[]).length);
  await p.click('[data-act=st-import]'); await p.waitForTimeout(250); await p.check('#imf-ack'); await p.click('#imf-go'); await p.waitForTimeout(1200);
  ok(await p.evaluate(()=>location.hash)==='#feed','after import: statement lines page');
  const after=await p.evaluate(()=>({b1:(BKS().feed.B1||[]).length,b2:(BKS().feed.B2||[]).length,net:Math.round((BKS().feed.B1||[]).filter(l=>/zanaco_2026/.test(l.src||'')).reduce((a,l)=>a+l.amount,0)*100)/100}));
  ok(after.b1-before===exp.zanaco_2026_02.n+exp.zanaco_2026_03.n+exp.zanaco_2026_04.n&&after.b2===exp.stanbic_2026_03.n,'lines added to the right bank accounts');
  ok(Math.abs(after.net-(exp.zanaco_2026_02.net+exp.zanaco_2026_03.net+exp.zanaco_2026_04.net))<0.01,'imported amounts add up to the statements');
  // importing the same statement again adds nothing
  await pick(['zanaco_2026_03.pdf']); await waitRead(); ok((await p.textContent('#st-plan')).includes('Import 0 transactions')&&await p.locator('[data-act=st-import]').isDisabled(),'a statement imported before adds nothing');
  await p.click('[data-act=st-rm]');
  // a statement with a line that does not agree
  await pick(['zanaco_corrupt.pdf']); await waitRead();
  ok((await card('zanaco_corrupt').locator('.st-banner').textContent()).includes('Not reconciled'),'corrupted statement: not reconciled');
  ok(await p.locator('.st-ed[data-k=amount]').count()===1,'exactly one line to correct');
  ok(await p.locator('[data-act=st-import]').isDisabled(),'cannot import an unreconciled statement');
  await shot(p,'s2-bad');
  const amt=await p.locator('.st-ed[data-k=amount]').inputValue(); await p.fill('.st-ed[data-k=amount]',String(Math.round((+amt-90)*100)/100)); await p.click('[data-act=st-recheck]'); await p.waitForTimeout(500);
  ok((await card('zanaco_corrupt').locator('.st-banner').textContent()).includes('Reconciled'),'after correcting the line: reconciled');
  await p.click('[data-act=st-rm]');
  // password and scanned
  await pick(['stanbic_protected.pdf','scanned_statement.pdf']); await waitRead();
  ok((await card('stanbic_protected').locator('.st-banner').textContent()).includes('protected with a password'),'asks for the password');
  await card('stanbic_protected').locator('.st-pw input').fill('wrong'); await card('stanbic_protected').locator('.st-pw button').click(); await waitRead();
  ok((await card('stanbic_protected').locator('.st-banner').textContent()).includes('did not open it'),'wrong password explained');
  await card('stanbic_protected').locator('.st-pw input').fill(exp.stanbic_protected.password); await card('stanbic_protected').locator('.st-pw button').click(); await waitRead();
  ok((await card('stanbic_protected').locator('.st-banner').textContent()).includes('Reconciled. All '+exp.stanbic_protected.n+' transactions'),'right password: reconciled');
  for(let i=0;i<240;i++){ await p.waitForTimeout(500); if(!(await p.evaluate(()=>STMT.files.some(f=>f.status==='reading'||f.status==='ocr')))) break; }   // a scan is read from the pictures of its pages, which takes longer
  const sc=await p.evaluate(()=>{ const f=STMT.files.find(f=>/scanned/.test(f.name)); return (f.res&&f.res.status)+'|'+(f.res&&f.res.message); });
  ok(/^notext\|.*is a scan/.test(sc)&&(await p.textContent('#main')).includes('is a scan'),'scanned statement with no table to read: the person is told to use a clearer scan or a download');
  await shot(p,'s3-password');
  // all the other layouts
  await p.evaluate(()=>{ STMT.files=[]; }); await pick(['access_2026_03.pdf','stanbic_daily_2026_03.pdf','indo_nobalance_2026_03.pdf']); await waitRead();
  const st=await p.evaluate(()=>STMT.files.map(f=>[f.name,f.res&&f.res.status,f.res&&f.res.rows.length]));
  st.forEach(([n,s,k])=>ok(s==='ok'||(/nobalance/.test(n)&&s==='totals'),n+': '+s+', '+k+' lines'));
  await shot(p,'s4-layouts');
  ok(!errs.length,'no page errors '+errs.join(' | '));
  await b.close(); console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
