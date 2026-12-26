<?php
/* Accounting Software order service: shared code.
   Settings come from config.php (copy config.sample.php; keep it outside the web folder if the host allows, and never
   in the repository). Orders, keys and activations are kept in one SQLite file. No customer accounting data ever
   reaches this service: it only knows who bought what and which computers were activated. */
declare(strict_types=1);

function cfg(?string $k = null) {
    static $c = null;
    if ($c === null) {
        $f = getenv('STORE_CONFIG') ?: (is_file(__DIR__ . '/../../store-config.php') ? __DIR__ . '/../../store-config.php' : __DIR__ . '/config.php');
        if (!is_file($f)) fail(503, 'The store is not set up yet.');
        $c = require $f;
    }
    return $k === null ? $c : ($c[$k] ?? null);
}
function catalog(): array {
    static $c = null;
    if ($c === null) {
        $c = json_decode((string)file_get_contents(__DIR__ . '/catalog.json'), true) ?: [];
        $o = price_overrides();   // the prices an admin set under Products win over the ones the site was built with
        foreach ($c['products'] ?? [] as $i => $p) if (isset($o['products'][$p['id']])) { $c['products'][$i]['price'] = $o['products'][$p['id']]['price']; $c['products'][$i]['list'] = $o['products'][$p['id']]['list']; }
        if (isset($o['rent'])) { $c['store']['rent']['price'] = $o['rent']['price']; $c['store']['rent']['list'] = $o['rent']['list']; }
        if (isset($o['rent_erp'])) $c['store']['rent']['by']['erp'] = $o['rent_erp'];
        if (offer_ended($o)) foreach ($c['products'] ?? [] as $i => $p) if (($p['list'] ?? 0) > ($p['price'] ?? 0)) { $c['products'][$i]['offer_price'] = $p['price']; $c['products'][$i]['price'] = $p['list']; }   // the offer's timer ran out: everything is at its original price
        $by = []; foreach ($c['products'] ?? [] as $p) $by[$p['id']] = $p; $td = (int)($c['store']['typeDiscount'] ?? 30);
        foreach ($c['types'] ?? [] as $i => $t) { $s = $by[substr((string)$t['id'], 5)] ?? null; if (!$s) continue;   // an extra kind of business costs a set share less than its system, whatever the system costs now
            $c['types'][$i]['price'] = (int)($s['price'] * (100 - $td) / 100); $c['types'][$i]['list'] = (int)($s['list'] * (100 - $td) / 100); if (isset($s['offer_price'])) $c['types'][$i]['offer_price'] = (int)($s['offer_price'] * (100 - $td) / 100); }
    }
    return $c;
}
/* the offer has a closing time an admin set; after it, prices go back to the original ones by themselves. A payment started before it still gets the offer price for 30 minutes. */
function offer_ends(array $o = null): int { return (int)(($o ?? price_overrides())['offer']['ends'] ?? 0); }
function offer_ended(array $o = null): bool { $e = offer_ends($o); return $e > 0 && $e <= time(); }
function offer_grace(): bool { $e = offer_ends(); return $e > 0 && time() < $e + 1800; }
function price_overrides(): array {
    try { $j = json_decode((string)(setting('prices') ?? ''), true); } catch (Throwable $e) { return []; }
    return is_array($j) ? $j : [];
}
/* the prices the pages show and the order service charges: the built ones, or the ones an admin set */
/* How the shop is laid out: every system on its own page ('all'), or just the All-in-One ('one'). The admin chooses under Products; the pages read it from prices.php. */
function shop_layout(): string { return setting('shop_layout') === 'one' ? 'one' : 'all'; }
function live_prices(): array {
    $c = catalog(); $o = []; $pc = []; $ty = [];
    foreach ($c['types'] ?? [] as $t) $ty[$t['id']] = ['price' => (int)$t['price'], 'list' => (int)$t['list']];
    foreach ($c['products'] ?? [] as $p) { if (empty($p['sold']) || $p['id'] === 'suite') continue; $lst = (int)($p['id'] === 'erp' && !isset(price_overrides()['products']['erp']) ? ($c['toolsList'] ?? $p['list']) : $p['list']); $o[$p['id']] = ['price' => (int)$p['price'], 'list' => $lst, 'raw' => (int)($p['offer_price'] ?? $p['price'])]; if ($lst > (int)$p['price']) $pc[] = (int)floor(($lst - (int)$p['price']) * 100 / $lst); }
    $r = $c['store']['rent'] ?? ['price' => 7, 'list' => 15];
    $ov = price_overrides();
    /* the offer bar: the name is the admin's; the percentage is never typed, it is worked out from the original price and the price now of each system */
    $name = isset($ov['offer']['name']) ? (string)$ov['offer']['name'] : (string)($c['store']['promo']['name'] ?? 'Offer'); $on = !isset($ov['offer']['on']) || !empty($ov['offer']['on']);
    $text = ''; if ($on && $pc) { $lo = min($pc); $hi = max($pc); $text = ($lo === $hi && count($pc) === count($o)) ? $hi . '% off every product.' : 'Up to ' . $hi . '% off.'; }
    return ['symbol' => (string)($c['store']['symbol'] ?? '$'), 'products' => $o, 'rent' => ['price' => (int)$r['price'], 'list' => (int)$r['list']], 'rentBy' => array_map(fn($b) => ['price' => (int)$b['price'], 'list' => (int)$b['list']], $r['by'] ?? []), 'promo' => $text === '' ? '' : trim($name . ' ' . $text), 'offer' => ['name' => $name, 'on' => $on, 'text' => $text], 'pcts' => $pc, 'ends' => (!offer_ended() && $on && $pc) ? offer_ends() : 0, 'now' => time(), 'ended' => offer_ended(), 'types' => $ty, 'layout' => shop_layout()];
}
function product(string $id): ?array { foreach (catalog()['products'] ?? [] as $p) if ($p['id'] === $id) return $p; foreach (catalog()['types'] ?? [] as $p) if ($p['id'] === $id) return $p; return null; }
function db(): PDO {
    static $d = null;
    if ($d) return $d;
    $d = new PDO('sqlite:' . cfg('db'), null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $d->exec('PRAGMA journal_mode=WAL');
    $d->exec('CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, reference TEXT UNIQUE, product TEXT, name TEXT, email TEXT, amount INTEGER, currency TEXT, lkey TEXT UNIQUE, created INTEGER, mailed INTEGER DEFAULT 0)');
    $d->exec('CREATE TABLE IF NOT EXISTS activations (id INTEGER PRIMARY KEY, order_id INTEGER, device TEXT, device_name TEXT, created INTEGER, UNIQUE(order_id, device))');
    $d->exec('CREATE TABLE IF NOT EXISTS hits (k TEXT, t INTEGER)');
    /* support requests, opened with a licence key; the token is the buyer's way back to a request (no account) */
    $d->exec('CREATE TABLE IF NOT EXISTS tickets (id INTEGER PRIMARY KEY, token TEXT UNIQUE, order_id INTEGER, subject TEXT, email TEXT, status TEXT, created INTEGER, updated INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, ticket_id INTEGER, who TEXT, author TEXT, body TEXT, created INTEGER)');
    /* the people who run the store */
    $d->exec('CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, pass TEXT, role TEXT, totp TEXT, disabled INTEGER DEFAULT 0, created INTEGER, last_login INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, admin_id INTEGER, csrf TEXT, created INTEGER, seen INTEGER, ip TEXT, ua TEXT, pending INTEGER DEFAULT 0)');
    $d->exec('CREATE TABLE IF NOT EXISTS resets (id TEXT PRIMARY KEY, admin_id INTEGER, expires INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, admin_id INTEGER, who TEXT, action TEXT, detail TEXT, ip TEXT, t INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)');
    $cols = array_column($d->query('PRAGMA table_info(orders)')->fetchAll(), 'name');
    if (!in_array('status', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN status TEXT DEFAULT 'active'");
    $ac = array_column($d->query('PRAGMA table_info(admins)')->fetchAll(), 'name');
    if (!in_array('username', $ac, true)) { $d->exec("ALTER TABLE admins ADD COLUMN username TEXT DEFAULT ''"); }
    /* a buyer signed in to the portal with one of their licence keys (no account, no password) */
    $d->exec('CREATE TABLE IF NOT EXISTS psessions (id TEXT PRIMARY KEY, order_id INTEGER, csrf TEXT, created INTEGER, seen INTEGER)');
    if (!in_array('modules', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN modules TEXT DEFAULT ''");
    if (!in_array('note', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN note TEXT DEFAULT ''");
    if (!in_array('basis', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN basis TEXT DEFAULT 'ifrs'");   // the basis of the books the buyer chose: ifrs or usgaap
    if (!in_array('consent', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN consent TEXT DEFAULT ''");   // the version of the terms the buyer ticked at checkout
    if (!in_array('plan', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN plan TEXT DEFAULT 'own'");
    if (!in_array('plan_code', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN plan_code TEXT DEFAULT ''");   // the Paystack monthly plan this rental is charged on
    if (!in_array('grp', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN grp TEXT DEFAULT ''");   // the group of companies a rental belongs to, for group accounts
    if (!in_array('pct', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN pct INTEGER DEFAULT 100");   // the share of the normal rent this company pays       // own: paid once. rent: paid monthly
    if (!in_array('expires', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN expires INTEGER DEFAULT 0");   // rent: the time the latest payment covers up to
    if (!in_array('sub_code', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_code TEXT DEFAULT ''");   // rent: Paystack's subscription
    if (!in_array('sub_token', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_token TEXT DEFAULT ''");
    if (!in_array('cust_code', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN cust_code TEXT DEFAULT ''");
    if (!in_array('test', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN test INTEGER DEFAULT 0");   // paid in Paystack's test mode: no real money, can be erased in admin
    if (!in_array('sub_off', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_off INTEGER DEFAULT 0");   // rent: cancelled, no further charges
    /* the web version: a sign-in per person, and each company's books kept on the server (compressed). One rental is one company. */
    $d->exec('CREATE TABLE IF NOT EXISTS web_users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, pass TEXT, created INTEGER, last_login INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS web_sessions (id TEXT PRIMARY KEY, user_id INTEGER, csrf TEXT, created INTEGER, seen INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS web_resets (id TEXT PRIMARY KEY, user_id INTEGER, expires INTEGER)');
    $d->exec('CREATE TABLE IF NOT EXISTS web_companies (id TEXT PRIMARY KEY, user_id INTEGER, order_id INTEGER, name TEXT, type TEXT, basis TEXT, rev INTEGER DEFAULT 1, data BLOB, size INTEGER DEFAULT 0, created INTEGER, updated INTEGER, deleted INTEGER DEFAULT 0)');
    $d->exec('CREATE INDEX IF NOT EXISTS wc_user ON web_companies (user_id, deleted)');
    $d->exec('CREATE TABLE IF NOT EXISTS web_backups (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT, taken INTEGER, rev INTEGER, size INTEGER, data BLOB)');
    $d->exec('CREATE INDEX IF NOT EXISTS wb_co ON web_backups (company_id, taken)');
    $d->exec('CREATE TABLE IF NOT EXISTS rent_payments (reference TEXT PRIMARY KEY, order_id INTEGER, amount INTEGER, created INTEGER)');
    /* visit statistics: no cookies, no IP address kept. vid is a one-way code of address + browser + a salt that changes every day */
    $d->exec('CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, day TEXT, vid TEXT, ev TEXT, path TEXT, ref TEXT, src TEXT, med TEXT, camp TEXT, term TEXT, dev TEXT, br TEXT, lang TEXT, x TEXT)');
    if (!in_array('ctry', array_column($d->query('PRAGMA table_info(events)')->fetchAll(), 'name'), true)) $d->exec("ALTER TABLE events ADD COLUMN ctry TEXT DEFAULT ''");   // two-letter country, worked out from the address and then the address is dropped
    $d->exec('CREATE INDEX IF NOT EXISTS ev_day ON events (day, ev)'); $d->exec('CREATE INDEX IF NOT EXISTS ev_vid ON events (day, vid)');
    $d->exec('CREATE TABLE IF NOT EXISTS ad_spend (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, camp TEXT, amount INTEGER, note TEXT, created INTEGER)');
    return $d;
}
/* a setting the admin can change (exchange rate, computers per licence, where support requests are sent); the config file is the default */
function setting(string $k) {
    static $s = null;
    if ($s === null) { $s = []; foreach (db()->query('SELECT k, v FROM settings') as $r) $s[$r['k']] = $r['v']; }
    return (isset($s[$k]) && $s[$k] !== '') ? $s[$k] : cfg($k);
}
/* Paystack has two sets of keys: live (real money) and test (sandbox). The admin switch in Settings chooses which the store uses;
   a webhook is answered with whichever set signed it. The test keys are only used once both are in the config file. */
function pay_mode(): string {
    if (!empty($GLOBALS['pay_mode_override'])) return (string)$GLOBALS['pay_mode_override'];
    return (setting('pay_mode') === 'test' && cfg('paystack_secret_key_test') && cfg('paystack_public_key_test')) ? 'test' : 'live';
}
function pay_key(?string $mode = null): string { return (string)(($mode ?? pay_mode()) === 'test' ? cfg('paystack_secret_key_test') : cfg('paystack_secret_key')); }
function featured(): array {
    $ok = fn($id) => ($p = product((string)$id)) && ($p['status'] ?? '') === 'available' && !empty($p['sold']);
    $set = array_values(array_filter(explode(',', (string)(setting('featured') ?? '')), $ok));
    return count($set) === 3 ? $set : array_slice(array_values(array_filter(catalog()['store']['featured'] ?? [], $ok)), 0, 3);
}
function new_token(int $n = 24): string { $abc = 'abcdefghjkmnpqrstuvwxyz23456789'; $k = ''; for ($i = 0; $i < $n; $i++) $k .= $abc[random_int(0, strlen($abc) - 1)]; return $k; }
function send_mail(string $to, string $subject, string $body): bool {
    if (!cfg('mail_from') || !$to) return false;
    $subject = trim(preg_replace('/[\r\n]+/', ' ', $subject));
    $fn = cfg('mailer'); if (is_callable($fn)) return (bool)$fn($to, $subject, $body);
    /* Every email leaves as the store's own address (config mail_from, hello@accsoft.store), never the hosting account owner's: the
       envelope sender (-f), From, Reply-To and Return-Path all name it, so a reply goes to the store and no personal address shows. */
    $from = (string)cfg('mail_from'); $addr = preg_match('/<([^>]+)>/', $from, $m) ? $m[1] : trim($from); $addr = preg_replace('/[\r\n<>]+/', '', $addr);
    $dom = substr(strrchr($addr, '@') ?: '@accsoft.store', 1);
    $hd = 'From: ' . $from . "\r\nReply-To: " . $addr . "\r\nReturn-Path: <" . $addr . ">\r\nSender: " . $addr . "\r\nMessage-ID: <" . bin2hex(random_bytes(12)) . '@' . $dom . ">\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8";
    return @mail($to, $subject, $body, $hd, '-f' . $addr);
}
/* a licence the store has withdrawn (a refund, a chargeback) issues nothing more */
function order_ok(array $o): void {
    if (($o['status'] ?? 'active') !== 'active') fail(403, 'This licence is no longer active. Write to ' . cfg('email') . ' if you think this is a mistake.');
}
/* open a support request for an order; tells the buyer and the store by email; returns the request */
function open_ticket(array $o, string $subject, string $body, string $email): array {
    $q = db()->prepare("SELECT COUNT(*) c FROM tickets WHERE order_id = ? AND status != 'closed'"); $q->execute([$o['id']]);
    if ((int)$q->fetch()['c'] >= 5) fail(429, 'This licence already has five open requests. Add to one of them instead.');
    $token = new_token(24); $now = time(); $d = db();
    $d->prepare('INSERT INTO tickets (token, order_id, subject, email, status, created, updated) VALUES (?,?,?,?,?,?,?)')->execute([$token, $o['id'], $subject, $email, 'open', $now, $now]);
    $q = $d->prepare('SELECT * FROM tickets WHERE token = ?'); $q->execute([$token]); $t = $q->fetch();
    $d->prepare('INSERT INTO messages (ticket_id, who, author, body, created) VALUES (?,?,?,?,?)')->execute([$t['id'], 'buyer', $o['name'], $body, $now]);
    $p = product($o['product']); $pn = $p['name'] ?? $o['product']; $no = 'S-' . str_pad((string)$t['id'], 5, '0', STR_PAD_LEFT); $api = rtrim((string)cfg('api_url'), '/');
    send_mail($email, 'We have your request ' . $no . ': ' . $subject, "We have received your support request for $pn and will reply by email.\r\n\r\nRequest: $no\r\nSubject: $subject\r\n\r\nRead it, or add to it, here (keep this link private):\r\n$api/support.php?t=$token\r\n");
    send_mail((string)(setting('support_email') ?: cfg('email')), 'New support request ' . $no . ' (' . $pn . '): ' . $subject, "From: {$o['name']} <$email>\r\nProduct: $pn\r\nOrder: {$o['reference']}\r\n\r\n$body\r\n\r\nAnswer it in the admin area:\r\n$api/admin.php?p=ticket&id={$t['id']}\r\n");
    return $t;
}
function fail(int $code, string $msg): void {
    http_response_code($code);
    if (str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'text/html') && ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') { echo page('Something went wrong', '<p>' . h($msg) . '</p><p><a class="btn" href="' . h(cfg_safe('site')) . '">Back to the store</a></p>'); }
    else { header('Content-Type: application/json'); echo json_encode(['error' => $msg]); }
    exit;
}
function cfg_safe(string $k): string { try { return (string)cfg($k); } catch (Throwable $e) { return '/'; } }
function h($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
/* Deletes what the privacy policy says is deleted (store/legal.py): sign-in sessions past their life, used reset links,
   and support requests closed more than SUPPORT_KEEP_YEARS ago. Runs at most once a day. */
const SUPPORT_KEEP_YEARS = 2;
const STATS_KEEP_DAYS = 400;   // visit statistics are deleted after this many days (store/legal.py says the same)
function sweep(PDO $d, int $now): void {
    $q = $d->query("SELECT v FROM settings WHERE k = 'swept'")->fetch(); if ($q && (int)$q['v'] > $now - 86400) return;
    $d->prepare("INSERT INTO settings (k, v) VALUES ('swept', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([(string)$now]);
    $d->prepare('DELETE FROM psessions WHERE created < ?')->execute([$now - 14400]);
    $d->prepare('DELETE FROM sessions WHERE created < ?')->execute([$now - 43200]);
    $d->prepare('DELETE FROM resets WHERE expires < ?')->execute([$now]);
    $d->prepare('DELETE FROM web_sessions WHERE created < ?')->execute([$now - 14 * 86400]);
    $d->prepare('DELETE FROM web_resets WHERE expires < ?')->execute([$now]);
    $d->prepare('DELETE FROM web_companies WHERE deleted > 0 AND deleted < ?')->execute([$now - 30 * 86400]);   // a deleted company is kept for 30 days in case it was a mistake
    web_backup($d, $now);
    $d->prepare('DELETE FROM events WHERE t < ?')->execute([$now - STATS_KEEP_DAYS * 86400]);
    $old = $now - SUPPORT_KEEP_YEARS * 31557600;
    $d->prepare("DELETE FROM messages WHERE ticket_id IN (SELECT id FROM tickets WHERE status = 'closed' AND updated < ?)")->execute([$old]);
    $d->prepare("DELETE FROM tickets WHERE status = 'closed' AND updated < ?")->execute([$old]);
}
/* too many tries from one address: slow guessing of keys down */
function throttle(string $what, int $max, int $secs): void {
    $k = $what . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''); $now = time(); $d = db();
    $d->prepare('DELETE FROM hits WHERE t < ?')->execute([$now - 86400]); sweep($d, $now);
    $q = $d->prepare('SELECT COUNT(*) c FROM hits WHERE k = ? AND t > ?'); $q->execute([$k, $now - $secs]);
    if ((int)$q->fetch()['c'] >= $max) fail(429, 'Too many tries. Please wait a few minutes and try again.');
    $d->prepare('INSERT INTO hits (k, t) VALUES (?, ?)')->execute([$k, $now]);
}
/* what a product costs in the currency Paystack charges (the store shows US dollars; the account may settle in another) */
/* ---- build your own system: the Suite holds the modules its licence lists ---- */
function order_modules(array $o): array { return array_values(array_filter(explode(',', (string)($o['modules'] ?? '')))); }
/* the modules a buyer may combine, in shop order: tools and add-ons on sale; an add-on needs one of the tools it works inside */
function suite_modules($ids): array {
    $want = is_array($ids) ? $ids : explode(',', (string)$ids); $out = [];
    foreach (catalog()['products'] ?? [] as $p) if (in_array($p['id'], $want, true) && !in_array($p['id'], ['erp', 'suite'], true) && ($p['status'] ?? '') === 'available') $out[] = $p['id'];
    foreach ($out as $id) { $p = product($id); if (!empty($p['addonOf']) && !array_intersect($p['addonOf'], $out)) fail(400, $p['name'] . ' is an add-on: choose one of the tools it works inside as well.'); }
    return $out;
}
/* the price of a set of modules, in the store's currency: today's prices added up, less the discount for how many there are, never above the All-in-One */
function suite_price(array $ids): int {
    $sum = 0; foreach ($ids as $id) $sum += (int)(product($id)['price'] ?? 0);
    $pct = 0; foreach (catalog()['store']['suite']['tiers'] ?? [] as $t) if (count($ids) >= $t[0]) $pct = max($pct, (int)$t[1]);
    return (int)min(intdiv($sum * (100 - $pct), 100), (int)(product('erp')['price'] ?? PHP_INT_MAX));
}
/* a short-lived proof that the buyer holds the Suite licence they are adding modules to: it goes with the payment in place of the key */
function upgrade_pass(array $o): string { $b = b64u(json_encode(['id' => (int)$o['id'], 'exp' => time() + 7200])); return $b . '.' . b64u(hash_hmac('sha256', $b, licence_sk(), true)); }
function upgrade_order(string $pass): ?array {
    $x = explode('.', $pass); if (count($x) !== 2 || !hash_equals(b64u(hash_hmac('sha256', $x[0], licence_sk(), true)), $x[1])) return null;
    $j = json_decode((string)base64_decode(strtr($x[0], '-_', '+/')), true); if (!$j || ($j['exp'] ?? 0) < time()) return null;
    $q = db()->prepare("SELECT * FROM orders WHERE id = ? AND product = 'suite'"); $q->execute([(int)$j['id']]); return $q->fetch() ?: null;
}
function charge(array $p): array {
    $cur = (string)cfg('charge_currency'); $rate = (float)setting('rate');
    $amt = $cur === (catalog()['store']['currency'] ?? 'USD') ? $p['price'] : ceil($p['price'] * $rate);
    return ['currency' => $cur, 'minor' => (int)round($amt * 100)];
}
function new_key(): string {
    $abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; $k = '';
    for ($i = 0; $i < 20; $i++) $k .= $abc[random_int(0, strlen($abc) - 1)];
    return 'AS-' . implode('-', str_split($k, 5));
}
function norm_key(string $k): string { return preg_replace('/[^A-Z0-9]/', '', strtoupper($k)); }
function find_order_by_key(string $key): ?array {
    $n = norm_key($key); if (strlen($n) < 16) return null;
    foreach (db()->query('SELECT * FROM orders') as $o) if (hash_equals(norm_key($o['lkey']), $n)) return $o;
    return null;
}
/* the licence a tool accepts: JSON signed with the store's Ed25519 key, made for one computer, never expiring */
function basis_of($b): string { return $b === 'usgaap' ? 'usgaap' : 'ifrs'; }
function basis_name(array $o): string { return basis_of($o['basis'] ?? '') === 'usgaap' ? 'US GAAP' : 'IFRS'; }
function licence_for(array $o, string $device, string $deviceName): string {
    $p = product($o['product']);
    $json = json_encode(['v' => 1, 'product' => $o['product'], 'planName' => $p['name'] ?? $o['product'], 'status' => 'active', 'until' => (($o['plan'] ?? 'own') === 'rent' ? rent_until($o) : 0), 'offline' => true,
        'device' => $device, 'deviceName' => mb_substr($deviceName, 0, 60), 'name' => $o['name'], 'email' => $o['email'], 'order' => $o['reference'], 'iat' => time(),
        'site' => cfg('site'), 'basis' => basis_of($o['basis'] ?? '')] + (($o['plan'] ?? 'own') === 'rent' ? ['rent' => true] : []) + ($o['product'] === 'suite' ? ['modules' => order_modules($o)] : (!empty($p['includes']) ? ['modules' => array_values($p['includes'])] : [])), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return b64u($json) . '.' . b64u(sodium_crypto_sign_detached($json, licence_sk()));
}
/* The key that signs licences. Set licence_secret_key in the config, or leave it empty and the service makes one the
   first time it is needed and keeps it beside the orders (outside the web folder). Nobody ever has to handle it; back
   that folder up, because without the key no new licences can be issued for tools already installed. */
function licence_sk(): string {
    $c = (string)(cfg('licence_secret_key') ?? '');
    if ($c !== '') { $sk = base64_decode($c, true); if ($sk === false || strlen($sk) !== SODIUM_CRYPTO_SIGN_SECRETKEYBYTES) fail(503, 'The store cannot issue licences yet.'); return $sk; }
    $f = dirname((string)cfg('db')) . '/licence.key';
    if (!is_file($f)) { @mkdir(dirname($f), 0700, true); $kp = sodium_crypto_sign_keypair(); if (@file_put_contents($f, base64_encode(sodium_crypto_sign_secretkey($kp)), LOCK_EX) === false) fail(503, 'The store cannot issue licences yet.'); @chmod($f, 0600); }
    $sk = base64_decode(trim((string)file_get_contents($f)), true);
    if ($sk === false || strlen($sk) !== SODIUM_CRYPTO_SIGN_SECRETKEYBYTES) fail(503, 'The store cannot issue licences yet.');
    return $sk;
}
function licence_pk(): string { return base64_encode(sodium_crypto_sign_publickey_from_secretkey(licence_sk())); }
/* bind a computer to an order, within the number of computers one licence covers */
function bind_device(array $o, string $device, string $deviceName): void {
    $d = db(); $q = $d->prepare('SELECT device FROM activations WHERE order_id = ?'); $q->execute([$o['id']]); $have = array_column($q->fetchAll(), 'device');
    if (in_array($device, $have, true)) return;
    $max = (int)(setting('max_devices') ?: 4);
    if (count($have) >= $max) fail(409, 'This licence is already active on ' . $max . ' computers, which is all it covers. Write to ' . cfg('email') . ' to move it to a new computer.');
    $d->prepare('INSERT INTO activations (order_id, device, device_name, created) VALUES (?, ?, ?, ?)')->execute([$o['id'], $device, mb_substr($deviceName, 0, 60), time()]);
}
/* ask Paystack itself whether a payment went through; nothing the browser says is trusted */
function paystack_verify(string $ref): array {
    $ch = curl_init(rtrim((string)(cfg('paystack_api') ?: 'https://api.paystack.co'), '/') . '/transaction/verify/' . rawurlencode($ref));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . pay_key(), 'Accept: application/json']]);
    $body = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    $j = json_decode((string)$body, true);
    if ($code !== 200 || !is_array($j) || empty($j['status']) || !is_array($j['data'] ?? null)) fail(502, 'Paystack could not confirm this payment yet. If you were charged, your licence will arrive by email; otherwise try again.');
    return $j['data'];
}

/* ---- renting: the same program, paid monthly. The licence carries the time the latest payment covers plus a few days of grace;
   the program asks the store for a fresh licence about once a month, and goes view only (nothing deleted) when it runs out. ---- */
/* what a system costs to rent each month: the All-in-One has a rent of its own, every other system the common one */
function rent_for(string $pid): array { $r = rent_cfg(); $b = $r['by'][$pid] ?? null; return ['price' => (int)($b['price'] ?? $r['price']), 'list' => (int)($b['list'] ?? $r['list'])]; }
function rent_cfg(): array { return catalog()['store']['rent'] ?? ['price' => 7, 'list' => 15, 'grace' => 7, 'days' => 30]; }
function rent_until(array $o): int { return (int)($o['expires'] ?? 0) + (int)rent_cfg()['grace'] * 86400; }
function rent_live(array $o): bool { return ($o['plan'] ?? 'own') !== 'rent' || rent_until($o) > time(); }
/* Companies after the first cost less: 80% for the second, then 5% less for each one after that, down to 50%. The percentage is fixed when the company is added. */
function rent_pct(int $n): int { return $n <= 1 ? 100 : max(50, 80 - 5 * ($n - 2)); }
/* how many companies this customer already rents (rentals that are paid up), so the next one is number count + 1 */
function rent_count(string $email): int {
    if ($email === '') return 0; $q = db()->prepare("SELECT * FROM orders WHERE LOWER(email) = LOWER(?) AND plan = 'rent' AND status = 'active'"); $q->execute([$email]);
    return count(array_filter($q->fetchAll(), 'rent_live'));
}
function rent_price(string $pid, int $pct = 100): float { return round(rent_for($pid)['price'] * $pct / 100, 2); }
/* the Paystack plan that charges the monthly price; made on first use for each amount, and again if the exchange rate moves it */
function rent_plan(string $pid = '', string $email = ''): array {
    $n = rent_count($email) + 1; $pct = rent_pct($n); $price = rent_price($pid, $pct);
    $c = charge(['price' => $price]); $d = db(); $mode = pay_mode() === 'test' ? '_test' : '';
    $md = $pct === 100 ? $mode . (isset(rent_cfg()['by'][$pid]) ? '_' . $pid : '') : $mode . '_m' . $c['minor'] . strtolower($c['currency']);   // a plan made in Paystack's test mode does not exist in live mode, so each keeps its own
    $code = (string)setting('rent_plan_code' . $md); $amt = (int)setting('rent_plan_minor' . $md); $cur = (string)setting('rent_plan_cur' . $md);
    $out = ['minor' => $c['minor'], 'currency' => $c['currency'], 'n' => $n, 'pct' => $pct, 'price' => $price];
    if ($code !== '' && $amt === $c['minor'] && $cur === $c['currency']) return ['plan' => $code] + $out;
    $j = paystack_call('POST', '/plan', ['name' => (catalog()['store']['name'] ?? 'Store') . ' monthly rental ' . $c['currency'] . ' ' . ($c['minor'] / 100), 'interval' => 'monthly', 'amount' => $c['minor'], 'currency' => $c['currency']]);
    $code = (string)($j['data']['plan_code'] ?? ''); if ($code === '') fail(502, 'The monthly plan could not be set up with Paystack. Try again in a moment.');
    foreach (['rent_plan_code' . $md => $code, 'rent_plan_minor' . $md => (string)$c['minor'], 'rent_plan_cur' . $md => $c['currency']] as $k => $v) $d->prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$k, $v]);
    return ['plan' => $code] + $out;
}
function paystack_call(string $method, string $path, array $body = []): array {
    $ch = curl_init(rtrim((string)(cfg('paystack_api') ?: 'https://api.paystack.co'), '/') . $path);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . pay_key(), 'Content-Type: application/json', 'Accept: application/json']] + ($method === 'POST' ? [CURLOPT_POSTFIELDS => json_encode($body)] : []));
    $r = curl_exec($ch); curl_close($ch); $j = json_decode((string)$r, true); return is_array($j) ? $j : [];
}
/* one more month paid: add it to the order, once per payment reference */
function rent_extend(array $o, string $ref, int $minor): bool {
    $d = db();
    try { $d->prepare('INSERT INTO rent_payments (reference, order_id, amount, created) VALUES (?,?,?,?)')->execute([$ref, $o['id'], $minor, time()]); } catch (PDOException $e) { return false; }
    $from = max((int)$o['expires'], time()); $new = $from + (int)rent_cfg()['days'] * 86400;
    $d->prepare("UPDATE orders SET expires = ?, status = CASE WHEN status = 'ended' THEN 'active' ELSE status END WHERE id = ?")->execute([$new, $o['id']]);
    return true;
}
/* a payment Paystack made on its own for a rental (no checkout, so none of our details come with it) */
function rent_renewal(array $t): void {
    $cust = (string)($t['customer']['customer_code'] ?? ''); if ($cust === '' || ($t['status'] ?? '') !== 'success') return;
    $pc = rent_plan_of($t);   // a customer can rent several companies: Paystack's monthly charge goes to the one on that plan that is due first
    $q = db()->prepare("SELECT * FROM orders WHERE cust_code = ? AND plan = 'rent' AND COALESCE(sub_off, 0) = 0 AND (? = '' OR plan_code = '' OR plan_code = ?) ORDER BY expires ASC, id ASC LIMIT 1"); $q->execute([$cust, $pc, $pc]); $o = $q->fetch();
    if (!$o) { $q = db()->prepare("SELECT * FROM orders WHERE cust_code = ? AND plan = 'rent' ORDER BY expires ASC, id ASC LIMIT 1"); $q->execute([$cust]); $o = $q->fetch(); } if (!$o) return;
    if (rent_extend($o, (string)$t['reference'], (int)$t['amount']) && $o['email']) send_mail((string)$o['email'], 'Your monthly rental is renewed', "Thank you. Your " . (product($o['product'])['name'] ?? 'system') . " rental is paid for another month.\r\n\r\nNothing to do: your company on the web version carries on as normal.\r\nManage or cancel it any time: " . rtrim((string)cfg_safe('site'), '/') . "/portal.html\r\n");
}
/* turn a confirmed payment into an order with a key (once per payment reference), and email the buyer */
function fulfil(array $t): array {
    if (($t['status'] ?? '') !== 'success') fail(402, 'This payment was not completed.');
    $ref = (string)$t['reference']; $d = db();
    $q = $d->prepare('SELECT * FROM orders WHERE reference = ?'); $q->execute([$ref]); $o = $q->fetch();
    if (!$o) {
        $m = $t['metadata'] ?? []; if (is_string($m)) $m = json_decode($m, true) ?: [];
        $p = product((string)($m['product'] ?? '')); if (!$p || ($p['status'] ?? '') !== 'available' || (empty($p['sold']) && !cfg('sell_every_product'))) fail(400, 'This payment does not name a system that is on sale.');
        $mods = ''; $parent = null;
        if ($p['id'] === 'suite') {   // the price is worked out here from the modules; nothing the browser says about it is trusted
            $ids = suite_modules((string)($m['modules'] ?? ''));
            if (!empty($m['upgrade'])) { $parent = upgrade_order((string)$m['upgrade']); if (!$parent) fail(400, 'This payment adds modules to a Suite licence that could not be found. Write to ' . cfg('email') . ' with reference ' . $ref . '.');
                $old = order_modules($parent); $all = suite_modules(array_merge($old, $ids)); $add = array_values(array_diff($all, $old)); if (!$add) fail(400, 'Those modules are already in this Suite.');
                $p = array_merge($p, ['price' => max(1, suite_price($all) - suite_price($old))]); $mods = implode(',', $add); }
            else { if (count($ids) < (int)(catalog()['store']['suite']['min'] ?? 2)) fail(400, 'Choose at least two tools to build a system.'); $p = array_merge($p, ['price' => suite_price($ids)]); $mods = implode(',', $ids); }
        }
        $rent = (($m['plan'] ?? '') === 'rent');
        $rpct = 100; $remail = (string)($t['customer']['email'] ?? '');
        if ($rent) { $rpct = rent_pct(rent_count($remail) + 1); $p = array_merge($p, ['price' => rent_price($p['id'], $rpct)]); }
        $c = charge($p);
        if (!$rent && !empty($p['offer_price']) && offer_grace()) $c['minor'] = min($c['minor'], charge(['price' => (int)$p['offer_price']])['minor']);   // paid in the 30 minutes after the offer closed
        if ((int)$t['amount'] < $c['minor'] || strtoupper((string)$t['currency']) !== $c['currency']) fail(400, 'The amount paid does not match the price of ' . $p['name'] . '. Write to ' . cfg('email') . ' with reference ' . $ref . '.');
        $name = trim(mb_substr((string)($m['licensee'] ?? ''), 0, 120)) ?: (string)($t['customer']['email'] ?? 'Licensee');
        $email = (string)($t['customer']['email'] ?? '');
        if ($parent) {   // modules added to a Suite the buyer already has: the payment is recorded, the licence they hold gains the modules
            try { $d->prepare('INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, modules, note, mailed) VALUES (?,?,?,?,?,?,?,?,?,?,1)')->execute([$ref, 'suite-upgrade', $parent['name'], $parent['email'], (int)$t['amount'], strtoupper((string)$t['currency']), 'UP-' . $ref, time(), $mods, 'Modules added to order ' . $parent['reference']]);
                $d->prepare('UPDATE orders SET modules = ? WHERE id = ?')->execute([implode(',', suite_modules(array_merge(order_modules($parent), explode(',', $mods)))), $parent['id']]);
                send_mail((string)$parent['email'], 'Modules added to your ' . $p['name'], "Thank you. These modules were added to your system:\r\n\r\n  " . implode("\r\n  ", array_map(fn($id) => product($id)['name'] ?? $id, explode(',', $mods))) . "\r\n\r\nTo switch them on: open the program, go to Licence, and enter your licence key again. Nothing is reinstalled.\r\n");
            } catch (PDOException $e) { /* the webhook and the browser arrived together */ }
        } else {
        $cust = (string)($t['customer']['customer_code'] ?? '');
        if ($rent && $cust !== '') {   // the same customer renting the same system again (after it lapsed): the key they have is switched back on
            $qq = $d->prepare("SELECT * FROM orders WHERE cust_code = ? AND plan = 'rent' AND product = ? AND expires < ? ORDER BY id DESC LIMIT 1"); $qq->execute([$cust, $p['id'], time() - (int)rent_cfg()['grace'] * 86400]); $prev = $qq->fetch();
            if ($prev) { rent_extend($prev, $ref, (int)$t['amount']); $d->prepare('UPDATE orders SET sub_off = 0, pct = ?, plan_code = ? WHERE id = ?')->execute([$rpct, rent_plan_of($t), $prev['id']]); rent_group($prev['id'], $remail, (string)($m['grp'] ?? '')); return $prev; }   // a company that lapsed is switched back on; a company that is still paid up stays, and this payment makes a new one
        }
        try { $d->prepare('INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, modules) VALUES (?,?,?,?,?,?,?,?,?)')->execute([$ref, $p['id'], $name, $email, (int)$t['amount'], strtoupper((string)$t['currency']), new_key(), time(), $mods]);
              if ($rent) { $d->prepare("UPDATE orders SET plan = 'rent', cust_code = ?, pct = ?, plan_code = ? WHERE reference = ?")->execute([$cust, $rpct, rent_plan_of($t), $ref]); $q0 = $d->prepare('SELECT id FROM orders WHERE reference = ?'); $q0->execute([$ref]); $oid0 = $q0->fetch()['id']; rent_extend(['id' => $oid0, 'expires' => 0], 'first-' . $ref, (int)$t['amount']); rent_group((int)$oid0, $remail, (string)($m['grp'] ?? '')); }
              $d->prepare('UPDATE orders SET basis = ? WHERE reference = ?')->execute([basis_of($m['basis'] ?? ''), $ref]);
              $d->prepare('UPDATE orders SET consent = ? WHERE reference = ?')->execute([preg_replace('/[^0-9A-Za-z.\-]/', '', substr((string)($m['agreed'] ?? ''), 0, 20)), $ref]); } catch (PDOException $e) { /* the webhook and the browser arrived together */ }
        }
        $q->execute([$ref]); $o = $q->fetch();
    }
    if ($o && empty($o['test']) && (($t['domain'] ?? '') !== '' ? $t['domain'] === 'test' : pay_mode() === 'test')) { $d->prepare('UPDATE orders SET test = 1 WHERE id = ?')->execute([$o['id']]); $o['test'] = 1; }
    if ($o && !$o['mailed'] && send_order_mail($o)) $d->prepare('UPDATE orders SET mailed = 1 WHERE id = ?')->execute([$o['id']]);
    return $o;
}
function is_addon(array $o): bool { $p = product($o['product']); return !empty($p['addonOf']); }
function addon_hosts(array $o): string { $p = product($o['product']); return implode(', ', array_map(fn($id) => product($id)['name'] ?? $id, $p['addonOf'] ?? [])); }
function download_url(array $o): string { return rtrim((string)cfg('api_url'), '/') . '/download.php?key=' . rawurlencode($o['lkey']); }
function send_order_mail(array $o): bool {
    if (!$o['email']) return false;
    $p = product($o['product']); $name = $p['name'] ?? $o['product'];
    if (($o['plan'] ?? 'own') === 'rent') return send_mail($o['email'], "Your web rental of $name", rent_mail_body($o, $name));
    $body = "Thank you for buying $name from " . (catalog()['store']['name'] ?? 'the store') . ".\r\n\r\n"
        . "Licensed to: {$o['name']}\r\nLicence key: {$o['lkey']}\r\n\r\n"
        . ($o['product'] === 'suite' ? "Your modules:\r\n  " . implode("\r\n  ", array_map(fn($id) => product($id)['name'] ?? $id, order_modules($o))) . "\r\n\r\n" : '')
        . (is_addon($o)
            ? "$name is an add-on. It works inside: " . addon_hosts($o) . ".\r\nOpen that tool, go to Licence, and enter this key under Add-ons. There is nothing more to download.\r\n\r\n"
            : "Download the installer:\r\n" . download_url($o) . "\r\n\r\nInstall it, open it and enter the key when asked. ")
        . "The key activates up to " . (int)(setting('max_devices') ?: 4) . " computers of your own.\r\n"
        . "A computer with no internet? Activate it here: " . rtrim((string)cfg('api_url'), '/') . "/offline.php\r\n\r\n"
        . "Keep this email: it is your proof of purchase.\r\nOrder reference: {$o['reference']}\r\n";
    $site = rtrim((string)cfg_safe('site'), '/');
    $body .= "\r\nTerms of this purchase" . (!empty($o['consent']) ? " (version {$o['consent']})" : '') . ": $site/terms.html and $site/licence.html\r\n"
        . (!empty($o['consent']) ? "At checkout you asked for the download and licence key to be supplied immediately and acknowledged that any legal right to withdraw from the purchase ends once supply begins.\r\n" : '')
        . "Refunds: a licence that has not been activated can be refunded within 14 days of purchase. Full policy: $site/refunds.html\r\n"
        . "How your details are used: $site/privacy.html\r\n"
        . "This email is your receipt. " . (catalog()['store']['owner'] ?? 'The seller') . " is not registered for VAT, so no VAT is charged and this is not a tax invoice.\r\n";
    $body .= "\r\nNeed help? Report an issue with your licence key: " . rtrim((string)cfg('api_url'), '/') . "/support.php\r\n";
    return send_mail($o['email'], "Your licence for $name", $body);
}
function page(string $title, string $inner): string {
    $site = h(cfg_safe('site'));
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' . h($title) . '</title>'
        . '<link rel="stylesheet" href="' . $site . '/style.css"></head><body><div class="sheet"><header class="top"><div class="wrap"><a class="logo" href="' . $site . '/">Accounting Software</a><nav aria-label="Main"><a href="' . $site . '/shop.html">Shop</a><a href="' . $site . '/features.html">Features</a><a href="' . $site . '/applied.html">Applied IFRS &amp; US GAAP</a><a class="btn sm" href="' . $site . '/portal.html">Portal</a></nav></div></header>'
        . '<section class="blk"><div class="wrap"><h1 style="font-size:clamp(2rem,4vw,3rem);margin-bottom:22px">' . h($title) . '</h1>' . $inner . '</div></section>'
        . '<footer><div class="wrap f-low" style="margin-top:0;border-top:0"><span>Accounting Software</span><span class="f-legal"><a href="' . $site . '/terms.html">Terms of use</a><a href="' . $site . '/refunds.html">Refund policy</a><a href="' . $site . '/privacy.html">Privacy policy</a><a href="' . $site . '/cookies.html">Cookie policy</a></span></div></footer></div></body></html>';
}

/* ---- visit statistics (see store/legal.py: no cookies, no address kept, a daily-changing one-way code) ---- */
function stats_salt(): string {
    $d = db(); $day = gmdate('Y-m-d'); $q = $d->query("SELECT v FROM settings WHERE k = 'stat_salt'")->fetch();
    if ($q && str_starts_with($q['v'], $day . ':')) return $q['v'];
    $v = $day . ':' . bin2hex(random_bytes(16));
    $d->prepare("INSERT INTO settings (k, v) VALUES ('stat_salt', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([$v]); return $v;   // yesterday's salt is overwritten, so yesterday's codes can never be matched to anyone again
}
function stats_vid(): string { return substr(hash('sha256', stats_salt() . '|' . ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . ($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 16); }
function stats_is_bot(string $ua): bool { return $ua === '' || (bool)preg_match('/bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|java\/|go-http|scrapy|httpclient|okhttp\/[0-9]|phantom|selenium|puppeteer|playwright/i', $ua); }
function stats_is_admin(): bool { $tok = (string)($_COOKIE['as_admin'] ?? ''); if (!preg_match('/^[a-f0-9]{64}$/', $tok)) return false; $q = db()->prepare('SELECT 1 FROM sessions WHERE id = ?'); $q->execute([hash('sha256', $tok)]); return (bool)$q->fetch(); }
function stats_device(string $ua): array {
    $dev = preg_match('/ipad|tablet|kindle|silk/i', $ua) ? 'tablet' : (preg_match('/mobi|iphone|android/i', $ua) ? 'mobile' : 'desktop');
    $br = preg_match('/edg\//i', $ua) ? 'Edge' : (preg_match('/opr\/|opera/i', $ua) ? 'Opera' : (preg_match('/samsungbrowser/i', $ua) ? 'Samsung Internet' : (preg_match('/fban|fbav|instagram/i', $ua) ? 'Facebook app' : (preg_match('/firefox|fxios/i', $ua) ? 'Firefox' : (preg_match('/chrome|crios/i', $ua) ? 'Chrome' : (preg_match('/safari/i', $ua) ? 'Safari' : 'Other'))))));
    return [$dev, $br];
}
/* where a visit came from: the link's own labels (utm_*), else the site that sent them */
function stats_source(string $qs, string $refHost, string $siteHost): array {
    parse_str($qs, $q); $cl = fn($v) => strtolower(preg_replace('/[^a-z0-9._ \-+]/i', '', mb_substr((string)$v, 0, 60)));
    $src = $cl($q['utm_source'] ?? ''); $med = $cl($q['utm_medium'] ?? ''); $camp = $cl($q['utm_campaign'] ?? ''); $term = $cl($q['utm_content'] ?? ($q['utm_term'] ?? ''));
    $h = preg_replace('/^(www|m|l|lm|mobile|web)\./', '', strtolower($refHost)); $own = $h !== '' && ($h === preg_replace('/^www\./', '', strtolower($siteHost)));
    if ($src === '') {
        if (!empty($q['fbclid'])) { $src = 'facebook'; $med = $med ?: 'social-or-ad'; }
        elseif (!empty($q['gclid'])) { $src = 'google'; $med = $med ?: 'cpc'; }
        elseif ($h !== '' && !$own) {
            $map = ['facebook.com' => ['facebook', 'social'], 'fb.com' => ['facebook', 'social'], 'instagram.com' => ['instagram', 'social'], 'linkedin.com' => ['linkedin', 'social'], 'lnkd.in' => ['linkedin', 'social'], 'twitter.com' => ['x', 'social'], 't.co' => ['x', 'social'], 'x.com' => ['x', 'social'], 'youtube.com' => ['youtube', 'social'], 'whatsapp.com' => ['whatsapp', 'social'], 'wa.me' => ['whatsapp', 'social'], 'tiktok.com' => ['tiktok', 'social'], 'pinterest.com' => ['pinterest', 'social'], 'reddit.com' => ['reddit', 'social'], 'bing.com' => ['bing', 'organic'], 'duckduckgo.com' => ['duckduckgo', 'organic'], 'yahoo.com' => ['yahoo', 'organic'], 'ecosia.org' => ['ecosia', 'organic'], 'yandex.com' => ['yandex', 'organic']];
            $hit = null; foreach ($map as $dom => $v) if ($h === $dom || str_ends_with($h, '.' . $dom)) { $hit = $v; break; }
            if (!$hit && preg_match('/(^|\.)google\./', $h)) $hit = ['google', 'organic'];
            [$src, $med] = $hit ?: [mb_substr($h, 0, 60), 'referral'];
        }
    }
    return [$src, $med ?: ($src !== '' ? 'link' : ''), $camp, $term, $own ? '' : mb_substr($h, 0, 60)];
}
/* The visitor's country: a header from the host's network if there is one, else a local country list (tools/make_geo.py makes it
   from free DB-IP data). The address is looked up in memory and only the two-letter country is kept. */
function geo_country(): string {
    foreach (['HTTP_CF_IPCOUNTRY', 'HTTP_X_COUNTRY_CODE', 'HTTP_GEOIP_COUNTRY_CODE'] as $h) { $v = strtoupper((string)($_SERVER[$h] ?? '')); if (preg_match('/^[A-Z]{2}$/', $v) && $v !== 'XX' && $v !== 'T1') return $v; }
    $f = (string)(cfg('geo_file') ?? ''); if ($f === '') $f = __DIR__ . '/../../store-data/geo-country.bin'; if (!is_file($f)) return '';
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? ''); $bin = @inet_pton($ip); if ($bin === false) return '';
    $fh = @fopen($f, 'rb'); if (!$fh) return ''; $hd = fread($fh, 12); if (strlen($hd) < 12 || substr($hd, 0, 4) !== 'GEO1') { fclose($fh); return ''; }
    $n4 = unpack('N', substr($hd, 4, 4))[1]; $n6 = unpack('N', substr($hd, 8, 4))[1];
    $v6 = strlen($bin) === 16; if ($v6 && substr($bin, 0, 12) === "\0\0\0\0\0\0\0\0\0\0\xff\xff") { $bin = substr($bin, 12); $v6 = false; }
    $key = $v6 ? substr($bin, 0, 8) : $bin; $rl = $v6 ? 18 : 10; $kl = $v6 ? 8 : 4; $base = 12 + ($v6 ? $n4 * 10 : 0); $lo = 0; $hi = ($v6 ? $n6 : $n4) - 1; $out = '';
    while ($lo <= $hi) { $mid = ($lo + $hi) >> 1; fseek($fh, $base + $mid * $rl); $r = fread($fh, $rl); if (strlen($r) < $rl) break; $a = substr($r, 0, $kl); $b = substr($r, $kl, $kl);
        if (strcmp($key, $a) < 0) $hi = $mid - 1; elseif (strcmp($key, $b) > 0) $lo = $mid + 1; else { $out = substr($r, 2 * $kl, 2); break; } }
    fclose($fh); return preg_match('/^[A-Z]{2}$/', $out) ? $out : '';
}
function record_event(string $ev, string $path, array $o = []): void {
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? ''); if (stats_is_bot($ua)) return;
    [$dev, $br] = stats_device($ua); $lang = strtoupper(substr(preg_replace('/[^A-Za-z\-]/', '', explode(',', (string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''))[0] ?? ''), 0, 8));
    db()->prepare('INSERT INTO events (t, day, vid, ev, path, ref, src, med, camp, term, dev, br, lang, x, ctry) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute([time(), gmdate('Y-m-d'), stats_vid(), $ev, $path, $o['ref'] ?? '', $o['src'] ?? '', $o['med'] ?? '', $o['camp'] ?? '', $o['term'] ?? '', $dev, $br, $lang, mb_substr((string)($o['x'] ?? ''), 0, 80), ($o['ev_ctry'] ?? null) ?? geo_country()]);
}
/* a payment confirmed by Paystack, tied to the visit that made it (when the buyer's own browser asked for the key page the same day) */
function record_paid(array $o): void {
    if (stats_is_admin() || empty($o['reference'])) return;
    $q = db()->prepare("SELECT 1 FROM events WHERE ev = 'paid' AND x = ?"); $q->execute([mb_substr((string)$o['reference'], 0, 80)]); if ($q->fetch()) return;
    record_event('paid', '/order', ['x' => (string)$o['reference']]);
}

/* Where the web version lives: web_url in the config if set, else the /web folder of the store. */
function web_url() {
    $u = (string)cfg('web_url');
    if ($u === '') $u = rtrim((string)cfg('site'), '/') . '/web';   /* the web folder on the main site, under the main site's own certificate; set web_url to https://web.accsoft.store once that subdomain has a real certificate */
    return rtrim($u, '/');
}

/* The email for a monthly rental: the web version only, no installer and no Windows key. */
function rent_mail_body(array $o, string $name): string {
    $site = rtrim((string)cfg_safe('site'), '/');
    return "Thank you for renting $name from " . (catalog()['store']['name'] ?? 'the store') . ".\r\n\r\n"
        . "Rented by: {$o['name']}\r\n\r\n"
        . "This is the web version. You work in your browser, so there is nothing to download or install.\r\n"
        . "1. Open " . web_url() . "/\r\n"
        . "2. Sign in with this email address (" . $o['email'] . "). The first time, choose \"Set or reset my password\" to set one.\r\n"
        . "3. Create your company. This rental holds one company.\r\n\r\n"
        . "Your company is kept on our server, a copy is taken every day for 30 days, and you can download all of it whenever you like.\r\n\r\n"
        . "It costs $" . rent_for($o['product'])['price'] . " a month, charged by Paystack. Cancel any time in the portal: $site/portal.html. After you cancel it works until the paid date, then it is view only, and you can still download your company.\r\n\r\n"
        . "Terms: $site/terms.html and $site/licence.html\r\nRefunds: $site/refunds.html\r\nHow your details are used: $site/privacy.html\r\n"
        . "This email is your receipt. " . (catalog()['store']['owner'] ?? 'The seller') . " is not registered for VAT, so no VAT is charged and this is not a tax invoice.\r\n"
        . "Order reference: {$o['reference']}\r\nNeed help? Open the portal ($site/portal.html), sign in and report an issue.\r\n";
}

/* The daily copy of the web version: every company saved since the last copy is stored again, and copies older than 30 days are dropped.
   Only what changed is copied, so a quiet company costs nothing. */
function web_backup(PDO $d, int $now): void {
    $q = $d->query("SELECT v FROM settings WHERE k = 'web_bk'")->fetch(); $since = $q ? (int)$q['v'] : 0;
    $d->prepare("INSERT INTO web_backups (company_id, taken, rev, size, data) SELECT id, ?, rev, size, data FROM web_companies WHERE deleted = 0 AND updated >= ?")->execute([$now, $since]);
    $d->prepare("INSERT INTO settings (k, v) VALUES ('web_bk', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([(string)$now]);
    $d->prepare('DELETE FROM web_backups WHERE taken < ?')->execute([$now - 30 * 86400]);
    $d->exec('DELETE FROM web_backups WHERE company_id NOT IN (SELECT id FROM web_companies)');
}

/* A monthly rental is for the web version only. The Windows programs are bought once, so a rental key never activates one. */
function no_rent_desktop(array $o): void { if (($o['plan'] ?? 'own') === 'rent') fail(403, 'This is a monthly rental, which is for the web version only. Sign in at ' . web_url() . '/ with the email address you rented with. The Windows program is bought once, on the store.'); }

/* the code of the monthly plan a Paystack payment belongs to */
function rent_plan_of(array $t): string { $pl = $t['plan'] ?? ''; return is_array($pl) ? (string)($pl['plan_code'] ?? '') : (string)$pl; }
/* "part of a group": the name goes on this rental, and on the customer's other rentals that have no group yet */
function rent_group(int $oid, string $email, string $grp): void {
    $grp = trim(mb_substr(preg_replace('/[\x00-\x1f<>]/u', '', $grp), 0, 80)); if ($grp === '') return;
    db()->prepare('UPDATE orders SET grp = ? WHERE id = ?')->execute([$grp, $oid]);
    if ($email !== '') db()->prepare("UPDATE orders SET grp = ? WHERE LOWER(email) = LOWER(?) AND plan = 'rent' AND grp = '' AND status = 'active'")->execute([$grp, $email]);
}
