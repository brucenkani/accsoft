// Choosing a category (not one of its lines) for an account: the line is made for it and the number comes from the category.
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1400,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='signup'; }); await p.fill('input[name=name]','Cat'); await p.fill('input[name=email]','cat@x.test'); await p.fill('input[name=password]','simulator pass 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1200);
  await p.evaluate(async()=>{ const C=BK_COUNTRIES.ZA; await coCreate(bkNewCompanyState({name:'Cat Pick',regNo:'',country:'ZA',vatReg:true,vatNo:'1000000001',currencyName:C.currency,symbol:C.symbol,yeMonth:12,yearEnd:'2026-12-31',start:'2026-01-01',mode:'books'})); }); await p.waitForTimeout(1500);
  const before=await p.evaluate(()=>{ const codes=new Set(S.classes.filter(c=>c.role==='opex').map(c=>c.code)); const accs=S.accounts.filter(a=>codes.has(a.cls)).map(a=>a.acc).sort((x,y)=>x.localeCompare(y,undefined,{numeric:true})); return {n:S.classes.length,last:accs[accs.length-1],nOpex:codes.size}; });
  await p.evaluate(()=>{ go('accounts'); }); await p.waitForTimeout(500); await p.evaluate(()=>ACTS['acc-new']()); await p.waitForTimeout(300);
  const opt=await p.evaluate(()=>{ const s=document.querySelector('#am-cls'); const g=[...s.querySelectorAll('optgroup')].find(x=>x.label===ROLE_LABELS.opex); return {first:g.querySelector('option').value,text:g.querySelector('option').textContent,groups:s.querySelectorAll('optgroup').length,roles:IS_ROLES.concat(ASSET_ROLES,LIAB_ROLES,EQ_ROLES).length}; });
  ok(opt.first==='@opex'&&/Operating expense/.test(opt.text), 'the category itself is the first choice in its group ('+opt.text+')'); ok(opt.groups>=opt.roles, 'every category is offered, also those with no lines yet');
  await p.selectOption('#am-cls','@opex'); await p.waitForTimeout(200); const no=await p.inputValue('#am-acc');
  const want=before.last.replace(/(\d+)$/,m=>String(+m+1).padStart(m.length,'0')); ok(no===want||(/\d+$/.test(no)&&no>before.last), 'the account number is the next one in the category ('+before.last+' → '+no+')');
  await p.fill('#am-desc','Generator diesel'); await p.click('[data-act="am-save"]'); await p.waitForTimeout(500);
  let r=await p.evaluate(no=>{ const a=accByNo(no); const c=a&&clsBy(a.cls); const i=S.classes.indexOf(c); return a&&c?{desc:c.desc,role:c.role,cat:c.cat,code:c.code,prevRole:S.classes[i-1].role,n:S.classes.length}:null; },no);
  ok(r&&r.desc==='Generator diesel'&&r.role==='opex'&&r.cat==='operating', 'saving creates a reporting line named after the account under Operating expense ('+(r&&r.code)+')'); ok(r&&r.n===before.n+1&&r.prevRole==='opex'&&/^I-\d{4}G$/.test(r.code), 'the new line sits with the other operating expense lines and has the next line code ('+(r&&[r.n,before.n,r.prevRole,r.code].join(','))+')');
  // a second account in the same category
  await p.evaluate(()=>ACTS['acc-new']()); await p.waitForTimeout(300); await p.selectOption('#am-cls','@opex'); await p.waitForTimeout(200); const no2=await p.inputValue('#am-acc'); await p.fill('#am-desc','Tyres'); await p.click('[data-act="am-save"]'); await p.waitForTimeout(400);
  ok(no2!==no&&no2>no, 'the next account in the category gets the next number ('+no+' → '+no2+')');
  // same name again reuses the line rather than making a duplicate
  await p.evaluate(()=>ACTS['acc-new']()); await p.waitForTimeout(300); await p.selectOption('#am-cls','@opex'); await p.fill('#am-desc','tyres'); await p.click('[data-act="am-save"]'); await p.waitForTimeout(400);
  r=await p.evaluate(()=>S.classes.filter(c=>c.role==='opex'&&/^tyres$/i.test(c.desc)).length); ok(r===1, 'a second account with the same name joins the existing line (no duplicate line)');
  // an existing line still works and keeps numbering by line
  await p.evaluate(()=>ACTS['acc-new']()); await p.waitForTimeout(300); const line=await p.evaluate(()=>S.classes.find(c=>c.role==='opex').code); await p.selectOption('#am-cls',line); await p.waitForTimeout(200); ok(!!(await p.inputValue('#am-acc')), 'choosing an existing line still proposes a number'); await p.evaluate(()=>closeModal());
  // a category that has a short line code (cost of sales I-02G) and the balance sheet
  r=await p.evaluate(()=>({cos:clsAutoCode('cos'),cash:clsAutoCode('cash'),nCash:accNextNoRole('cash'),nCos:accNextNoRole('cos')})); ok(/^I-02\d\dG$/.test(r.cos), 'cost of sales lines are numbered inside the cost of sales range ('+r.cos+')'); ok(/^B-\d{4}G$/.test(r.cash)&&/^BS-\d+$/.test(r.nCash)&&/^IS-\d+$/.test(r.nCos), 'balance sheet categories give B- lines and BS- account numbers ('+r.cash+', '+r.nCash+')');
  // the mapping page: choosing a category for an existing account
  await p.evaluate(()=>{ S.accounts.push({acc:'IS-9990',desc:'Courier costs',cls:''}); S.tb['IS-9990']={cy:0,py:0,ppy:0}; dirty(); COATAB='map'; go('coa'); }); await p.waitForTimeout(700);
  const sel=await p.evaluate(()=>{ const i=S.accounts.findIndex(a=>a.acc==='IS-9990'); const e=document.querySelector('select[data-accf="'+i+',cls"]'); return e?i:-1; });
  if(sel<0){ await p.evaluate(()=>{ go('tb'); }); await p.waitForTimeout(600); }
  const i2=await p.evaluate(()=>S.accounts.findIndex(a=>a.acc==='IS-9990')); await p.selectOption('select[data-accf="'+i2+',cls"]','@opex'); await p.waitForTimeout(600);
  r=await p.evaluate(()=>{ const a=accByNo('IS-9990'); const c=clsBy(a.cls); return c?{desc:c.desc,role:c.role}:{bad:a.cls}; }); ok(r.desc==='Courier costs'&&r.role==='opex', 'on the grid, choosing a category maps the account to a line named after it ('+JSON.stringify(r)+')');
  ok(await p.evaluate(()=>!S.accounts.some(a=>String(a.cls).charAt(0)==='@')), 'no account is ever left pointing at a category placeholder');
  // reports: post a transaction to the new account and follow the amount through every report
  r=await p.evaluate(async no=>{ const B=S.books; const a=accByNo(no); const code=a.cls; const M0=model(); const b0={cls:(M0.bal[0][code]||0),issues:M0.issues.length,tb:M0.tbTot[0]};
    (B.docs.jnl=B.docs.jnl||[]).push({id:'J-CAT1',no:'JNL-CAT1',date:'2026-03-15',status:'posted',ref:'Fuel',lines:[{acc:no,dr:500,cr:0,desc:'Diesel',tax:'N'},{acc:'BS-BB1',dr:0,cr:500,desc:'Diesel',tax:'N'}]});
    if(typeof bkInvalidate==='function') bkInvalidate(); dirty(); await new Promise(r=>setTimeout(r,300)); const L=bkLedgerCached(S); const tb=bkTBAt(S,L,'2026-12-31'); const M=model();
    const opexCodes=S.classes.filter(c=>c.role==='opex').map(c=>c.code); const opex=opexCodes.reduce((s,c)=>s+(M.bal[0][c]||0),0);
    return {code,acc:tb[no]||0,bank:tb['BS-BB1']||0,tbSum:Math.round(Object.values(tb).reduce((s,v)=>s+v,0)*100)/100,cls:(M.bal[0][code]||0)-b0.cls,opex,issues:M.issues.length-b0.issues,newIssues:M.issues.slice(b0.issues).map(i=>i.msg||i.text||JSON.stringify(i)).join(' | '),tbTot:M.tbTot[0]}; },no);
  ok(Math.abs(r.acc)===500&&Math.abs(r.bank)===500&&r.tbSum===0, 'the new account carries the amount in the ledger and the trial balance still balances ('+r.acc+', '+r.bank+', sum '+r.tbSum+')');
  ok(Math.abs(r.cls)===500, 'the amount reaches the account\'s own reporting line in the financial statements ('+r.cls+')'); ok(Math.abs(r.opex)>=500, 'and is part of operating expenses ('+r.opex+')');
  ok(r.issues===0, 'the statements raise no new problem'+(r.newIssues?': '+r.newIssues:''));
  for(const pg of ['afs','reports.pl','reports.tb','reports.bs','reports.gl','ma-is','ma-bs','ma-dash','tb','coa','accounts','vat']){ const bad=await p.evaluate(async x=>{ try{ go(x); await new Promise(r=>setTimeout(r,500)); const e=document.querySelector('#main .issue.err'); return e&&/could not/i.test(e.textContent)?e.textContent:''; }catch(e){ return e.message; } },pg); ok(!bad, pg+' still builds'+(bad?': '+bad:'')); }
  r=await p.evaluate(async()=>{ const out={}; go('reports.pl'); await new Promise(r=>setTimeout(r,500)); out.pl=document.querySelector('#main').textContent; go('reports.tb'); await new Promise(r=>setTimeout(r,500)); out.tb=document.querySelector('#main').textContent; go('afs'); await new Promise(r=>setTimeout(r,900)); out.afs=document.querySelector('#main').textContent; return {pl:/Generator diesel/.test(out.pl)&&/500/.test(out.pl),tb:/Generator diesel/.test(out.tb),afs:/Generator diesel/.test(out.afs)}; });
  ok(r.pl, 'the profit and loss report shows the new account with its amount'); ok(r.tb, 'the trial balance report lists the new account'); ok(r.afs, 'the annual financial statements show the new line in the notes');
  // the statements still add up with the new lines
  r=await p.evaluate(()=>{ try{ go('afs'); return document.querySelector('#main .issue.err')?document.querySelector('#main .issue.err').textContent:''; }catch(e){ return e.message; } }); await p.waitForTimeout(600); ok(!r, 'the financial statements still draw'+(r?': '+r:''));
  console.log(errs.length?'PAGE ERRORS: '+errs.join(' | '):'no page errors'); if(errs.length) fails++; console.log(fails?fails+' FAILED':'ALL PASSED'); await b.close(); process.exit(fails?1:0); })();
