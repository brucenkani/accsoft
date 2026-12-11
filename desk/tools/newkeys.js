// Makes the two signing keys for this firm's desktop app, once, and puts their PUBLIC halves into the app.
//   node desk/tools/newkeys.js <private folder outside the repository>
// licence key: signs licences; its private half goes to the website (api/licence-key.php in the release zip, which the server
//              moves out of public_html on first use).   update key: signs installers; its private half stays off the website.
// The private halves are never committed. Keep a copy somewhere safe: without them, new licences or updates cannot be signed
// for apps that are already installed.
const crypto=require('crypto'), fs=require('fs'), path=require('path');
const dir=process.argv[2]; if(!dir||path.resolve(dir).startsWith(path.resolve(__dirname,'../..')+path.sep)){ console.error('Give a folder outside the repository.'); process.exit(1); }
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const pub={};
for(const n of ['licence','update']){ const sk=path.join(dir,n+'_sk.b64');
  if(!fs.existsSync(sk)){ const {privateKey}=crypto.generateKeyPairSync('ed25519'); fs.writeFileSync(sk,privateKey.export({format:'der',type:'pkcs8'}).subarray(-32).toString('base64')+'\n',{mode:0o600}); console.log('made',n,'key'); }
  const k=crypto.createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),Buffer.from(fs.readFileSync(sk,'utf8').trim(),'base64')]),format:'der',type:'pkcs8'});
  pub[n]=crypto.createPublicKey(k).export({format:'der',type:'spki'}).subarray(-32).toString('base64'); }
const f=path.join(__dirname,'../app/licence.js'); let s=fs.readFileSync(f,'utf8');
s=s.replace(/(const PUBLIC_KEY = \(.*?\) \|\| ')[A-Za-z0-9+/=]{44}(';)/,(m,a,b)=>a+pub.licence+b).replace(/(const UPDATE_PUBLIC_KEY = \(.*?\) \|\| ')[A-Za-z0-9+/=]{44}(';)/,(m,a,b)=>a+pub.update+b);
if(!s.includes(pub.licence)||!s.includes(pub.update)){ console.error('Could not place the public keys in app/licence.js'); process.exit(1); }
fs.writeFileSync(f,s); console.log('licence public key',pub.licence); console.log('update public key ',pub.update);
