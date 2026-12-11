// Phone app (BizManager Android user agent): the receipt bar under the header, View with Mark as recorded, and a long receipt
// photographed in three parts joined into one tall picture. Needs the preview on :8765 (harness: static.sh + mkprev.js).
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let fails=0; const ok=(c,m)=>{ console.log((c?'  ok  ':'  FAIL')+' '+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:393,height:800},userAgent:'Mozilla/5.0 (Linux; Android 13) BizManagerApp/1.0.0'}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
  await p.evaluate(()=>{ location.hash='#signup'; }); await p.waitForTimeout(800); await p.fill('input[name=name]','Scan'); await p.fill('input[name=email]','scan@x.test'); await p.fill('input[name=password]','simulator pass 1'); await p.check('input[name=terms]'); await p.click('button[type=submit]'); await p.waitForTimeout(1500);
  await p.evaluate(async()=>{ const s=sampleState(); await coCreate(s); }); await p.waitForTimeout(1800);
  const r=await p.evaluate(async()=>{ const B=BKS(); B.inbox=[{id:'R1',at:new Date().toISOString(),by:'t',data:'',qr:'https://example.test/r?x=1',tpin:'',supp:'',note:''}]; SNAP='R1'; go('bank.new'); await new Promise(r=>setTimeout(r,500)); snapFloat();
    const d=document.getElementById('snapfloat'); const rc=d.getBoundingClientRect(); const ab=document.querySelector('.actionbar'); const ar=ab?ab.getBoundingClientRect():null; const tb=document.querySelector('.topbar').getBoundingClientRect();
    return {top:rc.top,bottom:rc.bottom,w:rc.width,tbBottom:tb.bottom,actTop:ar?ar.top:null,txt:d.textContent,hasSnap:document.body.classList.contains('has-snap')}; });
  console.log(JSON.stringify(r));
  ok(r.w>=390,'the receipt bar spans the phone width'); ok(Math.abs(r.top-r.tbBottom)<=2,'it sits directly under the header'); ok(r.actTop===null||r.bottom<r.actTop,'it does not touch the Save bar'); ok(/Recording this receipt/.test(r.txt)&&/View/.test(r.txt),'it says what it is and offers View'); ok(r.hasSnap,'the page leaves room for it');
  await p.click('#snapfloat [data-act=snap-view]'); await p.waitForTimeout(300); ok(/Mark as recorded/.test(await p.evaluate(()=>document.body.textContent)),'the viewer offers Mark as recorded');
  // long receipt: three photos joined into one
  const fs=require('fs'); const mk=async(h,col)=>{ const d=await p.evaluate(({h,col})=>{ const c=document.createElement('canvas'); c.width=900; c.height=h; const g=c.getContext('2d'); g.fillStyle=col; g.fillRect(0,0,900,h); g.fillStyle='#000'; g.font='40px sans-serif'; for(let y=60;y<h;y+=90) g.fillText('ITEM '+y+'  12.50',30,y); return c.toDataURL('image/jpeg',.9).split(',')[1]; },{h,col}); const f='/tmp/claude-0/scan_part_'+h+'.jpg'; fs.writeFileSync(f,Buffer.from(d,'base64')); return f; };
  const files=[await mk(1600,'#fff'),await mk(1500,'#f4f4f4'),await mk(1400,'#eee')];
  const shot=async(trigger,f)=>{ const [ch]=await Promise.all([p.waitForEvent('filechooser',{timeout:5000}),trigger()]); await ch.setFiles(f); await p.waitForSelector('[data-act=bz-part-done]',{timeout:8000}); await p.waitForTimeout(300); };
  await p.evaluate(()=>{ closeModal(); BKS().inbox=[]; });
  await shot(()=>p.evaluate(()=>ACTS['bz-scan-photo']()),files[0]);
  await shot(()=>p.click('[data-act=bz-part-more]'),files[1]);
  await shot(()=>p.click('[data-act=bz-part-more]'),files[2]);
  ok(/3 parts/.test(await p.evaluate(()=>document.body.textContent)),'after three photos the button says Done (3 parts)');
  await p.click('[data-act=bz-part-done]'); await p.waitForTimeout(1500);
  const j=await p.evaluate(async()=>{ const x=(BKS().inbox||[])[0]; if(!x||!x.data) return null; const im=new Image(); await new Promise(r=>{ im.onload=r; im.src=x.data; }); return {n:BKS().inbox.length,w:im.width,h:im.height,len:x.data.length}; });
  console.log(JSON.stringify(j)); ok(j&&j.n===1,'one receipt was added to the inbox, not three'); ok(j&&j.h>j.w*3,'it is one tall picture (parts joined top to bottom)'); ok(j&&j.len<=620000,'it is small enough to store');
  // Spend money opens with the matched supplier as payee and a reference filled in
  const sp=await p.evaluate(async()=>{ closeModal(); const B=BKS(); const s=(B.suppliers||[])[0]; B.inbox.push({id:'R9',at:new Date().toISOString(),by:'t',data:'',qr:'https://example.test/r?y=2',tpin:'',supp:s.id,note:s.name}); ACTS['bz-rec']({dataset:{k:'R9',t:'bank'}}); await new Promise(r=>setTimeout(r,700)); return {want:s.name,payee:SFORM&&SFORM.doc.payee,ref:SFORM&&SFORM.doc.ref,dir:SFORM&&SFORM.doc.dir,cur:location.hash}; });
  console.log(JSON.stringify(sp)); ok(sp.payee===sp.want&&sp.dir==='out','Spend money opens with the supplier as payee'); ok(sp.ref==='Receipt QR code scanned','and a reference filled in');
  // a till-slip QR that carries the supplier's tax number: what it says, the supplier matched, duplicates flagged
  const QR='https://receipts.example.test/r?tin=4123456789&no=88213';
  const sname=await p.evaluate(q=>{ closeModal(); const B=BKS(); B.inbox=[]; const s=B.suppliers[0]; s.vatNo='4123456789'; const b=document.createElement('button'); b.id='tq'; b.dataset.act='bz-scan-text'; b.dataset.v=q; document.body.appendChild(b); b.click(); return s.name; },QR); await p.waitForTimeout(500);
  let mt=await p.evaluate(()=>document.body.textContent);
  ok(/4123456789/.test(mt)&&mt.includes(sname),'the card shows the tax number and the supplier found in the books'); ok(/does not hold the amount/.test(mt),'it says plainly what the QR does not contain'); ok(!/ZRA|TPIN/.test(await p.evaluate(()=>document.getElementById('modal').textContent)),'no Zambian wording on the scan card');
  await p.click('[data-act=bz-rec][data-t=sinv]'); await p.waitForTimeout(800);
  const pf=await p.evaluate(()=>FORM&&FORM.doc?{supp:FORM.doc.supp,notes:FORM.doc.notes||''}:null); ok(pf&&pf.supp&&/supplier tax number 4123456789/.test(pf.notes),'Supplier bill opens with the supplier and the tax number in the notes');
  await p.evaluate(()=>document.getElementById('tq').click()); await p.waitForTimeout(400); ok(/Already in your inbox/.test(await p.evaluate(()=>document.body.textContent)),'scanning the same receipt twice is flagged');
  await p.evaluate(()=>{ closeModal(); BKS().inbox.forEach(x=>x.done='2026-12-03'); document.getElementById('tq').click(); }); await p.waitForTimeout(400); ok(/Already recorded/.test(await p.evaluate(()=>document.body.textContent)),'a receipt recorded before is flagged');
  ok(!errs.length,'no page errors '+errs.join('|')); await b.close(); process.exit(fails?1:0); })();
