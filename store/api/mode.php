<?php
/* The checkout asks which Paystack mode the store is in. In test mode it also gets the test public key (public by design). */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
throttle('mode', 120, 600);
echo json_encode(pay_mode() === 'test' ? ['mode' => 'test', 'key' => (string)cfg('paystack_public_key_test')] : ['mode' => 'live']);
