// The Company Server's own TLS certificate: made once on the server computer (ECDSA P-256, self-signed, valid 10 years),
// with the computer's name and addresses in it. Desktop apps that connect pin its fingerprint the first time (the person
// checks it against the code shown on the server computer), so nobody else on the network can pretend to be the server.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const net = require('net');

function derLen(n) { if (n < 128) return Buffer.from([n]); const b = []; while (n > 0) { b.unshift(n & 255); n >>= 8; } return Buffer.from([0x80 | b.length, ...b]); }
function der(tag, body) { return Buffer.concat([Buffer.from([tag]), derLen(body.length), body]); }
function oid(s) { const p = s.split('.').map(Number); const out = [40 * p[0] + p[1]]; for (let i = 2; i < p.length; i++) { let v = p[i]; const st = [v & 127]; v >>= 7; while (v > 0) { st.unshift(128 | (v & 127)); v >>= 7; } out.push(...st); } return der(0x06, Buffer.from(out)); }
const seq = (...x) => der(0x30, Buffer.concat(x));
const utf8 = s => der(0x0c, Buffer.from(String(s), 'utf8'));
function time(d) { const p = n => String(n).padStart(2, '0'); const y = d.getUTCFullYear();
  const s = p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
  return y < 2050 ? der(0x17, Buffer.from(String(y).slice(2) + s)) : der(0x18, Buffer.from(String(y) + s)); }
function ipBytes(ip) { if (net.isIPv4(ip)) return Buffer.from(ip.split('.').map(Number)); if (net.isIPv6(ip)) { const full = ip.includes('::') ? (() => { const [a, b] = ip.split('::'); const A = a ? a.split(':') : [], B = b ? b.split(':') : []; return [...A, ...Array(8 - A.length - B.length).fill('0'), ...B]; })() : ip.split(':'); return Buffer.concat(full.map(h => { const v = parseInt(h || '0', 16); return Buffer.from([v >> 8, v & 255]); })); } return null; }

function makeCert(names, ips) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const cn = String(names[0] || 'BizManager Company Server').slice(0, 60);
  const subject = seq(der(0x31, seq(oid('2.5.4.3'), utf8(cn))), der(0x31, seq(oid('2.5.4.10'), utf8('BizManager Company Server'))));
  let serial = crypto.randomBytes(16); serial[0] &= 0x7f; if (!serial[0]) serial[0] = 1;
  const nb = new Date(Date.now() - 86400000), na = new Date(Date.now() + 86400000 * 3650);
  const alt = Buffer.concat([...new Set(names.filter(Boolean).map(n => String(n).toLowerCase()))].map(n => der(0x82, Buffer.from(n, 'ascii')))
    .concat([...new Set(ips)].map(ipBytes).filter(Boolean).map(b => der(0x87, b))));
  const exts = der(0xa3, seq(
    seq(oid('2.5.29.17'), der(0x04, seq(alt))),                                   // subject alternative names
    seq(oid('2.5.29.19'), der(0x01, Buffer.from([0xff])), der(0x04, seq())),      // basic constraints: not a CA
    seq(oid('2.5.29.37'), der(0x04, seq(oid('1.3.6.1.5.5.7.3.1'))))));             // for TLS servers
  const sigAlg = seq(oid('1.2.840.10045.4.3.2'));
  const tbs = seq(der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, serial), sigAlg, subject, seq(time(nb), time(na)), subject, publicKey.export({ type: 'spki', format: 'der' }), exts);
  const sig = crypto.sign('sha256', tbs, privateKey);
  const cert = seq(tbs, sigAlg, der(0x03, Buffer.concat([Buffer.from([0]), sig])));
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: '-----BEGIN CERTIFICATE-----\n' + cert.toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END CERTIFICATE-----\n' };
}
/* the fingerprint in the form Chromium reports it ("sha256/<base64>"), and a short code people can compare by eye */
function fingerprint(certPem) { const b64 = String(certPem).replace(/-----[^-]+-----|\s/g, ''); return 'sha256/' + crypto.createHash('sha256').update(Buffer.from(b64, 'base64')).digest('base64'); }
function shortCode(fp) { const h = Buffer.from(String(fp).replace(/^sha256\//, ''), 'base64').toString('hex').toUpperCase().slice(0, 16); return h.match(/.{4}/g).join('-'); }
/* the certificate kept in the server's data folder (made on first use, or again when the computer's name changed) */
function ensure(dataDir, names, ips) {
  const kf = path.join(dataDir, 'tls-key.pem'), cf = path.join(dataDir, 'tls-cert.pem'), mf = path.join(dataDir, 'tls.json');
  let meta = null; try { meta = JSON.parse(fs.readFileSync(mf, 'utf8')); } catch (e) {}
  const want = names.map(n => String(n).toLowerCase()).sort().join(',');
  if (!(meta && meta.names === want && fs.existsSync(kf) && fs.existsSync(cf))) {
    const c = makeCert(names, ips);
    fs.writeFileSync(kf, c.key, { mode: 0o600 }); fs.writeFileSync(cf, c.cert); fs.writeFileSync(mf, JSON.stringify({ names: want, made: new Date().toISOString() }));
  }
  const cert = fs.readFileSync(cf, 'utf8'); const fp = fingerprint(cert);
  return { key: fs.readFileSync(kf, 'utf8'), cert, fingerprint: fp, code: shortCode(fp) };
}
module.exports = { makeCert, fingerprint, shortCode, ensure };
