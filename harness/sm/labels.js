const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); await p.goto('http://localhost:8765/prev.html'); await p.waitForTimeout(1500);
 const r=await p.evaluate(async()=>{ DEMO=true; S=sampleBooksState(); CO=null; VIEW='co'; _M=null; const m=model(); const L=new Set(); const add=a=>(a||[]).forEach(x=>x&&x.label&&L.add(x.label));
  add(m.pl); add(m.sofp); add(m.soce.rows); add(m.cfs); add(m.ociRows); m.soce.cols.forEach(c=>L.add('COL:'+c)); m.notes.forEach(n=>{ L.add('NOTE:'+n.title); (n.blocks||[]).forEach(bl=>{ if(bl.table){ add(bl.table.rows); (bl.table.head||[]).forEach(h=>L.add('HEAD:'+h)); } if(bl.h) L.add('H:'+bl.h); }); });
  const ma=typeof computeMA==='function'?null:null; return [...L]; });
 console.log(r.join('\n')); await b.close(); })();
