<?php
/* The three products on the home page: the ones an admin ticked under Products, or the build's own four. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
echo json_encode(['featured' => featured()]);
