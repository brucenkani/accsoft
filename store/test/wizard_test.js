/* Tests the plain-language parts of the "Connect to your office server" guide: what a person types becomes a clean address, real network
   failures become steps a non-technical person can follow, and the firewall command and the message for the team are right.
   Run: node store/test/wizard_test.js */
const net = require('net'), dns = require('dns'), path = require('path');
const D = require(path.join(__dirname, '..', '..', 'desk', 'app', 'server', 'diagnose.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
// what people type
const eq = (i, o) => ok(D.cleanUrl(i) === o, JSON.stringify(i) + ' -> ' + o);
eq('OFFICE-PC', 'https://office-pc:8780'); eq('OFFICE-PC:8780', 'https://office-pc:8780'); eq('192.168.1.20', 'https://192.168.1.20:8780'); eq('192.168.1.20:9000', 'https://192.168.1.20:9000');
eq('https://office-pc:8780/', 'https://office-pc:8780'); eq('  office-pc:8780  ', 'https://office-pc:8780'); eq('http://office-pc:8780', 'https://office-pc:8780'); eq('http://localhost:8780', 'http://localhost:8780'); eq('', null);
ok(D.addressProblem('') && D.addressProblem('office pc') && D.addressProblem('https://www.google.com') && D.addressProblem('www.myschool.co.zm'), 'empty, spaces and websites are refused with a plain message');
ok(D.addressProblem('OFFICE-PC:8780') === null && D.addressProblem('192.168.1.20:8780') === null && D.addressProblem('office-pc') === null, 'good addresses pass');
// real network failures
const real = {};
const closed = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => { const c = net.connect(p, '127.0.0.1'); c.on('error', e => res(e.code)); }); }); });
(async () => {
  real.refused = await closed(); ok(real.refused === 'ECONNREFUSED', 'a closed port gives ECONNREFUSED (' + real.refused + ')');
  real.name = await new Promise(res => dns.lookup('no-such-office-server.invalid', e => res(e && e.code))); ok(['ENOTFOUND', 'EAI_AGAIN'].includes(real.name), 'an unknown name gives ' + real.name);
  const all = {}; for (const c of ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ETIMEDOUT', 'timeout', 'EHOSTUNREACH', 'ENETUNREACH', 'ECONNRESET', 'notserver', 'SOMETHING_ELSE', '']) all[c] = D.explain(c, 'https://x:8780');
  ok(Object.values(all).every(e => e.title && e.steps.length >= 1 && e.steps.every(s => typeof s === 'string' && s.length > 20)), 'every failure has a title and plain steps');
  ok(/firewall/i.test(all.timeout.steps.join(' ')), 'a timeout points at the Windows firewall');
  ok(/Running/.test(all.ECONNREFUSED.steps.join(' ')), 'a refused connection says to check the server is Running');
  ok(/spelling/i.test(all.ENOTFOUND.steps.join(' ')) && /numbers/i.test(all.ENOTFOUND.steps.join(' ')), 'an unknown name suggests the spelling and the number address');
  ok(!/ECONN|ENOTFOUND|errno|socket|TLS|certificate/i.test(JSON.stringify(Object.values(all))), 'no technical words reach the person');
  // firewall and team message
  ok(D.firewallCommand(8780) === 'netsh advfirewall firewall add rule name="BizManager Company Server" dir=in action=allow protocol=TCP localport=8780 profile=private', 'firewall command allows only private networks');
  ok(/localport=9001 /.test(D.firewallCommand(9001)) && /localport=8780 /.test(D.firewallCommand('abc')), 'port is taken from the setting, with a safe default');
  ok(D.firewallSteps(8780).join(' ').includes('8780') && D.firewallSteps(8780).length >= 3, 'firewall steps name the port');
  const m = D.teamMessage({ addresses: ['https://OFFICE-PC:8780', 'https://192.168.1.20:8780'], code: 'AAAA-BBBB-CCCC-DDDD' });
  ok(m.includes('OFFICE-PC:8780') && m.includes('192.168.1.20:8780') && m.includes('AAAA-BBBB-CCCC-DDDD') && !/https:/.test(m), 'the team message has both addresses and the code, without https://');
  console.log(bad ? 'FAILED: ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
