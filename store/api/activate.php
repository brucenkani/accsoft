<?php
/* A tool sends the key and this computer's id; the answer is a licence made for that computer. */
require __DIR__ . '/lib.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail(405, 'Use the tool to activate.');
throttle('activate', 20, 600);
$in = json_decode((string)file_get_contents('php://input'), true) ?: [];
$device = strtolower((string)($in['device'] ?? '')); if (!preg_match('/^[a-f0-9]{32}$/', $device)) fail(400, 'This computer could not be identified.');
$o = find_order_by_key((string)($in['key'] ?? '')); if (!$o) fail(404, 'That licence key was not found. Check it against your purchase email.');
order_ok($o); no_rent_desktop($o);
if (!rent_live($o)) fail(402, 'This monthly rental has ended, so the program is view only. Rent it again on ' . (catalog()['store']['domain'] ?? 'the store') . ' to switch it back on with this key. Your records are all still on your computer.');
$want = (string)($in['product'] ?? '');
$op = product($o['product']) ?? [];
if ($want && $o['product'] !== $want && $o['product'] !== 'erp' && !in_array($want, $op['addonOf'] ?? [], true)) { fail(409, 'This key is for ' . ($op['name'] ?? 'another tool') . (($op['addonOf'] ?? []) ? ', an add-on that does not work inside this tool.' : '. Install that tool, or use the key that came with this one.')); }
bind_device($o, $device, (string)($in['deviceName'] ?? 'Computer'));
header('Content-Type: application/json'); echo json_encode(['licence' => licence_for($o, $device, (string)($in['deviceName'] ?? 'Computer'))]);
