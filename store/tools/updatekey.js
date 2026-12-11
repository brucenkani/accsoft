// Update signing key for installed programs.
//   node store/tools/updatekey.js new <folder>        makes a key pair; writes <folder>/update_private_key.txt and prints the public key
//   node store/tools/updatekey.js sign <update.json>  signs that file with the key in the environment variable UPDATE_PRIVATE_KEY
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const PRIV = '302e020100300506032b657004220420';
const [cmd, arg] = process.argv.slice(2);
if (cmd === 'new') {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64');
  const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
  fs.mkdirSync(arg, { recursive: true }); fs.writeFileSync(path.join(arg, 'update_private_key.txt'), seed + '\n', { mode: 0o600 });
  console.log(pub);
} else if (cmd === 'sign') {
  const seed = Buffer.from(String(process.env.UPDATE_PRIVATE_KEY || '').trim(), 'base64');
  if (seed.length !== 32) { console.error('UPDATE_PRIVATE_KEY is not set or is not valid.'); process.exit(1); }
  const key = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from(PRIV, 'hex'), seed]), format: 'der', type: 'pkcs8' });
  const m = JSON.parse(fs.readFileSync(arg, 'utf8')); delete m.sig; delete m.sig2;
  const canon = JSON.stringify({ version: m.version, file: m.file, size: m.size, sha256: m.sha256, released: m.released, notes: m.notes || '' });
  m.sig2 = crypto.sign(null, Buffer.from(canon), key).toString('base64url');
  fs.writeFileSync(arg, JSON.stringify(m, null, 1)); console.log('signed', arg, m.version);
} else { console.error('usage: updatekey.js new <folder> | sign <update.json>'); process.exit(1); }
