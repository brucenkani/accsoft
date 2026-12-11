<?php
/* Update service for installed programs: hands out a tool's signed update notice (update.json) and its newest installer.
   The program stays view only until a licence key is entered, so the installer itself is not the purchase. */
$id = (string)($_GET['id'] ?? ''); $f = (string)($_GET['f'] ?? '');
require __DIR__ . '/lib.php';
if (!preg_match('/^[a-z0-9-]{1,40}$/', $id) || !preg_match('/^(update\.json|[A-Za-z0-9._-]{1,80}\.exe)$/', $f)) fail(404, 'Not found.');
throttle('update', 120, 600);
$file = rtrim((string)cfg('installers'), '/') . '/' . $id . '/' . $f;
if (!is_file($file)) fail(404, 'Not found.');
header('X-Content-Type-Options: nosniff'); header('Cache-Control: no-cache');
if ($f === 'update.json') { header('Content-Type: application/json'); }
else { header('Content-Type: application/octet-stream'); header('Content-Disposition: attachment; filename="' . $f . '"'); }
header('Content-Length: ' . filesize($file)); readfile($file);
