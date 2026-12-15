/* Plain-language help for connecting a computer to the company server. Pure functions, no Electron, so they can be tested.
   cleanUrl: what a person types ("OFFICE-PC", "192.168.1.20:8780", "https://office-pc:8780/") becomes one clean https address.
   explain:  what went wrong (a network error code) becomes a short title and the steps a non-technical person can follow.
   firewall: the plain steps, and the one command, that let the server through Windows Firewall. */
const isLoopHost = h => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(String(h || ''));
function cleanUrl(u) {
  u = String(u || '').trim().replace(/\/+$/, ''); if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    const x = new URL(u);
    if (x.protocol === 'http:' && !isLoopHost(x.hostname)) { const p = x.port; x.protocol = 'https:'; if (p) x.port = p; }
    if (!x.port && !/:\d+$/.test(u)) x.port = '8780';
    return x.origin;
  } catch (e) { return null; }
}
/* what to tell someone who typed something that cannot be an address */
function addressProblem(input) {
  const t = String(input || '').trim();
  if (!t) return 'Type the address of the server first. It looks like OFFICE-PC:8780 or 192.168.1.20:8780.';
  if (/\s/.test(t)) return 'An address has no spaces in it. It looks like OFFICE-PC:8780 or 192.168.1.20:8780.';
  if (!cleanUrl(t)) return 'That does not look like an address. It looks like OFFICE-PC:8780 or 192.168.1.20:8780.';
  if (/^www\./i.test(t) || /^([a-z]+:\/\/)?(www\.)?[a-z0-9-]+\.(com|org|net|co\.[a-z]{2})(:\d+)?(\/|$)/i.test(t)) return 'That looks like a website. The company server is a computer in your own office, with an address like OFFICE-PC:8780.';
  return null;
}
const COMMON = [
  'Check that the server computer is switched on and BizManager is open on it. The Company server page there should say Running.',
  'Check that this computer is on the same office network (the same Wi-Fi or cable) as the server computer.'];
function explain(code, url) {
  const where = url || 'that address';
  switch (code) {
    case 'ENOTFOUND': case 'EAI_AGAIN':
      return { kind: 'name', title: 'This computer cannot find the server by that name', steps: [
        'Check the spelling of the name. Names have no spaces.',
        'Try the number address instead. On the server computer, open BizManager, go to Company server and copy the address that starts with numbers, for example 192.168.1.20:8780.'].concat(COMMON.slice(1)) };
    case 'ECONNREFUSED':
      return { kind: 'refused', title: 'The server computer answered, but the company server is not running on that port', steps: [
        'On the server computer, open BizManager and go to Company server. It must say Running. If it does not, click Start the company server.',
        'Check the port number after the colon (for example :8780) is the same as the Port shown on the server computer.'] };
    case 'ETIMEDOUT': case 'timeout': case 'ESOCKETTIMEDOUT':
      return { kind: 'timeout', title: 'Nothing answered at ' + where + ' in time', steps: [
        'Most often this is Windows Firewall on the server computer blocking the connection. On the server computer, open the setup guide, go to the step called Let Windows allow the connection, and follow it.'].concat(COMMON) };
    case 'EHOSTUNREACH': case 'ENETUNREACH':
      return { kind: 'unreachable', title: 'This computer cannot reach that address on your network', steps: [COMMON[1], 'Check the number address is right. If the server computer was restarted, its number may have changed. Copy it again from the Company server page on the server computer.'] };
    case 'ECONNRESET': case 'EPIPE':
      return { kind: 'reset', title: 'The connection was cut off', steps: ['Try again in a moment.', 'If it keeps happening, restart BizManager on the server computer and try again.'] };
    case 'notserver':
      return { kind: 'notserver', title: 'Something answered, but it is not a BizManager company server', steps: ['Check the address and the port number. Copy them from the Company server page on the server computer.'] };
    default:
      return { kind: 'other', title: 'Could not connect to ' + where, steps: COMMON };
  }
}
const FIREWALL_NAME = 'BizManager Company Server';
function firewallCommand(port) { return 'netsh advfirewall firewall add rule name="' + FIREWALL_NAME + '" dir=in action=allow protocol=TCP localport=' + (parseInt(port, 10) || 8780) + ' profile=private'; }
function firewallSteps(port) {
  const p = parseInt(port, 10) || 8780;
  return [
    'When Windows first asked whether BizManager may use the network, you should have clicked Allow with Private networks ticked. If that box has gone, do this instead.',
    'Click the Windows Start button, type: command prompt. Right-click Command Prompt and choose Run as administrator. Choose Yes.',
    'Click inside the black window, paste the line below (right-click does this), and press Enter. It should say OK.',
    'The line allows port ' + p + ' on private networks only, not on public Wi-Fi.'];
}
/* the message the person on the server computer can paste into WhatsApp or an email for the team */
function teamMessage(o) {
  const addrs = (o.addresses || []).map(a => a.replace(/^https?:\/\//, ''));
  return ['To work on our company books together:', '1. Open BizManager on your computer.', '2. Go to Company server, then choose Guided setup, then Connect this computer to my office server.',
    '3. Type this address: ' + (addrs[0] || '') + (addrs[1] ? ' (or ' + addrs[1] + ')' : ''), '4. When it shows a security code, check that it is ' + (o.code || '') + ', then click Yes.', 'You need to be on the office network (the office Wi-Fi or cable).'].join('\n');
}
module.exports = { isLoopHost, cleanUrl, addressProblem, explain, firewallSteps, firewallCommand, teamMessage };
