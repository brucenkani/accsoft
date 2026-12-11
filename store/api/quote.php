<?php
/* The price of a system the buyer is building, worked out by the store. With the key of a Suite they already own it prices
   only the modules being added, and returns a short-lived pass that goes with the payment in place of the key. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store');
$in = json_decode((string)file_get_contents('php://input'), true) ?: $_POST; throttle('quote', 60, 600);
$ids = suite_modules($in['modules'] ?? []); $out = ['modules' => $ids, 'owned' => []];
if (!empty($in['key'])) {
    throttle('quote-key', 10, 600);
    $o = find_order_by_key((string)$in['key']); if (!$o) fail(404, 'That licence key was not found. Check it against your purchase email.');
    if ($o['product'] !== 'suite') fail(409, 'That key is for ' . (product($o['product'])['name'] ?? 'another product') . '. Modules can be added to a Suite licence only.');
    order_ok($o); $old = order_modules($o); $all = suite_modules(array_merge($old, $ids)); $add = array_values(array_diff($all, $old));
    $out = ['modules' => $add, 'owned' => $old, 'licensee' => $o['name'], 'email' => $o['email'], 'pass' => upgrade_pass($o), 'price' => $add ? max(1, suite_price($all) - suite_price($old)) : 0];
} else $out['price'] = suite_price($ids);
$c = charge(['price' => $out['price']]); $out['charge'] = $c['minor'] / 100; $out['currency'] = $c['currency'];
echo json_encode($out);
