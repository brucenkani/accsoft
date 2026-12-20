<?php
/* Paystack calls this when a payment succeeds, so the buyer gets the key by email even if they close the browser.
   Set it in the Paystack dashboard: Settings, API Keys & Webhooks, Webhook URL = https://<store>/api/webhook.php */
require __DIR__ . '/lib.php';
$raw = (string)file_get_contents('php://input');
$sig = (string)($_SERVER['HTTP_X_PAYSTACK_SIGNATURE'] ?? '');
$mode = '';   // Paystack signs a test event with the test secret key and a live one with the live key
foreach (['live', 'test'] as $mm) { $k = pay_key($mm); if ($sig && $k !== '' && hash_equals(hash_hmac('sha512', $raw, $k), $sig)) { $mode = $mm; break; } }
if ($mode === '') { http_response_code(401); exit; }
$GLOBALS['pay_mode_override'] = $mode;
$ev = json_decode($raw, true);
$evn = (string)($ev['event'] ?? ''); $dat = $ev['data'] ?? [];
if ($evn === 'charge.success' && !empty($dat['reference'])) {
    $t = paystack_verify((string)$dat['reference']);   // checked again with Paystack, not taken from the message
    $meta = $t['metadata'] ?? []; if (is_string($meta)) $meta = json_decode($meta, true) ?: [];
    if (!empty($meta['product'])) fulfil($t);   // a checkout payment: the first payment of a purchase or a rental
    elseif (!empty($t['plan']) || !empty($dat['plan'])) rent_renewal($t);   // Paystack's own monthly charge for a rental
}
if ($evn === 'subscription.create' && !empty($dat['subscription_code'])) {   // keep what is needed to cancel the rental from the portal
    $cust = (string)($dat['customer']['customer_code'] ?? '');
    $spc = (string)($dat['plan']['plan_code'] ?? '');   // a customer can have several rentals: the subscription goes to the oldest one on that plan that has none yet
    if ($cust !== '') db()->prepare("UPDATE orders SET sub_code = ?, sub_token = ? WHERE id = (SELECT id FROM orders WHERE cust_code = ? AND plan = 'rent' AND sub_code = '' AND (? = '' OR plan_code = '' OR plan_code = ?) ORDER BY id ASC LIMIT 1)")->execute([(string)$dat['subscription_code'], (string)($dat['email_token'] ?? ''), $cust, $spc, $spc]);
}
if (in_array($evn, ['subscription.disable', 'subscription.not_renew'], true) && !empty($dat['subscription_code'])) db()->prepare('UPDATE orders SET sub_off = 1 WHERE sub_code = ?')->execute([(string)$dat['subscription_code']]);
http_response_code(200); echo 'ok';
