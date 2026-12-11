const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright'); const fs=require('fs');
(async()=>{ const svg=fs.readFileSync(process.argv[2],'utf8'); const b=await chromium.launch(); const p=await b.newPage({viewport:{width:900,height:420}});
await p.setContent(`<html><body style="margin:0;background:#F4F6F3;font-family:'Segoe UI',Arial,sans-serif"><div style="display:flex;gap:28px;align-items:center;padding:30px">
<div style="width:256px;height:256px">${svg}</div><div style="width:96px;height:96px">${svg}</div><div style="width:48px;height:48px">${svg}</div><div style="width:24px;height:24px">${svg}</div><div style="width:16px;height:16px">${svg}</div>
<div style="display:flex;align-items:center;gap:12px;background:#fff;padding:14px 20px;border-radius:12px"><div style="width:40px;height:40px">${svg}</div><span style="font-size:26px;color:#12241d;letter-spacing:-.01em">Biz<b style="color:#0F6B52">Fin</b><sup style="font-size:10px;color:#6a7a72;margin-left:3px">ERP</sup></span></div>
<div style="display:flex;align-items:center;gap:12px;background:#0B3D2E;padding:14px 20px;border-radius:12px"><div style="width:40px;height:40px">${svg}</div><span style="font-size:26px;color:#fff">Biz<b style="color:#F2B84B">Fin</b></span></div></div></body></html>`);
await p.screenshot({path:process.argv[3]}); await b.close(); })();
