const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{ const app=await pw._electron.launch({executablePath:__dirname+'/elin/electron',args:['--no-sandbox',__dirname+'/app']}); const w=await app.firstWindow(); await w.waitForTimeout(2500);
 console.log(await w.evaluate(()=>Object.keys(REPORTS).join(',')+' | '+document.documentElement.outerHTML.includes('integrity:{g')+' '+location.href));
 await app.close(); })();
