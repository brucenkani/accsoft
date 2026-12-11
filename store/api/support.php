<?php
/* Support for buyers, with no account: a request is opened with the licence key, and the buyer comes back to it through
   the private link that is emailed to them. The store answers in the admin area; both sides are told by email. */
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('Referrer-Policy: no-referrer'); header('X-Frame-Options: DENY');
$me = 'support.php'; $post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'; $do = (string)($_POST['do'] ?? '');
$clean = fn(string $s, int $n) => trim(mb_substr(str_replace("\0", '', $s), 0, $n));
function ticket_by(string $token): ?array { if (!preg_match('/^[a-z0-9]{24}$/', $token)) return null; $q = db()->prepare('SELECT * FROM tickets WHERE token = ?'); $q->execute([$token]); return $q->fetch() ?: null; }
function ticket_url(array $t): string { return rtrim((string)cfg('api_url'), '/') . '/support.php?t=' . $t['token']; }
function ticket_no(array $t): string { return 'S-' . str_pad((string)$t['id'], 5, '0', STR_PAD_LEFT); }
function when(int $t): string { return gmdate('j M Y, H:i', $t) . ' UTC'; }
$field = fn(string $id, string $label, string $attrs, string $hint = '') => '<div class="field"><label for="' . $id . '">' . $label . '</label><input id="' . $id . '" name="' . $id . '" ' . $attrs . '>' . ($hint ? '<small>' . $hint . '</small>' : '') . '</div>';

if ($post && $do === 'new') {
    if (!empty($_POST['website'])) fail(400, 'The request could not be sent.');   // a field people never see: only robots fill it
    throttle('support', 8, 3600);
    $o = find_order_by_key((string)($_POST['key'] ?? '')); if (!$o) fail(404, 'That licence key was not found. Check it against your purchase email.');
    $subject = $clean((string)($_POST['subject'] ?? ''), 140); $body = $clean((string)($_POST['body'] ?? ''), 6000); $email = $clean((string)($_POST['email'] ?? ''), 160) ?: (string)$o['email'];
    if (mb_strlen($subject) < 3) fail(400, 'Say in a few words what the problem is.');
    if (mb_strlen($body) < 10) fail(400, 'Describe what happened, and what you expected to happen.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail(400, 'Enter a valid email address for the reply.');
    $extra = array_filter(['Version' => $clean((string)($_POST['version'] ?? ''), 40)]);
    if ($extra) $body .= "\n\n" . implode("\n", array_map(fn($k, $v) => "$k: $v", array_keys($extra), $extra));
    $t = open_ticket($o, $subject, $body, $email); $token = $t['token'];
    header('Location: ' . $me . '?t=' . $token . '&new=1', true, 303); exit;
}
if ($post && $do === 'reply') {
    throttle('support', 20, 3600);
    $t = ticket_by((string)($_POST['t'] ?? '')); if (!$t) fail(404, 'That request was not found.');
    $body = $clean((string)($_POST['body'] ?? ''), 6000); if (mb_strlen($body) < 2) fail(400, 'Write your message first.');
    $q = db()->prepare('SELECT * FROM orders WHERE id = ?'); $q->execute([$t['order_id']]); $o = $q->fetch() ?: ['name' => 'Buyer', 'product' => '', 'reference' => ''];
    db()->prepare('INSERT INTO messages (ticket_id, who, author, body, created) VALUES (?,?,?,?,?)')->execute([$t['id'], 'buyer', $o['name'], $body, time()]);
    db()->prepare("UPDATE tickets SET status = 'open', updated = ? WHERE id = ?")->execute([time(), $t['id']]);
    send_mail((string)(setting('support_email') ?: cfg('email')), 'Reply on ' . ticket_no($t) . ': ' . $t['subject'], "From: {$o['name']} <{$t['email']}>\r\n\r\n$body\r\n\r\n" . rtrim((string)cfg('api_url'), '/') . '/admin.php?p=ticket&id=' . $t['id'] . "\r\n");
    header('Location: ' . $me . '?t=' . $t['token'] . '&sent=1', true, 303); exit;
}
if ($post && $do === 'list') {
    throttle('support-list', 15, 600);
    $o = find_order_by_key((string)($_POST['key2'] ?? '')); if (!$o) fail(404, 'That licence key was not found. Check it against your purchase email.');
    $q = db()->prepare('SELECT * FROM tickets WHERE order_id = ? ORDER BY updated DESC'); $q->execute([$o['id']]); $rows = $q->fetchAll();
    $label = ['open' => 'With us', 'answered' => 'Answered', 'closed' => 'Closed'];
    $list = $rows ? '<ul class="feat" style="columns:1;max-width:760px">' . implode('', array_map(fn($t) => '<li><a href="' . $me . '?t=' . h($t['token']) . '"><b>' . h(ticket_no($t)) . '</b> ' . h($t['subject']) . '</a><br><span class="muted">' . h($label[$t['status']] ?? $t['status']) . ', last updated ' . h(when((int)$t['updated'])) . '</span></li>', $rows)) . '</ul>'
        : '<p>This licence has no support requests yet.</p>';
    echo page('Your support requests', '<p>Licensed to <b>' . h($o['name']) . '</b>.</p>' . $list . '<p style="margin-top:26px"><a class="btn" href="' . $me . '">Report a new issue</a></p>'); exit;
}
if (isset($_GET['t'])) {
    throttle('support-view', 120, 600);
    $t = ticket_by((string)$_GET['t']); if (!$t) fail(404, 'That request was not found. Use the link in the email we sent you, or enter your licence key on the support page.');
    $q = db()->prepare('SELECT * FROM messages WHERE ticket_id = ? ORDER BY id'); $q->execute([$t['id']]);
    $thread = ''; foreach ($q as $m) $thread .= '<div class="note" style="margin:0 0 14px;max-width:760px;' . ($m['who'] === 'store' ? '' : 'border-left-color:var(--green);background:var(--card);border:1px solid var(--rule);border-left:3px solid var(--green)') . '"><b>' . h($m['who'] === 'store' ? 'Accounting Software' : 'You') . '</b> <span class="muted">' . h(when((int)$m['created'])) . '</span><div style="white-space:pre-wrap;margin-top:6px">' . h($m['body']) . '</div></div>';
    $state = ['open' => 'We have your request and will reply by email.', 'answered' => 'We have replied. Answer below if you need more help.', 'closed' => 'This request is closed. Write below to open it again.'][$t['status']] ?? '';
    $flash = isset($_GET['new']) ? '<p class="note" style="margin-bottom:22px">Your request was sent. We have emailed you this page\'s link: keep it private, it opens this request without a password.</p>' : (isset($_GET['sent']) ? '<p class="note" style="margin-bottom:22px">Your message was sent.</p>' : '');
    echo page(ticket_no($t) . ': ' . $t['subject'], $flash . '<p class="muted" style="margin-bottom:22px">' . h($state) . '</p>' . $thread
        . '<form method="post" action="' . $me . '" style="max-width:760px;margin-top:26px"><input type="hidden" name="do" value="reply"><input type="hidden" name="t" value="' . h($t['token']) . '">'
        . '<div class="field"><label for="body">Add a message</label><textarea id="body" name="body" rows="6" required maxlength="6000"></textarea></div><button class="btn" type="submit">Send message</button></form>'); exit;
}
echo page('Support',
    '<p style="max-width:62ch">Report a problem with a tool you bought. You need your licence key, from your purchase email or the Licence page of the tool. There is no account to create.</p>'
    . '<form method="post" action="' . $me . '" style="max-width:620px;margin-top:26px"><input type="hidden" name="do" value="new">'
    . $field('key', 'Licence key', 'required autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"')
    . $field('subject', 'What is the problem, in a few words?', 'required maxlength="140"')
    . '<div class="field"><label for="body">What happened?</label><textarea id="body" name="body" rows="8" required maxlength="6000"></textarea><small>The screen you were on, what you did, what you saw and what you expected. Do not send your company file or passwords.</small></div>'
    . $field('version', 'Version of the tool (optional)', 'maxlength="40"', 'Shown on the Licence page of the tool.')
    . $field('email', 'Email for the reply (optional)', 'type="email" maxlength="160" autocomplete="email"', 'Leave empty to use the address the tool was bought with.')
    . '<div style="position:absolute;left:-9999px" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>'
    . '<button class="btn" type="submit">Send request</button></form>'
    . '<h2 style="font-size:1.6rem;margin:56px 0 10px">Check a request</h2><p>Enter your licence key to see your requests and our replies.</p>'
    . '<form method="post" action="' . $me . '" style="max-width:620px;margin-top:14px"><input type="hidden" name="do" value="list">' . $field('key2', 'Licence key', 'required autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"')
    . '<button class="btn ghost" type="submit">Show my requests</button></form>');
