<?php
/* Visit statistics beacon. The pages send one small message when they open and when a visitor reaches a checkout step.
   Nothing here sets a cookie or keeps an IP address; see store/legal.py. Do-Not-Track and Global Privacy Control are
   honoured by the page script, and visits by a signed-in admin are never counted. */
require __DIR__ . '/lib.php';
header('Access-Control-Allow-Origin: *'); header('Cache-Control: no-store'); http_response_code(204);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') exit;
$raw = file_get_contents('php://input', false, null, 0, 2000); $j = json_decode((string)$raw, true); if (!is_array($j)) exit;
$ev = (string)($j['e'] ?? ''); if (!in_array($ev, ['pv', 'lv', 'co', 'formtry', 'form', 'agree', 'pay', 'popup', 'cancel', 'err', 'ebook', 'ebook_shop', 'ebook_stay', 'fb_follow', 'fb_share', 'click', 'wv', 'w_signup', 'w_card', 'w_cancel_sub', 'w_signin', 'w_add', 'w_pay', 'w_cancel', 'w_created', 'w_install'], true)) exit;
if (stats_is_admin()) exit;
$k = 'stat|' . stats_vid(); $now = time(); $d = db();
$q = $d->prepare('SELECT COUNT(*) c FROM hits WHERE k = ? AND t > ?'); $q->execute([$k, $now - 3600]); if ((int)$q->fetch()['c'] >= 150) exit;
$d->prepare('INSERT INTO hits (k, t) VALUES (?, ?)')->execute([$k, $now]);
$path = strtolower(preg_replace('/[^A-Za-z0-9\/_.\-]/', '', mb_substr((string)($j['p'] ?? '/'), 0, 80))); if ($path === '' || $path[0] !== '/') $path = '/' . $path;
$o = ['x' => preg_replace('/[^A-Za-z0-9_.:,\-]/', '', mb_substr((string)($j['x'] ?? ''), 0, 60))];
if ($ev === 'pv' || $ev === 'wv') {
    $rh = (string)parse_url((string)($j['r'] ?? ''), PHP_URL_HOST); $site = (string)parse_url((string)cfg('site'), PHP_URL_HOST);
    $qs = ltrim((string)($j['q'] ?? ''), '?'); [$src, $med, $camp, $term, $refh] = stats_source(mb_substr($qs, 0, 400), $rh, $site);
    $o += ['ref' => $refh, 'src' => $src, 'med' => $med, 'camp' => $camp, 'term' => $term];
}
if ($ev === 'lv') { $o['x'] = (string)max(0, min(3600, (int)($j['x'] ?? 0))) . ',' . (string)max(0, min(100, (int)($j['s'] ?? 0))); }   // seconds on the page, how far down they read (percent)
record_event($ev, $path, $o);
