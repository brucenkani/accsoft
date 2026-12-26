<?php
/* Accounting Software admin area: orders and licences, support requests, the catalogue and installers, settings, the people
   who may sign in, and a record of what each of them did.

   Signing in: email and password (stored hashed), an optional authenticator-app code, a limit on wrong tries, a session
   that ends after 30 idle minutes or 12 hours, and a hidden token on every form so that no other site can act for a
   signed-in admin. The first owner is created at admin.php?p=setup with the admin_setup_code from the config file; the
   same code recovers an owner who is locked out. Leave admin_setup_code empty to switch that page off. */
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('X-Frame-Options: DENY'); header('X-Content-Type-Options: nosniff'); header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'self' 'unsafe-inline' " . cfg('site') . "; font-src https://fonts.gstatic.com; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
const IDLE = 1800; const LIFE = 43200; const COOKIE = 'as_admin';
$ME = 'admin.php'; $POST = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'; $p = (string)($_GET['p'] ?? 'dash'); $IP = (string)($_SERVER['REMOTE_ADDR'] ?? '');
$in = fn(string $k, int $n = 300) => trim(mb_substr(str_replace("\0", '', (string)($_POST[$k] ?? '')), 0, $n));

/* ---------- small helpers ---------- */
function one(string $sql, array $a = []) { $q = db()->prepare($sql); $q->execute($a); return $q->fetch() ?: null; }
function all(string $sql, array $a = []): array { $q = db()->prepare($sql); $q->execute($a); return $q->fetchAll(); }
function run(string $sql, array $a = []): void { db()->prepare($sql)->execute($a); }
function dt(?int $t): string { return $t ? gmdate('j M Y H:i', $t) : 'never'; }
function amount(array $o): string { return h($o['currency']) . ' ' . number_format($o['amount'] / 100, 2); }
function pname(string $id): string { return $id === 'suite-upgrade' ? 'Suite: modules added' : (product($id)['name'] ?? $id); }
function audit(?array $A, string $action, string $detail = ''): void { run('INSERT INTO audit (admin_id, who, action, detail, ip, t) VALUES (?,?,?,?,?,?)', [$A['id'] ?? 0, $A['email'] ?? '-', $action, mb_substr($detail, 0, 500), (string)($_SERVER['REMOTE_ADDR'] ?? ''), time()]); }
function go(string $to, string $msg = ''): void { if ($msg !== '') setcookie('as_flash', $msg, ['expires' => time() + 30, 'path' => cookie_path(), 'httponly' => true, 'samesite' => 'Strict', 'secure' => is_https()]); header('Location: admin.php' . $to, true, 303); exit; }
function is_https(): bool { return (($_SERVER['HTTPS'] ?? '') && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'; }
function cookie_path(): string { $d = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? '/'))), '/'); return $d === '' ? '/' : $d . '/'; }
function good_password(string $pw): ?string { return strlen($pw) < 12 ? 'Use at least 12 characters for the password.' : (strlen($pw) > 200 ? 'That password is too long.' : null); }
/* wrong tries are counted per address and per email; the answer never says which part was wrong */
function tries(string $k, int $secs): int { $r = one('SELECT COUNT(*) c FROM hits WHERE k = ? AND t > ?', [$k, time() - $secs]); return (int)$r['c']; }
function strike(string $k): void { run('INSERT INTO hits (k, t) VALUES (?, ?)', [$k, time()]); }
/* authenticator-app codes (TOTP, RFC 6238): 6 digits, 30 seconds, one step of clock drift allowed */
function b32(string $bin): string { $abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = ''; foreach (str_split($bin) as $c) $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT); $o = ''; foreach (str_split($bits, 5) as $ch) $o .= $abc[bindec(str_pad($ch, 5, '0'))]; return $o; }
function b32d(string $s): string { $abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = ''; foreach (str_split(strtoupper(preg_replace('/[^A-Za-z2-7]/', '', $s))) as $c) $bits .= str_pad(decbin(strpos($abc, $c)), 5, '0', STR_PAD_LEFT); $o = ''; foreach (str_split($bits, 8) as $b) if (strlen($b) === 8) $o .= chr(bindec($b)); return $o; }
function totp(string $secret, int $step): string { $h = hash_hmac('sha1', pack('N*', 0, $step), b32d($secret), true); $o = ord($h[19]) & 15; $n = ((ord($h[$o]) & 127) << 24 | ord($h[$o + 1]) << 16 | ord($h[$o + 2]) << 8 | ord($h[$o + 3])) % 1000000; return str_pad((string)$n, 6, '0', STR_PAD_LEFT); }
function totp_ok(string $secret, string $code): bool { $code = preg_replace('/\D/', '', $code); if (strlen($code) !== 6) return false; $s = intdiv(time(), 30); foreach ([0, -1, 1] as $d) if (hash_equals(totp($secret, $s + $d), $code)) return true; return false; }

/* ---------- the session ---------- */
function session_start_for(int $adminId, bool $pending): void {
    $tok = bin2hex(random_bytes(32));
    run('DELETE FROM sessions WHERE seen < ?', [time() - LIFE]);
    run('INSERT INTO sessions (id, admin_id, csrf, created, seen, ip, ua, pending) VALUES (?,?,?,?,?,?,?,?)', [hash('sha256', $tok), $adminId, bin2hex(random_bytes(24)), time(), time(), (string)($_SERVER['REMOTE_ADDR'] ?? ''), mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200), $pending ? 1 : 0]);
    setcookie(COOKIE, $tok, ['expires' => 0, 'path' => cookie_path(), 'httponly' => true, 'samesite' => 'Strict', 'secure' => is_https()]);
}
function session_now(): ?array {
    $tok = (string)($_COOKIE[COOKIE] ?? ''); if (!preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
    $s = one('SELECT * FROM sessions WHERE id = ?', [hash('sha256', $tok)]); if (!$s) return null;
    if ($s['seen'] < time() - IDLE || $s['created'] < time() - LIFE) { run('DELETE FROM sessions WHERE id = ?', [$s['id']]); return null; }
    run('UPDATE sessions SET seen = ? WHERE id = ?', [time(), $s['id']]); return $s;
}
function session_end(): void { $tok = (string)($_COOKIE[COOKIE] ?? ''); if ($tok) run('DELETE FROM sessions WHERE id = ?', [hash('sha256', $tok)]); setcookie(COOKIE, '', ['expires' => 1, 'path' => cookie_path(), 'httponly' => true, 'samesite' => 'Strict', 'secure' => is_https()]); }

/* ---------- the page frame ---------- */
function frame(string $title, string $inner, ?array $A = null, string $here = ''): string {
    $flash = (string)($_COOKIE['as_flash'] ?? ''); if ($flash !== '') setcookie('as_flash', '', ['expires' => 1, 'path' => cookie_path()]);
    $nav = '';
    if ($A) {
        $open = (int)one("SELECT COUNT(*) c FROM tickets WHERE status = 'open'")['c'];
        $items = [['dash', 'Overview'], ['analytics', 'Analytics'], ['orders', 'Orders and licences'], ['web', 'Web version'], ['tickets', 'Support' . ($open ? ' (' . $open . ')' : '')], ['products', 'Products']];
        if ($A['role'] === 'owner') array_push($items, ['settings', 'Settings'], ['admins', 'Admins'], ['audit', 'Activity']);
        $items[] = ['account', 'My account'];
        foreach ($items as [$k, $l]) $nav .= '<a href="admin.php?p=' . $k . '"' . ($here === $k ? ' aria-current="page"' : '') . '>' . h($l) . '</a>';
        $nav = '<nav class="an" aria-label="Admin">' . $nav . '<form method="post" action="admin.php?p=logout"><input type="hidden" name="csrf" value="' . h($A['csrf']) . '"><button class="lk" type="submit">Sign out</button></form></nav>';
    }
    $site = h(cfg_safe('site'));
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' . h($title) . ' | Admin</title><link rel="stylesheet" href="' . $site . '/style.css"><style>
.sheet::before{display:none}.ah{border-bottom:1px solid var(--rule);background:var(--card)}.ah .wrap{display:flex;gap:18px;align-items:center;min-height:58px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px}.ah b{font:700 1.05rem var(--disp)}
.an{display:flex;gap:4px 16px;flex-wrap:wrap;align-items:center;margin-left:auto;font-size:.93rem}.an a{color:var(--ink);text-decoration:none;font-weight:500;padding:4px 0}.an a[aria-current]{border-bottom:2px solid var(--green)}.an form{margin:0}
.lk{background:none;border:0;color:var(--blue);font:inherit;cursor:pointer;padding:0;text-decoration:underline}
main.wrap{padding-top:34px;padding-bottom:70px}main h1{font-size:2rem;margin-bottom:20px}main h2{font-size:1.3rem;margin:34px 0 12px}
table{border-collapse:collapse;width:100%;font-size:.93rem}th,td{text-align:left;padding:9px 12px 9px 0;border-bottom:1px solid var(--rule);vertical-align:top}th{color:var(--mute);font-weight:600;font-size:.84rem}td.n,th.n{text-align:right;font-family:var(--mono);white-space:nowrap}
.tw{overflow-x:auto}.kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px}.kp div{border:1px solid var(--rule);border-radius:12px;padding:16px;background:var(--card)}.kp b{display:block;font:500 1.6rem var(--mono);letter-spacing:-.03em}.kp span{color:var(--mute);font-size:.86rem}
.pill{display:inline-block;font-size:.78rem;font-weight:600;padding:2px 9px;border-radius:999px;background:var(--tint2);color:var(--ink)}.pill.bad{background:#F0766B;color:#2A0D0A}.pill.ok{background:var(--green);color:var(--paper)}
.flash{background:var(--tint);border-left:3px solid var(--green);padding:12px 16px;border-radius:0 8px 8px 0;margin-bottom:22px}.err{border-left-color:var(--red)}
.box{border:1px solid var(--rule);border-radius:12px;padding:20px;background:var(--card);max-width:640px}.row2{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:34px;align-items:start}@media(max-width:900px){.row2{grid-template-columns:1fr}}
.field select,.field textarea{width:100%;padding:11px 13px;border:1.5px solid var(--rule);border-radius:8px;font:400 1rem var(--text);background:var(--card);color:var(--ink)}.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.acts form{margin:0}
.btn.warn{background:var(--red);border-color:var(--red);color:#fff}.msg-s{background:var(--tint)}.m{border:1px solid var(--rule);border-radius:10px;padding:14px 16px;margin-bottom:12px;background:var(--card)}.m pre{white-space:pre-wrap;font:inherit;margin:8px 0 0}
code{font-family:var(--mono);font-size:.93em;user-select:all}.muted{color:var(--mute)}.search{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px}.search input,.search select{padding:9px 12px;border:1.5px solid var(--rule);border-radius:8px;font:400 .95rem var(--text);background:var(--card);color:var(--ink)}
</style></head><body><div class="sheet"><header class="ah"><div class="wrap"><b>Accounting Software admin</b> <a href="' . $site . '/" style="font-size:.9rem">View the store</a>' . $nav . '</div></header>' . ($A && pay_mode() === 'test' ? '<div style="background:#F6C945;color:#2A2100;padding:9px 0;font-weight:600"><div class="wrap" style="min-height:0;padding-top:0;padding-bottom:0">Paystack TEST mode is on: no real money is taken, and new orders are marked Test. Switch it off in Settings.</div></div>' : '') . '<main class="wrap">'
        . ($flash !== '' ? '<p class="flash" role="status">' . h($flash) . '</p>' : '') . '<h1>' . h($title) . '</h1>' . $inner . '</main></div></body></html>';
}
function fld(string $name, string $label, string $attrs = '', string $hint = ''): string { return '<div class="field"><label for="f-' . $name . '">' . h($label) . '</label><input id="f-' . $name . '" name="' . $name . '" ' . $attrs . '>' . ($hint ? '<small>' . h($hint) . '</small>' : '') . '</div>'; }
function oops(string $title, string $msg, ?array $A = null): void { http_response_code(400); echo frame($title, '<p class="flash err">' . h($msg) . '</p><p>Use your browser\'s Back button, correct it and try again.</p>', $A); exit; }

/* ---------- pages open to someone not signed in ---------- */
$S = session_now(); $A = null;
if ($S) { $A = one('SELECT * FROM admins WHERE id = ? AND disabled = 0', [$S['admin_id']]); if ($A) { $A['csrf'] = $S['csrf']; $A['sid'] = $S['id']; } else { session_end(); $S = null; } }
/* a sign-in form posted while an older session (or a half-finished one, waiting for the code) is still on the phone: start the sign-in over instead of refusing it */
if ($POST && $p === 'login' && isset($_POST['username'], $_POST['password'])) { if ($S) session_end(); $S = null; $A = null; }
if ($POST && $A && !hash_equals($A['csrf'], (string)($_POST['csrf'] ?? ''))) { http_response_code(403); echo frame('That page was open too long', '<p>Your sign-in changed since this page opened (you signed out, signed in somewhere else, or it sat idle). Nothing was saved.</p><p><a class="btn" href="admin.php?p=dash">Go back to the admin and try again</a></p>', null); exit; }
$CS = $A ? '<input type="hidden" name="csrf" value="' . h($A['csrf']) . '">' : '';
$count = (int)one('SELECT COUNT(*) c FROM admins')['c'];

if ($p === 'setup') {
    $code = (string)(cfg('admin_setup_code') ?? '');
    if ($code === '' || strlen($code) < 16) { http_response_code(404); echo frame('Setup is switched off', '<p>To create the first owner, or to recover a locked-out owner, put a long random <code>admin_setup_code</code> (16 characters or more) in the store config file, use this page, then remove the code again.</p>'); exit; }
    if ($POST) {
        if (tries('setup|' . $IP, 900) >= 5) oops('Setup', 'Too many tries. Wait 15 minutes.');
        if (!hash_equals($code, (string)($_POST['code'] ?? ''))) { strike('setup|' . $IP); oops('Setup', 'That setup code is not right.'); }
        $email = strtolower($in('email', 160)); $pw = (string)($_POST['password'] ?? ''); $un = strtolower($in('username', 40));
        if (!preg_match('/^[a-z0-9._-]{3,40}$/', $un)) oops('Setup', 'Choose a username of 3 to 40 letters, numbers, dots or dashes.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) oops('Setup', 'Enter a valid email address.');
        if ($e = good_password($pw)) oops('Setup', $e);
        $ex = one('SELECT * FROM admins WHERE username = ? OR email = ?', [$un, $email]);
        if ($ex) { run("UPDATE admins SET pass = ?, totp = '', disabled = 0, role = 'owner' WHERE id = ?", [password_hash($pw, PASSWORD_DEFAULT), $ex['id']]); run('DELETE FROM sessions WHERE admin_id = ?', [$ex['id']]); audit($ex, 'owner recovered with the setup code'); }
        else { run('INSERT INTO admins (email, username, name, pass, role, totp, created) VALUES (?,?,?,?,?,?,?)', [$email, $un, $in('name', 80) ?: 'Owner', password_hash($pw, PASSWORD_DEFAULT), 'owner', '', time()]); audit(['id' => 0, 'email' => $email], 'owner created with the setup code'); }
        go('?p=login', 'Done. Sign in, then remove admin_setup_code from the config file.');
    }
    echo frame($count ? 'Recover an owner' : 'Create the first owner', '<p style="max-width:60ch">' . ($count ? 'Enter the setup code from the config file and the owner\'s username and email. Their password is replaced and their authenticator code is switched off.' : 'This runs once. Enter the setup code from the store config file.') . '</p><form method="post" class="box" style="margin-top:18px">'
        . fld('code', 'Setup code', 'type="password" required autocomplete="off"') . fld('name', 'Your name', 'maxlength="80"') . fld('username', 'Username', 'required maxlength="40" autocomplete="username"', 'What you sign in with.') . fld('email', 'Email', 'type="email" required', 'For password resets and support notices.') . fld('password', 'Password', 'type="password" required minlength="12" autocomplete="new-password"', 'At least 12 characters.') . '<button class="btn" type="submit">Save</button></form>'); exit;
}
if ($p === 'forgot') {
    if ($POST) {
        if (tries('forgot|' . $IP, 3600) < 5) { strike('forgot|' . $IP);
            $u = one('SELECT * FROM admins WHERE email = ? AND disabled = 0', [strtolower($in('email', 160))]);
            if ($u) { $tok = bin2hex(random_bytes(32)); run('DELETE FROM resets WHERE admin_id = ? OR expires < ?', [$u['id'], time()]); run('INSERT INTO resets (id, admin_id, expires) VALUES (?,?,?)', [hash('sha256', $tok), $u['id'], time() + 1800]);
                send_mail($u['email'], 'Reset your admin password', "Someone asked to reset the admin password for this address.\r\n\r\nSet a new password within 30 minutes:\r\n" . rtrim((string)cfg('api_url'), '/') . "/admin.php?p=reset&k=$tok\r\n\r\nIf this was not you, ignore this email: nothing has changed.\r\n"); audit($u, 'password reset link requested'); } }
        go('?p=login', 'If that address belongs to an admin, a reset link has been emailed. It works for 30 minutes.');
    }
    echo frame('Reset your password', '<form method="post" class="box">' . fld('email', 'Your admin email', 'type="email" required autocomplete="username"') . '<button class="btn" type="submit">Email me a reset link</button> <a href="admin.php?p=login" style="margin-left:10px">Back to sign in</a></form>'); exit;
}
if ($p === 'reset') {
    $k = (string)($_GET['k'] ?? ''); $r = preg_match('/^[a-f0-9]{64}$/', $k) ? one('SELECT * FROM resets WHERE id = ? AND expires > ?', [hash('sha256', $k), time()]) : null;
    if (!$r) { http_response_code(400); echo frame('This link has expired', '<p>Ask for a new one.</p><p><a class="btn" href="admin.php?p=forgot">Reset your password</a></p>'); exit; }
    if ($POST) { $pw = (string)($_POST['password'] ?? ''); if ($e = good_password($pw)) oops('Set a new password', $e);
        run('UPDATE admins SET pass = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $r['admin_id']]); run('DELETE FROM resets WHERE admin_id = ?', [$r['admin_id']]); run('DELETE FROM sessions WHERE admin_id = ?', [$r['admin_id']]);
        audit(one('SELECT * FROM admins WHERE id = ?', [$r['admin_id']]), 'password set from an emailed link'); go('?p=login', 'Your password is set. Sign in.'); }
    echo frame('Set a new password', '<form method="post" class="box">' . fld('password', 'New password', 'type="password" required minlength="12" autocomplete="new-password"', 'At least 12 characters.') . '<button class="btn" type="submit">Save password</button></form>'); exit;
}
if ($p === 'login' || !$A || !empty($S['pending'])) {
    if ($A && empty($S['pending'])) go('?p=dash');
    if ($A && !empty($S['pending'])) {   // the password was right; the authenticator code is still owed
        if ($POST) { if (tries('totp|' . $A['id'], 900) >= 6) { session_end(); go('?p=login', 'Too many wrong codes. Sign in again in 15 minutes.'); }
            if (totp_ok((string)$A['totp'], (string)($_POST['code'] ?? ''))) { session_end(); session_start_for((int)$A['id'], false); run('UPDATE admins SET last_login = ? WHERE id = ?', [time(), $A['id']]); audit($A, 'signed in'); go('?p=dash'); }
            strike('totp|' . $A['id']); audit($A, 'wrong authenticator code'); go('?p=login', 'That code is not right. Try the next one.'); }
        echo frame('Enter your code', '<form method="post" class="box">' . $CS . fld('code', 'Code from your authenticator app', 'required inputmode="numeric" autocomplete="one-time-code" maxlength="8" autofocus') . '<button class="btn" type="submit">Continue</button></form>'); exit;
    }
    if ($POST && $p === 'login') {
        $email = strtolower($in('username', 160)); $pw = (string)($_POST['password'] ?? '');   // the username (an admin's email works too)
        if (tries('login|' . $IP, 900) >= 20 || tries('login|' . $email, 900) >= 5) go('?p=login', 'Too many wrong tries. Wait 15 minutes, or reset your password.');
        $u = $email === '' ? null : one("SELECT * FROM admins WHERE (username != '' AND username = ?) OR email = ?", [$email, $email]);
        $ok = password_verify($pw, $u['pass'] ?? '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG') && $u && !$u['disabled'];
        if (!$ok) { strike('login|' . $IP); strike('login|' . $email); audit(['id' => $u['id'] ?? 0, 'email' => $email], 'failed sign-in'); go('?p=login', 'That username and password do not match an admin.'); }
        if (password_needs_rehash($u['pass'], PASSWORD_DEFAULT)) run('UPDATE admins SET pass = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
        if ((string)$u['totp'] !== '') { session_start_for((int)$u['id'], true); go('?p=login'); }
        session_start_for((int)$u['id'], false); run('UPDATE admins SET last_login = ? WHERE id = ?', [time(), $u['id']]); audit($u, 'signed in'); go('?p=dash');
    }
    if (!$count) { echo frame('No admin yet', '<p>Create the first owner at <a href="admin.php?p=setup">admin.php?p=setup</a>, using the <code>admin_setup_code</code> from the store config file.</p>'); exit; }
    http_response_code($p === 'login' ? 200 : 401);
    echo frame('Sign in', '<form method="post" action="admin.php?p=login" class="box">' . fld('username', 'Username', 'required autocomplete="username" autofocus') . fld('password', 'Password', 'type="password" required autocomplete="current-password"') . '<button class="btn" type="submit">Sign in</button> <a href="admin.php?p=forgot" style="margin-left:10px">Forgot your password?</a></form>'); exit;
}

/* ---------- signed in from here on ---------- */
$OWNER = $A['role'] === 'owner';
if (in_array($p, ['settings', 'admins', 'audit'], true) && !$OWNER) { http_response_code(403); echo frame('Owners only', '<p>Ask an owner to do this.</p>', $A); exit; }
if ($p === 'logout') { if ($POST) { audit($A, 'signed out'); session_end(); } header('Location: ' . cfg('site') . '/portal.html', true, 303); exit; }

if ($p === 'analytics') { require __DIR__ . '/analytics_view.php'; }

if ($p === 'dash') {
    $since = fn(int $s) => all("SELECT currency, COUNT(*) n, SUM(amount) a FROM orders WHERE created > ? AND status != 'refunded' AND amount > 0 GROUP BY currency", [time() - $s]);
    $cell = function (array $rows) { if (!$rows) return '<b>0</b>'; return implode('', array_map(fn($r) => '<b>' . h($r['currency']) . ' ' . number_format($r['a'] / 100, 0) . '</b><span>' . (int)$r['n'] . ' order' . ($r['n'] == 1 ? '' : 's') . '</span> ', $rows)); };
    $n = fn(string $sql, array $a = []) => (int)one($sql, $a)['c'];
    $kp = '<div class="kp"><div>' . $cell($since(86400)) . '<span><br>Last 24 hours</span></div><div>' . $cell($since(7 * 86400)) . '<span><br>Last 7 days</span></div><div>' . $cell($since(30 * 86400)) . '<span><br>Last 30 days</span></div><div>' . $cell($since(time())) . '<span><br>All time</span></div>'
        . '<div><b>' . $n("SELECT COUNT(*) c FROM tickets WHERE status = 'open'") . '</b><span>Support requests waiting for you</span></div><div><b>' . $n('SELECT COUNT(*) c FROM activations') . '</b><span>Computers activated</span></div></div>';
    $by = all("SELECT product, COUNT(*) n, SUM(amount) a, MAX(currency) currency FROM orders WHERE status != 'refunded' GROUP BY product ORDER BY n DESC");
    $t1 = '<div class="tw"><table><tr><th>Product</th><th class="n">Licences</th><th class="n">Taken</th></tr>' . implode('', array_map(fn($r) => '<tr><td>' . h(pname($r['product'])) . '</td><td class="n">' . (int)$r['n'] . '</td><td class="n">' . h($r['currency']) . ' ' . number_format($r['a'] / 100, 2) . '</td></tr>', $by)) . '</table></div>';
    $rec = all('SELECT * FROM orders ORDER BY id DESC LIMIT 8');
    $t2 = '<div class="tw"><table><tr><th>When</th><th>Buyer</th><th>Product</th><th class="n">Paid</th></tr>' . implode('', array_map(fn($o) => '<tr><td>' . dt((int)$o['created']) . '</td><td><a href="admin.php?p=order&id=' . (int)$o['id'] . '">' . h($o['name']) . '</a></td><td>' . h(pname($o['product'])) . '</td><td class="n">' . amount($o) . '</td></tr>', $rec)) . '</table></div>';
    $warn = ''; foreach (catalog()['products'] ?? [] as $pr) if (empty($pr['addonOf']) && !is_file(rtrim((string)cfg('installers'), '/') . '/' . $pr['id'] . '/' . $pr['setup'])) { $warn = '<p class="flash err">Some installers are not on the server yet, so buyers of those tools cannot download. See <a href="admin.php?p=products">Products</a>.</p>'; break; }
    if ((string)(cfg('admin_setup_code') ?? '') !== '') $warn .= '<p class="flash err">The config file still holds an admin_setup_code. Remove it now that an owner exists.</p>';
    echo frame('Overview', $warn . $kp . '<h2>Sales by product</h2>' . ($by ? $t1 : '<p class="muted">No orders yet.</p>') . '<h2>Latest orders</h2>' . ($rec ? $t2 : '<p class="muted">No orders yet.</p>'), $A, 'dash'); exit;
}

if ($p === 'orders') {
    $q = trim((string)($_GET['q'] ?? '')); $pf = (string)($_GET['product'] ?? ''); $w = ['1=1']; $a = [];
    if ($q !== '') { $nk = norm_key($q); $w[] = '(name LIKE ? OR email LIKE ? OR reference LIKE ?' . (strlen($nk) >= 4 ? " OR REPLACE(lkey, '-', '') LIKE ?" : '') . ')'; array_push($a, "%$q%", "%$q%", "%$q%"); if (strlen($nk) >= 4) $a[] = "%$nk%"; }
    if ($pf !== '') { $w[] = 'product = ?'; $a[] = $pf; }
    $rows = all('SELECT o.*, (SELECT COUNT(*) FROM activations x WHERE x.order_id = o.id) acts FROM orders o WHERE ' . implode(' AND ', $w) . ' ORDER BY id DESC LIMIT 200', $a);
    $opts = '<option value="">All products</option>'; foreach (catalog()['products'] ?? [] as $pr) $opts .= '<option value="' . h($pr['id']) . '"' . ($pf === $pr['id'] ? ' selected' : '') . '>' . h($pr['name']) . '</option>';
    $st = fn($o) => ($o['status'] === 'active' ? '<span class="pill ok">Active</span>' : '<span class="pill bad">' . h(ucfirst($o['status'])) . '</span>') . (!empty($o['test']) ? ' <span class="pill" style="background:#F6C945;color:#2A2100">Test</span>' : '');
    $t = '<div class="tw"><table><tr><th>When</th><th>Buyer</th><th>Product</th><th>Licence key</th><th class="n">Paid</th><th class="n">Computers</th><th>Status</th></tr>' . implode('', array_map(fn($o) => '<tr><td>' . dt((int)$o['created']) . '</td><td><a href="admin.php?p=order&id=' . (int)$o['id'] . '">' . h($o['name']) . '</a><br><span class="muted">' . h($o['email']) . '</span></td><td>' . h(pname($o['product'])) . (($o['plan'] ?? 'own') === 'rent' ? '<br><span class="muted">Rental, paid to ' . gmdate('j M Y', (int)$o['expires']) . (!empty($o['sub_off']) ? ', cancelled' : '') . '</span>' : '') . '</td><td><code>' . h($o['lkey']) . '</code></td><td class="n">' . amount($o) . '</td><td class="n">' . (int)$o['acts'] . '</td><td>' . $st($o) . '</td></tr>', $rows)) . '</table></div>';
    echo frame('Orders and licences', '<form class="search" method="get"><input type="hidden" name="p" value="orders"><input name="q" value="' . h($q) . '" placeholder="Name, email, reference or key" aria-label="Search" size="34"><select name="product" aria-label="Product">' . $opts . '</select><button class="btn sm" type="submit">Search</button><a class="btn sm ghost" href="admin.php?p=issue">Issue a licence by hand</a></form>'
        . ($rows ? $t : '<p class="muted">Nothing matches.</p>') . (count($rows) === 200 ? '<p class="muted">Showing the latest 200. Search to narrow it down.</p>' : ''), $A, 'orders'); exit;
}

if ($p === 'order') {
    $o = one('SELECT * FROM orders WHERE id = ?', [(int)($_GET['id'] ?? 0)]); if (!$o) { http_response_code(404); echo frame('Order not found', '<p><a href="admin.php?p=orders">Back to orders</a></p>', $A, 'orders'); exit; }
    if ($POST) {
        $do = $in('do', 30); $back = '?p=order&id=' . $o['id'];
        if ($do === 'save') { $email = $in('email', 160); if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) oops('Order', 'Enter a valid email address.', $A); $name = $in('name', 120) ?: $o['name'];
            run('UPDATE orders SET name = ?, email = ?, note = ?, basis = ? WHERE id = ?', [$name, $email, $in('note', 1000), basis_of($in('basis', 10)), $o['id']]); audit($A, 'order details changed', $o['reference']); go($back, 'Saved. Computers already activated keep the old name until they activate again.'); }
        if ($do === 'resend') { $okm = send_order_mail($o); if ($okm) run('UPDATE orders SET mailed = 1 WHERE id = ?', [$o['id']]); audit($A, 'licence email resent', $o['reference']); go($back, $okm ? 'The licence email was sent again to ' . $o['email'] . '.' : 'The email could not be sent. Check the mail settings in the config file.'); }
        if (in_array($do, ['revoke', 'refund', 'reinstate'], true)) { $ns = ['revoke' => 'revoked', 'refund' => 'refunded', 'reinstate' => 'active'][$do]; run('UPDATE orders SET status = ? WHERE id = ?', [$ns, $o['id']]); audit($A, 'licence ' . $ns, $o['reference']);
            go($back, $do === 'reinstate' ? 'The licence is active again.' : 'The licence is ' . $ns . '. It can no longer be activated or downloaded. Computers already activated keep working, because the tools run offline.' . ($do === 'refund' ? ' Send the money back from your Paystack dashboard: this page does not move money.' : '')); }
        if ($do === 'modules' && $o['product'] === 'suite') { $ids = suite_modules(array_map('strval', (array)($_POST['mod'] ?? []))); run('UPDATE orders SET modules = ? WHERE id = ?', [implode(',', $ids), $o['id']]); audit($A, 'suite modules changed', $o['reference'] . ': ' . implode(', ', $ids)); go($back, 'Modules saved. The buyer switches them on by entering the key again under Licence. A computer that is already activated keeps the modules it had until then.'); }
        if ($do === 'unbind') { run('DELETE FROM activations WHERE id = ? AND order_id = ?', [(int)($_POST['act'] ?? 0), $o['id']]); audit($A, 'computer removed from licence', $o['reference']); go($back, 'That computer no longer counts against the licence.'); }
        if ($do === 'erase') {   // a privacy request to delete: the payment record stays for tax, everything that names the person goes
            if (empty($_POST['sure'])) oops('Order', 'Tick the box to confirm. Erasing cannot be undone.', $A);
            run('DELETE FROM messages WHERE ticket_id IN (SELECT id FROM tickets WHERE order_id = ?)', [$o['id']]); run('DELETE FROM tickets WHERE order_id = ?', [$o['id']]);
            run('DELETE FROM activations WHERE order_id = ?', [$o['id']]); run('DELETE FROM psessions WHERE order_id = ?', [$o['id']]);
            run("UPDATE orders SET name = 'Erased on request', email = '', note = ? WHERE id = ?", ['Personal details erased ' . gmdate('Y-m-d') . ' on request.', $o['id']]);
            audit($A, 'personal details erased', $o['reference']); go($back, 'The name, email address, computers and support requests of this order were erased. The payment record is kept for tax.'); }
        if ($do === 'unbind_all') { run('DELETE FROM activations WHERE order_id = ?', [$o['id']]); audit($A, 'all computers removed from licence', $o['reference']); go($back, 'All computers were removed. The buyer can activate afresh.'); }
        go($back);
    }
    $acts = all('SELECT * FROM activations WHERE order_id = ? ORDER BY id', [$o['id']]); $tix = all('SELECT * FROM tickets WHERE order_id = ? ORDER BY id DESC', [$o['id']]); $max = (int)(setting('max_devices') ?: 4);
    $btn = fn(string $do, string $label, string $cls = 'ghost', string $extra = '') => '<form method="post">' . $CS . '<input type="hidden" name="do" value="' . $do . '">' . $extra . '<button class="btn sm ' . $cls . '" type="submit">' . h($label) . '</button></form>';
    $left = '<div class="tw"><table><tr><th>Product</th><td>' . h(pname($o['product'])) . '</td></tr><tr><th>Licence key</th><td><code>' . h($o['lkey']) . '</code></td></tr><tr><th>Status</th><td>' . ($o['status'] === 'active' ? '<span class="pill ok">Active</span>' : '<span class="pill bad">' . h(ucfirst($o['status'])) . '</span>') . '</td></tr><tr><th>Paid</th><td>' . amount($o) . '</td></tr><tr><th>Payment reference</th><td><code>' . h($o['reference']) . '</code></td></tr><tr><th>Bought</th><td>' . dt((int)$o['created']) . ' UTC</td></tr><tr><th>Licence email</th><td>' . ($o['mailed'] ? 'Sent' : 'Not sent') . '</td></tr><tr><th>Basis of the books</th><td>' . h(basis_name($o)) . '</td></tr><tr><th>Terms accepted</th><td>' . (!empty($o['consent']) ? 'Version ' . h($o['consent']) . ', with the request for immediate supply' : '<span class="muted">Not recorded</span>') . '</td></tr></table></div>'
        . '<div class="acts">' . $btn('resend', 'Send the licence email again') . ($o['status'] === 'active' ? $btn('revoke', 'Revoke licence', 'warn') . $btn('refund', 'Mark as refunded', 'warn') : $btn('reinstate', 'Make active again')) . '</div>'
        . '<h2>Computers (' . count($acts) . ' of ' . $max . ')</h2>' . ($acts ? '<div class="tw"><table><tr><th>Computer</th><th>Activated</th><th></th></tr>' . implode('', array_map(fn($x) => '<tr><td>' . h($x['device_name']) . '<br><span class="muted">' . h(substr($x['device'], 0, 12)) . '…</span></td><td>' . dt((int)$x['created']) . '</td><td>' . $btn('unbind', 'Remove', 'ghost', '<input type="hidden" name="act" value="' . (int)$x['id'] . '">') . '</td></tr>', $acts)) . '</table></div><div class="acts">' . $btn('unbind_all', 'Remove all computers') . '</div>' : '<p class="muted">Not activated on any computer yet.</p>')
        . '<h2>Support requests</h2>' . ($tix ? '<ul>' . implode('', array_map(fn($t) => '<li><a href="admin.php?p=ticket&id=' . (int)$t['id'] . '">' . h($t['subject']) . '</a> <span class="muted">(' . h($t['status']) . ')</span></li>', $tix)) . '</ul>' : '<p class="muted">None.</p>');
    if ($o['product'] === 'suite') { $has = order_modules($o); $boxes = ''; foreach (catalog()['products'] ?? [] as $pr) if (!in_array($pr['id'], ['erp', 'suite'], true) && ($pr['status'] ?? '') === 'available') $boxes .= '<label style="display:block;padding:3px 0"><input type="checkbox" name="mod[]" value="' . h($pr['id']) . '"' . (in_array($pr['id'], $has, true) ? ' checked' : '') . '> ' . h($pr['name']) . (!empty($pr['addonOf']) ? ' <span class="muted">(add-on)</span>' : '') . '</label>';
        $left .= '<h2>Modules in this system (' . count($has) . ')</h2><form method="post">' . $CS . '<input type="hidden" name="do" value="modules">' . $boxes . '<div class="acts"><button class="btn sm" type="submit">Save modules</button></div></form>'; }
    if ($o['product'] === 'suite-upgrade') $left .= '<h2>Modules added</h2><p>' . h(implode(', ', array_map('pname', order_modules($o)))) . '</p><p class="muted">' . h($o['note'] ?? '') . '</p>';
    $right = '<form method="post" class="box">' . $CS . '<input type="hidden" name="do" value="save">' . fld('name', 'Licensed to', 'required maxlength="120" value="' . h($o['name']) . '"') . fld('email', 'Email', 'type="email" maxlength="160" value="' . h($o['email']) . '"') . '<div class="field"><label for="f-basis">Basis of the books</label><select id="f-basis" name="basis"><option value="ifrs"' . (basis_of($o['basis'] ?? '') === 'ifrs' ? ' selected' : '') . '>IFRS (full IFRS or IFRS for SMEs)</option><option value="usgaap"' . (basis_of($o['basis'] ?? '') === 'usgaap' ? ' selected' : '') . '>US GAAP</option></select><small>Takes effect on a computer when the key is entered again under Licence.</small></div>'
        . '<div class="field"><label for="f-note">Note (only admins see it)</label><textarea id="f-note" name="note" rows="4" maxlength="1000">' . h($o['note'] ?? '') . '</textarea></div><button class="btn sm" type="submit">Save</button></form>';
    echo frame($o['name'], '<p style="margin:-10px 0 20px"><a href="admin.php?p=orders">All orders</a></p><div class="row2"><div>' . $left . '</div><div>' . $right
        . '<form method="post" class="box" style="margin-top:18px">' . $CS . '<input type="hidden" name="do" value="erase"><h3 style="margin:0 0 8px">Privacy request: erase personal details</h3><p class="muted" style="margin:0 0 12px">Use when the buyer asks for their information to be deleted. Removes the name, email address, activated computers and support requests. The payment record is kept for tax. The key can then no longer be looked up by email, so revoke or refund the licence first if that applies.</p><label style="display:flex;gap:8px;align-items:flex-start;margin-bottom:12px"><input type="checkbox" name="sure" value="1" required> <span>This cannot be undone.</span></label><button class="btn sm warn" type="submit">Erase personal details</button></form></div></div>', $A, 'orders'); exit;
}

if ($p === 'issue') {
    if ($POST) { $pr = product($in('product', 40)); $name = $in('name', 120); $email = $in('email', 160);
        if (!$pr) oops('Issue a licence', 'Choose a product.', $A); if (mb_strlen($name) < 2) oops('Issue a licence', 'Enter who the licence is for.', $A); if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) oops('Issue a licence', 'Enter a valid email address.', $A);
        $ref = 'MANUAL-' . strtoupper(new_token(10)); $mods = $pr['id'] === 'suite' ? implode(',', suite_modules(array_map('strval', (array)($_POST['mod'] ?? [])))) : '';
        if ($pr['id'] === 'suite' && $mods === '') oops('Issue a licence', 'Tick the modules for the Suite.', $A);
        run('INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, note, modules, basis) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [$ref, $pr['id'], $name, $email, 0, (string)cfg('charge_currency'), new_key(), time(), $in('note', 1000), $mods, basis_of($in('basis', 10))]);
        if (($_POST['plan'] ?? '') === 'rent') { $mo = max(1, min(36, (int)($_POST['months'] ?? 1))); run("UPDATE orders SET plan = 'rent', expires = ? WHERE reference = ?", [time() + $mo * (int)rent_cfg()['days'] * 86400, $ref]); }
        $o = one('SELECT * FROM orders WHERE reference = ?', [$ref]); $sent = !empty($_POST['send']) && $email !== '' && send_order_mail($o); if ($sent) run('UPDATE orders SET mailed = 1 WHERE id = ?', [$o['id']]);
        audit($A, 'licence issued by hand', $ref . ' ' . $pr['id'] . ' for ' . $name); go('?p=order&id=' . $o['id'], 'The licence was issued.' . ($sent ? ' The buyer has been emailed.' : '')); }
    $opts = ''; foreach (catalog()['products'] ?? [] as $pr) $opts .= '<option value="' . h($pr['id']) . '">' . h($pr['name']) . '</option>';
    echo frame('Issue a licence by hand', '<p style="max-width:60ch">For a replacement, a gift, a bank-transfer sale or your own testing. No payment is recorded.</p><form method="post" class="box" style="margin-top:18px">' . $CS . '<div class="field"><label for="f-plan">Plan</label><select id="f-plan" name="plan"><option value="own">Own it (paid once)</option><option value="rent">Monthly rental</option></select><small>For a rental, how many months it covers from today:</small><input name="months" value="1" style="max-width:80px"></div><div class="field"><label for="f-product">Product</label><select id="f-product" name="product">' . $opts . '</select></div>' . '<details style="margin:0 0 14px"><summary>Modules, for an ' . h(pname('suite')) . ' licence</summary><div style="padding:8px 0">' . implode('', array_map(fn($pr) => (in_array($pr['id'], ['erp', 'suite'], true) || ($pr['status'] ?? '') !== 'available') ? '' : '<label style="display:block;padding:3px 0"><input type="checkbox" name="mod[]" value="' . h($pr['id']) . '"> ' . h($pr['name']) . '</label>', catalog()['products'] ?? [])) . '</div></details>'
        . fld('name', 'Licensed to', 'required maxlength="120"') . fld('email', 'Email', 'type="email" maxlength="160"')
        . '<div class="field"><label for="f-basis">Basis of the books</label><select id="f-basis" name="basis"><option value="ifrs">IFRS (full IFRS or IFRS for SMEs)</option><option value="usgaap">US GAAP</option></select></div>'
        . '<div class="field"><label for="f-note">Note (why it was issued)</label><textarea id="f-note" name="note" rows="3" maxlength="1000"></textarea></div><p><label><input type="checkbox" name="send" value="1" checked> Email the key and download link to the buyer</label></p><button class="btn" type="submit">Issue licence</button></form>', $A, 'orders'); exit;
}

if ($p === 'webrestore') {   // put a company back to one of its daily copies (the current books are kept as a copy first)
    if ($POST) { $b = one('SELECT * FROM web_backups WHERE id = ?', [(int)($_POST['b'] ?? 0)]);
        if (!$b) go('?p=web', 'That copy no longer exists.');
        run("INSERT INTO web_backups (company_id, taken, rev, size, data) SELECT id, ?, rev, size, data FROM web_companies WHERE id = ?", [time(), $b['company_id']]);
        run('UPDATE web_companies SET data = ?, size = ?, rev = rev + 1, updated = ?, deleted = 0 WHERE id = ?', [$b['data'], $b['size'], time(), $b['company_id']]);
        audit($A, 'restored a web company from the copy of ' . dt((int)$b['taken'])); go('?p=web', 'Restored. The person sees it the next time they open the company.'); }
    go('?p=web');
}
if ($p === 'web') {
    $us = all("SELECT u.id, u.email, u.created, u.last_login, (SELECT COUNT(*) FROM web_companies c WHERE c.user_id = u.id AND c.deleted = 0) n, (SELECT COALESCE(SUM(size),0) FROM web_companies c WHERE c.user_id = u.id AND c.deleted = 0) bytes, (SELECT MAX(updated) FROM web_companies c WHERE c.user_id = u.id) saved FROM web_users u ORDER BY COALESCE(u.last_login, u.created) DESC LIMIT 300");
    $tot = one("SELECT COUNT(*) n, COALESCE(SUM(size),0) b FROM web_companies WHERE deleted = 0");
    $rows = implode('', array_map(fn($u) => '<tr><td>' . h($u['email']) . '</td><td class="n">' . (int)$u['n'] . '</td><td class="n">' . number_format($u['bytes'] / 1048576, 2) . ' MB</td><td>' . dt($u['saved'] ? (int)$u['saved'] : null) . '</td><td>' . dt($u['last_login'] ? (int)$u['last_login'] : null) . '</td></tr>', $us));
    $cos = all("SELECT c.id, c.name, c.deleted, u.email FROM web_companies c JOIN web_users u ON u.id = c.user_id ORDER BY c.updated DESC LIMIT 200"); $crow = '';
    foreach ($cos as $c) { $bk = all('SELECT id, taken, size FROM web_backups WHERE company_id = ? ORDER BY taken DESC', [$c['id']]);
        $o = implode('', array_map(fn($b) => '<option value="' . (int)$b['id'] . '">' . h(dt((int)$b['taken'])) . ', ' . number_format($b['size'] / 1024, 0) . ' KB</option>', $bk));
        $crow .= '<tr><td>' . h($c['name']) . ($c['deleted'] ? ' (deleted)' : '') . '</td><td>' . h($c['email']) . '</td><td>' . ($bk ? '<form method="post" action="admin.php?p=webrestore" onsubmit="return confirm(\'Put this company back to that copy? The books as they are now are kept as another copy first.\')">' . $CS . '<select name="b" aria-label="Copy">' . $o . '</select> <button class="btn sm ghost" type="submit">Restore</button></form>' : 'No copies yet') . '</td></tr>'; }
    echo frame('Web version', '<p>' . count($us) . ' people have signed up. ' . (int)$tot['n'] . ' companies are held, using ' . number_format($tot['b'] / 1048576, 2) . ' MB in all. It is at <a href="' . h(web_url()) . '/">' . h(web_url()) . '</a>. The books themselves are not shown here.</p>'
        . '<div class="tw"><table><tr><th>Email</th><th class="n">Companies</th><th class="n">Space used</th><th>Last saved</th><th>Last sign-in</th></tr>' . ($rows ?: '<tr><td colspan="5">Nobody has signed in to the web version yet.</td></tr>') . '</table></div><h2 style="font-size:1.3rem;margin:28px 0 8px">Daily copies</h2><p>A copy is taken each day for companies that changed, and kept for 30 days.</p><div class="tw"><table><tr><th>Company</th><th>Owner</th><th>Restore to</th></tr>' . ($crow ?: '<tr><td colspan="3">No companies yet.</td></tr>') . '</table></div>', $A, 'web'); exit;
}
if ($p === 'tickets') {
    $f = (string)($_GET['s'] ?? 'open'); if (!in_array($f, ['open', 'answered', 'closed', 'all'], true)) $f = 'open';
    $rows = all('SELECT t.*, o.name oname, o.product FROM tickets t LEFT JOIN orders o ON o.id = t.order_id ' . ($f === 'all' ? '' : 'WHERE t.status = ?') . ' ORDER BY t.updated DESC LIMIT 300', $f === 'all' ? [] : [$f]);
    $tabs = ''; foreach (['open' => 'Waiting for you', 'answered' => 'Answered', 'closed' => 'Closed', 'all' => 'All'] as $k => $l) $tabs .= '<a class="chip' . ($f === $k ? ' on' : '') . '" style="text-decoration:none" href="admin.php?p=tickets&s=' . $k . '">' . $l . '</a>';
    $t = '<div class="tw"><table><tr><th>Request</th><th>Buyer</th><th>Product</th><th>Status</th><th>Updated</th></tr>' . implode('', array_map(fn($r) => '<tr><td><a href="admin.php?p=ticket&id=' . (int)$r['id'] . '">S-' . str_pad((string)$r['id'], 5, '0', STR_PAD_LEFT) . ' ' . h($r['subject']) . '</a></td><td>' . h($r['oname']) . '</td><td>' . h(pname((string)$r['product'])) . '</td><td><span class="pill' . ($r['status'] === 'open' ? ' bad' : '') . '">' . h($r['status'] === 'open' ? 'Waiting' : ucfirst($r['status'])) . '</span></td><td>' . dt((int)$r['updated']) . '</td></tr>', $rows)) . '</table></div>';
    echo frame('Support', '<div class="chips" style="position:static;border:0;padding:0;margin-bottom:18px">' . $tabs . '</div>' . ($rows ? $t : '<p class="muted">Nothing here.</p>'), $A, 'tickets'); exit;
}

if ($p === 'ticket') {
    $t = one('SELECT * FROM tickets WHERE id = ?', [(int)($_GET['id'] ?? 0)]); if (!$t) { http_response_code(404); echo frame('Request not found', '<p><a href="admin.php?p=tickets">Back to support</a></p>', $A, 'tickets'); exit; }
    $o = one('SELECT * FROM orders WHERE id = ?', [$t['order_id']]) ?: ['id' => 0, 'name' => 'Buyer', 'product' => '', 'email' => '', 'lkey' => '', 'status' => ''];
    $no = 'S-' . str_pad((string)$t['id'], 5, '0', STR_PAD_LEFT);
    if ($POST) { $do = $in('do', 20); $back = '?p=ticket&id=' . $t['id'];
        if ($do === 'reply') { $body = $in('body', 6000); if (mb_strlen($body) < 2) oops($no, 'Write the reply first.', $A); $close = !empty($_POST['close']);
            run('INSERT INTO messages (ticket_id, who, author, body, created) VALUES (?,?,?,?,?)', [$t['id'], 'store', $A['name'] ?: $A['email'], $body, time()]); run('UPDATE tickets SET status = ?, updated = ? WHERE id = ?', [$close ? 'closed' : 'answered', time(), $t['id']]);
            $sent = send_mail((string)$t['email'], 'Re: ' . $no . ' ' . $t['subject'], $body . "\r\n\r\n--\r\n" . (catalog()['store']['name'] ?? 'Accounting Software') . " support\r\nReply here (keep this link private):\r\n" . rtrim((string)cfg('api_url'), '/') . '/support.php?t=' . $t['token'] . "\r\n");
            audit($A, 'support reply sent', $no); go($back, $sent ? 'Your reply was emailed to ' . $t['email'] . '.' : 'Your reply was saved, but the email could not be sent. The buyer will see it on their request page.'); }
        if ($do === 'close' || $do === 'open') { run('UPDATE tickets SET status = ?, updated = ? WHERE id = ?', [$do === 'close' ? 'closed' : 'open', time(), $t['id']]); audit($A, 'support request ' . ($do === 'close' ? 'closed' : 'reopened'), $no); go($back); }
        go($back); }
    $thread = ''; foreach (all('SELECT * FROM messages WHERE ticket_id = ? ORDER BY id', [$t['id']]) as $m) $thread .= '<div class="m' . ($m['who'] === 'store' ? ' msg-s' : '') . '"><b>' . h($m['author']) . '</b> <span class="muted">' . ($m['who'] === 'store' ? 'store, ' : 'buyer, ') . dt((int)$m['created']) . '</span><pre>' . h($m['body']) . '</pre></div>';
    $side = '<div class="box"><div class="tw"><table><tr><th>Buyer</th><td>' . ($o['id'] ? '<a href="admin.php?p=order&id=' . (int)$o['id'] . '">' . h($o['name']) . '</a>' : 'Order removed') . '</td></tr><tr><th>Replies go to</th><td>' . h($t['email']) . '</td></tr><tr><th>Product</th><td>' . h(pname((string)$o['product'])) . '</td></tr><tr><th>Licence</th><td>' . h(ucfirst((string)$o['status'])) . '</td></tr><tr><th>Status</th><td>' . h($t['status'] === 'open' ? 'Waiting for you' : ucfirst($t['status'])) . '</td></tr><tr><th>Opened</th><td>' . dt((int)$t['created']) . '</td></tr></table></div><div class="acts"><form method="post">' . $CS . '<input type="hidden" name="do" value="' . ($t['status'] === 'closed' ? 'open' : 'close') . '"><button class="btn sm ghost" type="submit">' . ($t['status'] === 'closed' ? 'Reopen' : 'Close without replying') . '</button></form></div></div>';
    $form = '<form method="post" style="margin-top:20px">' . $CS . '<input type="hidden" name="do" value="reply"><div class="field"><label for="f-body">Your reply</label><textarea id="f-body" name="body" rows="8" required maxlength="6000"></textarea></div><p><label><input type="checkbox" name="close" value="1"> Close the request after sending</label></p><button class="btn" type="submit">Send reply</button></form>';
    echo frame($no . ': ' . $t['subject'], '<p style="margin:-10px 0 20px"><a href="admin.php?p=tickets">All requests</a></p><div class="row2"><div>' . $thread . $form . '</div>' . $side . '</div>', $A, 'tickets'); exit;
}

if ($p === 'products') {
    if ($POST && ($_POST['do'] ?? '') === 'layout') {
        if (!$OWNER) oops('Products', 'Only the owner can change the shop layout.', $A);
        $want = (($_POST['layout'] ?? '') === 'one') ? 'one' : 'all';
        run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', ['shop_layout', $want]);
        audit($A, 'shop layout changed', $want === 'one' ? 'one system (All-in-One)' : 'every system'); go('?p=products', $want === 'one' ? 'The shop now sells one system, the All-in-One. Visitors see the change on their next page.' : 'The shop now shows every system.'); }
    if ($POST && ($_POST['do'] ?? '') === 'pricesreset' && $OWNER) { run("DELETE FROM settings WHERE k = 'prices'"); audit($A, 'prices reset', 'back to the built prices'); go('?p=products', 'Prices are back to the ones the site was built with.'); }
    if ($POST && ($_POST['do'] ?? '') === 'prices') {
        if (!$OWNER) oops('Products', 'Only the owner can change prices.', $A);
        $lp = live_prices(); $new = ['products' => []]; $log = [];
        foreach ($lp['products'] as $id => $x) {
            $now = (string)($_POST['now'][$id] ?? ''); $list = (string)($_POST['list'][$id] ?? '');
            if (!ctype_digit($now) || !ctype_digit($list)) oops('Products', 'Prices are whole numbers. Check ' . h(product($id)['name'] ?? $id) . '.', $A);
            if ((int)$now < 15) oops('Products', (product($id)['name'] ?? $id) . ': the price now cannot be below ' . $lp['symbol'] . '15.', $A);
            if ((int)$list < (int)$now) oops('Products', (product($id)['name'] ?? $id) . ': the original price cannot be lower than the price now.', $A);
            $new['products'][$id] = ['price' => (int)$now, 'list' => (int)$list];
            if ((int)$now !== $x['raw'] || (int)$list !== $x['list']) $log[] = $id . ' ' . $x['raw'] . '/' . $x['list'] . ' to ' . (int)$now . '/' . (int)$list;
        }
        $rn = (string)($_POST['rent_now'] ?? ''); $rl = (string)($_POST['rent_list'] ?? '');
        if (!ctype_digit($rn) || !ctype_digit($rl) || (int)$rn < 1) oops('Products', 'The monthly rent must be a whole number, at least 1.', $A);
        if ((int)$rl < (int)$rn) oops('Products', 'The original monthly rent cannot be lower than the rent now.', $A);
        $new['rent'] = ['price' => (int)$rn, 'list' => (int)$rl];
        $cur = $lp['rentBy']['erp'] ?? ['price' => 10, 'list' => 20]; $en = (string)($_POST['rent_erp_now'] ?? $cur['price']); $el = (string)($_POST['rent_erp_list'] ?? $cur['list']);
        if (!ctype_digit($en) || !ctype_digit($el) || (int)$en < 1 || (int)$el < (int)$en) oops('Products', 'The All-in-One monthly rent must be a whole number, at least 1, and the original rent cannot be lower than the rent now.', $A);
        $new['rent_erp'] = ['price' => (int)$en, 'list' => (int)$el];
        $re = $lp['rentBy']['erp'] ?? ['price' => (int)$en, 'list' => (int)$el]; if ((int)$en !== $re['price'] || (int)$el !== $re['list']) $log[] = 'rent All-in-One ' . $re['price'] . '/' . $re['list'] . ' to ' . (int)$en . '/' . (int)$el;
        if ((int)$rn !== $lp['rent']['price'] || (int)$rl !== $lp['rent']['list']) $log[] = 'rent ' . $lp['rent']['price'] . '/' . $lp['rent']['list'] . ' to ' . (int)$rn . '/' . (int)$rl;
        $ends = 0; $es = trim((string)($_POST['ends'] ?? '')); if ($es !== '') { try { $ends = (new DateTime($es, new DateTimeZone('Africa/Johannesburg')))->getTimestamp(); } catch (Throwable $e) { oops('Products', 'The closing time of the offer is not a valid date and time.', $A); } }
        $new['offer'] = ['ends' => $ends, 'name' => mb_substr(trim((string)($_POST['promo'] ?? '')), 0, 60) ?: 'Offer', 'on' => ($_POST['promo_on'] ?? '') === '1'];
        run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', ['prices', json_encode($new)]);
        audit($A, 'prices changed', $log ? implode('; ', $log) : 'no price changed'); go('?p=products', 'Prices saved. The shop, the checkout and the amount charged now use them.'); }
    if ($POST && ($_POST['do'] ?? '') === '') { $pick = array_values(array_filter(array_map('strval', (array)($_POST['feat'] ?? [])), fn($id) => ($x = product($id)) && ($x['status'] ?? '') === 'available' && !empty($x['sold'])));
        $pick = array_values(array_filter(array_column(catalog()['products'] ?? [], 'id'), fn($id) => in_array($id, $pick, true)));   // in shop order
        if (count($pick) !== 3) oops('Products', 'Tick exactly three products to feature. You ticked ' . count($pick) . '.', $A);
        run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', ['featured', implode(',', $pick)]); audit($A, 'featured products changed', implode(', ', $pick)); go('?p=products', 'The home page now features those three products.'); }
    $feat = featured();
    $cat = catalog(); $promo = $cat['store']['promo'] ?? null; $dir = rtrim((string)cfg('installers'), '/'); $rows = '';
    foreach ($cat['products'] ?? [] as $pr) { if (empty($pr['sold'])) continue; $f = $dir . '/' . $pr['id'] . '/' . $pr['setup']; $addon = !empty($pr['addonOf']); $sold = (int)one('SELECT COUNT(*) c FROM orders WHERE product = ?', [$pr['id']])['c'];
        $inst = $addon ? '<span class="muted">Add-on, nothing to download</span>' : (is_file($f) ? '<span class="pill ok">On the server</span> <span class="muted">' . number_format(filesize($f) / 1048576, 1) . ' MB, ' . gmdate('j M Y', filemtime($f)) . '</span>' : '<span class="pill bad">Missing</span> <span class="muted">expected at ' . h($pr['id'] . '/' . $pr['setup']) . '</span>');
        $c = charge($pr); if ($pr['id'] === 'suite') { $rows .= '<tr><td></td><td>' . h($pr['name']) . '<br><span class="muted">version ' . h($pr['version'] ?? '') . ', priced from its modules</span></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n">' . $sold . '</td><td>' . $inst . '</td></tr>'; continue; }
        $rows .= '<tr><td style="text-align:center"><input type="checkbox" name="feat[]" value="' . h($pr['id']) . '" aria-label="Feature ' . h($pr['name']) . '"' . (in_array($pr['id'], $feat, true) ? ' checked' : '') . '></td><td>' . h($pr['name']) . '<br><span class="muted">version ' . h($pr['version'] ?? '') . '</span></td><td class="n">$' . (int)($pr['list'] ?? $pr['price']) . '</td><td class="n">$' . (int)$pr['price'] . '</td><td class="n">' . h($c['currency']) . ' ' . number_format($c['minor'] / 100, 0) . '</td><td class="n">' . $sold . '</td><td>' . $inst . '</td></tr>'; }
    $lp = live_prices(); $re2 = $lp['rentBy']['erp'] ?? $lp['rent']; $ov = price_overrides(); $sym = h($lp['symbol']); $pr_rows = '';
    foreach ($lp['products'] as $id => $x) $pr_rows .= '<tr><td>' . h(product($id)['name'] ?? $id) . '</td><td class="n"><input type="number" min="1" step="1" name="list[' . h($id) . ']" value="' . $x['list'] . '" style="width:6em" aria-label="Original price of ' . h(product($id)['name'] ?? $id) . '"></td><td class="n"><input type="number" min="15" step="1" name="now[' . h($id) . ']" value="' . $x['raw'] . '" style="width:6em" aria-label="Price now of ' . h(product($id)['name'] ?? $id) . '"></td><td class="n">' . ($x['list'] > $x['raw'] ? (int)floor(($x['list'] - $x['raw']) * 100 / $x['list']) . '% off' : '<span class="muted">none</span>') . '</td></tr>';
    $promoOn = $lp['offer']['on']; $promoTxt = $lp['offer']['name'];
    $pform = '<h2 style="margin-top:26px">Prices</h2><p class="muted" style="max-width:70ch">What each system costs, in ' . $sym . '. The shop, the product pages, the checkout and the amount charged all follow these. The original price is shown struck out beside the price now; make them equal to show no discount.</p>'
        . '<form method="post">' . $CS . '<input type="hidden" name="do" value="prices"><div class="tw"><table><tr><th>System</th><th class="n">Original price (' . $sym . ')</th><th class="n">Price now (' . $sym . ')</th><th class="n">Discount</th></tr>' . $pr_rows
        . '<tr><td><b>Rent, per month</b><br><span class="muted">Any system. Renters already paying keep the amount they started on.</span></td><td class="n"><input type="number" min="1" step="1" name="rent_list" value="' . $lp['rent']['list'] . '" style="width:6em" aria-label="Original monthly rent"></td><td class="n"><input type="number" min="1" step="1" name="rent_now" value="' . $lp['rent']['price'] . '" style="width:6em" aria-label="Monthly rent now"></td><td class="n">' . ($lp['rent']['list'] > $lp['rent']['price'] ? (int)floor(($lp['rent']['list'] - $lp['rent']['price']) * 100 / $lp['rent']['list']) . '% off' : '<span class="muted">none</span>') . '</td></tr>'
        . '<tr><td><b>Rent, All-in-One, per month</b><br><span class="muted">The All-in-One has a monthly rent of its own.</span></td><td class="n"><input type="number" min="1" step="1" name="rent_erp_list" value="' . $re2['list'] . '" style="width:6em" aria-label="Original monthly rent of the All-in-One"></td><td class="n"><input type="number" min="1" step="1" name="rent_erp_now" value="' . $re2['price'] . '" style="width:6em" aria-label="Monthly rent now of the All-in-One"></td><td class="n">' . ($re2['list'] > $re2['price'] ? (int)floor(($re2['list'] - $re2['price']) * 100 / $re2['list']) . '% off' : '<span class="muted">none</span>') . '</td></tr></table></div>'
        . '<p style="margin-top:14px"><label><input type="checkbox" name="promo_on" value="1"' . ($promoOn ? ' checked' : '') . '> Show the offer bar at the top of every page</label><br><input type="text" name="promo" maxlength="60" value="' . h($promoTxt) . '" style="width:min(100%,24em);margin-top:6px" aria-label="Offer name"><br><span class="muted">Name the offer whatever you like (Launch offer, Black Friday, Year-end sale). The percentage is never typed: it is worked out from the original price and the price now of each system, and shown on the shop, the product pages and the bar. Today the bar reads: <b>' . h($lp['promo'] !== '' ? $lp['promo'] : 'nothing, because no system is below its original price') . '</b></span></p>'
        . '<p style="margin-top:14px"><label for="f-ends"><b>Offer ends</b> (South Africa time)</label><br><input type="datetime-local" id="f-ends" name="ends" value="' . h(offer_ends() ? (new DateTime('@' . offer_ends()))->setTimezone(new DateTimeZone('Africa/Johannesburg'))->format('Y-m-d\\TH:i') : '') . '" style="margin-top:6px"><br><span class="muted">Optional. Buyers see a countdown on the offer bar, on product pages and at checkout. When it reaches zero the prices go back to the original ones by themselves, the bar and the badges disappear, and a payment started just before is still honoured for 30 minutes. Leave empty for an offer with no end. ' . (offer_ended() ? '<b>This offer has ended: buyers are paying the original prices now. Set a new closing time to run it again.</b>' : (offer_ends() ? 'The countdown is running.' : 'No countdown is showing.')) . '</span></p>'
        . '<div class="acts"><button class="btn" type="submit">Save prices</button>' . ($ov && $OWNER ? '<button class="btn ghost" type="submit" name="do" value="pricesreset" formnovalidate>Go back to the built prices</button>' : '') . '</div></form>';
    $lay = shop_layout();
    $laybox = '<form method="post" class="box" style="margin-bottom:22px">' . $CS . '<input type="hidden" name="do" value="layout"><h2 style="margin-top:0">Shop layout: ' . ($lay === 'one' ? 'ONE SYSTEM' : 'EVERY SYSTEM') . '</h2>'
        . '<p class="muted" style="max-width:70ch">Choose what visitors see. <b>Every system</b> is the shop with each business type as its own product. <b>One system</b> sells only the All-in-One: the home page becomes a single landing page, the shop, Help me choose and the other systems\' pages lead to the All-in-One, and the checkout only sells it. Nothing is deleted either way, and you can switch back at any time. Pages follow the change on the visitor\'s next page.</p>'
        . '<p style="margin:12px 0"><label style="display:block;margin:6px 0"><input type="radio" name="layout" value="all"' . ($lay === 'all' ? ' checked' : '') . '> <b>Sell every system</b> (all the business types, plus the All-in-One)</label>'
        . '<label style="display:block;margin:6px 0"><input type="radio" name="layout" value="one"' . ($lay === 'one' ? ' checked' : '') . '> <b>Sell one system</b> (the All-in-One only, with a simple landing page)</label></p>'
        . '<div class="acts"><button class="btn" type="submit">Save the shop layout</button></div></form>';
    echo frame('Products', $laybox . '<p style="max-width:70ch">' . ($promo ? 'The promotion "' . h($promo['name']) . '" is on: ' . (int)$promo['pct'] . '% off list prices. ' : 'No promotion is running. ') . 'The amount charged follows the exchange rate in ' . ($OWNER ? '<a href="admin.php?p=settings">Settings</a>' : 'Settings') . '.</p>'
        . $pform . '<h2 style="margin-top:34px">Home page</h2><form method="post">' . $CS . '<div class="tw" style="margin-top:16px"><table><tr><th>Featured</th><th>Product</th><th class="n">List</th><th class="n">Now</th><th class="n">Charged</th><th class="n">Licences</th><th>Installer</th></tr>' . $rows . '</table></div><div class="acts"><button class="btn" type="submit">Save the three featured products</button><span class="muted" style="align-self:center">Tick exactly three. They show on the home page, in this order.</span></div></form><p class="muted" style="margin-top:16px">Installers are uploaded to the installers folder on the server (see store/SETUP.md). A buyer can only download one with a valid key.</p>', $A, 'products'); exit;
}

if ($p === 'settings') {
    $keys = ['rate', 'max_devices', 'support_email'];
    $haveTest = (bool)(cfg('paystack_secret_key_test') && cfg('paystack_public_key_test'));
    if ($POST && ($_POST['do'] ?? '') === 'paymode') {
        $want = (($_POST['mode'] ?? '') === 'test') ? 'test' : 'live';
        if ($want === 'test' && !$haveTest) oops('Settings', 'The Paystack test keys are not in the config file yet, so test mode cannot be switched on.', $A);
        run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', ['pay_mode', $want]);
        audit($A, 'Paystack mode changed', $want); go('?p=settings', $want === 'test' ? 'Test mode is on. No real money is taken.' : 'Live mode is on. Customers now pay real money.'); }
    if ($POST && ($_POST['do'] ?? '') === 'erasetest') {
        $ids = array_column(all('SELECT id FROM orders WHERE test = 1'), 'id'); $n = count($ids);
        foreach ($ids as $id) { run('DELETE FROM activations WHERE order_id = ?', [$id]); run('DELETE FROM rent_payments WHERE order_id = ?', [$id]); run('DELETE FROM tickets WHERE order_id = ?', [$id]); run('DELETE FROM orders WHERE id = ?', [$id]); }
        audit($A, 'test orders erased', (string)$n); go('?p=settings', $n . ' test order' . ($n === 1 ? '' : 's') . ' erased.'); }
    elseif ($POST && ($_POST['do'] ?? '') === '') { $rate = (float)str_replace(',', '.', $in('rate', 20)); $md = (int)$in('max_devices', 3); $se = $in('support_email', 160);
        if ($rate <= 0 || $rate > 100000) oops('Settings', 'Enter the exchange rate as a number above zero.', $A); if ($md < 1 || $md > 50) oops('Settings', 'Computers per licence must be between 1 and 50.', $A); if ($se !== '' && !filter_var($se, FILTER_VALIDATE_EMAIL)) oops('Settings', 'Enter a valid support email address.', $A);
        foreach (['rate' => (string)$rate, 'max_devices' => (string)$md, 'support_email' => $se] as $k => $v) run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', [$k, $v]);
        audit($A, 'settings changed', "rate $rate, computers $md, support email $se"); go('?p=settings', 'Settings saved.'); }
    $same = (string)cfg('charge_currency') === (catalog()['store']['currency'] ?? 'USD');
    $tm = pay_mode() === 'test'; $nt = (int)(one('SELECT COUNT(*) c FROM orders WHERE test = 1')['c'] ?? 0);
    $modebox = '<form method="post" class="box" style="margin-bottom:22px">' . $CS . '<input type="hidden" name="do" value="paymode"><h2 style="margin-top:0">Paystack mode: ' . ($tm ? 'TEST' : 'LIVE') . '</h2>'
        . '<p style="max-width:62ch">' . ($tm ? 'Test mode is on. Checkouts use Paystack\'s sandbox, so no real money moves. Use Paystack\'s test cards.' : 'Live mode is on. Customers pay real money.') . '</p>'
        . ($haveTest ? '' : '<p class="muted">Test mode needs the Paystack test keys in the config file (<code>paystack_secret_key_test</code> and <code>paystack_public_key_test</code>). They are not there yet.</p>')
        . '<div class="acts"><button class="btn" type="submit" name="mode" value="' . ($tm ? 'live' : 'test') . '"' . (!$tm && !$haveTest ? ' disabled' : '') . '>' . ($tm ? 'Switch to LIVE (real money)' : 'Switch to TEST (no real money)') . '</button></div></form>'
        . ($nt ? '<form method="post" class="box" style="margin-bottom:22px" onsubmit="return confirm(\'Erase all ' . $nt . ' test orders? This cannot be undone.\')">' . $CS . '<input type="hidden" name="do" value="erasetest"><p style="max-width:62ch">' . $nt . ' order' . ($nt === 1 ? ' was' : 's were') . ' made in test mode. Erasing them removes them and their activations and support requests. Real orders are never touched.</p><div class="acts"><button class="btn" type="submit">Erase test orders</button></div></form>' : '');
    echo frame('Settings', $modebox . '<form method="post" class="box">' . $CS
        . fld('rate', 'Exchange rate: 1 US dollar in ' . (string)cfg('charge_currency'), 'required inputmode="decimal" value="' . h((string)setting('rate')) . '"', $same ? 'Not used: the Paystack account charges US dollars.' : 'Prices are shown in US dollars and charged in ' . cfg('charge_currency') . ' at this rate, rounded up. The checkout reads it straight away.')
        . fld('max_devices', 'Computers one licence can activate', 'required inputmode="numeric" value="' . h((string)(setting('max_devices') ?: 4)) . '"', 'The licence terms say three computers and the buyer\'s own server.')
        . fld('support_email', 'Send new support requests to', 'type="email" value="' . h((string)(setting('support_email') ?: cfg('email'))) . '"')
        . '<button class="btn" type="submit">Save settings</button></form><p class="muted" style="max-width:64ch;margin-top:20px">The Paystack secret keys, the sender address for email and the key that signs licences stay in the config file on the server, never in this page.</p>', $A, 'settings'); exit;
}

if ($p === 'admins') {
    if ($POST) { $do = $in('do', 20); $u = one('SELECT * FROM admins WHERE id = ?', [(int)($_POST['id'] ?? 0)]); $owners = (int)one("SELECT COUNT(*) c FROM admins WHERE role = 'owner' AND disabled = 0")['c'];
        if ($do === 'add') { $email = strtolower($in('email', 160)); $un = strtolower($in('username', 40)); $role = $in('role', 10) === 'owner' ? 'owner' : 'staff'; if (!preg_match('/^[a-z0-9._-]{3,40}$/', $un)) oops('Admins', 'Choose a username of 3 to 40 letters, numbers, dots or dashes.', $A); if (!filter_var($email, FILTER_VALIDATE_EMAIL)) oops('Admins', 'Enter a valid email address.', $A); if (one('SELECT id FROM admins WHERE email = ? OR username = ?', [$email, $un])) oops('Admins', 'That username or email is already an admin.', $A);
            run('INSERT INTO admins (email, username, name, pass, role, totp, created) VALUES (?,?,?,?,?,?,?)', [$email, $un, $in('name', 80), password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT), $role, '', time()]); $nu = one('SELECT * FROM admins WHERE email = ?', [$email]);
            $tok = bin2hex(random_bytes(32)); run('INSERT INTO resets (id, admin_id, expires) VALUES (?,?,?)', [hash('sha256', $tok), $nu['id'], time() + 86400]); $link = rtrim((string)cfg('api_url'), '/') . "/admin.php?p=reset&k=$tok";
            $sent = send_mail($email, 'You have been added as an admin', "You have been added as an admin of " . (catalog()['store']['name'] ?? 'the store') . ".\r\n\r\nYour username: $un\r\nSet your password within 24 hours:\r\n$link\r\n"); audit($A, 'admin added', "$email ($role)");
            go('?p=admins', $sent ? 'Added. ' . $email . ' has been emailed a link to set a password.' : 'Added, but the email could not be sent. Ask them to use "Forgot your password?" on the sign-in page once email works.'); }
        if (!$u) go('?p=admins');
        $lastOwner = $u['role'] === 'owner' && !$u['disabled'] && $owners <= 1;
        if ($do === 'disable') { if ($u['id'] == $A['id']) oops('Admins', 'You cannot disable yourself.', $A); if ($lastOwner) oops('Admins', 'There must be at least one owner.', $A); run('UPDATE admins SET disabled = 1 WHERE id = ?', [$u['id']]); run('DELETE FROM sessions WHERE admin_id = ?', [$u['id']]); audit($A, 'admin disabled', $u['email']); go('?p=admins', $u['email'] . ' can no longer sign in.'); }
        if ($do === 'enable') { run('UPDATE admins SET disabled = 0 WHERE id = ?', [$u['id']]); audit($A, 'admin enabled', $u['email']); go('?p=admins', $u['email'] . ' can sign in again.'); }
        if ($do === 'role') { $nr = $u['role'] === 'owner' ? 'staff' : 'owner'; if ($nr === 'staff' && $lastOwner) oops('Admins', 'There must be at least one owner.', $A); run('UPDATE admins SET role = ? WHERE id = ?', [$nr, $u['id']]); audit($A, 'admin role changed', $u['email'] . ' is now ' . $nr); go('?p=admins', $u['email'] . ' is now ' . ($nr === 'owner' ? 'an owner' : 'staff') . '.'); }
        if ($do === 'no2fa') { run("UPDATE admins SET totp = '' WHERE id = ?", [$u['id']]); run('DELETE FROM sessions WHERE admin_id = ? AND id != ?', [$u['id'], $A['sid']]); audit($A, 'authenticator switched off for admin', $u['email']); go('?p=admins', 'The authenticator code was switched off for ' . $u['email'] . '.'); }
        if ($do === 'delete') { if ($u['id'] == $A['id']) oops('Admins', 'You cannot delete yourself.', $A); if ($lastOwner) oops('Admins', 'There must be at least one owner.', $A); run('DELETE FROM admins WHERE id = ?', [$u['id']]); run('DELETE FROM sessions WHERE admin_id = ?', [$u['id']]); run('DELETE FROM resets WHERE admin_id = ?', [$u['id']]); audit($A, 'admin deleted', $u['email']); go('?p=admins', $u['email'] . ' was deleted.'); }
        go('?p=admins'); }
    $b = fn(int $id, string $do, string $label, string $cls = 'ghost') => '<form method="post" style="display:inline">' . $CS . '<input type="hidden" name="do" value="' . $do . '"><input type="hidden" name="id" value="' . $id . '"><button class="btn sm ' . $cls . '" type="submit">' . $label . '</button></form> ';
    $rows = ''; foreach (all('SELECT * FROM admins ORDER BY id') as $u) $rows .= '<tr><td>' . h($u['name']) . '<br><span class="muted">' . h($u['username'] ?: '(no username)') . ', ' . h($u['email']) . '</span></td><td>' . ($u['role'] === 'owner' ? 'Owner' : 'Staff') . '</td><td>' . ($u['disabled'] ? '<span class="pill bad">Disabled</span>' : '<span class="pill ok">Active</span>') . ($u['totp'] !== '' ? ' <span class="pill">Authenticator on</span>' : '') . '</td><td>' . dt((int)$u['last_login']) . '</td><td>'
        . ($u['id'] == $A['id'] ? '<span class="muted">You</span>' : $b((int)$u['id'], 'role', $u['role'] === 'owner' ? 'Make staff' : 'Make owner') . ($u['disabled'] ? $b((int)$u['id'], 'enable', 'Enable') : $b((int)$u['id'], 'disable', 'Disable')) . ($u['totp'] !== '' ? $b((int)$u['id'], 'no2fa', 'Switch off authenticator') : '') . $b((int)$u['id'], 'delete', 'Delete', 'warn')) . '</td></tr>';
    echo frame('Admins', '<p style="max-width:66ch">Owners can do everything. Staff handle orders, licences and support, and cannot change settings or admins.</p><div class="tw" style="margin-top:14px"><table><tr><th>Admin</th><th>Role</th><th>State</th><th>Last sign-in</th><th></th></tr>' . $rows . '</table></div>'
        . '<h2>Add an admin</h2><form method="post" class="box">' . $CS . '<input type="hidden" name="do" value="add">' . fld('name', 'Name', 'maxlength="80"') . fld('username', 'Username', 'required maxlength="40"', 'What they sign in with.') . fld('email', 'Email', 'type="email" required') . '<div class="field"><label for="f-role">Role</label><select id="f-role" name="role"><option value="staff">Staff</option><option value="owner">Owner</option></select></div><button class="btn" type="submit">Add and email a set-password link</button></form>', $A, 'admins'); exit;
}

if ($p === 'audit') {
    $rows = all('SELECT * FROM audit ORDER BY id DESC LIMIT 400');
    echo frame('Activity', '<p class="muted">The latest 400 actions, newest first.</p><div class="tw"><table><tr><th>When (UTC)</th><th>Who</th><th>What</th><th>Detail</th><th>From</th></tr>' . implode('', array_map(fn($r) => '<tr><td>' . dt((int)$r['t']) . '</td><td>' . h($r['who']) . '</td><td>' . h($r['action']) . '</td><td>' . h($r['detail']) . '</td><td class="muted">' . h($r['ip']) . '</td></tr>', $rows)) . '</table></div>', $A, 'audit'); exit;
}

if ($p === 'account') {
    if ($POST) { $do = $in('do', 20);
        if ($do === 'name') { run('UPDATE admins SET name = ? WHERE id = ?', [$in('name', 80), $A['id']]); go('?p=account', 'Saved.'); }
        if ($do === 'password') { $new = (string)($_POST['new'] ?? ''); if (!password_verify((string)($_POST['current'] ?? ''), $A['pass'])) { strike('login|' . ($A['username'] ?: $A['email'])); oops('My account', 'Your current password is not right.', $A); } if ($e = good_password($new)) oops('My account', $e, $A);
            run('UPDATE admins SET pass = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $A['id']]); run('DELETE FROM sessions WHERE admin_id = ? AND id != ?', [$A['id'], $A['sid']]); audit($A, 'password changed'); go('?p=account', 'Your password was changed. Other devices were signed out.'); }
        if ($do === 'others') { run('DELETE FROM sessions WHERE admin_id = ? AND id != ?', [$A['id'], $A['sid']]); audit($A, 'signed out other devices'); go('?p=account', 'Every other device was signed out.'); }
        if ($do === '2fa_on') { $sec = preg_replace('/[^A-Z2-7]/', '', (string)($_POST['secret'] ?? '')); if (strlen($sec) !== 32 || !totp_ok($sec, (string)($_POST['code'] ?? ''))) oops('My account', 'That code does not match. Add the key to your authenticator app again and enter the 6 digits it shows.', $A); run('UPDATE admins SET totp = ? WHERE id = ?', [$sec, $A['id']]); audit($A, 'authenticator switched on'); go('?p=account', 'The authenticator code is on. You will be asked for it at every sign-in.'); }
        if ($do === '2fa_off') { if (!password_verify((string)($_POST['current'] ?? ''), $A['pass'])) oops('My account', 'Your password is not right.', $A); run("UPDATE admins SET totp = '' WHERE id = ?", [$A['id']]); audit($A, 'authenticator switched off'); go('?p=account', 'The authenticator code is off.'); }
        go('?p=account'); }
    $sess = all('SELECT * FROM sessions WHERE admin_id = ? AND pending = 0 ORDER BY seen DESC', [$A['id']]);
    if ((string)$A['totp'] !== '') $two = '<p>On. You are asked for a code at every sign-in.</p><form method="post">' . $CS . '<input type="hidden" name="do" value="2fa_off">' . fld('current', 'Your password', 'type="password" required autocomplete="current-password"') . '<button class="btn sm ghost" type="submit">Switch it off</button></form>';
    else { $sec = b32(random_bytes(20)); $uri = 'otpauth://totp/' . rawurlencode('Accounting Software admin:' . $A['email']) . '?secret=' . $sec . '&issuer=' . rawurlencode('Accounting Software');
        $two = '<p>Off. With it on, a stolen password is not enough to sign in.</p><ol style="padding-left:20px;line-height:1.7"><li>In an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), choose "enter a setup key".</li><li>Type this key: <code>' . h(implode(' ', str_split($sec, 4))) . '</code></li><li>Enter the 6 digits the app shows.</li></ol><p class="muted" style="font-size:.86rem;word-break:break-all">Or paste this into the app: <code>' . h($uri) . '</code></p><form method="post">' . $CS . '<input type="hidden" name="do" value="2fa_on"><input type="hidden" name="secret" value="' . h($sec) . '">' . fld('code', 'Code from the app', 'required inputmode="numeric" maxlength="8" autocomplete="one-time-code"') . '<button class="btn sm" type="submit">Switch it on</button></form>'; }
    echo frame('My account', '<div class="row2"><div><form method="post" class="box">' . $CS . '<input type="hidden" name="do" value="name">' . fld('name', 'Name (shown on your support replies)', 'maxlength="80" value="' . h($A['name']) . '"') . '<p class="muted">Signed in as ' . h($A['username'] ?: $A['email']) . ' (' . h($A['email']) . '), ' . ($OWNER ? 'owner' : 'staff') . '.</p><button class="btn sm" type="submit">Save</button></form>'
        . '<h2>Change password</h2><form method="post" class="box">' . $CS . '<input type="hidden" name="do" value="password">' . fld('current', 'Current password', 'type="password" required autocomplete="current-password"') . fld('new', 'New password', 'type="password" required minlength="12" autocomplete="new-password"', 'At least 12 characters.') . '<button class="btn sm" type="submit">Change password</button></form>'
        . '<h2>Where you are signed in</h2><div class="tw"><table><tr><th>Last active (UTC)</th><th>From</th><th>Browser</th></tr>' . implode('', array_map(fn($s) => '<tr><td>' . dt((int)$s['seen']) . ($s['id'] === $A['sid'] ? ' <span class="pill ok">This one</span>' : '') . '</td><td>' . h($s['ip']) . '</td><td class="muted">' . h(mb_substr($s['ua'], 0, 70)) . '</td></tr>', $sess)) . '</table></div><div class="acts"><form method="post">' . $CS . '<input type="hidden" name="do" value="others"><button class="btn sm ghost" type="submit">Sign out every other device</button></form></div></div>'
        . '<div class="box"><h2 style="margin-top:0">Authenticator code</h2>' . $two . '</div></div>', $A, 'account'); exit;
}
go('?p=dash');
