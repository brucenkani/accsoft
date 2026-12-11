// Draws the BizManager icon (brand/icon.svg) at every size Windows uses and packs them into one .ico (PNG entries).
//   node tools/mkico.js      writes tools/icons/<size>.png, tools/BizManager.ico, app/renderer/icon.ico and icon.png
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'), path=require('path'); const D=path.join(__dirname,'..'); const svg=fs.readFileSync(path.join(D,'../brand/icon.svg'),'utf8');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); const sizes=[16,20,24,32,40,48,64,128,256], png={};
  const draw=async s=>{ await p.setViewportSize({width:s,height:s}); await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/<svg /,`<svg width="${s}" height="${s}" `)}</body></html>`); return p.screenshot({omitBackground:true,clip:{x:0,y:0,width:s,height:s}}); };
  fs.mkdirSync(path.join(__dirname,'icons'),{recursive:true});
  for(const s of sizes){ png[s]=await draw(s); fs.writeFileSync(path.join(__dirname,'icons',s+'.png'),png[s]); }
  fs.writeFileSync(path.join(D,'app/renderer/icon.png'),await draw(512)); await b.close();
  const head=Buffer.alloc(6); head.writeUInt16LE(0,0); head.writeUInt16LE(1,2); head.writeUInt16LE(sizes.length,4);
  let off=6+16*sizes.length; const dir=[], body=[];
  for(const s of sizes){ const e=Buffer.alloc(16); e[0]=s>=256?0:s; e[1]=s>=256?0:s; e.writeUInt16LE(1,4); e.writeUInt16LE(32,6); e.writeUInt32LE(png[s].length,8); e.writeUInt32LE(off,12); off+=png[s].length; dir.push(e); body.push(png[s]); }
  const ico=Buffer.concat([head,...dir,...body]); fs.writeFileSync(path.join(__dirname,'BizManager.ico'),ico); fs.writeFileSync(path.join(D,'app/renderer/icon.ico'),ico); console.log('icon written',ico.length);
})();
