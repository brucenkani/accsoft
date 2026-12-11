// Reads the made-up test statements (harness/mkstm.py) with pdf.js in Node and runs the app's own statement reader on them.
// The reader is taken straight from books/app.js, so this always tests the code that ships.
import fs from 'fs'; import { createRequire } from 'module'; const require=createRequire(import.meta.url);
const pdfjs=await import(require('child_process').execSync('npm root -g').toString().trim()+'/pdfjs-dist/legacy/build/pdf.mjs');
const app=fs.readFileSync('/home/claude/books/app.js','utf8');
const a=app.indexOf('const SR_MONTHS='), b=app.indexOf('function srFromOFX'), e=app.indexOf('\n',app.indexOf('return r; }',b));
if(a<0||b<0||e<0) { console.log('the statement reader was not found in app.js'); process.exit(1); }
const SR=new Function(app.slice(a,e+1)+'\nreturn {srRead,srLines,srAmount,srDate,srFromTable,srFromOFX};')();
const D='/tmp/claude-0/stm/'; const exp=JSON.parse(fs.readFileSync(D+'expected.json','utf8'));
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
async function pages(file,password){ const doc=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync(file)),password,verbosity:0}).promise; const out=[];
  for(let p=1;p<=doc.numPages;p++){ const pg=await doc.getPage(p); const vp=pg.getViewport({scale:1}); const tc=await pg.getTextContent();
    out.push({w:vp.width,h:vp.height,items:tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:vp.height-i.transform[5],w:i.width,h:Math.abs(i.transform[3])||i.height||8}))}); } return out; }
const only=process.argv[2];
for(const f of fs.readdirSync(D).filter(f=>f.endsWith('.pdf')).sort()){ if(only&&!f.includes(only)) continue;
  const k=f.replace('.pdf',''); const x=exp[k]||{};
  let r; try{ r=SR.srRead(await pages(D+f,x.password)); }catch(err){ ok(false,f+': '+err.message); continue; }
  if(k==='scanned_statement'){ ok(r.status==='notext',f+': no readable text, so the person is told it is a scan'); continue; }
  if(k==='zanaco_corrupt'){ ok(r.status==='bad'&&r.rows.filter(q=>q.check==='bad').length===1,f+': the one line that does not agree with the running balance is found'); continue; }
  const net=Math.round(r.rows.reduce((s,q)=>s+q.amount,0)*100)/100;
  ok(r.status===(x.status||'ok')&&r.rows.length===x.n&&Math.abs(net-x.net)<0.005&&Math.abs(r.opening-x.opening)<0.005&&Math.abs(r.closing-x.closing)<0.005,
    `${f}: ${r.status}, ${r.rows.length} of ${x.n} lines, net ${net} (${x.net}), opening ${r.opening}, closing ${r.closing} · ${r.bank||'bank not named'} ${r.account||''} ${r.from||''}..${r.to||''}`);
  const key=q=>q[0]+'|'+q[1].toFixed(2); const same=JSON.stringify(r.rows.map(q=>key([q.date,q.amount])).sort())===JSON.stringify(x.rows.map(key).sort());
  const descOk=x.rows.every(w=>r.rows.some(q=>q.date===w[0]&&Math.abs(q.amount-w[1])<0.005&&q.desc.toLowerCase().replace(/\s+/g,' ').includes(w[2].toLowerCase().slice(0,30))));
  ok(same&&descOk,f+': every line has the right date, amount and description');
  if(x.account) ok(r.account===x.account,f+': account number read ('+r.account+')');
  if(only){ (r.checks||[]).forEach(c=>console.log('   ',c.ok,c.text)); (r.rows||[]).filter(q=>q.check==='bad'||only==='v').slice(0,60).forEach(q=>console.log('    ',q.date,q.amount,q.balance,q.check,q.desc.slice(0,50))); if(r.message) console.log(r.message); (r.notes||[]).forEach(n=>console.log('  note',n)); }
}
console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
