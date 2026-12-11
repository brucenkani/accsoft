<?php
/* Paystack calls this when a payment succeeds, so the buyer gets the key by email even if they close the browser.
   Set it in the Paystack dashboard: Settings, API Keys & Webhooks, Webhook URL = https://<store>/api/webhook.php */
require __DIR__ . '/lib.php';
$raw = (string)file_get_contents('php://input');
$sig = (string)($_SERVER['HTTP_X_PAYSTACK_SIGNATURE'] ?? '');
if (!$sig || !hash_equals(hash_hmac('sha512', $raw, (string)cfg('paystack_secret_key')), $sig)) { http_response_code(401); exit; }
$ev = json_decode($raw, true);
if (($ev['event'] ?? '') === 'charge.success' && !empty($ev['data']['reference'])) fulfil(paystack_verify((string)$ev['data']['reference']));   // checked again with Paystack, not taken from the message
http_response_code(200); echo 'ok';
