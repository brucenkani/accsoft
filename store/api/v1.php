<?php
/* The public connection point for other programs (n8n, Zapier, Make, a script): https://accsoft.store/api/v1.php/customers etc.
   A key made under Connected apps goes in the X-API-Key header. See connect.php. */
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff'); header('Access-Control-Allow-Origin: *'); header('Access-Control-Allow-Headers: X-API-Key, Content-Type, Authorization');
$METHOD = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($METHOD === 'OPTIONS') { http_response_code(204); exit; }
db(); require __DIR__ . '/connect.php';
$path = (string)($_SERVER['PATH_INFO'] ?? ''); if ($path === '' && isset($_SERVER['REQUEST_URI'])) { $u = (string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH); $i = strpos($u, 'v1.php'); $path = $i === false ? '' : substr($u, $i + 6); }
$seg = array_merge(['v1'], array_values(array_filter(explode('/', trim($path, '/')), 'strlen')));
connect_public($METHOD, $seg);
