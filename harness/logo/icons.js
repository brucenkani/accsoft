const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
const svg=fs.readFileSync('/home/claude/books/logo.svg','utf8').replace('<svg ','<svg width="512" height="512" ');
const inner=svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');
// maskable: full-bleed background, the mark inside the safe zone
const mask=`<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16875F"/><stop offset="1" stop-color="#0B5540"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/><g transform="translate(256 256) scale(.78) translate(-256 -256)">${inner.replace(/<defs>.*?<\/defs>/,'').replace(/<rect x="16" y="16"[^>]*\/>/,'')}</g></svg>`;
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({deviceScaleFactor:1});
const shot=async(s,src,out)=>{ await p.setViewportSize({width:s,height:s}); await p.setContent(`<html><body style="margin:0;background:transparent">${src.replace('width="512" height="512"',`width="${s}" height="${s}"`)}</body></html>`); await p.screenshot({path:out,omitBackground:true,clip:{x:0,y:0,width:s,height:s}}); };
fs.mkdirSync('icons',{recursive:true});
for(const s of [16,20,24,32,40,48,64,128,256]) await shot(s,svg,`icons/${s}.png`);
await shot(192,svg,'icon-192.png'); await shot(512,svg,'icon-512.png'); await shot(512,mask,'icon-maskable-512.png');
// email logo, 460x88 on the dark green of the email header
await p.setViewportSize({width:460,height:88});
await p.setContent(`<html><body style="margin:0;background:#0B5540;font-family:'Public Sans','Segoe UI',Arial,sans-serif"><div style="display:flex;align-items:center;height:88px;gap:22px"><div style="width:76px;height:76px;margin-left:2px">${svg.replace('width="512" height="512"','width="76" height="76"').replace('url(#g)','#0F7A58')}</div><span style="font-size:50px;font-weight:700;color:#fff;letter-spacing:-.01em">Biz<span style="color:#BFE3D3">Fin</span></span><span style="font-size:17px;font-weight:700;color:#BFE3D3;border:2px solid #BFE3D3;border-radius:9px;padding:2px 9px;letter-spacing:.08em;margin-top:-14px">ERP</span></div></body></html>`);
await p.screenshot({path:'logo-dark.png'});
await b.close(); })();
