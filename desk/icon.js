const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:512,height:512}});
await p.setContent(`<html><body style="margin:0;background:transparent"><svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<rect x="24" y="24" width="464" height="464" rx="96" fill="#173B7A"/>
<rect x="24" y="24" width="464" height="464" rx="96" fill="none" stroke="#0A4F3C" stroke-width="6"/>
<g fill="#EAF6F0"><rect x="112" y="128" width="288" height="30" rx="8"/><rect x="176" y="196" width="224" height="30" rx="8"/><rect x="232" y="264" width="168" height="30" rx="8"/></g>
<g fill="#FFFFFF"><rect x="112" y="336" width="288" height="16" rx="5"/><rect x="112" y="370" width="288" height="16" rx="5"/></g>
</svg></body></html>`);
await p.screenshot({path:'app/renderer/icon.png',omitBackground:true,clip:{x:0,y:0,width:512,height:512}}); await b.close(); })();
