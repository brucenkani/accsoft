<?php
/* What the checkout charges in: the store shows US dollars, the Paystack account may settle in another currency. The
   checkout reads this so that a rate changed in the admin area takes effect without rebuilding the pages. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
echo json_encode(['chargeCurrency' => (string)cfg('charge_currency'), 'rate' => (float)setting('rate')]);
