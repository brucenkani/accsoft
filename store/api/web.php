<?php
/* The web version. A person signs in with the email address used to rent a system and a password they set themselves.
   Each active monthly rental is one company licence: the company's books are kept here (compressed), one company to a
   rental, and the business type and IFRS or US GAAP basis are chosen when the company is created and then fixed.
   When a rental ends the company stays readable and can be exported, but nothing more can be saved: nothing is deleted.
   One JSON service, used by the page at accsoft.store/web. Everything but sign-in needs the session cookie and the X-CSRF header. */
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('Referrer-Policy: no-referrer'); header('X-Content-Type-Options: nosniff'); header('X-Frame-Options: DENY');
const W_IDLE = 28800; const W_LIFE = 1209600; const W_COOKIE = 'as_web'; const W_MAX = 40000000; const W_MIN_PASS = 10;
db();   // opens the store and makes sure its tables exist
$METHOD = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET'); $A = (string)($_GET['a'] ?? '');
$https = (($_SERVER['HTTPS'] ?? '') && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
$setcookie = fn(string $v, int $exp) => setcookie(W_COOKIE, $v, ['expires' => $exp, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict', 'secure' => $https]);
function out($j, int $code = 200): void { http_response_code($code); header('Content-Type: application/json'); echo json_encode($j); exit; }
function body(): array { $j = json_decode((string)file_get_contents('php://input'), true); return is_array($j) ? $j : []; }
function clean(string $s, int $n): string { return trim(mb_substr(str_replace("\0", '', $s), 0, $n)); }
function w_email(string $e): string { $e = strtolower(trim($e)); return filter_var($e, FILTER_VALIDATE_EMAIL) ? $e : ''; }
/* the business types a rental opens a company for: a system, its own kind; the All-in-One, any kind */
function w_types(string $product): array {
    $sold = []; foreach (catalog()['products'] ?? [] as $p) if (!empty($p['sold']) && !in_array($p['id'], ['suite'], true)) $sold[$p['id']] = $p;
    if ($product === 'erp') { $o = []; foreach ($sold as $id => $p) if ($id !== 'erp') $o[] = ['id' => $id, 'name' => $p['name']]; $o[] = ['id' => 'erp', 'name' => 'More than one kind of business']; return $o; }
    return isset($sold[$product]) ? [['id' => $product, 'name' => $sold[$product]['name']]] : [];
}
function w_slots(array $u): array {
    $q = db()->prepare("SELECT * FROM orders WHERE LOWER(email) = ? AND plan = 'rent' AND status = 'active' ORDER BY id"); $q->execute([$u['email']]); $slots = [];
    foreach ($q->fetchAll() as $o) {
        $c = db()->prepare('SELECT id, name, type, basis, rev, updated, size FROM web_companies WHERE order_id = ? AND user_id = ? AND deleted = 0'); $c->execute([$o['id'], $u['id']]); $co = $c->fetch() ?: null;
        $p = product($o['product']);
        $slots[] = ['order' => (int)$o['id'], 'reference' => $o['reference'], 'product' => $o['product'], 'productName' => $p['name'] ?? $o['product'], 'live' => rent_live($o), 'until' => rent_until($o), 'group' => (string)($o['grp'] ?? ''), 'licensee' => (string)($o['name'] ?? ''), 'renews' => (int)$o['expires'], 'cancelled' => !empty($o['sub_off']), 'amount' => rent_price((string)$o['product'], (int)($o['pct'] ?? 100)), 'pct' => (int)($o['pct'] ?? 100), 'types' => w_types($o['product']), 'company' => $co ? ['id' => $co['id'], 'name' => $co['name'], 'type' => $co['type'], 'basis' => $co['basis'], 'rev' => (int)$co['rev'], 'updated' => (int)$co['updated']] : null];
    }
    return $slots;
}
function w_user_by_email(string $email, bool $make): ?array {
    $q = db()->prepare('SELECT * FROM web_users WHERE email = ?'); $q->execute([$email]); $u = $q->fetch() ?: null;
    if ($u || !$make) return $u;
    db()->prepare('INSERT INTO web_users (email, pass, created, last_login) VALUES (?, ?, ?, 0)')->execute([$email, '', time()]);
    $q = db()->prepare('SELECT * FROM web_users WHERE email = ?'); $q->execute([$email]); return $q->fetch() ?: null;
}
function w_start(array $u): array {
    global $setcookie; $tok = bin2hex(random_bytes(32)); $csrf = bin2hex(random_bytes(24)); $now = time();
    db()->prepare('INSERT INTO web_sessions (id, user_id, csrf, created, seen) VALUES (?,?,?,?,?)')->execute([hash('sha256', $tok), $u['id'], $csrf, $now, $now]);
    db()->prepare('UPDATE web_users SET last_login = ? WHERE id = ?')->execute([$now, $u['id']]); $setcookie($tok, 0); return ['csrf' => $csrf];
}
function w_pass_ok(string $p): void { if (mb_strlen($p) < W_MIN_PASS) fail(400, 'Choose a password of at least ' . W_MIN_PASS . ' characters.'); if (mb_strlen($p) > 200) fail(400, 'That password is too long.'); }

/* ---- no session needed ---- */
if ($METHOD === 'POST' && $A === 'login') {
    throttle('weblogin', 12, 600); $b = body(); $email = w_email((string)($b['email'] ?? '')); $pw = (string)($b['password'] ?? '');
    $u = $email ? w_user_by_email($email, false) : null;
    if (!$u || $u['pass'] === '' || !password_verify($pw, $u['pass'])) { if (!$u) password_verify($pw, '$2y$10$abcdefghijklmnopqrstuuJmQqsmYXDPGnrbeeH6dnH1Hi5H3EK8e'); out(['error' => 'That email address and password do not match. If you have not set a password yet, use "Set or reset my password".'], 401); }
    $s = w_start($u); out(['ok' => true, 'csrf' => $s['csrf']]);
}
if ($METHOD === 'POST' && $A === 'forgot') {
    throttle('webforgot', 6, 3600); $b = body(); $email = w_email((string)($b['email'] ?? ''));
    $u = $email ? w_user_by_email($email, true) : null;   // signing up: the link that is emailed proves the address is theirs
    if ($u) {
        $tok = bin2hex(random_bytes(32)); db()->prepare('DELETE FROM web_resets WHERE user_id = ?')->execute([$u['id']]);
        db()->prepare('INSERT INTO web_resets (id, user_id, expires) VALUES (?,?,?)')->execute([hash('sha256', $tok), $u['id'], time() + 3600]);
        $site = web_url();
        send_mail($email, 'Set your password for the web version', "Use this link within one hour to choose your password for your Accounting Software web account:\r\n\r\n$site/#reset=$tok\r\n\r\nIf you did not ask for this, ignore this email: nothing changes.\r\n");
    }
    out(['ok' => true, 'message' => 'A link to set your password is on its way to that address. It works for one hour. Open it to finish creating your account or to choose a new password.']);
}
if ($METHOD === 'POST' && $A === 'reset') {
    throttle('webreset', 10, 3600); $b = body(); $tok = (string)($b['token'] ?? ''); $pw = (string)($b['password'] ?? ''); w_pass_ok($pw);
    if (!preg_match('/^[a-f0-9]{64}$/', $tok)) fail(400, 'That link is not valid. Ask for a new one.');
    $q = db()->prepare('SELECT * FROM web_resets WHERE id = ? AND expires > ?'); $q->execute([hash('sha256', $tok), time()]); $r = $q->fetch(); if (!$r) fail(400, 'That link has expired or was already used. Ask for a new one.');
    db()->prepare('UPDATE web_users SET pass = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $r['user_id']]);
    db()->prepare('DELETE FROM web_resets WHERE user_id = ?')->execute([$r['user_id']]); db()->prepare('DELETE FROM web_sessions WHERE user_id = ?')->execute([$r['user_id']]);   // every other sign-in is ended
    $q = db()->prepare('SELECT * FROM web_users WHERE id = ?'); $q->execute([$r['user_id']]); $u = $q->fetch(); $s = w_start($u); out(['ok' => true, 'csrf' => $s['csrf']]);
}

/* ---- a signed-in person ---- */
$tok = (string)($_COOKIE[W_COOKIE] ?? ''); $SES = null;
if (preg_match('/^[a-f0-9]{64}$/', $tok)) { $q = db()->prepare('SELECT * FROM web_sessions WHERE id = ? AND seen > ? AND created > ?'); $q->execute([hash('sha256', $tok), time() - W_IDLE, time() - W_LIFE]); $SES = $q->fetch() ?: null; }
if (!$SES) { if ($A === 'me') out(['user' => null]); out(['error' => 'Please sign in again.', 'signin' => true], 401); }
db()->prepare('UPDATE web_sessions SET seen = ? WHERE id = ?')->execute([time(), $SES['id']]);
$q = db()->prepare('SELECT * FROM web_users WHERE id = ?'); $q->execute([$SES['user_id']]); $U = $q->fetch(); if (!$U) out(['error' => 'Please sign in again.', 'signin' => true], 401);
if ($METHOD !== 'GET' && !hash_equals($SES['csrf'], (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) out(['error' => 'This page has expired. Reload it and try again.'], 403);
$owned = function (string $id) use ($U): array { $q = db()->prepare('SELECT * FROM web_companies WHERE id = ? AND user_id = ? AND deleted = 0'); $q->execute([$id, $U['id']]); $c = $q->fetch(); if (!$c) fail(404, 'That company was not found.'); return $c; };
$slotOf = function (int $order) use ($U): array { foreach (w_slots($U) as $s) if ($s['order'] === $order) return $s; fail(404, 'That rental was not found.'); };

/* connected apps and automations (api/connect.php): keys, notification addresses, the inbox and the figures the daily emails use */
function w_tick(): void {
    try { $l = db()->query("SELECT v FROM settings WHERE k = 'cn_tick'")->fetch(); if ($l && (int)$l['v'] > time() - 1200) return; require_once __DIR__ . '/connect.php'; cn_tick(); } catch (Throwable $e) { }
}
if (in_array($A, ['me', 'save'], true)) register_shutdown_function(function () { if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request(); w_tick(); });
if ($A === 'connect') {
    require_once __DIR__ . '/connect.php'; cn_views(); $cid = (string)($_GET['id'] ?? ''); $rest = array_values(array_filter(explode('/', trim((string)($_GET['p'] ?? ''), '/')), 'strlen'));
    $seg = array_merge(['companies', $cid], $rest); $kk = []; foreach ($seg as $i => $x) $kk[] = ($i >= 1 && preg_match('/^[a-f0-9]{8,40}$/', $x)) ? ':id' : $x;
    $mm = (string)($_GET['m'] ?? ''); $mm = ($mm === 'DELETE' && $METHOD === 'POST') ? 'DELETE' : $METHOD;
    if (connect_route($mm . ' ' . implode('/', $kk), fn(int $n) => (string)($seg[$n] ?? ''))) exit;
    out(['error' => 'Unknown request.'], 404);
}
if ($A === 'me') {
    $n = rent_count($U['email']) + 1; $pct = rent_pct($n); $sys = [];
    foreach (catalog()['products'] ?? [] as $p) if (!empty($p['sold']) && $p['id'] !== 'suite') $sys[] = ['id' => $p['id'], 'name' => $p['name'], 'tagline' => (string)($p['tagline'] ?? ''), 'price' => rent_price($p['id'], $pct), 'list' => rent_price($p['id'], 100)];
    out(['user' => ['email' => $U['email']], 'csrf' => $SES['csrf'], 'slots' => w_slots($U), 'systems' => $sys, 'next' => ['n' => $n, 'pct' => $pct], 'symbol' => (string)(catalog()['store']['symbol'] ?? '$')]);
}
if ($METHOD === 'POST' && $A === 'logout') { db()->prepare('DELETE FROM web_sessions WHERE id = ?')->execute([$SES['id']]); $setcookie('', 1); out(['ok' => true]); }
if ($METHOD === 'POST' && $A === 'password') {
    $b = body(); if (!password_verify((string)($b['current'] ?? ''), $U['pass'])) fail(403, 'The current password is not right.'); w_pass_ok((string)($b['password'] ?? ''));
    db()->prepare('UPDATE web_users SET pass = ? WHERE id = ?')->execute([password_hash((string)$b['password'], PASSWORD_DEFAULT), $U['id']]);
    db()->prepare('DELETE FROM web_sessions WHERE user_id = ? AND id != ?')->execute([$U['id'], $SES['id']]); out(['ok' => true]);
}

if ($METHOD === 'POST' && $A === 'create') {
    $b = body(); $s = $slotOf((int)($b['order'] ?? 0));
    if (!$s['live']) fail(402, 'This rental has ended. Rent it again on ' . (catalog()['store']['domain'] ?? 'the store') . ' to add a company.');
    if ($s['company']) fail(409, 'This rental already has its company. Each rental is one company; rent another system to add another.');
    $type = (string)($b['type'] ?? ''); if (!in_array($type, array_column($s['types'], 'id'), true)) fail(400, 'This rental does not open a company of that kind of business.');
    $basis = basis_of($b['basis'] ?? ''); $name = clean((string)($b['name'] ?? ''), 120); if ($name === '') fail(400, 'Give the company a name.');
    $data = (string)($b['data'] ?? ''); if (strlen($data) > W_MAX) fail(413, 'That company is too big to keep here.'); $j = json_decode($data, true); if (!is_array($j) || !isset($j['company'])) fail(400, 'That is not a company file.');
    $id = bin2hex(random_bytes(12)); $now = time();
    db()->prepare('INSERT INTO web_companies (id, user_id, order_id, name, type, basis, rev, data, size, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)')->execute([$id, $U['id'], $s['order'], $name, $type, $basis, 1, gzcompress($data, 6), strlen($data), $now, $now]);
    out(['ok' => true, 'id' => $id, 'rev' => 1]);
}
if ($A === 'open') {
    $c = $owned((string)($_GET['id'] ?? '')); $s = $slotOf((int)$c['order_id']); $raw = gzuncompress((string)$c['data']); if ($raw === false) fail(500, 'This company could not be read. Write to ' . cfg('email') . ' and quote its name.');
    header('Content-Type: application/json'); echo '{"id":' . json_encode($c['id']) . ',"name":' . json_encode($c['name']) . ',"type":' . json_encode($c['type']) . ',"basis":' . json_encode($c['basis']) . ',"rev":' . (int)$c['rev'] . ',"live":' . ($s['live'] ? 'true' : 'false') . ',"data":' . json_encode($raw) . '}'; exit;
}
if ($METHOD === 'POST' && $A === 'save') {
    $b = body(); $c = $owned((string)($b['id'] ?? '')); $s = $slotOf((int)$c['order_id']);
    if (!$s['live']) fail(402, 'This rental has ended, so the company is view only. Your records are all kept; rent the system again to carry on.');
    $data = (string)($b['data'] ?? ''); if (strlen($data) > W_MAX) fail(413, 'This company has grown too big to keep here. Export it and write to ' . cfg('email') . '.');
    if (strlen($data) < 2 || $data[0] !== '{') fail(400, 'That is not a company file.');
    $rev = (int)($b['rev'] ?? 0); $now = time(); $name = clean((string)($b['name'] ?? $c['name']), 120) ?: $c['name'];
    $q = db()->prepare('UPDATE web_companies SET data = ?, size = ?, name = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ?'); $q->execute([gzcompress($data, 6), strlen($data), $name, $now, $c['id'], $rev]);
    if ($q->rowCount() !== 1) fail(409, 'This company was changed somewhere else (another tab or computer). Reload to see the latest, then make your change again.');
    try {   // keep the automations' settings and send notifications for what this save changed (only for companies that use them)
        $uses = false; try { $uses = (bool)db()->query("SELECT 1 FROM auto_feed WHERE company_id = " . db()->quote($c['id']) . " UNION SELECT 1 FROM api_hooks WHERE company_id = " . db()->quote($c['id']) . " LIMIT 1")->fetch(); } catch (Throwable $e) { }
        if ($uses) { require_once __DIR__ . '/connect.php'; $oldj = json_decode((string)@gzuncompress((string)$c['data']), true) ?: []; $newj = json_decode($data, true) ?: []; connect_after_save($c['id'], $oldj, $newj); }
    } catch (Throwable $e) { error_log('Accounting Software notifications: ' . $e->getMessage()); }
    out(['ok' => true, 'rev' => $rev + 1, 'updated' => $now]);
}
if ($A === 'export') {
    $c = $owned((string)($_GET['id'] ?? '')); $raw = gzuncompress((string)$c['data']); if ($raw === false) fail(500, 'This company could not be read.');
    $fn = preg_replace('/[^A-Za-z0-9 ._-]+/', '', $c['name']) ?: 'company'; header('Content-Type: application/json'); header('Content-Disposition: attachment; filename="' . $fn . '.bizmanager"'); echo $raw; exit;
}
/* manage the monthly rental: cancel it, or open Paystack's page to change the card */
if ($METHOD === 'POST' && $A === 'cancel') {
    $in = json_decode((string)file_get_contents('php://input'), true) ?: []; $slot = $slotOf((int)($in['order'] ?? 0));
    $q = db()->prepare('SELECT * FROM orders WHERE id = ?'); $q->execute([$slot['order']]); $o = $q->fetch(); if (!$o) fail(404, 'That rental was not found.');
    if (!empty($o['sub_off'])) out(['ok' => true]);
    if (empty($o['sub_code']) || empty($o['sub_token'])) fail(409, 'Paystack has not finished setting up this rental yet. Try again in a few minutes, or write to ' . cfg('email') . '.');
    $j = paystack_call('POST', '/subscription/disable', ['code' => $o['sub_code'], 'token' => $o['sub_token']]);
    if (empty($j['status'])) fail(502, 'Paystack could not cancel this rental just now. Try again, or write to ' . cfg('email') . '.');
    db()->prepare('UPDATE orders SET sub_off = 1 WHERE id = ?')->execute([$o['id']]); out(['ok' => true]);
}
if ($A === 'manage') {
    $slot = $slotOf((int)($_GET['order'] ?? 0)); $q = db()->prepare('SELECT sub_code FROM orders WHERE id = ?'); $q->execute([$slot['order']]); $c = (string)$q->fetchColumn();
    if ($c === '') fail(409, 'Paystack has not finished setting up this rental yet. Try again in a few minutes, or write to ' . cfg('email') . '.');
    $j = paystack_call('GET', '/subscription/' . rawurlencode($c) . '/manage/link'); $l = (string)($j['data']['link'] ?? '');
    if ($l === '') fail(502, 'Paystack could not open the card page just now. Try again, or write to ' . cfg('email') . '.'); out(['link' => $l]);
}
if ($METHOD === 'POST' && $A === 'delete') {
    $b = body(); $c = $owned((string)($b['id'] ?? '')); if (trim((string)($b['confirm'] ?? '')) !== $c['name']) fail(400, 'Type the company name exactly to confirm.');
    db()->prepare('UPDATE web_companies SET deleted = ? WHERE id = ?')->execute([time(), $c['id']]); out(['ok' => true, 'message' => 'The company is deleted. It is kept for 30 days in case it was a mistake: write to ' . cfg('email') . ' within that time to get it back.']);
}
out(['error' => 'Unknown request.'], 404);
