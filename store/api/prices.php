<?php
/* What each product costs, and what renting costs: the figures an admin set under Products, or the ones the site was built with.
   The pages show these, and the order service charges exactly these. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
echo json_encode(live_prices());
