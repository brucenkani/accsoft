<?php
/* "Email me the link": a visitor on a phone gives an email address and gets the page for a system by email, to open on a Windows computer.
   Nothing is stored: no address, no record. A hidden field catches robots, and each visitor address may send only a few a day. */
require __DIR__ . '/lib.php';
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('Access-Control-Allow-Origin: *');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); echo json_encode(['ok' => false]); exit; }
if (!empty($_POST['website'])) { echo json_encode(['ok' => true]); exit; }   // a robot: look as if it worked
throttle('sendlink', 4, 86400);
$email = trim(mb_substr((string)($_POST['email'] ?? ''), 0, 160)); $id = (string)($_POST['id'] ?? '');
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail(400, 'Enter a valid email address.');
$p = $id !== '' ? product($id) : null; $site = rtrim((string)cfg('site'), '/'); $name = catalog()['store']['name'] ?? 'Accounting Software';
$page = $p && ($p['status'] ?? '') === 'available' ? $site . '/product/' . $p['id'] . '.html' : $site . '/shop.html';
$what = $p && ($p['status'] ?? '') === 'available' ? $p['name'] : 'our offline accounting systems';
$body = "Here is the link you asked for:\r\n\r\n$page\r\n\r\nOpen it on your Windows computer (Windows 10 or 11). $name is Windows software: you pay once with Paystack, "
      . "then you receive the installer download link and your licence key by email, and install it on your computer. It works offline.\r\n\r\n"
      . "You asked for $what. If you did not ask for this email, ignore it: nothing was saved and nothing will be sent again.\r\n\r\n--\r\n$name\r\n";
$ok = send_mail($email, $name . ': your link', $body);
if (!$ok) fail(500, 'The email could not be sent. Please try again later.');
echo json_encode(['ok' => true]);
