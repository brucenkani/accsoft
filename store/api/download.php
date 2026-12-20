<?php
/* The installer is only handed to someone holding a key. Installers live outside the web folder (config: installers). */
require __DIR__ . '/lib.php';
throttle('download', 40, 600);
$o = find_order_by_key((string)($_GET['key'] ?? '')); if (!$o) fail(404, 'That download link is not valid. Use the link in your purchase email.');
order_ok($o); no_rent_desktop($o);
$p = product($o['product']); if (is_addon($o)) fail(400, ($p['name'] ?? 'This') . ' is an add-on with nothing to download: open ' . addon_hosts($o) . ', go to Licence and enter the key under Add-ons.'); $file = rtrim((string)cfg('installers'), '/') . '/' . $o['product'] . '/' . ($p['setup'] ?? ($o['product'] . '-Setup.exe'));
if (!is_file($file)) fail(503, 'The installer is being prepared. Please try again shortly, or write to ' . cfg('email') . '.');
header('Content-Type: application/octet-stream'); header('Content-Disposition: attachment; filename="' . basename($file) . '"'); header('Content-Length: ' . filesize($file)); header('X-Content-Type-Options: nosniff');
readfile($file);
