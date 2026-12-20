<?php
/* The checkout asks for the monthly plan so Paystack charges the rental every month by itself. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
throttle('plan', 40, 600);
$em = (string)($_GET['email'] ?? ''); if (!filter_var($em, FILTER_VALIDATE_EMAIL)) $em = '';
echo json_encode(rent_plan(preg_replace('/[^a-z0-9-]/', '', (string)($_GET['product'] ?? '')), $em));
