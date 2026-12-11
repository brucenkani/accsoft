// Makes the key pair that seals the programs (run once: node store/tools/sealkeys.js).
// Put the two values in the GitHub repository, never in a chat or a file in the repository:
//   Settings, Secrets and variables, Actions:  secret SEAL_PRIVATE_KEY   and   variable SEAL_PUBLIC_KEY
// Every installer built after that carries a signed list of its own files, and refuses a licence when a file was changed.
const c = require('crypto'); const k = c.generateKeyPairSync('ed25519');
console.log('SEAL_PRIVATE_KEY (secret):  ' + k.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'));
console.log('SEAL_PUBLIC_KEY (variable): ' + k.publicKey.export({ format: 'der', type: 'spki' }).subarray(12).toString('base64'));
