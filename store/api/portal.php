<?php
/* The customer side of the portal. A buyer signs in with any one of their licence keys (there are no accounts and no
   passwords) and sees every product bought with the same email address: keys, downloads, activated computers and
   support requests. The admin side is admin.php; both are reached from the Portal button on the store. */
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('Referrer-Policy: no-referrer'); header('X-Frame-Options: DENY'); header('X-Content-Type-Options: nosniff');
const P_IDLE = 1800; const P_LIFE = 14400; const P_COOKIE = 'as_portal';
$POST = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'; $do = (string)($_POST['do'] ?? ''); $site = rtrim((string)cfg('site'), '/');
$https = (($_SERVER['HTTPS'] ?? '') && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
$path = rtrim(str_replace('\\', '/', dirname((string)($_SERVER['SCRIPT_NAME'] ?? '/'))), '/') . '/';
$cookie = fn(string $v, int $exp) => setcookie(P_COOKIE, $v, ['expires' => $exp, 'path' => $path, 'httponly' => true, 'samesite' => 'Strict', 'secure' => $https]);
$clean = fn(string $s, int $n) => trim(mb_substr(str_replace("\0", '', $s), 0, $n));
$when = fn(int $t) => gmdate('j M Y', $t);

if ($POST && $do === 'in') {
    throttle('portal', 10, 600);
    $o = find_order_by_key((string)($_POST['key'] ?? '')); if (!$o) fail(404, 'That licence key was not found. Check it against your purchase email.');
    $tok = bin2hex(random_bytes(32)); db()->prepare('DELETE FROM psessions WHERE seen < ?')->execute([time() - P_LIFE]);
    db()->prepare('INSERT INTO psessions (id, order_id, csrf, created, seen) VALUES (?,?,?,?,?)')->execute([hash('sha256', $tok), $o['id'], bin2hex(random_bytes(24)), time(), time()]);
    $cookie($tok, 0); header('Location: portal.php', true, 303); exit;
}
$S = null; $tok = (string)($_COOKIE[P_COOKIE] ?? '');
if (preg_match('/^[a-f0-9]{64}$/', $tok)) { $q = db()->prepare('SELECT * FROM psessions WHERE id = ? AND seen > ? AND created > ?'); $q->execute([hash('sha256', $tok), time() - P_IDLE, time() - P_LIFE]); $S = $q->fetch() ?: null; }
if (!$S) { header('Location: ' . $site . '/portal.html', true, 303); exit; }
db()->prepare('UPDATE psessions SET seen = ? WHERE id = ?')->execute([time(), $S['id']]);
if ($POST && !hash_equals($S['csrf'], (string)($_POST['csrf'] ?? ''))) fail(403, 'That form has expired. Open the portal again.');
if ($POST && $do === 'out') { db()->prepare('DELETE FROM psessions WHERE id = ?')->execute([$S['id']]); $cookie('', 1); header('Location: ' . $site . '/portal.html', true, 303); exit; }

/* everything bought with the same email address as the key that was used */
$q = db()->prepare('SELECT * FROM orders WHERE id = ?'); $q->execute([$S['order_id']]); $me = $q->fetch(); if (!$me) fail(404, 'That licence was not found.');
if ((string)$me['email'] !== '') { $q = db()->prepare("SELECT * FROM orders WHERE LOWER(email) = LOWER(?) AND product != 'suite-upgrade' ORDER BY id DESC"); $q->execute([$me['email']]); $orders = $q->fetchAll(); } else $orders = [$me];
$ids = array_column($orders, 'id'); $byId = array_column($orders, null, 'id');

if ($POST && $do === 'cancelrent') {
    $o = $byId[(int)($_POST['order'] ?? 0)] ?? null; if (!$o || ($o['plan'] ?? 'own') !== 'rent') fail(400, 'That is not a monthly rental.');
    if (empty($o['sub_code']) || empty($o['sub_token'])) fail(409, 'Paystack has not finished setting up this rental yet. Try again in a few minutes, or write to ' . cfg('email') . '.');
    $j = paystack_call('POST', '/subscription/disable', ['code' => $o['sub_code'], 'token' => $o['sub_token']]);
    if (empty($j['status'])) fail(502, 'Paystack could not cancel this rental just now. Try again, or write to ' . cfg('email') . '.');
    db()->prepare('UPDATE orders SET sub_off = 1 WHERE id = ?')->execute([$o['id']]);
    header('Location: portal.php', true, 303); exit;
}
if ($POST && $do === 'ticket') {
    throttle('support', 8, 3600);
    $o = $byId[(int)($_POST['order'] ?? 0)] ?? null; if (!$o) fail(400, 'Choose the product the problem is with.');
    $subject = $clean((string)($_POST['subject'] ?? ''), 140); $body = $clean((string)($_POST['body'] ?? ''), 6000);
    if (mb_strlen($subject) < 3) fail(400, 'Say in a few words what the problem is.');
    if (mb_strlen($body) < 10) fail(400, 'Describe what happened, and what you expected to happen.');
    $t = open_ticket($o, $subject, $body, (string)$o['email'] ?: (string)$me['email']);
    header('Location: support.php?t=' . $t['token'] . '&new=1', true, 303); exit;
}

$csrf = '<input type="hidden" name="csrf" value="' . h($S['csrf']) . '">'; $max = (int)(setting('max_devices') ?: 4); $cards = ''; $opts = '';
foreach ($orders as $o) {
    $p = product($o['product']) ?? []; $addon = !empty($p['addonOf']); $live = ($o['status'] ?? 'active') === 'active';
    $q = db()->prepare('SELECT * FROM activations WHERE order_id = ? ORDER BY id'); $q->execute([$o['id']]); $acts = $q->fetchAll();
    $pcs = $acts ? implode(', ', array_map(fn($a) => h($a['device_name']), $acts)) : 'Not activated yet';
    $btn = !$live ? '<span class="soon">This licence is no longer active</span>' : ($addon ? '<span class="soon">Add-on: enter the key under Licence in ' . h(addon_hosts($o)) . '</span>' : '<a class="btn sm" href="' . h(download_url($o)) . '">Download the installer</a> <a class="btn sm ghost" href="offline.php">Activate a computer with no internet</a>' . ($o['product'] === 'suite' ? ' <a class="btn sm ghost" href="' . h($site) . '/build.html">Add modules</a>' : ''));
    $rent = ($o['plan'] ?? 'own') === 'rent'; $rentLine = '';
    if ($rent) { $until = (int)$o['expires']; $on = rent_until($o) > time();
        $rentLine = '<div class="once" style="margin-bottom:12px"><b>Monthly rental.</b> ' . (!empty($o['sub_off']) ? 'Cancelled: it works until ' . gmdate('j M Y', $until) . ' and then goes view only. Your company stays on the web version, and you can still download it.' : ($on ? 'Paid up to ' . gmdate('j M Y', $until) . '. It renews each month by itself.' : 'It has ended and the company is view only. Rent it again on the store to switch it back on.'))
            . ('<div style="margin-top:8px">Web version: <a href="' . h(web_url()) . '/">' . h(web_url()) . '</a>. Sign in with ' . h($o['email']) . '.</div>')
            . (empty($o['sub_off']) && $on ? '<form method="post" style="margin-top:8px" onsubmit="return confirm(\'Cancel the monthly rental? It keeps working until the date shown.\')">' . $csrf . '<input type="hidden" name="do" value="cancelrent"><input type="hidden" name="order" value="' . (int)$o['id'] . '"><button class="btn sm ghost" type="submit">Cancel my rental</button></form>' : '') . '</div>'; }
    if ($rent) { $cards .= '<div class="buy" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline"><h3>' . h($p['name'] ?? $o['product']) . ' (web version)</h3><span class="muted">Rented ' . $when((int)$o['created']) . '</span></div><div class="once" style="margin:10px 0 12px">Rented by ' . h($o['name']) . '. One company on the web version.</div>' . $rentLine . '</div>';
        $opts .= '<option value="' . (int)$o['id'] . '">' . h($p['name'] ?? $o['product']) . '</option>'; continue; }
    $cards .= '<div class="buy" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline"><h3>' . h($p['name'] ?? $o['product']) . '</h3><span class="muted">Bought ' . $when((int)$o['created']) . '</span></div>'
        . '<div class="price" style="font-size:1.25rem;margin:10px 0 4px;user-select:all">' . h($o['lkey']) . '</div><div class="once" style="margin-bottom:12px">Licensed to ' . h($o['name']) . '. Basis: ' . h(basis_name($o)) . '. Computers: ' . count($acts) . ' of ' . $max . ' (' . $pcs . ').' . ($o['product'] === 'suite' ? '<br>Modules: ' . h(implode(', ', array_map(fn($id) => product($id)['name'] ?? $id, order_modules($o)))) . '.' : '') . '</div>' . $rentLine . $btn . '</div>';
    $opts .= '<option value="' . (int)$o['id'] . '">' . h($p['name'] ?? $o['product']) . '</option>';
}
$in = implode(',', array_map('intval', $ids)); $tix = db()->query("SELECT * FROM tickets WHERE order_id IN ($in) ORDER BY updated DESC")->fetchAll();
$label = ['open' => 'With us', 'answered' => 'Answered', 'closed' => 'Closed'];
$list = $tix ? '<ul class="feat" style="columns:1">' . implode('', array_map(fn($t) => '<li><a href="support.php?t=' . h($t['token']) . '"><b>S-' . str_pad((string)$t['id'], 5, '0', STR_PAD_LEFT) . '</b> ' . h($t['subject']) . '</a><br><span class="muted">' . h(product($byId[$t['order_id']]['product'])['name'] ?? '') . '. ' . h($label[$t['status']] ?? $t['status']) . ', updated ' . $when((int)$t['updated']) . '</span></li>', $tix)) . '</ul>' : '<p class="muted">No support requests yet.</p>';
echo page('Your products',
    '<div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center;margin:-8px 0 26px"><p style="margin:0">' . ((string)$me['email'] !== '' ? 'Everything bought with ' . h($me['email']) . '.' : 'Licensed to ' . h($me['name']) . '.') . '</p><form method="post">' . $csrf . '<input type="hidden" name="do" value="out"><button class="btn sm ghost" type="submit">Sign out</button></form></div>'
    . '<div class="sup" style="margin-top:0"><div>' . $cards . '<h2 style="font-size:1.5rem;margin:34px 0 6px">Support requests</h2>' . $list . '</div>'
    . '<aside class="buy"><h3>Report an issue</h3><form method="post" style="margin-top:14px">' . $csrf . '<input type="hidden" name="do" value="ticket">'
    . '<div class="field"><label for="order">Product</label><select id="order" name="order">' . $opts . '</select></div>'
    . '<div class="field"><label for="subject">What is the problem, in a few words?</label><input id="subject" name="subject" required maxlength="140"></div>'
    . '<div class="field"><label for="body">What happened?</label><textarea id="body" name="body" rows="6" required maxlength="6000"></textarea><small>Do not send your company file or passwords.</small></div>'
    . '<button class="btn" type="submit">Send request</button></form></aside></div>');
