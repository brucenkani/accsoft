// Throwaway licence key pair for the test suites, so they never need the real key in desk/keys.
// runall.sh / rundesk.sh:  eval "$(node testkeys.js)"
const crypto=require('crypto'), fs=require('fs'), D='/tmp/claude-0/testkeys';
fs.mkdirSync(D,{recursive:true,mode:0o700});
if(!fs.existsSync(D+'/licence_sk.b64')){ const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(D+'/licence_sk.b64',privateKey.export({format:'der',type:'pkcs8'}).subarray(-32).toString('base64'),{mode:0o600});
  fs.writeFileSync(D+'/licence_pk.b64',publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64')); }
console.log(`export AFS_LICENCE_SK_FILE=${D}/licence_sk.b64 AFS_UPDATE_SK_FILE=${D}/licence_sk.b64 AFS_TEST_LICENCE_PK=${fs.readFileSync(D+'/licence_pk.b64','utf8').trim()}`);
