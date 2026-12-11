// Puts a ready-made copy of the landing page into index.html (inside <div id="root">) so search engines and slow connections see real content.
// Usage: node tools_prerender.js <public_html dir>
const {chromium}=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'),path=require('path');
const dir=path.resolve(process.argv[2]),idx=path.join(dir,'index.html');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json'};
const strip=h=>h.replace(/<!--pre-->[\s\S]*?<!--\/pre-->/,'<div id="root"></div>');
(async()=>{
 let html=strip(fs.readFileSync(idx,'utf8'));fs.writeFileSync(idx,html);
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900},serviceWorkers:'block'});const p=await ctx.newPage();
 await p.route('https://bizmanager.test/**',r=>{const u=new URL(r.request().url());let f=u.pathname==='/'?'/index.html':u.pathname;
  if(f.startsWith('/api/')) return r.abort();const fp=path.join(dir,f);
  if(!fs.existsSync(fp)||fs.statSync(fp).isDirectory()) return r.fulfill({status:404,body:''});
  r.fulfill({status:200,contentType:types[path.extname(fp)]||'application/octet-stream',body:fs.readFileSync(fp)})});
 await p.route(/^https?:\/\/(?!bizmanager\.test)/,r=>r.abort());
 await p.goto('https://bizmanager.test/');await p.waitForSelector('.vbm-sec',{timeout:20000});await p.waitForTimeout(500);
 let inner=await p.evaluate(()=>document.getElementById('root').innerHTML);await b.close();
 inner=inner.replace(/<script[\s\S]*?<\/script>/g,'');
 if(inner.length<5000||!/vbm-sec/.test(inner)) throw new Error('landing page did not render');
 html=html.replace('<div id="root"></div>','<!--pre--><div id="root"><div id="pre">'+inner+'</div></div><!--/pre-->');
 fs.writeFileSync(idx,html);console.log('prerendered landing:',Math.round(inner.length/1024),'KB');
})().catch(e=>{console.error('prerender failed:',e.message);process.exit(1)});
