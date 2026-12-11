// Signing helpers (Ed25519, the private key in desk/keys never ships in the desktop app).
const crypto=require('crypto'), fs=require('fs'), path=require('path');
let key;   // read on first use; the test suites point AFS_LICENCE_SK_FILE at a throwaway key (harness/testkeys.js)
const K=()=>key||(key=crypto.createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.from(fs.readFileSync(process.env.AFS_LICENCE_SK_FILE||path.join(__dirname,'../keys/licence_sk.b64'),'utf8').trim(),'base64')]),format:'der',type:'pkcs8'}));
const b64u=b=>Buffer.from(b).toString('base64url');
exports.sign=str=>crypto.sign(null,Buffer.from(str),K()).toString('base64url');
exports.licence=payload=>{ const j=JSON.stringify(payload); return b64u(j)+'.'+exports.sign(j); };
// Update manifest for download/latest.json:  node sign.js manifest <version> <exe> <out.json> [notes]
exports.manifest=(version,exe,notes)=>{ const buf=fs.readFileSync(exe); const m={version,file:'BizManager-Setup.exe',size:buf.length,sha256:crypto.createHash('sha256').update(buf).digest('hex'),released:Math.floor(Date.now()/1000),notes:notes||''};
  const canon=JSON.stringify({version:m.version,file:m.file,size:m.size,sha256:m.sha256,released:m.released,notes:m.notes||''});
  m.sig=exports.sign(canon);
  /* sig2: the desktop app (1.29.2 and later) accepts an update only when it is signed with the separate update key (desk/keys/update_sk.b64; a copy is kept in Administrator › Keys and backups and in the PC backup) */
  const uk=crypto.createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.from(fs.readFileSync(process.env.AFS_UPDATE_SK_FILE||path.join(__dirname,'../keys/update_sk.b64'),'utf8').trim(),'base64')]),format:'der',type:'pkcs8'});
  m.sig2=crypto.sign(null,Buffer.from(canon),uk).toString('base64url'); m.engine='electron 44.5.1'; return m; };
// Website release file site-latest.json:  AFS_SITE_UPDATE_KEY=<secret> node sign.js site <version> <BizManager-website-x.y.z.zip> <out.json> [notes]
// Signed with the website-update key (desk/tools/sitekey.js), never the licence key, and only if that key matches the
// public key in server/api/site-update-key.php. The signed body lists every file in the zip (the updater removes
// files under api/ that a release no longer has) and is kept as a string, so the PHP updater checks exactly the
// bytes that were signed.
const SEED_DER='302e020100300506032b657004220420';
const siteSeed=()=>{ const seed=Buffer.from(String(process.env.AFS_SITE_UPDATE_KEY||'').trim(),'base64'); if(seed.length!==32) throw new Error('AFS_SITE_UPDATE_KEY (the website-update key) is not set.'); return seed; };
exports.siteSigner=()=>{ const k=crypto.createPrivateKey({key:Buffer.concat([Buffer.from(SEED_DER,'hex'),siteSeed()]),format:'der',type:'pkcs8'}); return s=>crypto.sign(null,Buffer.from(s),k).toString('base64url'); };
exports.sitePublic=()=>crypto.createPublicKey(crypto.createPrivateKey({key:Buffer.concat([Buffer.from(SEED_DER,'hex'),siteSeed()]),format:'der',type:'pkcs8'})).export({format:'der',type:'spki'}).subarray(-32).toString('base64');
// names of the files in a zip, from its central directory
exports.zipNames=buf=>{ let e=buf.length-22; while(e>=0&&buf.readUInt32LE(e)!==0x06054b50) e--; if(e<0) throw new Error('not a zip file');
  const n=buf.readUInt16LE(e+10); let p=buf.readUInt32LE(e+16); const out=[];
  for(let i=0;i<n;i++){ if(buf.readUInt32LE(p)!==0x02014b50) throw new Error('broken zip directory'); const ln=buf.readUInt16LE(p+28), lx=buf.readUInt16LE(p+30), lc=buf.readUInt16LE(p+32);
    out.push(buf.subarray(p+46,p+46+ln).toString('utf8')); p+=46+ln+lx+lc; } return out; };
exports.siteManifest=(version,zip,notes,sign,files)=>{ sign=sign||exports.siteSigner(); const buf=fs.readFileSync(zip);
  const body=JSON.stringify({kind:'bizmanager-site',version,file:path.basename(zip),size:buf.length,sha256:crypto.createHash('sha256').update(buf).digest('hex'),released:Math.floor(Date.now()/1000),notes:notes||'',files:files||exports.zipNames(buf)});
  return {body,sig:sign(body)}; };
// Test licence for this computer's desktop app:  node sign.js testlic [plan] [days]
if(require.main===module){ const [cmd,...a]=process.argv.slice(2);
  if(cmd==='manifest'){ fs.writeFileSync(a[2],JSON.stringify(exports.manifest(a[0],a[1],a[3]),null,1)); console.log('wrote',a[2]); }
  if(cmd==='site'){ const pf=path.join(__dirname,'../../server/api/site-update-key.php'), m=/return '([A-Za-z0-9+/=]{44})';/.exec(fs.existsSync(pf)?fs.readFileSync(pf,'utf8'):'');
    if(!m){ console.error('server/api/site-update-key.php is missing: run "node desk/tools/sitekey.js new" and commit it.'); process.exit(1); }
    if(exports.sitePublic()!==m[1]){ console.error('The website-update key does not match the public key in server/api/site-update-key.php. Nothing was signed.'); process.exit(1); }
    fs.writeFileSync(a[2],JSON.stringify(exports.siteManifest(a[0],a[1],a[3]),null,1)); console.log('wrote',a[2]); }
  if(cmd==='testlic'){ const f=path.join(require('os').homedir(),'.config/BizManager/settings.json'); const s=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{};
    if(!s.deviceId) s.deviceId=crypto.randomBytes(16).toString('hex'); const now=Math.floor(Date.now()/1000); const days=Number(a[1]||60);
    s.licence=exports.licence({v:1,uid:'test',email:'tester@afs.test',name:'Tester',plan:a[0]||'group',planName:'Test plan',status:'active',until:now+days*86400,updatesUntil:null,limits:{companies:99,employees:999,tbClients:true,users:10,tills:2},device:s.deviceId,iat:now,checkBy:now+30*86400,site:'http://localhost:8770'});
    delete s.server; delete s.mode; delete s.connect;
    fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,JSON.stringify(s,null,2)); console.log('test licence written for device',s.deviceId); }
}
