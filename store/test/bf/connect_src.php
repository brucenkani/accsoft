<?php
/* ===== Connected apps and automations (31 Dec 2026) =====
 *
 * 1. The connection point: other programs (n8n, Zapier, Make, a web shop, a script) read from a company and hand work to it
 *    with a key the company's owner or administrator creates. Addresses start with /api/v1/.
 *      - Reading: the company, customers, suppliers, items, invoices and supplier invoices.
 *      - Handing in: a customer, a supplier, a sales invoice or a supplier invoice. What is handed in waits in the company's
 *        inbox; BizFin on the user's side turns it into a customer, a supplier or a DRAFT document. Nothing is posted from
 *        outside, and nothing that exists is ever changed or deleted from outside, so a posted document stays exactly as it
 *        was posted.
 *      - Notifications out: when a document is posted or paid, or a customer or supplier is added, a message goes to the
 *        addresses the company entered. They are worked out here from what changed in a save, so they cover every way of
 *        working (browser, Windows program working online, phone, imports, till).
 *
 * 2. Ready-made automations a user switches on: overdue reminders and monthly statements to customers, and a summary to the
 *    owner. BizFin on the user's side sends a small "feed" after a save (what is owed, by whom, the day's figures); the daily
 *    run here sends the emails from it. Totals and balances are therefore worked out by the same code as the screens.
 */

function connect_schema(): void {
    static $d = false; if ($d) return; $d = true; global $CFG;
    $my = ($CFG['db_driver'] ?? 'mysql') !== 'sqlite';
    $tail = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
    $big = $my ? 'MEDIUMTEXT' : 'TEXT';
    db()->exec("CREATE TABLE IF NOT EXISTS api_keys (id VARCHAR(32) PRIMARY KEY, company_id VARCHAR(32) NOT NULL, name VARCHAR(80) NOT NULL, hash VARCHAR(64) NOT NULL, hint VARCHAR(12) NOT NULL, created_by VARCHAR(32) NULL, created_at INT NOT NULL, last_used_at INT NULL, revoked_at INT NULL)$tail");
    db()->exec("CREATE TABLE IF NOT EXISTS api_inbox (id VARCHAR(32) PRIMARY KEY, company_id VARCHAR(32) NOT NULL, type VARCHAR(20) NOT NULL, ref VARCHAR(100) NOT NULL, data TEXT NOT NULL, status VARCHAR(12) NOT NULL, result VARCHAR(300) NULL, key_id VARCHAR(32) NULL, created_at INT NOT NULL, done_at INT NULL)$tail");
    db()->exec("CREATE TABLE IF NOT EXISTS api_hooks (id VARCHAR(32) PRIMARY KEY, company_id VARCHAR(32) NOT NULL, url VARCHAR(400) NOT NULL, events VARCHAR(300) NOT NULL, secret VARCHAR(80) NOT NULL, active INT NOT NULL, fails INT NOT NULL, last_at INT NULL, last_status VARCHAR(60) NULL, created_at INT NOT NULL)$tail");
    db()->exec("CREATE TABLE IF NOT EXISTS api_events (id VARCHAR(32) PRIMARY KEY, company_id VARCHAR(32) NOT NULL, type VARCHAR(40) NOT NULL, doc VARCHAR(60) NOT NULL, data TEXT NOT NULL, status VARCHAR(10) NOT NULL, tries INT NOT NULL, created_at INT NOT NULL, sent_at INT NULL)$tail");
    db()->exec("CREATE TABLE IF NOT EXISTS auto_feed (company_id VARCHAR(32) PRIMARY KEY, feed $big NOT NULL, updated_at INT NOT NULL, day VARCHAR(10) NULL, n INT NOT NULL, cfg TEXT NULL)$tail");
    try { db()->exec('ALTER TABLE auto_feed ADD COLUMN cfg TEXT NULL'); } catch (Throwable $e) { /* already there */ }
    foreach (['CREATE INDEX idx_apikey_hash ON api_keys (hash)', 'CREATE INDEX idx_apikey_co ON api_keys (company_id)', 'CREATE INDEX idx_apiinbox_co ON api_inbox (company_id, status)', 'CREATE INDEX idx_apiinbox_ref ON api_inbox (company_id, type, ref)',
              'CREATE INDEX idx_apihooks_co ON api_hooks (company_id)', 'CREATE INDEX idx_apievents_st ON api_events (status, created_at)', 'CREATE INDEX idx_apievents_doc ON api_events (company_id, type, doc)'] as $x) { try { db()->exec($x); } catch (Throwable $e) { } }
}

const CONNECT_EVENTS = ['invoice.posted', 'invoice.paid', 'credit_note.posted', 'bill.posted', 'bill.paid', 'receipt.posted', 'supplier_payment.posted', 'customer.created', 'supplier.created', 'lead.created', 'deal.won', 'deal.lost'];
const CONNECT_DOC_EVENTS = ['inv' => 'invoice.posted', 'crn' => 'credit_note.posted', 'sinv' => 'bill.posted', 'rcp' => 'receipt.posted', 'spay' => 'supplier_payment.posted'];

/* ------------------------------------------------------------------ the signed-in side: keys, notification addresses, inbox */
function connect_route(string $k, callable $id): bool {
    switch ($k) {
        case 'GET companies/:id/connect': api_connect_get($id(1)); return true;
        case 'POST companies/:id/connect/keys': api_connect_key_new($id(1)); return true;
        case 'DELETE companies/:id/connect/keys/:id': api_connect_key_revoke($id(1), $id(4)); return true;
        case 'POST companies/:id/connect/hooks': api_connect_hook_new($id(1)); return true;
        case 'DELETE companies/:id/connect/hooks/:id': api_connect_hook_del($id(1), $id(4)); return true;
        case 'POST companies/:id/connect/hooks/:id/test': api_connect_hook_test($id(1), $id(4)); return true;
        case 'GET companies/:id/inbox': api_inbox_pending($id(1)); return true;
        case 'POST companies/:id/inbox/ack': api_inbox_ack($id(1)); return true;
        case 'POST companies/:id/auto/feed': api_auto_feed($id(1)); return true;
        case 'GET companies/:id/auto': api_auto_status($id(1)); return true;
    }
    return false;
}
function connect_no_demo(string $cid): void { if (is_demo_copy($cid)) fail('This is a demo company. Connected apps work in your own company.', 403); }
function api_connect_get(string $cid): void {
    $c = load_company($cid, 'admin'); connect_schema();
    $keys = all('SELECT id, name, hint, created_at, last_used_at FROM api_keys WHERE company_id = ? AND revoked_at IS NULL ORDER BY created_at', [$cid]);
    $hooks = all('SELECT id, url, events, active, fails, last_at, last_status, created_at FROM api_hooks WHERE company_id = ? ORDER BY created_at', [$cid]);
    foreach ($hooks as &$h) { $h['events'] = array_values(array_filter(explode(',', (string)$h['events']))); $h['active'] = (bool)$h['active']; } unset($h);
    $inbox = all('SELECT id, type, ref, status, result, created_at, done_at FROM api_inbox WHERE company_id = ? ORDER BY created_at DESC LIMIT 30', [$cid]);
    $sent = all('SELECT type, doc, status, created_at, sent_at FROM api_events WHERE company_id = ? ORDER BY created_at DESC LIMIT 15', [$cid]);
    out(['base' => site_url() . '/api/v1', 'companyId' => $cid, 'keys' => $keys, 'hooks' => $hooks, 'inbox' => $inbox, 'sent' => $sent, 'events' => CONNECT_EVENTS, 'docs' => site_url() . '/developers/']);
}
function api_connect_key_new(string $cid): void {
    $c = load_company($cid, 'admin'); $u = me(); need_verified($u); connect_schema(); connect_no_demo($cid);
    $name = trim(str(body(), 'name', 80)); if ($name === '') fail('Give the key a name, such as the program that will use it.');
    if ((int)val('SELECT COUNT(*) FROM api_keys WHERE company_id = ? AND revoked_at IS NULL', [$cid]) >= 10) fail('A company can have 10 keys. Remove one that is no longer used.');
    $key = 'bf_' . bin2hex(random_bytes(24)); $kid = rid();
    q('INSERT INTO api_keys (id, company_id, name, hash, hint, created_by, created_at) VALUES (?,?,?,?,?,?,?)', [$kid, $cid, $name, hash('sha256', $key), substr($key, -4), $u['id'], now()]);
    log_act($cid, $c['firm_id'], 'connect.key', 'Key created for connected apps: ' . $name);
    out(['id' => $kid, 'name' => $name, 'key' => $key, 'hint' => substr($key, -4)]);   // the only time the key is shown
}
function api_connect_key_revoke(string $cid, string $kid): void {
    $c = load_company($cid, 'admin'); connect_schema();
    $r = one('SELECT name FROM api_keys WHERE id = ? AND company_id = ? AND revoked_at IS NULL', [$kid, $cid]); if (!$r) fail('Key not found.', 404);
    q('UPDATE api_keys SET revoked_at = ? WHERE id = ?', [now(), $kid]);
    log_act($cid, $c['firm_id'], 'connect.key', 'Key removed: ' . $r['name']);
    out(['ok' => true]);
}
/* a notification address must be a public https address: never this server, a private network or a bare IP on one */
function connect_url_ok(string $url): ?string {
    global $CFG;
    $p = parse_url($url); $host = strtolower((string)($p['host'] ?? '')); $scheme = strtolower((string)($p['scheme'] ?? ''));
    if (!empty($CFG['hooks_allow_local']) && !str_starts_with((string)($CFG['site_url'] ?? ''), 'https://') && $scheme === 'http' && in_array($host, ['localhost', '127.0.0.1'], true)) return null;   // test set-ups only
    if ($scheme !== 'https' || $host === '' || strlen($url) > 400 || isset($p['user'])) return 'Enter a full address that starts with https://';
    if (isset($p['port']) && !in_array((int)$p['port'], [443, 8443], true)) return 'The address must use the normal https port.';
    if ($host === strtolower((string)parse_url(site_url(), PHP_URL_HOST))) return 'The address must be another program, not BizFin itself.';
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (@gethostbynamel($host) ?: []);
    if (!$ips) return 'That address could not be found. Check it and try again.';
    foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return 'The address must be on the public internet.';
    return null;
}
function api_connect_hook_new(string $cid): void {
    $c = load_company($cid, 'admin'); $u = me(); need_verified($u); connect_schema(); connect_no_demo($cid); $b = body();
    $url = trim(str($b, 'url', 400)); if ($m = connect_url_ok($url)) fail($m);
    $ev = array_values(array_intersect(CONNECT_EVENTS, array_map('strval', (array)($b['events'] ?? [])))); if (!$ev) fail('Tick at least one thing to be told about.');
    if ((int)val('SELECT COUNT(*) FROM api_hooks WHERE company_id = ?', [$cid]) >= 10) fail('A company can have 10 notification addresses. Remove one that is no longer used.');
    $hid = rid(); $secret = 'bfs_' . bin2hex(random_bytes(20));
    q('INSERT INTO api_hooks (id, company_id, url, events, secret, active, fails, created_at) VALUES (?,?,?,?,?,1,0,?)', [$hid, $cid, $url, implode(',', $ev), $secret, now()]);
    log_act($cid, $c['firm_id'], 'connect.hook', 'Notifications switched on to ' . parse_url($url, PHP_URL_HOST));
    out(['id' => $hid, 'secret' => $secret]);
}
function api_connect_hook_del(string $cid, string $hid): void {
    $c = load_company($cid, 'admin'); connect_schema();
    $r = one('SELECT url FROM api_hooks WHERE id = ? AND company_id = ?', [$hid, $cid]); if (!$r) fail('Not found.', 404);
    q('DELETE FROM api_hooks WHERE id = ?', [$hid]);
    log_act($cid, $c['firm_id'], 'connect.hook', 'Notifications switched off to ' . parse_url($r['url'], PHP_URL_HOST));
    out(['ok' => true]);
}
function api_connect_hook_test(string $cid, string $hid): void {
    $c = load_company($cid, 'admin'); connect_schema();
    $h = one('SELECT * FROM api_hooks WHERE id = ? AND company_id = ?', [$hid, $cid]); if (!$h) fail('Not found.', 404);
    throttle('hooktest:' . $cid, 20, 3600);
    $r = connect_post($h, ['id' => 'test_' . rid(6), 'type' => 'test', 'created' => gmdate('c'), 'company' => ['id' => $cid, 'name' => $c['name']], 'data' => ['message' => 'This is a test from BizFin. Nothing happened in the books.']]);
    q('UPDATE api_hooks SET last_at = ?, last_status = ?, fails = ?, active = 1 WHERE id = ?', [now(), $r['status'], $r['ok'] ? 0 : (int)$h['fails'], $hid]);
    out(['ok' => $r['ok'], 'status' => $r['status']]);
}

/* ------------------------------------------------------------------ the inbox: what connected apps handed in */
function api_inbox_pending(string $cid): void {
    $c = load_company($cid, 'bookkeeper'); connect_schema();
    $rows = all("SELECT id, type, ref, data, created_at FROM api_inbox WHERE company_id = ? AND status = 'pending' ORDER BY created_at LIMIT 100", [$cid]);
    foreach ($rows as &$r) $r['data'] = json_decode((string)$r['data'], true) ?: []; unset($r);
    out(['items' => $rows]);
}
function api_inbox_ack(string $cid): void {
    $c = load_company($cid, 'bookkeeper'); connect_schema(); $n = 0;
    foreach (array_slice((array)(body()['items'] ?? []), 0, 100) as $it) {
        if (!is_array($it)) continue; $st = (string)($it['status'] ?? '');
        if (!in_array($st, ['done', 'exists', 'rejected'], true)) continue;
        $res = json_encode(['number' => mb_substr((string)($it['number'] ?? ''), 0, 40), 'id' => mb_substr((string)($it['docId'] ?? ''), 0, 60), 'note' => mb_substr((string)($it['note'] ?? ''), 0, 160)], JSON_UNESCAPED_UNICODE);
        $n += q("UPDATE api_inbox SET status = ?, result = ?, done_at = ? WHERE id = ? AND company_id = ? AND status = 'pending'", [$st, $res, now(), (string)($it['id'] ?? ''), $cid])->rowCount();
    }
    if ($n) log_act($cid, $c['firm_id'], 'connect.inbox', $n . ' item' . ($n === 1 ? '' : 's') . ' from connected apps taken in');
    out(['ok' => true, 'n' => $n]);
}

/* ------------------------------------------------------------------ the public side: /api/v1/… with a key */
function connect_public(string $method, array $seg): void {
    connect_schema();
    $key = '';
    foreach (['HTTP_X_API_KEY', 'HTTP_AUTHORIZATION', 'REDIRECT_HTTP_AUTHORIZATION'] as $h) { $v = trim((string)($_SERVER[$h] ?? '')); if ($v !== '') { $key = preg_replace('/^Bearer\s+/i', '', $v); break; } }
    if (!preg_match('/^bf_[a-f0-9]{48}$/', $key)) { throttle('v1bad:' . client_ip(), 60, 600); fail('A key is needed. Send it in the X-API-Key header. Keys are created in BizFin under Connected apps.', 401); }
    $k = one('SELECT id, company_id, name FROM api_keys WHERE hash = ? AND revoked_at IS NULL', [hash('sha256', $key)]);
    if (!$k) { throttle('v1bad:' . client_ip(), 60, 600); fail('This key is not valid, or it was removed.', 401); }
    throttle('v1:' . $k['id'], 120, 60);
    $cid = $k['company_id'];
    $c = one('SELECT * FROM companies WHERE id = ?', [$cid]);
    if (!$c || !empty($c['deleted_at'])) fail('The company for this key no longer exists.', 404);
    if ((int)val('SELECT COALESCE(last_used_at, 0) FROM api_keys WHERE id = ?', [$k['id']]) < now() - 300) q('UPDATE api_keys SET last_used_at = ? WHERE id = ?', [now(), $k['id']]);
    $lic = company_licence($c + ['role' => 'owner']);
    if (empty($lic['ok'])) fail('This company has no active BizFin licence, so connected apps are paused. ' . (string)($lic['msg'] ?? ''), 402);
    $r = $method . ' ' . implode('/', array_slice($seg, 1, 1)) . (isset($seg[2]) ? '/:id' : '');
    $data = null; $books = function () use (&$data, $cid) { if ($data === null) $data = json_decode((string)val('SELECT data FROM companies WHERE id = ?', [$cid]), true) ?: []; return (array)($data['books'] ?? []); };
    $feed = function () use ($cid) { $f = val('SELECT feed FROM auto_feed WHERE company_id = ?', [$cid]); $f = $f ? json_decode((string)$f, true) : null; return is_array($f) ? $f : null; };
    $lim = max(1, min(500, (int)($_GET['limit'] ?? 100))); $off = max(0, (int)($_GET['offset'] ?? 0));
    $page = fn(array $rows) => ['total' => count($rows), 'limit' => $lim, 'offset' => $off, 'data' => array_slice($rows, $off, $lim)];
    $s = fn($v, int $n = 200) => mb_substr(trim((string)($v ?? '')), 0, $n);
    switch ($r) {
        case 'GET company': $B = $books(); $f = $feed();
            out(['id' => $cid, 'name' => $c['name'], 'currency' => 'ZMW', 'yearEnd' => $c['year_end'], 'vatRegistered' => !empty($B['vatRegistered']), 'booksStart' => $s($B['startDate'] ?? '', 10), 'figuresAsAt' => $f ? gmdate('c', (int)($f['at'] ?? 0)) : null]);
        case 'GET customers': case 'GET suppliers':
            $isC = $r === 'GET customers'; $f = $feed(); $bal = (array)(($f ?? [])[$isC ? 'bal' : 'sbal'] ?? []); $rows = [];
            foreach ((array)($books()[$isC ? 'customers' : 'suppliers'] ?? []) as $x) { if (!is_array($x) || empty($x['id']) || !empty($x['pos']) || !empty($x['suspense'])) continue;
                $rows[] = ['id' => $s($x['id'], 60), 'code' => $s($x['code'] ?? '', 40), 'name' => $s($x['name'] ?? ''), 'email' => $s($x['email'] ?? ''), 'phone' => $s($x['phone'] ?? '', 60), 'tpin' => $s($x['vatNo'] ?? '', 30), 'address' => $s($x['address'] ?? '', 400), 'termsDays' => (int)($x['terms'] ?? 0), 'balance' => $f ? round((float)($bal[$x['id']] ?? 0), 2) : null]; }
            $q = mb_strtolower($s($_GET['search'] ?? '', 80)); if ($q !== '') $rows = array_values(array_filter($rows, fn($x) => str_contains(mb_strtolower($x['name'] . ' ' . $x['email'] . ' ' . $x['code'] . ' ' . $x['tpin']), $q)));
            out($page($rows));
        case 'GET items': $rows = [];
            foreach ((array)($books()['items'] ?? []) as $x) { if (!is_array($x) || empty($x['id'])) continue;
                $rows[] = ['id' => $s($x['id'], 60), 'code' => $s($x['code'] ?? '', 60), 'name' => $s($x['desc'] ?? ($x['name'] ?? ''), 300), 'sellingPrice' => round((float)($x['salePrice'] ?? 0), 2), 'unit' => $s($x['unit'] ?? '', 20), 'tracksStock' => (($x['type'] ?? '') === 'stock'), 'active' => ($x['active'] ?? true) !== false]; }
            out($page($rows));
        case 'GET invoices': case 'GET bills':
            $f = $feed(); if (!$f) fail('The lists for this company are not prepared yet. Open the company in BizFin once and save a change, then try again.', 409);
            $rows = (array)(($f['idx'] ?? [])[$r === 'GET invoices' ? 'inv' : 'bill'] ?? []);
            $st = $s($_GET['status'] ?? '', 10); if (in_array($st, ['open', 'paid', 'overdue'], true)) $rows = array_values(array_filter($rows, fn($x) => ($x['status'] ?? '') === $st || ($st === 'open' && ($x['status'] ?? '') === 'overdue')));
            $pid = $s($_GET[$r === 'GET invoices' ? 'customer' : 'supplier'] ?? '', 60); if ($pid !== '') $rows = array_values(array_filter($rows, fn($x) => ($x['partyId'] ?? '') === $pid));
            foreach (['from' => fn($x, $v) => ($x['date'] ?? '') >= $v, 'to' => fn($x, $v) => ($x['date'] ?? '') <= $v] as $g => $fn) { $v = $s($_GET[$g] ?? '', 10); if (preg_match('/^\d{4}-\d\d-\d\d$/', $v)) $rows = array_values(array_filter($rows, fn($x) => $fn($x, $v))); }
            out($page($rows) + ['figuresAsAt' => gmdate('c', (int)($f['at'] ?? 0))]);
        case 'GET leads': $rows = []; $own = fn($k) => preg_replace('/^e:/', '', (string)$k);
            foreach (array_reverse((array)(($books()['crm'] ?? [])['leads'] ?? [])) as $x) { if (!is_array($x) || empty($x['id'])) continue;
                $rows[] = ['id' => $s($x['id'], 60), 'name' => $s($x['name'] ?? ''), 'company' => $s($x['company'] ?? ''), 'email' => $s($x['email'] ?? ''), 'phone' => $s($x['phone'] ?? '', 60), 'source' => $s($x['source'] ?? '', 60), 'status' => $s($x['status'] ?? 'new', 12), 'value' => round((float)($x['value'] ?? 0), 2), 'owner' => $own($x['owner'] ?? ''), 'created' => $s($x['created'] ?? '', 30), 'reference' => $s($x['ext'] ?? '', 100)]; }
            $st = $s($_GET['status'] ?? '', 12); if ($st !== '') $rows = array_values(array_filter($rows, fn($x) => $x['status'] === $st));
            out($page($rows));
        case 'GET deals': $rows = []; $B = $books(); $crm = (array)($B['crm'] ?? []); $own = fn($k) => preg_replace('/^e:/', '', (string)$k);
            $stg = []; foreach ((array)($crm['stages'] ?? []) as $x) if (is_array($x)) $stg[(string)($x['id'] ?? '')] = $x; $cn = []; foreach ((array)($B['customers'] ?? []) as $x) if (is_array($x) && !empty($x['id'])) $cn[$x['id']] = (string)($x['name'] ?? '');
            foreach (array_reverse((array)($crm['deals'] ?? [])) as $x) { if (!is_array($x) || empty($x['id'])) continue; $sg = $stg[(string)($x['stage'] ?? '')] ?? [];
                $rows[] = ['id' => $s($x['id'], 60), 'title' => $s($x['title'] ?? ''), 'customerId' => $s($x['cust'] ?? '', 60), 'customer' => $s($cn[$x['cust'] ?? ''] ?? ''), 'status' => $s($x['status'] ?? 'open', 8), 'stage' => $s($sg['name'] ?? ''), 'chancePercent' => (int)($sg['p'] ?? 0), 'value' => round((float)($x['value'] ?? 0), 2), 'expectedClose' => $s($x['close'] ?? '', 10), 'closed' => $s($x['closed'] ?? '', 10), 'lostReason' => $s($x['lost'] ?? '', 60), 'owner' => $own($x['owner'] ?? ''), 'source' => $s($x['source'] ?? '', 60)]; }
            $st = $s($_GET['status'] ?? '', 8); if (in_array($st, ['open', 'won', 'lost'], true)) $rows = array_values(array_filter($rows, fn($x) => $x['status'] === $st));
            out($page($rows));
        case 'POST leads': $b = connect_body(); $g = fn($k, int $n = 200) => mb_substr(trim((string)($b[$k] ?? '')), 0, $n);
            $l = ['name' => $g('name'), 'company' => $g('company'), 'email' => norm_email($g('email', 190)), 'phone' => $g('phone', 60), 'source' => $g('source', 60), 'notes' => $g('notes', 2000), 'value' => max(0, round((float)($b['value'] ?? 0), 2))];
            if ($l['name'] === '' && $l['company'] === '') fail('Give the name of the person or the business.');
            if ($l['email'] !== '' && !email_ok($l['email'])) fail('The email address is not valid.');
            $l['reference'] = $g('reference', 100) ?: substr(sha1(mb_strtolower($l['name'] . '|' . $l['company'] . '|' . $l['email'] . '|' . $l['phone']) . '|' . gmdate('Y-m-d')), 0, 24);   // no reference given: the same person on the same day is one lead
            connect_take($cid, $k['id'], 'lead', $l); break;
        case 'GET inbox/:id':
            $it = one('SELECT id, type, ref, status, result, created_at, done_at FROM api_inbox WHERE id = ? AND company_id = ?', [(string)$seg[2], $cid]); if (!$it) fail('Not found.', 404);
            out(connect_inbox_view($it));
        case 'POST customers': connect_take($cid, $k['id'], 'customer', connect_party(connect_body(), true)); break;
        case 'POST suppliers': connect_take($cid, $k['id'], 'supplier', connect_party(connect_body(), true)); break;
        case 'POST invoices': connect_take($cid, $k['id'], 'invoice', connect_doc(connect_body(), 'customer')); break;
        case 'POST bills': connect_take($cid, $k['id'], 'bill', connect_doc(connect_body(), 'supplier')); break;
    }
    fail('There is nothing at this address. See ' . site_url() . '/developers/ for the list.', 404);
}
function connect_body(): array {
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 300000) fail('The request is too large.', 413);
    $b = json_decode((string)file_get_contents('php://input', false, null, 0, 300001), true);
    if (!is_array($b)) fail('Send the details as JSON.');
    return $b;
}
function connect_inbox_view(array $it): array {
    $res = json_decode((string)($it['result'] ?? ''), true) ?: [];
    return ['id' => $it['id'], 'type' => $it['type'], 'reference' => $it['ref'], 'status' => $it['status'], 'number' => $res['number'] ?? null, 'note' => $res['note'] ?? null, 'received' => gmdate('c', (int)$it['created_at']), 'takenIn' => $it['done_at'] ? gmdate('c', (int)$it['done_at']) : null];
}
function connect_party(array $b, bool $top): array {
    $s = fn($k, int $n = 200) => mb_substr(trim((string)($b[$k] ?? '')), 0, $n);
    $p = ['id' => $s('id', 60), 'name' => $s('name'), 'email' => norm_email($s('email', 190)), 'phone' => $s('phone', 60), 'tpin' => preg_replace('/\D/', '', $s('tpin', 30)), 'address' => $s('address', 400), 'termsDays' => max(0, min(365, (int)($b['termsDays'] ?? 0)))];
    if ($p['id'] === '' && $p['name'] === '') fail($top ? 'Give the name.' : 'Give the customer or supplier: an id, or at least a name.');
    if ($p['email'] !== '' && !email_ok($p['email'])) fail('The email address is not valid.');
    if ($p['tpin'] !== '' && strlen($p['tpin']) !== 10) fail('A TPIN has 10 digits.');
    if ($top) { $p['reference'] = $s('reference', 100) ?: ($p['tpin'] ?: mb_strtolower($p['name'])); unset($p['id']); }
    return $p;
}
function connect_doc(array $b, string $who): array {
    $s = fn($k, int $n = 200) => mb_substr(trim((string)($b[$k] ?? '')), 0, $n);
    $ref = $s('reference', 100); if ($ref === '') fail('Give a reference: the number of the order or document in the other program. It stops the same one coming in twice.');
    $d = ['reference' => $ref, $who => connect_party((array)($b[$who] ?? []), false), 'notes' => $s('notes', 1000), 'pricesIncludeVat' => !empty($b['pricesIncludeVat']), 'lines' => []];
    foreach (['date', 'dueDate'] as $k) { $v = $s($k, 10); if ($v !== '' && !(preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $v, $m) && checkdate((int)$m[2], (int)$m[3], (int)$m[1]))) fail('Dates are written as YYYY-MM-DD.'); $d[$k] = $v; }
    if ($who === 'supplier') $d['supplierInvoiceNumber'] = $s('supplierInvoiceNumber', 60) ?: $ref;
    $lines = (array)($b['lines'] ?? []); if (!$lines || count($lines) > 200) fail('Give between 1 and 200 lines.');
    foreach ($lines as $l) { if (!is_array($l)) fail('Each line needs a description and a unit price.');
        $q = isset($l['quantity']) ? (float)$l['quantity'] : 1.0; $p = (float)($l['unitPrice'] ?? 0); $x = (float)($l['discountPercent'] ?? 0);
        $desc = mb_substr(trim((string)($l['description'] ?? '')), 0, 300); $code = mb_substr(trim((string)($l['itemCode'] ?? '')), 0, 60);
        if ($desc === '' && $code === '') fail('Each line needs a description or an item code.');
        if (!is_finite($q) || !is_finite($p) || $q <= 0 || $p < 0 || $q > 1e9 || $p > 1e12 || $x < 0 || $x > 100) fail('A line has a quantity, price or discount that is not valid.');
        $d['lines'][] = ['description' => $desc, 'itemCode' => $code, 'account' => mb_substr(trim((string)($l['account'] ?? '')), 0, 20), 'quantity' => round($q, 4), 'unitPrice' => round($p, 4), 'discountPercent' => round($x, 2), 'vat' => array_key_exists('vat', $l) ? (bool)$l['vat'] : null]; }
    return $d;
}
function connect_take(string $cid, string $kid, string $type, array $d): void {
    $ref = (string)$d['reference'];
    $had = one('SELECT id, type, ref, status, result, created_at, done_at FROM api_inbox WHERE company_id = ? AND type = ? AND ref = ?', [$cid, $type, $ref]);
    if ($had) out(connect_inbox_view($had) + ['duplicate' => true]);
    if ((int)val("SELECT COUNT(*) FROM api_inbox WHERE company_id = ? AND status = 'pending'", [$cid]) >= 2000) fail('2,000 items are waiting to be taken in. Open the company in BizFin so they are taken in, then send more.', 429);
    $id = rid();
    q("INSERT INTO api_inbox (id, company_id, type, ref, data, status, key_id, created_at) VALUES (?,?,?,?,?,'pending',?,?)", [$id, $cid, $type, $ref, json_encode($d, JSON_UNESCAPED_UNICODE), $kid, now()]);
    out(['id' => $id, 'type' => $type, 'reference' => $ref, 'status' => 'pending', 'note' => in_array($type, ['invoice', 'bill'], true) ? 'It will appear in BizFin as a draft for a person to check and post.' : ($type === 'lead' ? 'It will appear under CRM, Leads the next time the company is open in BizFin.' : 'It will be added the next time the company is open in BizFin.')], 202);
}

/* ------------------------------------------------------------------ notifications out */
function connect_hooks_on(string $cid): bool { connect_schema(); return (bool)val('SELECT 1 FROM api_hooks WHERE company_id = ? AND active = 1 LIMIT 1', [$cid]); }
/* called after a company is saved: what became posted, and who was added */
function connect_after_save(string $cid, array $old, array $new): void {
    connect_schema();
    /* which automations are on is kept in the company itself: copied here at every save, so switching one off on any device
       stops it even when that device never sends new figures */
    $a = (array)((($new['books'] ?? [])['auto']) ?? []);
    $cfg = ['overdue' => ['on' => !empty($a['overdue']['on']), 'days' => array_slice(array_map('intval', (array)($a['overdue']['days'] ?? [7, 14, 30])), 0, 5)], 'stmt' => ['on' => !empty($a['stmt']['on']), 'day' => (int)($a['stmt']['day'] ?? 1)], 'summary' => ['on' => !empty($a['summary']['on']), 'freq' => ($a['summary']['freq'] ?? '') === 'weekly' ? 'weekly' : 'daily']];
    $ca = (array)((($new['books'] ?? [])['crm']['auto']) ?? []); $cfg['crm'] = ['daily' => !empty($ca['daily']['on']), 'weekly' => !empty($ca['weekly']['on'])];
    q('UPDATE auto_feed SET cfg = ? WHERE company_id = ?', [json_encode($cfg), $cid]);
    if (!connect_hooks_on($cid)) return;
    $ob = (array)($old['books'] ?? []); $nb = (array)($new['books'] ?? []); $ev = [];
    $live = fn($d) => is_array($d) && !empty($d['id']) && !in_array((string)($d['status'] ?? ''), ['draft', 'void'], true);
    $names = []; foreach (['customers', 'suppliers'] as $g) foreach ((array)($nb[$g] ?? []) as $x) if (is_array($x) && !empty($x['id'])) $names[$x['id']] = $x;
    foreach (CONNECT_DOC_EVENTS as $t => $type) {
        $was = []; foreach ((array)(($ob['docs'] ?? [])[$t] ?? []) as $d) if ($live($d)) $was[$d['id']] = 1;
        foreach ((array)(($nb['docs'] ?? [])[$t] ?? []) as $d) { if (!$live($d) || isset($was[$d['id']]) || count($ev) >= 200) continue;
            $pid = (string)($d['cust'] ?? $d['supp'] ?? ''); $p = $names[$pid] ?? [];
            $x = ['id' => (string)$d['id'], 'number' => (string)($d['no'] ?? ''), 'date' => (string)($d['date'] ?? ''), 'reference' => mb_substr((string)($d['ref'] ?? ''), 0, 100),
                  (isset($d['supp']) ? 'supplier' : 'customer') => ['id' => $pid, 'name' => (string)($p['name'] ?? ''), 'email' => (string)($p['email'] ?? '')]];
            if (in_array($t, ['rcp', 'spay'], true)) $x['amount'] = round((float)($d['amount'] ?? 0), 2);
            else { $x['dueDate'] = (string)($d['due'] ?? ''); $x['lines'] = array_map(fn($l) => ['description' => mb_substr((string)($l['desc'] ?? ''), 0, 300), 'quantity' => (float)($l['qty'] ?? 0), 'unitPrice' => (float)($l['price'] ?? 0)], array_slice(array_values(array_filter((array)($d['lines'] ?? []), 'is_array')), 0, 100)); }
            $ev[] = [$type, (string)$d['id'], $x]; }
    }
    foreach (['customers' => 'customer.created', 'suppliers' => 'supplier.created'] as $g => $type) {
        $was = []; foreach ((array)($ob[$g] ?? []) as $x) if (is_array($x) && !empty($x['id'])) $was[$x['id']] = 1;
        $added = array_values(array_filter((array)($nb[$g] ?? []), fn($x) => is_array($x) && !empty($x['id']) && !isset($was[$x['id']]) && empty($x['pos']) && empty($x['suspense'])));
        if (count($added) > 50) continue;   // a bulk import: not one message per line
        foreach ($added as $x) $ev[] = [$type, (string)$x['id'], ['id' => (string)$x['id'], 'name' => (string)($x['name'] ?? ''), 'email' => (string)($x['email'] ?? ''), 'phone' => (string)($x['phone'] ?? ''), 'tpin' => (string)($x['vatNo'] ?? '')]];
    }
    /* the CRM: leads added, deals won or lost */
    $oc = (array)($ob['crm'] ?? []); $nc = (array)($nb['crm'] ?? []); $own = fn($k) => preg_replace('/^e:/', '', (string)$k);
    $was = []; foreach ((array)($oc['leads'] ?? []) as $x) if (is_array($x) && !empty($x['id'])) $was[$x['id']] = 1;
    $added = array_values(array_filter((array)($nc['leads'] ?? []), fn($x) => is_array($x) && !empty($x['id']) && !isset($was[$x['id']])));
    if (count($added) <= 50) foreach ($added as $x) $ev[] = ['lead.created', (string)$x['id'], ['id' => (string)$x['id'], 'name' => (string)($x['name'] ?? ''), 'company' => (string)($x['company'] ?? ''), 'email' => (string)($x['email'] ?? ''), 'phone' => (string)($x['phone'] ?? ''), 'source' => (string)($x['source'] ?? ''), 'value' => round((float)($x['value'] ?? 0), 2), 'owner' => $own($x['owner'] ?? '')]];
    $wasSt = []; foreach ((array)($oc['deals'] ?? []) as $x) if (is_array($x) && !empty($x['id'])) $wasSt[$x['id']] = (string)($x['status'] ?? 'open');
    foreach ((array)($nc['deals'] ?? []) as $x) { if (!is_array($x) || empty($x['id'])) continue; $st = (string)($x['status'] ?? 'open'); if (!in_array($st, ['won', 'lost'], true) || ($wasSt[$x['id']] ?? 'open') === $st) continue;
        $p = $names[(string)($x['cust'] ?? '')] ?? [];
        $ev[] = ['deal.' . $st, (string)$x['id'] . ':' . (string)($x['closed'] ?? ''), ['id' => (string)$x['id'], 'title' => (string)($x['title'] ?? ''), 'value' => round((float)($x['value'] ?? 0), 2), 'closed' => (string)($x['closed'] ?? ''), 'customer' => ['id' => (string)($x['cust'] ?? ''), 'name' => (string)($p['name'] ?? ''), 'email' => (string)($p['email'] ?? '')], 'owner' => $own($x['owner'] ?? ''), 'source' => (string)($x['source'] ?? ''), 'lostReason' => (string)($x['lost'] ?? '')]]; }
    foreach ($ev as [$type, $doc, $x]) connect_queue($cid, $type, $doc, $x);
}
function connect_queue(string $cid, string $type, string $doc, array $x): void {
    if (val('SELECT 1 FROM api_events WHERE company_id = ? AND type = ? AND doc = ?', [$cid, $type, $doc])) return;   // each thing is told once
    q("INSERT INTO api_events (id, company_id, type, doc, data, status, tries, created_at) VALUES (?,?,?,?,?,'new',0,?)", [rid(), $cid, $type, $doc, json_encode($x, JSON_UNESCAPED_UNICODE), now()]);
}
function connect_post(array $h, array $payload): array {
    if (!function_exists('curl_init')) return ['ok' => false, 'status' => 'curl is not available on the server'];
    if (connect_url_ok((string)$h['url']) !== null) return ['ok' => false, 'status' => 'address not allowed'];
    $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $ch = curl_init((string)$h['url']);
    /* send to the very address that was just checked: the name is looked up once here and pinned, so it cannot point somewhere
       private between the check and the send */
    $pu = parse_url((string)$h['url']); $host = strtolower((string)($pu['host'] ?? '')); $port = (int)($pu['port'] ?? (($pu['scheme'] ?? '') === 'http' ? 80 : 443));
    if (!filter_var($host, FILTER_VALIDATE_IP) && !in_array($host, ['localhost'], true)) { $ip = @gethostbyname($host);
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) { curl_close($ch); return ['ok' => false, 'status' => 'address not allowed']; }
        curl_setopt($ch, CURLOPT_RESOLVE, ["$host:$port:$ip"]); }
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXREDIRS => 0,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'User-Agent: BizFin-Notifications/1', 'X-BizFin-Event: ' . $payload['type'], 'X-BizFin-Signature: sha256=' . hash_hmac('sha256', $body, (string)$h['secret'])]]);
    curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
    return ['ok' => $code >= 200 && $code < 300, 'status' => $code ? 'answered ' . $code : mb_substr('no answer' . ($err ? ': ' . $err : ''), 0, 60)];
}
/* sends what is waiting for a company (all companies when none is given: the sweep), with the figures from the feed added */
function connect_deliver(?string $cid = null, int $budget = 20): int {
    connect_schema(); $sent = 0;
    $rows = $cid ? all("SELECT * FROM api_events WHERE company_id = ? AND status = 'new' ORDER BY created_at LIMIT $budget", [$cid])
                 : all("SELECT * FROM api_events WHERE status = 'new' AND created_at < ? ORDER BY created_at LIMIT $budget", [now() - 45]);
    $hooks = []; $feeds = []; $names = [];
    foreach ($rows as $e) {
        $co = $e['company_id'];
        // claim it first, so two requests finishing together do not both send it
        if (!q("UPDATE api_events SET status = 'busy' WHERE id = ? AND status = 'new'", [$e['id']])->rowCount()) continue;
        $hooks[$co] ??= all('SELECT * FROM api_hooks WHERE company_id = ? AND active = 1', [$co]);
        if (!array_key_exists($co, $feeds)) { $f = val('SELECT feed FROM auto_feed WHERE company_id = ?', [$co]); $feeds[$co] = $f ? (json_decode((string)$f, true) ?: null) : null; $names[$co] = (string)val('SELECT name FROM companies WHERE id = ?', [$co]); }
        $x = json_decode((string)$e['data'], true) ?: [];
        $kind = str_starts_with($e['type'], 'bill') ? 'bill' : (str_starts_with($e['type'], 'invoice') ? 'inv' : '');
        if ($kind && $feeds[$co]) foreach ((array)(($feeds[$co]['idx'] ?? [])[$kind] ?? []) as $r) if (($r['id'] ?? '') === $e['doc']) { $x += ['net' => $r['net'] ?? null, 'vat' => $r['vat'] ?? null, 'total' => $r['total'] ?? null, 'outstanding' => $r['outstanding'] ?? null]; break; }
        $payload = ['id' => $e['id'], 'type' => $e['type'], 'created' => gmdate('c', (int)$e['created_at']), 'company' => ['id' => $co, 'name' => $names[$co]], 'data' => $x];
        $any = false; $allOk = true;
        foreach ($hooks[$co] as $h) { if (!in_array($e['type'], explode(',', (string)$h['events']), true)) continue; $any = true;
            $r = connect_post($h, $payload); if (!$r['ok']) $allOk = false;
            $fails = $r['ok'] ? 0 : (int)$h['fails'] + 1;
            q('UPDATE api_hooks SET last_at = ?, last_status = ?, fails = ?, active = ? WHERE id = ?', [now(), $r['status'], $fails, $fails >= 30 ? 0 : 1, $h['id']]); }
        $tries = (int)$e['tries'] + 1;
        $st = (!$any || $allOk) ? 'sent' : ($tries >= 5 ? 'failed' : 'new');
        q('UPDATE api_events SET status = ?, tries = ?, sent_at = ?, created_at = ? WHERE id = ?', [$st, $tries, $st === 'new' ? null : now(), $st === 'new' ? now() + 60 * $tries * $tries : (int)$e['created_at'], $e['id']]);
        if ($any) $sent++;
    }
    return $sent;
}
/* after any answer: send what has waited more than 45 seconds for its figures, and clear old records */
function connect_sweep(): void {
    try { connect_schema(); q("UPDATE api_events SET status = 'new' WHERE status = 'busy' AND created_at < ?", [now() - 600]); if (!val("SELECT 1 FROM api_events WHERE status = 'new' AND created_at < ? LIMIT 1", [now() - 45])) return; connect_deliver(null, 10); }
    catch (Throwable $e) { error_log('BizFin notifications: ' . $e->getMessage()); }
}

/* ------------------------------------------------------------------ the feed and the automations */
function api_auto_feed(string $cid): void {
    $c = load_company($cid, 'bookkeeper'); connect_schema(); if (is_demo_copy($cid)) out(['ok' => true, 'demo' => true]);
    $raw = (string)file_get_contents('php://input', false, null, 0, 3000001); if (strlen($raw) > 3000000) fail('The figures are too large to store.', 413);
    $f = body()['feed'] ?? null; if (!is_array($f) || (int)($f['v'] ?? 0) !== 1) fail('Invalid request body.');
    $f['at'] = now();
    $old = val('SELECT feed FROM auto_feed WHERE company_id = ?', [$cid]); $old = $old ? (json_decode((string)$old, true) ?: []) : [];
    $json = json_encode($f, JSON_UNESCAPED_UNICODE);
    if ($old) q('UPDATE auto_feed SET feed = ?, updated_at = ?, cfg = COALESCE(cfg, ?) WHERE company_id = ?', [$json, now(), json_encode($f['on'] ?? []), $cid]);
    else q('INSERT INTO auto_feed (company_id, feed, updated_at, n, cfg) VALUES (?,?,?,0,?)', [$cid, $json, now(), json_encode($f['on'] ?? [])]);   // until the next save copies the company's own setting
    if (connect_hooks_on($cid)) {
        // paid: it was owing in the last figures and is not now
        foreach (['inv' => 'invoice.paid', 'bill' => 'bill.paid'] as $g => $type) {
            $was = []; foreach ((array)(($old['idx'] ?? [])[$g] ?? []) as $r) if ((float)($r['outstanding'] ?? 0) > 0.004) $was[(string)($r['id'] ?? '')] = 1;
            if ($was) foreach ((array)(($f['idx'] ?? [])[$g] ?? []) as $r) if (isset($was[(string)($r['id'] ?? '')]) && (float)($r['outstanding'] ?? 0) <= 0.004)
                connect_queue($cid, $type, (string)$r['id'], ['id' => (string)$r['id'], 'number' => (string)($r['number'] ?? ''), 'date' => (string)($r['date'] ?? ''), ($g === 'inv' ? 'customer' : 'supplier') => ['id' => (string)($r['partyId'] ?? ''), 'name' => (string)($r['party'] ?? '')], 'total' => $r['total'] ?? null, 'outstanding' => 0]);
        }
        register_shutdown_function(function () use ($cid) { if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request(); try { connect_deliver($cid, 30); } catch (Throwable $e) { error_log('BizFin notifications: ' . $e->getMessage()); } });
    }
    out(['ok' => true]);
}
function api_auto_status(string $cid): void {
    $c = load_company($cid, 'bookkeeper'); connect_schema();
    $r = one('SELECT updated_at, day, n FROM auto_feed WHERE company_id = ?', [$cid]);
    $log = all("SELECT action, detail, created_at FROM activity WHERE company_id = ? AND action LIKE 'auto.%' ORDER BY created_at DESC LIMIT 12", [$cid]);
    out(['feedAt' => $r ? (int)$r['updated_at'] : null, 'log' => $log]);
}
function auto_money(string $cur, $v): string { $v = (float)$v; return ($v < 0 ? '-' : '') . $cur . number_format(abs($v), 2); }
function auto_table(array $head, array $rows, array $right = []): string {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); $h = '';
    foreach ($head as $i => $c) $h .= '<th style="text-align:' . (in_array($i, $right, true) ? 'right' : 'left') . ';padding:7px 6px;border-bottom:2px solid #15201b;font-size:13px">' . $e($c) . '</th>';
    $b = ''; foreach ($rows as $row) { $b .= '<tr>'; foreach ($row as $i => $c) $b .= '<td style="padding:7px 6px;border-bottom:1px solid #e4e9e3;font-size:14px;text-align:' . (in_array($i, $right, true) ? 'right;white-space:nowrap' : 'left') . '">' . (is_array($c) ? '<b>' . $e($c[0]) . '</b>' : $e($c)) . '</td>'; $b .= '</tr>'; }
    return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 18px"><tr>' . $h . '</tr>' . $b . '</table>';
}
function auto_pay_block(array $co): string {
    $bank = trim((string)($co['bank'] ?? '')); if ($bank === '') return '';
    return '<p style="font-size:13px;color:#66736c;margin:0 0 4px">How to pay</p><p style="font-size:14px;line-height:1.5;margin:0 0 18px">' . nl2br(htmlspecialchars(mb_substr($bank, 0, 600), ENT_QUOTES, 'UTF-8')) . '</p>';
}
/* the daily run. Each company at most 150 customer emails a day. */
function auto_cron_run(int $budget): int {
    connect_schema(); pm_mail_schema(); $sent = 0;
    /* housekeeping: messages delivered or given up more than 30 days ago, and items taken in more than a year ago */
    try { q("DELETE FROM api_events WHERE status IN ('sent', 'failed') AND created_at < ?", [now() - 86400 * 30]); q("DELETE FROM api_inbox WHERE status <> 'pending' AND created_at < ?", [now() - 86400 * 365]); } catch (Throwable $e) { }
    foreach (all('SELECT f.company_id, f.feed, f.cfg, f.updated_at, f.day, f.n, c.name, c.owner_id, c.firm_id FROM auto_feed f JOIN companies c ON c.id = f.company_id WHERE c.deleted_at IS NULL') as $row) {
        if ($sent >= $budget) break;
        $f = json_decode((string)$row['feed'], true); if (!is_array($f)) continue; $on = (array)($f['on'] ?? []);
        $cfg = $row['cfg'] ? json_decode((string)$row['cfg'], true) : null; if (is_array($cfg)) $on = $cfg;   // the company's own setting wins
        if (empty($on['overdue']['on']) && empty($on['stmt']['on']) && empty($on['summary']['on']) && empty($on['crm']['daily']) && empty($on['crm']['weekly'])) continue;
        $cid = $row['company_id'];
        $crow = one('SELECT * FROM companies WHERE id = ?', [$cid]); if (!$crow) continue;
        $lic = company_licence($crow + ['role' => 'owner']); if (empty($lic['ok'])) continue;
        try { $now = new DateTime('now', new DateTimeZone((string)($f['tz'] ?? '') ?: 'Africa/Lusaka')); } catch (Throwable $e) { $now = new DateTime('now', new DateTimeZone('Africa/Lusaka')); }
        if ((int)$now->format('G') < 7) continue; $today = $now->format('Y-m-d');
        if ((int)$row['updated_at'] < now() - 86400 * 45) continue;   // nobody has worked in the company for six weeks: the figures are too old to send
        $co = (array)($f['co'] ?? []); $name = (string)($co['name'] ?? $row['name']); $cur = (string)($co['cur'] ?? 'K');
        $reply = email_ok((string)($co['email'] ?? '')) ? (string)$co['email'] : ((string)val('SELECT email FROM users WHERE id = ?', [$row['owner_id']]) ?: null);
        $used = $row['day'] === $today ? (int)$row['n'] : 0; $did = ['overdue' => 0, 'stmt' => 0, 'summary' => 0, 'crmday' => 0, 'crmweek' => 0];
        $foot = htmlspecialchars('Sent by ' . $name . ' using BizFin. Reply to this email to reach ' . $name . '.', ENT_QUOTES, 'UTF-8');
        $asAt = pm_fmt(gmdate('Y-m-d', (int)$row['updated_at']));
        /* 1. overdue reminders: one email per customer, for invoices that reached a reminder day and were not yet reminded at it */
        if (!empty($on['overdue']['on'])) {
            $stages = array_values(array_unique(array_filter(array_map('intval', (array)($on['overdue']['days'] ?? [7, 14, 30])), fn($x) => $x >= 1 && $x <= 365))); sort($stages); if (!$stages) $stages = [7];
            foreach ((array)($f['cust'] ?? []) as $cu) { if ($sent >= $budget || $used >= 150) break; if (!is_array($cu) || !email_ok((string)($cu['email'] ?? ''))) continue;
                $due = []; $new = false;
                foreach ((array)($cu['open'] ?? []) as $i) { $d = (string)($i['due'] ?? ''); if (!preg_match('/^\d{4}-\d\d-\d\d$/', $d) || (float)($i['open'] ?? 0) <= 0.004) continue; $late = pm_days($d, $today); if ($late < $stages[0]) continue;
                    $stage = 0; foreach ($stages as $s) if ($late >= $s) $stage = $s;
                    if (pm_sent_once('au|od|' . $cid . '|' . substr(sha1((string)($i['id'] ?? $i['no'] ?? '')), 0, 16) . '|' . $stage)) $new = true;
                    $due[] = [(string)($i['no'] ?? ''), pm_fmt((string)($i['date'] ?? $d)), pm_fmt($d), $late . ' day' . ($late === 1 ? '' : 's'), auto_money($cur, $i['open']), (float)$i['open']]; }
                if (!$new || !$due) continue;
                $tot = array_sum(array_column($due, 5)); $rows = array_map(fn($r) => array_slice($r, 0, 5), array_slice($due, 0, 40)); $rows[] = [['Total overdue'], '', '', '', [auto_money($cur, $tot)]];
                $html = mail_wrap($name, 'Payment reminder', mail_para('Dear ' . (string)($cu['name'] ?? 'customer') . "\n\nThis is a reminder that the invoice" . (count($due) === 1 ? ' below is' : 's below are') . ' past the due date. Please arrange payment, or reply to this email if payment was already made or something is not right.')
                    . auto_table(['Invoice', 'Date', 'Due', 'Overdue by', 'Amount due'], $rows, [4]) . auto_pay_block($co) . '<p style="font-size:12px;color:#66736c;margin:0">Balances as recorded on ' . $asAt . '.</p>', $foot);
                if (send_mail_full([(string)$cu['email']], 'Payment reminder from ' . $name . ': ' . auto_money($cur, $tot) . ' overdue', $html, $name . ' (via BizFin)', $reply, [], [], 'auto')) { $sent++; $used++; $did['overdue']++; }
            }
        }
        /* 2. statements on the chosen day of the month, to customers who owe something */
        if (!empty($on['stmt']['on'])) {
            $day = min(max(1, min(31, (int)($on['stmt']['day'] ?? 1))), (int)$now->format('t'));   // 31 means the last day of the month
            if ((int)$now->format('j') === $day) foreach ((array)($f['cust'] ?? []) as $cu) { if ($sent >= $budget || $used >= 150) break;
                if (!is_array($cu) || !email_ok((string)($cu['email'] ?? '')) || (float)($cu['bal'] ?? 0) <= 0.004) continue;
                if (!pm_sent_once('au|st|' . $cid . '|' . substr($today, 0, 7) . '|' . substr(sha1((string)($cu['id'] ?? '')), 0, 16))) continue;
                $rows = []; foreach (array_slice((array)($cu['open'] ?? []), 0, 60) as $i) $rows[] = [(string)($i['no'] ?? ''), pm_fmt((string)($i['date'] ?? '')), pm_fmt((string)($i['due'] ?? '')), auto_money($cur, $i['total'] ?? 0), auto_money($cur, $i['open'] ?? 0)];
                $rows[] = [['Balance due'], '', '', '', [auto_money($cur, $cu['bal'])]];
                $ag = array_map('floatval', (array)($cu['age'] ?? [])) + [0, 0, 0, 0, 0];
                $html = mail_wrap($name, 'Statement as at ' . pm_fmt($today), mail_para('Dear ' . (string)($cu['name'] ?? 'customer') . "\n\nHere is the statement of what is still to be paid on the account.")
                    . auto_table(['Document', 'Date', 'Due', 'Amount', 'Still owing'], $rows, [3, 4])
                    . auto_table(['Not yet due', '1–30 days', '31–60 days', '61–90 days', 'Over 90 days'], [[auto_money($cur, $ag[0]), auto_money($cur, $ag[1]), auto_money($cur, $ag[2]), auto_money($cur, $ag[3]), auto_money($cur, $ag[4])]], [0, 1, 2, 3, 4])
                    . auto_pay_block($co) . '<p style="font-size:12px;color:#66736c;margin:0">Balances as recorded on ' . $asAt . '. Reply to this email with any query.</p>', $foot);
                if (send_mail_full([(string)$cu['email']], 'Statement from ' . $name . ': ' . auto_money($cur, $cu['bal']) . ' due', $html, $name . ' (via BizFin)', $reply, [], [], 'auto')) { $sent++; $used++; $did['stmt']++; }
            }
        }
        /* 3. the summary to the owner and administrators: every day, or on Mondays */
        if (!empty($on['summary']['on']) && (($on['summary']['freq'] ?? 'daily') !== 'weekly' || $now->format('N') === '1') && is_array($f['sum'] ?? null)) {
            $s = $f['sum']; $people = []; if ($row['owner_id']) $people[$row['owner_id']] = 1;
            foreach (all("SELECT user_id FROM company_members WHERE company_id = ? AND role = 'admin'", [$cid]) as $x) $people[$x['user_id']] = 1;
            foreach (array_keys($people) as $uid) { if ($sent >= $budget) break;
                $u = one('SELECT name, email, disabled FROM users WHERE id = ?', [$uid]); if (!$u || (int)$u['disabled']) continue;
                if (!pm_sent_once("au|sm|$cid|$uid|$today")) continue;
                $rows = [['Sales in the last 7 days', auto_money($cur, $s['sales7'] ?? 0)], ['Sales this month', auto_money($cur, $s['salesMonth'] ?? 0)], ['Money received in the last 7 days', auto_money($cur, $s['in7'] ?? 0)], ['Money paid to suppliers in the last 7 days', auto_money($cur, $s['out7'] ?? 0)],
                         [['Bank and cash'], [auto_money($cur, $s['bank'] ?? 0)]], ['Customers owe', auto_money($cur, $s['debtors'] ?? 0)], ['of which overdue', auto_money($cur, $s['debtorsOverdue'] ?? 0)], ['Owed to suppliers', auto_money($cur, $s['creditors'] ?? 0)], ['of which overdue', auto_money($cur, $s['creditorsOverdue'] ?? 0)]];
                $top = ''; $tr = []; foreach (array_slice((array)($s['late'] ?? []), 0, 5) as $i) $tr[] = [(string)($i['name'] ?? ''), (string)($i['no'] ?? ''), pm_fmt((string)($i['due'] ?? '')), auto_money($cur, $i['open'] ?? 0)];
                if ($tr) $top = '<p style="font-size:13px;color:#66736c;margin:0 0 4px">Largest overdue invoices</p>' . auto_table(['Customer', 'Invoice', 'Due', 'Owing'], $tr, [3]);
                $url = site_url() . '/#dash';
                $html = mail_wrap($name, 'Business summary for ' . pm_fmt($today), mail_para('Good morning ' . strtok((string)$u['name'], ' ') . '. These are the figures from the books as last saved on ' . $asAt . '.') . auto_table(['', $cur], $rows, [1]) . $top
                    . '<p style="margin:0 0 16px"><a href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '" style="background:#0f6b52;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block;font-weight:bold">Open the dashboard</a></p>',
                    htmlspecialchars('You get this because the summary email is switched on for ' . $name . ' in BizFin. Switch it off on its Automations page.', ENT_QUOTES, 'UTF-8'));
                if (send_mail_full([$u['email']], 'Business summary – ' . $name, $html, $name . ' (BizFin)', null, [], [], 'digest')) { $sent++; $did['summary']++; }
            }
        }
        /* 4. the CRM: each person's follow-ups in the morning, and the pipeline to the owner and administrators on Mondays.
              Only people of this company are emailed, whatever the figures say. */
        $crm = is_array($f['crm'] ?? null) ? $f['crm'] : null;
        if ($crm && (!empty($on['crm']['daily']) || !empty($on['crm']['weekly']))) {
            $staff = []; if ($row['owner_id']) { $o = one('SELECT id, name, email, disabled FROM users WHERE id = ?', [$row['owner_id']]); if ($o && !(int)$o['disabled']) $staff[strtolower((string)$o['email'])] = $o + ['adm' => true]; }
            foreach (all('SELECT u.id, u.name, u.email, u.disabled, m.role FROM company_members m JOIN users u ON u.id = m.user_id WHERE m.company_id = ?', [$cid]) as $x) if (!(int)$x['disabled']) $staff[strtolower((string)$x['email'])] = $x + ['adm' => $x['role'] === 'admin'];
            if (!empty($on['crm']['daily'])) foreach (array_slice((array)($crm['reps'] ?? []), 0, 50) as $rep) { if ($sent >= $budget) break; $u = $staff[strtolower((string)($rep['email'] ?? ''))] ?? null; $due = array_values(array_filter((array)($rep['due'] ?? []), 'is_array')); if (!$u || !$due) continue;
                if (!pm_sent_once("au|cd|$cid|" . $u['id'] . "|$today")) continue;
                $rows = []; $late = 0; foreach (array_slice($due, 0, 20) as $i) { $w = (string)($i['when'] ?? ''); $n = preg_match('/^\d{4}-\d\d-\d\d$/', $w) ? pm_days($w, $today) : 0; if ($n > 0) $late++; $rows[] = [(string)($i['what'] ?? ''), (string)($i['who'] ?? ''), $n > 0 ? $n . ' day' . ($n === 1 ? '' : 's') . ' late' : 'Today']; }
                $html = mail_wrap($name, 'Follow-ups for ' . pm_fmt($today), mail_para('Good morning ' . strtok((string)$u['name'], ' ') . '. ' . ($late ? $late . ' follow-up' . ($late === 1 ? ' is' : 's are') . ' late.' : 'These are due today.')) . auto_table(['Follow-up', 'For', 'When'], $rows, [2])
                    . '<p style="margin:0 0 16px"><a href="' . htmlspecialchars(site_url() . '/#crm', ENT_QUOTES, 'UTF-8') . '" style="background:#0f6b52;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block;font-weight:bold">Open the CRM</a></p>',
                    htmlspecialchars('You get this because the morning email of follow-ups is switched on for ' . $name . ' in BizFin. It is switched off under CRM settings.', ENT_QUOTES, 'UTF-8'));
                if (send_mail_full([$u['email']], count($due) . ' follow-up' . (count($due) === 1 ? '' : 's') . ' – ' . $name, $html, $name . ' (BizFin)', null, [], [], 'digest')) { $sent++; $did['crmday']++; } }
            if (!empty($on['crm']['weekly']) && $now->format('N') === '1') foreach ($staff as $u) { if ($sent >= $budget) break; if (empty($u['adm'])) continue;
                if (!pm_sent_once("au|cw|$cid|" . $u['id'] . "|$today")) continue;
                $sr = []; foreach (array_slice((array)($crm['stages'] ?? []), 0, 10) as $x) if (is_array($x)) $sr[] = [(string)($x['name'] ?? ''), (string)(int)($x['n'] ?? 0), auto_money($cur, $x['value'] ?? 0)];
                $sr[] = [['Open deals'], [(string)(int)($crm['open'] ?? 0)], [auto_money($cur, $crm['value'] ?? 0)]];
                $kr = [['Weighted forecast', auto_money($cur, $crm['weighted'] ?? 0)], ['Won this month', auto_money($cur, $crm['wonMonth'] ?? 0) . ' (' . (int)($crm['wonN'] ?? 0) . ' won, ' . (int)($crm['lostN'] ?? 0) . ' lost)'], ['Open leads', (int)($crm['openLeads'] ?? 0) . ' (' . (int)($crm['newLeads'] ?? 0) . ' new this week)'], ['Follow-ups due', (int)($crm['due'] ?? 0) . ' (' . (int)($crm['late'] ?? 0) . ' late)']];
                $cr = []; foreach (array_slice((array)($crm['closing'] ?? []), 0, 8) as $x) if (is_array($x)) $cr[] = [(string)($x['title'] ?? ''), (string)($x['who'] ?? ''), pm_fmt((string)($x['close'] ?? $today)), auto_money($cur, $x['value'] ?? 0)];
                $html = mail_wrap($name, 'Sales pipeline, ' . pm_fmt($today), mail_para('Good morning ' . strtok((string)$u['name'], ' ') . '. This is the pipeline as the books were last saved on ' . $asAt . '.') . auto_table(['Stage', 'Deals', 'Value'], $sr, [1, 2]) . auto_table(['', ''], $kr, [1])
                    . ($cr ? '<p style="font-size:13px;color:#66736c;margin:0 0 4px">Expected to close in the next 30 days</p>' . auto_table(['Deal', 'Customer', 'Expected', 'Value'], $cr, [3]) : '')
                    . '<p style="margin:0 0 16px"><a href="' . htmlspecialchars(site_url() . '/#crm-pipe', ENT_QUOTES, 'UTF-8') . '" style="background:#0f6b52;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block;font-weight:bold">Open the pipeline</a></p>',
                    htmlspecialchars('You get this because the weekly pipeline email is switched on for ' . $name . ' in BizFin. It is switched off under CRM settings.', ENT_QUOTES, 'UTF-8'));
                if (send_mail_full([$u['email']], 'Sales pipeline – ' . $name, $html, $name . ' (BizFin)', null, [], [], 'digest')) { $sent++; $did['crmweek']++; } }
        }
        if ($did['overdue'] || $did['stmt']) q('UPDATE auto_feed SET day = ?, n = ? WHERE company_id = ?', [$today, $used, $cid]);
        foreach (['overdue' => ['auto.overdue', 'payment reminder'], 'stmt' => ['auto.statements', 'statement'], 'summary' => ['auto.summary', 'summary email'], 'crmday' => ['auto.crm', 'follow-up email'], 'crmweek' => ['auto.crm', 'pipeline email']] as $g => [$act, $lab]) if ($did[$g])
            q('INSERT INTO activity (id, company_id, firm_id, user_id, action, detail, created_at) VALUES (?,?,?,?,?,?,?)', [rid(), $cid, $row['firm_id'], null, $act, $did[$g] . ' ' . $lab . ($did[$g] === 1 ? '' : 's') . ' sent automatically', now()]);
    }
    return $sent;
}
