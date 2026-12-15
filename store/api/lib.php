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
    }
    return $c;
}
function price_overrides(): array {
    try { $j = json_decode((string)(setting('prices') ?? ''), true); } catch (Throwable $e) { return []; }
    return is_array($j) ? $j : [];
}
/* the prices the pages show and the order service charges: the built ones, or the ones an admin set */
function live_prices(): array {
    $c = catalog(); $o = []; 
    foreach ($c['products'] ?? [] as $p) { if (empty($p['sold']) || $p['id'] === 'suite') continue; $o[$p['id']] = ['price' => (int)$p['price'], 'list' => (int)($p['id'] === 'erp' && !isset(price_overrides()['products']['erp']) ? ($c['toolsList'] ?? $p['list']) : $p['list'])]; }
    $r = $c['store']['rent'] ?? ['price' => 7, 'list' => 15];
    $ov = price_overrides();
    return ['symbol' => (string)($c['store']['symbol'] ?? '$'), 'products' => $o, 'rent' => ['price' => (int)$r['price'], 'list' => (int)$r['list']], 'promo' => array_key_exists('promo', $ov) ? (string)$ov['promo'] : null];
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
    if (!in_array('plan', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN plan TEXT DEFAULT 'own'");       // own: paid once. rent: paid monthly
    if (!in_array('expires', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN expires INTEGER DEFAULT 0");   // rent: the time the latest payment covers up to
    if (!in_array('sub_code', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_code TEXT DEFAULT ''");   // rent: Paystack's subscription
    if (!in_array('sub_token', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_token TEXT DEFAULT ''");
    if (!in_array('cust_code', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN cust_code TEXT DEFAULT ''");
    if (!in_array('test', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN test INTEGER DEFAULT 0");   // paid in Paystack's test mode: no real money, can be erased in admin
    if (!in_array('sub_off', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN sub_off INTEGER DEFAULT 0");   // rent: cancelled, no further charges
    if (!in_array('promo', $cols, true)) $d->exec("ALTER TABLE orders ADD COLUMN promo TEXT DEFAULT ''");   // the promotion code the buyer used, if any
    /* promotion codes an admin creates: kind fixed = every covered product sells for value; percent = value% off; off = value off the price */
    $d->exec("CREATE TABLE IF NOT EXISTS promos (code TEXT PRIMARY KEY, kind TEXT, value INTEGER, products TEXT DEFAULT '', max_uses INTEGER DEFAULT 0, expires INTEGER DEFAULT 0, active INTEGER DEFAULT 1, created INTEGER, note TEXT DEFAULT '')");
    $d->exec('CREATE TABLE IF NOT EXISTS rent_payments (reference TEXT PRIMARY KEY, order_id INTEGER, amount INTEGER, created INTEGER)');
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
function sweep(PDO $d, int $now): void {
    $q = $d->query("SELECT v FROM settings WHERE k = 'swept'")->fetch(); if ($q && (int)$q['v'] > $now - 86400) return;
    $d->prepare("INSERT INTO settings (k, v) VALUES ('swept', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")->execute([(string)$now]);
    $d->prepare('DELETE FROM psessions WHERE created < ?')->execute([$now - 14400]);
    $d->prepare('DELETE FROM sessions WHERE created < ?')->execute([$now - 43200]);
    $d->prepare('DELETE FROM resets WHERE expires < ?')->execute([$now]);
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
function rent_cfg(): array { return catalog()['store']['rent'] ?? ['price' => 7, 'list' => 15, 'grace' => 7, 'days' => 30]; }
function rent_until(array $o): int { return (int)($o['expires'] ?? 0) + (int)rent_cfg()['grace'] * 86400; }
function rent_live(array $o): bool { return ($o['plan'] ?? 'own') !== 'rent' || rent_until($o) > time(); }
/* the Paystack plan that charges the monthly price; made on first use, and again if the exchange rate moves the amount */
function rent_plan(): array {
    $c = charge(['price' => (int)rent_cfg()['price']]); $d = db();
    $md = pay_mode() === 'test' ? '_test' : '';   // a plan made in Paystack's test mode does not exist in live mode, so each keeps its own
    $code = (string)setting('rent_plan_code' . $md); $amt = (int)setting('rent_plan_minor' . $md); $cur = (string)setting('rent_plan_cur' . $md);
    if ($code !== '' && $amt === $c['minor'] && $cur === $c['currency']) return ['plan' => $code, 'minor' => $c['minor'], 'currency' => $c['currency']];
    $j = paystack_call('POST', '/plan', ['name' => (catalog()['store']['name'] ?? 'Store') . ' monthly rental ' . $c['currency'] . ' ' . ($c['minor'] / 100), 'interval' => 'monthly', 'amount' => $c['minor'], 'currency' => $c['currency']]);
    $code = (string)($j['data']['plan_code'] ?? ''); if ($code === '') fail(502, 'The monthly plan could not be set up with Paystack. Try again in a moment.');
    foreach (['rent_plan_code' . $md => $code, 'rent_plan_minor' . $md => (string)$c['minor'], 'rent_plan_cur' . $md => $c['currency']] as $k => $v) $d->prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$k, $v]);
    return ['plan' => $code, 'minor' => $c['minor'], 'currency' => $c['currency']];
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
    $q = db()->prepare("SELECT * FROM orders WHERE cust_code = ? AND plan = 'rent' ORDER BY id DESC LIMIT 1"); $q->execute([$cust]); $o = $q->fetch(); if (!$o) return;
    if (rent_extend($o, (string)$t['reference'], (int)$t['amount']) && $o['email']) send_mail((string)$o['email'], 'Your monthly rental is renewed', "Thank you. Your " . (product($o['product'])['name'] ?? 'system') . " rental is paid for another month.\r\n\r\nNothing to do: the program updates itself the next time it is online.\r\nManage or cancel it any time: " . rtrim((string)cfg_safe('site'), '/') . "/portal.html\r\n");
}
/* turn a confirmed payment into an order with a key (once per payment reference), and email the buyer */
/* ---- promotion codes: worked out here, never taken from the browser. The checkout asks promo.php for the price; fulfil() works it out
   again from the code in the payment's metadata and refuses a payment that is less than that. ---- */
function promo_norm(string $c): string { return strtoupper(substr(preg_replace('/[^A-Za-z0-9$_-]/', '', $c), 0, 30)); }
function promo_uses(string $code): int { $q = db()->prepare('SELECT COUNT(*) c FROM orders WHERE promo = ?'); $q->execute([$code]); return (int)$q->fetch()['c']; }
function promo_kinds(): array { return ['fixed' => 'Sell for a fixed price', 'percent' => 'Percent off', 'off' => 'Amount off']; }
/* $grace: seconds of leeway after the code expires, so a payment started in time is honoured */
function promo_check(string $code, string $product, int $price, int $grace = 0, int $list = 0): array {
    $list = max($list, $price);   // percent and amount-off codes are worked out from the regular price, not from the launch price
    $code = promo_norm($code); if ($code === '') return ['ok' => false, 'error' => 'Enter a promotion code.'];
    $q = db()->prepare('SELECT * FROM promos WHERE code = ?'); $q->execute([$code]); $r = $q->fetch();
    if (!$r || !$r['active']) return ['ok' => false, 'error' => 'That promotion code is not valid.'];
    if ((int)$r['expires'] > 0 && (int)$r['expires'] + $grace < time()) return ['ok' => false, 'error' => 'That promotion code has expired.'];
    if ((int)$r['max_uses'] > 0 && promo_uses($code) >= (int)$r['max_uses']) return ['ok' => false, 'error' => 'That promotion code has been used up.'];
    $only = array_values(array_filter(explode(',', (string)$r['products']))); if ($only && !in_array($product, $only, true)) return ['ok' => false, 'error' => 'That promotion code does not apply to this product.'];
    $v = (int)$r['value'];
    $new = $r['kind'] === 'fixed' ? $v : ($r['kind'] === 'percent' ? (int)floor($list * (100 - $v) / 100) : $list - $v);
    $new = max(1, $new);
    if ($new >= $price) return ['ok' => false, 'error' => 'The price is already as low as that code would make it.'];
    return ['ok' => true, 'code' => $code, 'price' => $new, 'was' => $price];
}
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
        $rent = (($m['plan'] ?? '') === 'rent'); $promoUsed = '';
        if ($rent) $p = array_merge($p, ['price' => (int)rent_cfg()['price']]);
        elseif (!$parent && !empty($m['promo'])) { $pr = promo_check((string)$m['promo'], $p['id'], (int)$p['price'], 3600, (int)($p['list'] ?? 0)); if (!$pr['ok']) fail(400, $pr['error'] . ' Write to ' . cfg('email') . ' with reference ' . $ref . '.'); $p = array_merge($p, ['price' => $pr['price']]); $promoUsed = $pr['code']; }
        $c = charge($p);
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
            $qq = $d->prepare("SELECT * FROM orders WHERE cust_code = ? AND plan = 'rent' AND product = ? ORDER BY id DESC LIMIT 1"); $qq->execute([$cust, $p['id']]); $prev = $qq->fetch();
            if ($prev) { rent_extend($prev, $ref, (int)$t['amount']); $d->prepare('UPDATE orders SET sub_off = 0 WHERE id = ?')->execute([$prev['id']]); return $prev; }
        }
        try { $d->prepare('INSERT INTO orders (reference, product, name, email, amount, currency, lkey, created, modules) VALUES (?,?,?,?,?,?,?,?,?)')->execute([$ref, $p['id'], $name, $email, (int)$t['amount'], strtoupper((string)$t['currency']), new_key(), time(), $mods]);
              if ($rent) { $d->prepare("UPDATE orders SET plan = 'rent', cust_code = ? WHERE reference = ?")->execute([$cust, $ref]); $q0 = $d->prepare('SELECT id FROM orders WHERE reference = ?'); $q0->execute([$ref]); rent_extend(['id' => $q0->fetch()['id'], 'expires' => 0], 'first-' . $ref, (int)$t['amount']); }
              if ($promoUsed !== '') $d->prepare('UPDATE orders SET promo = ? WHERE reference = ?')->execute([$promoUsed, $ref]);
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
    $body = "Thank you for buying $name from " . (catalog()['store']['name'] ?? 'the store') . ".\r\n\r\n"
        . "Licensed to: {$o['name']}\r\nLicence key: {$o['lkey']}\r\n\r\n"
        . ($o['product'] === 'suite' ? "Your modules:\r\n  " . implode("\r\n  ", array_map(fn($id) => product($id)['name'] ?? $id, order_modules($o))) . "\r\n\r\n" : '')
        . (is_addon($o)
            ? "$name is an add-on. It works inside: " . addon_hosts($o) . ".\r\nOpen that tool, go to Licence, and enter this key under Add-ons. There is nothing more to download.\r\n\r\n"
            : "Download the installer:\r\n" . download_url($o) . "\r\n\r\nInstall it, open it and enter the key when asked. ")
        . (($o['plan'] ?? 'own') === 'rent' ? "This is a monthly rental: $" . (int)rent_cfg()['price'] . " a month, charged by Paystack. The program works offline and renews itself the next time it is online after each payment. Cancel any time in the portal: " . rtrim((string)cfg_safe('site'), '/') . "/portal.html\r\n\r\n" : '')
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
