const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const U='http://localhost:8770/'; const shot=async(p,n)=>{ await p.waitForTimeout(400); await p.screenshot({path:'/tmp/claude-0/cl/'+n+'.png',fullPage:true}); };
const mails=()=>fs.readFileSync('/tmp/claude-0/afs-mail.log','utf8').trim().split('\n').map(JSON.parse);
const vlinkFor=e=>mails().filter(m=>m.to===e&&/#verify\//.test(m.url)).pop().url;
(async()=>{ const b=await chromium.launch(); const errs=[];
  const mk=async()=>{ const c=await b.newContext({viewport:{width:1400,height:900}}); const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1])); p.on('dialog',d=>d.accept()); return p; };
  const A=await mk();
  await A.goto(U); await A.waitForTimeout(1500); await shot(A,'01-landing');
  await A.evaluate(()=>{ location.hash='signup'; }); await A.waitForTimeout(400); await shot(A,'02-signup');
  await A.fill('input[name=name]','Alice Owner'); await A.fill('input[name=email]','alice@biz.test'); await A.fill('input[name=password]','correct horse battery'); await A.check('input[name=terms]');
  await A.click('button[type=submit]'); await A.waitForTimeout(1500); console.log('A hash',await A.evaluate(()=>location.hash)); await shot(A,'03-empty-companies');
  await A.goto(vlinkFor('alice@biz.test')); await A.waitForTimeout(1500); console.log('A verify page', await A.evaluate(()=>document.querySelector('#main h1').textContent));
  await A.goto(U+'#companies'); await A.waitForTimeout(1500);
  await A.evaluate(async () => { await coCreate(sampleBooksState()); S.isSample = false; }); await A.waitForTimeout(2500); console.log('A opened',await A.evaluate(()=>location.hash+' '+(CO&&CO.role)+' '+S.company.name)); await shot(A,'04-company');
  await A.click('.co-mg[data-g="co"] .co-btn'); await A.waitForTimeout(300); await shot(A,'05-company-menu'); await A.keyboard.press('Escape');
  await A.evaluate(()=>location.hash='team'); await A.waitForTimeout(1200); await shot(A,'06-team');
  await A.click('text=Invite my accountant'); await A.fill('#tmi-e','bob@firm.test'); await A.fill('#tmi-m','Please help us with the year-end'); await A.click('#tm-inv button[type=submit]'); await A.waitForTimeout(800); await shot(A,'07-invite-sent');
  const link=await A.inputValue('#inv-url'); console.log('invite link',link); await A.click('#modal >> text=Done');
  // Bob: open link signed out
  const Bo=await mk(); await Bo.goto(link); await Bo.waitForTimeout(1500); await shot(Bo,'08-invite-signedout');
  await Bo.click('text=Create an account to accept'); await Bo.waitForTimeout(400);
  await Bo.fill('input[name=name]','Bob Accountant'); await Bo.fill('input[name=password]','another good password'); await Bo.check('input[name=terms]'); await shot(Bo,'09-signup-accountant');
  await Bo.click('button[type=submit]'); await Bo.waitForTimeout(1800); await shot(Bo,'10a-invite-needs-verify');
  await Bo.goto(vlinkFor('bob@firm.test')); await Bo.waitForTimeout(2500); console.log('Bo after verify',await Bo.evaluate(()=>location.hash)); await shot(Bo,'10-invite-accept');
  await Bo.click('text=Accept invitation'); await Bo.waitForTimeout(2500); console.log('Bo opened',await Bo.evaluate(()=>location.hash+' '+(CO&&CO.role)+' firm:'+(CO&&CO.firm&&CO.firm.name)));
  // concurrent edits
  await Bo.evaluate(()=>{ S.books.suppliers.push({id:'SB1',code:'SUP900',name:'Bob Added Supplier'}); dirty(); });
  await A.evaluate(()=>{ location.hash='customers'; });
  await A.evaluate(()=>{ S.books.customers.push({id:'CA1',code:'CUS900',name:'Alice Added Customer'}); dirty(); });
  await A.waitForTimeout(4000); await Bo.waitForTimeout(500);
  const both=async p=>p.evaluate(async()=>{ const r=await api('GET','companies/'+CO.id); return [r.version, r.data.books.customers.some(c=>c.id==='CA1'), r.data.books.suppliers.some(c=>c.id==='SB1')]; });
  console.log('server after concurrent saves [version, alice cust, bob supp]', await both(A));
  await Bo.evaluate(()=>location.hash='practice'); await Bo.waitForTimeout(1500); await shot(Bo,'11-practice');
  await Bo.click('[data-act="pr-tab"][data-v="team"]'); await Bo.waitForTimeout(800); await shot(Bo,'12-practice-team');
  await Bo.fill('#pri-e','carol@firm.test'); await Bo.click('#pr-inv button[type=submit]'); await Bo.waitForTimeout(800); await Bo.click('#modal >> text=Done');
  await Bo.click('[data-act="pr-tab"][data-v="clients"]'); await Bo.waitForTimeout(500); await Bo.click(".pagehead >> text=Add a client"); await Bo.waitForTimeout(800); await Bo.screenshot({path:"/tmp/claude-0/cl/dbg.png"}); console.log("MODAL", await Bo.evaluate(()=>{ const m=document.querySelector("#modal"); return m?m.innerText.slice(0,300):"none"; })); await Bo.fill("#pa-e",'frank@client.test'); await Bo.click('text=Continue'); await Bo.waitForTimeout(500); await shot(Bo,'13-wizard-client');
  await Bo.fill('#wz-name','Frank Hardware Ltd'); for(let i=0;i<3;i++){ await Bo.click('[data-act="wz-next"]'); await Bo.waitForTimeout(250); } await Bo.click('[data-act="wz-create"]'); await Bo.waitForTimeout(2500);
  console.log('Bo new client',await Bo.evaluate(()=>location.hash+' '+S.company.name+' '+CO.role+' ownerless:'+CO.ownerless));
  await Bo.evaluate(()=>location.hash='practice'); await Bo.waitForTimeout(1500); await shot(Bo,'14-practice-2clients');
  // viewer
  const V=await mk(); await V.goto(U+'#signup'); await V.waitForTimeout(1200); await V.fill('input[name=name]','Val Viewer'); await V.fill('input[name=email]','val@biz.test'); await V.fill('input[name=password]','viewer password ok'); await V.check('input[name=terms]'); await V.click('button[type=submit]'); await V.waitForTimeout(1200); await V.goto(vlinkFor('val@biz.test')); await V.waitForTimeout(1500);
  await A.evaluate(()=>location.hash='team'); await A.waitForTimeout(1200); await A.fill('#tmi-e','val@biz.test'); await A.click('.rolepick input[value=viewer]',{force:true}); await A.click('#tm-inv button[type=submit]'); await A.waitForTimeout(800); const vlink=await A.inputValue('#inv-url'); await A.click('#modal >> text=Done'); await shot(A,'15-team-after');
  await V.goto(vlink); await V.waitForTimeout(1500); await V.click('text=Accept invitation'); await V.waitForTimeout(2500); await V.evaluate(()=>location.hash='inv'); await V.waitForTimeout(800); await V.evaluate(()=>location.hash='inv.new'); await V.waitForTimeout(800); await shot(V,'16-viewer-readonly');
  console.log('viewer ro',await V.evaluate(()=>document.body.classList.contains('ro')+' disabled inputs:'+document.querySelectorAll('#main input:disabled').length));
  await V.evaluate(()=>location.hash='companies'); await V.waitForTimeout(1500); await shot(V,'17-viewer-companies');
  // sign out / sign in
  await A.evaluate(()=>ACTS['sign-out']()); await A.waitForTimeout(1200); await shot(A,'18-signin');
  await A.fill('input[name=email]','alice@biz.test'); await A.fill('input[name=password]','wrong password here'); await A.click('button[type=submit]'); await A.waitForTimeout(800); await shot(A,'19-signin-error');
  await A.fill('input[name=password]','correct horse battery'); await A.click('button[type=submit]'); await A.waitForTimeout(1800); await shot(A,'20-companies'); 
  await A.click('text=Account'); await A.waitForTimeout(600); await shot(A,'21-account');
  // demo
  const D=await mk(); await D.goto(U); await D.waitForTimeout(1200); await D.click('.lp-hero >> text=Try the demo'); await D.waitForTimeout(1500); await shot(D,'22-demo');
  console.log('mails:',mails().map(m=>m.to+' '+m.subject).join(' | '));
  console.log(errs.join('\n')||'no page errors'); await b.close(); })();
