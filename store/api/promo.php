<?php
/* The price of a product once a promotion code is applied, worked out by the store. The checkout shows it; fulfil() checks the payment against it. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store');
$in = json_decode((string)file_get_contents('php://input'), true) ?: $_POST; throttle('promo', 30, 600);
$say = fn(array $a) => print(json_encode($a));
$id = (string)($in['product'] ?? ''); $p = product($id);
if (!$p || ($p['status'] ?? '') !== 'available' || (empty($p['sold']) && !cfg('sell_every_product'))) { $say(['ok' => false, 'error' => 'Choose a product first.']); exit; }
if (($in['plan'] ?? '') === 'rent') { $say(['ok' => false, 'error' => 'Promotion codes apply when you buy, not when you rent.']); exit; }
if (!empty($in['upgrade'])) { $say(['ok' => false, 'error' => 'Promotion codes cannot be used when adding modules to a system you own.']); exit; }
$price = (int)$p['price']; $list = (int)($p['list'] ?? $price);
if ($id === 'suite') { $ids = suite_modules($in['modules'] ?? []); if (count($ids) < (int)(catalog()['store']['suite']['min'] ?? 2)) { $say(['ok' => false, 'error' => 'Choose at least two tools first.']); exit; } $price = suite_price($ids); $list = $price; }
$r = promo_check((string)($in['code'] ?? ''), $id, $price, 0, $list);
if (!$r['ok']) { throttle('promo-bad', 12, 600); $say($r); exit; }
$c = charge(['price' => $r['price']]); $say(['ok' => true, 'code' => $r['code'], 'price' => $r['price'], 'was' => $r['was'], 'charge' => $c['minor'] / 100, 'currency' => $c['currency']]);
