const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
const fs=require('fs'); const svg=fs.readFileSync('/home/claude/books/logo.svg','utf8');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:512,height:512}});
await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ','<svg width="512" height="512" ')}</body></html>`);
await p.screenshot({path:'/tmp/claude-0/logo512.png',omitBackground:true,clip:{x:0,y:0,width:512,height:512}}); await b.close(); })();
