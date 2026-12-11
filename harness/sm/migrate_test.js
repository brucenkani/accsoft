// Moving customers from the earlier product: export from one database, import into another, sign in with the same password.
// Needs the PHP test server on :8770 (restart.sh). Starts a second server on :8773 for the receiving side.
const fs=require('fs'); const {execFileSync,spawn}=require('child_process');
const A='http://localhost:8770/api/', B='http://localhost:8773/api/'; let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
const sample=JSON.parse(fs.readFileSync('/home/claude/books/sample_books.json','utf8'));
const sqlA=q=>execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/afs-test.sqlite');$p->exec(stream_get_contents(STDIN));`],{input:q});
const valB=q=>String(execFileSync('php',['-r',`$p=new PDO('sqlite:/tmp/claude-0/mig-b.sqlite');echo $p->query(stream_get_contents(STDIN))->fetchColumn();`],{input:q}));
function client(base){ let cookie=''; return async(method,path,body)=>{ const h={'Content-Type':'application/json','X-AFS':'1'}; if(cookie) h.Cookie=cookie;
  const r=await fetch(base+path,{method,headers:h,body:body?JSON.stringify(body):undefined}); const sc=r.headers.get('set-cookie'); if(sc){ const m=/afs_sess=([^;]*)/.exec(sc); if(m) cookie=m[1]?'afs_sess='+m[1]:''; }
  let j=null; try{ j=await r.json(); }catch(e){} return {s:r.status,j}; }; }
(async()=>{ const st=Date.now().toString(36), pw='correct horse battery';
  const em='mwila'+st+'@biz.test', ef='firm'+st+'@acc.test', ex='other'+st+'@biz.test', ea='boss'+st+'@biz.test';
  const U=client(A), F=client(A), X=client(A), Ad=client(A);
  await Ad('POST','auth/register',{name:'Site Admin',email:ea,password:pw}); sqlA(`UPDATE users SET is_admin=1, email_verified_at=1 WHERE email='${ea}'`);
  for(const [c,e,n,extra] of [[U,em,'Mwila Banda',{}],[F,ef,'Firm Owner',{kind:'accountant',firmName:'Lusaka Accountants'}],[X,ex,'Other Person',{}]]){ await c('POST','auth/register',Object.assign({name:n,email:e,password:pw},extra)); sqlA(`UPDATE users SET email_verified_at=1 WHERE email='${e}'`); }
  let r=await Ad('POST','admin/billing/grant',{email:em,plan:'business',days:365}); ok(r.s===200,'the customer has a yearly Business plan on the old site');
  r=await U('POST','companies',{data:sample}); const c1=r.j.id; ok(r.s===200,'and a Zambian company with books');
  const firm=(await F('GET','me')).j.firms[0]; r=await F('POST','companies',{data:sample,firmId:firm.id}); const c2=r.j.id; ok(r.s===200,'a practice has a Zambian client company');
  r=await X('POST','companies',{data:sample}); const c3=r.j.id; sqlA(`UPDATE companies SET country='ZA', data=REPLACE(REPLACE(data,'"country":"ZM"','"country":"ZA"'),'"country":"Zambia"','"country":"South Africa"') WHERE id='${c3}'`);
  const pe=(await U('GET','billing')).j.ent.periodEnd;
  const out='/tmp/claude-0/mig.json'; try{ fs.unlinkSync(out); }catch(e){}
  let t=execFileSync('php',['/home/claude/tools/migrate/export_zambia.php','--config=/home/claude/server/test/config.php','--list']).toString();
  ok(t.includes(em)&&t.includes(ef)&&!t.includes(ex)&&!fs.existsSync(out),'--list shows who would move (not the person with only a South African company) and writes nothing');
  t=execFileSync('php',['/home/claude/tools/migrate/export_zambia.php','--config=/home/claude/server/test/config.php','--out='+out]).toString();
  const d=JSON.parse(fs.readFileSync(out,'utf8')); ok(d.users.length===2&&d.companies.length===2&&d.firms.length===1&&!JSON.stringify(d.companies.map(c=>c.id)).includes(c3),'the export holds the two Zambian customers, their companies and the practice only');
  ok((fs.statSync(out).mode&0o077)===0,'the export file is readable by its owner only');
  // the receiving site
  for(const f of fs.readdirSync('/tmp/claude-0')) if(f.startsWith('mig-b.sqlite')) fs.unlinkSync('/tmp/claude-0/'+f);
  fs.writeFileSync('/tmp/claude-0/mig-b-config.php',fs.readFileSync('/home/claude/server/test/config.php','utf8').replace('/tmp/claude-0/afs-test.sqlite','/tmp/claude-0/mig-b.sqlite').replace('http://localhost:8770','http://localhost:8773'));
  const env=Object.assign({},process.env,{AFS_CONFIG:'/tmp/claude-0/mig-b-config.php'});
  execFileSync('php',['/home/claude/server/api/index.php','install'],{env});
  t=execFileSync('php',['/home/claude/server/api/index.php','import-accounts',out,'--dry'],{env}).toString();
  ok(/Would bring over 2 people, 2 companies, 1 practices/.test(t)&&valB('SELECT COUNT(*) FROM users')==='0','--dry says what would happen and writes nothing');
  t=execFileSync('php',['/home/claude/server/api/index.php','import-accounts',out],{env}).toString(); ok(/Brought over 2 people, 2 companies, 1 practices/.test(t),'imported: '+t.trim().split('\n')[0]);
  t=execFileSync('php',['/home/claude/server/api/index.php','import-accounts',out],{env}).toString(); ok(/Brought over 0 people, 0 companies/.test(t)&&/already has a BizManager account/.test(t),'running it again changes nothing');
  const srv=spawn('php',['-S','localhost:8773','/home/claude/server/test/router.php'],{cwd:'/home/claude/site/public_html',env,stdio:'ignore'}); await new Promise(z=>setTimeout(z,1200));
  try{
    const U2=client(B); r=await U2('POST','auth/login',{email:em,password:pw}); ok(r.s===200,'the customer signs in on the new site with the same password');
    r=await U2('POST','auth/login',{email:em,password:'wrong password 123'}); ok(r.s!==200,'a wrong password is still refused');
    await U2('POST','auth/login',{email:em,password:pw});
    r=await U2('GET','billing'); ok(r.j.ent.plan==='business'&&r.j.ent.cycle==='year'&&r.j.ent.periodEnd===pe&&r.j.ent.state==='active','the plan and its paid-until date are the same');
    r=await U2('GET','me'); ok(r.j.user&&!r.j.user.admin&&r.j.user.terms==null,'not an administrator, and asked to accept the new terms');
    r=await U2('GET','companies/'+c1); ok(r.s===200&&r.j.data&&r.j.data.company.name===sample.company.name&&r.j.licence.ok,'their company opens with its books, and can be edited');
    r=await U2('GET','companies/'+c2); ok(r.s===404,'they cannot open somebody else\'s company');
    const F2=client(B); await F2('POST','auth/login',{email:ef,password:pw}); r=await F2('GET','me'); ok(r.j.firms&&r.j.firms[0]&&r.j.firms[0].id===firm.id,'the practice came over with its owner');
    r=await F2('GET','companies/'+c2); ok(r.s===200,'and still works on its client company');
    const X2=client(B); r=await X2('POST','auth/login',{email:ex,password:pw}); ok(r.s!==200,'the person without a Zambian company has no account on the new site');
    ok(valB(`SELECT COUNT(*) FROM subscriptions WHERE pf_token IS NOT NULL`)==='0','no card subscription came over');
  } finally { srv.kill(); }
  console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
