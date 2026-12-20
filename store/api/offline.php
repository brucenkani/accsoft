<?php
/* For a computer that never goes online: the buyer types the key and the activation code the tool shows, and gets a
   licence file to carry over on a USB drive. */
require __DIR__ . '/lib.php';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    throttle('activate', 20, 600);
    $device = strtolower(preg_replace('/[^A-Fa-f0-9]/', '', (string)($_POST['code'] ?? '')));
    if (strlen($device) !== 32) fail(400, 'The activation code has 32 letters and numbers. Copy it from the Licence page of the tool.');
    $o = find_order_by_key((string)($_POST['key'] ?? '')); if (!$o) fail(404, 'That licence key was not found.'); order_ok($o); no_rent_desktop($o); if (!rent_live($o)) fail(402, 'This monthly rental has ended. Rent it again on the store to switch it back on.');
    bind_device($o, $device, 'Offline computer');
    header('Content-Type: application/json'); header('Content-Disposition: attachment; filename="accsoft-licence.afslicence"');
    echo json_encode(['type' => 'accsoft-licence', 'licence' => licence_for($o, $device, 'Offline computer')]); exit;
}
echo page('Activate a computer with no internet',
    '<p>In the tool, open Licence. It shows an activation code for that computer. Type it here with your licence key, save the file, carry it over and choose "Use a licence file" in the tool.</p>'
    . '<form method="post" style="max-width:520px;margin-top:22px"><div class="field"><label for="k">Licence key</label><input id="k" name="key" required autocomplete="off" placeholder="AS-XXXXX-XXXXX-XXXXX-XXXXX"></div>'
    . '<div class="field"><label for="c">Activation code from the tool</label><input id="c" name="code" required autocomplete="off"></div><button class="btn" type="submit">Download the licence file</button></form>');
