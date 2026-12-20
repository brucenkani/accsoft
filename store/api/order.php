<?php
/* The buyer lands here after paying. The payment is checked with Paystack, then the key and download are shown. */
require __DIR__ . '/lib.php';
$ref = (string)($_GET['reference'] ?? ''); if (!preg_match('/^[A-Za-z0-9._=-]{6,100}$/', $ref)) fail(400, 'No payment reference.');
throttle('order', 30, 600);
$o = fulfil(paystack_verify($ref)); $p = product($o['product']); try { record_paid($o); } catch (Throwable $e) { /* statistics never stop a buyer getting their key */ }
$names = fn(array $ids) => '<ul style="max-width:62ch;line-height:1.7">' . implode('', array_map(fn($id) => '<li>' . h(product($id)['name'] ?? $id) . '</li>', $ids)) . '</ul>';
if ($o['product'] === 'suite-upgrade') {
    echo page('Thank you. Your modules are added.', '<p>These were added to your system:</p>' . $names(order_modules($o))
        . '<ol style="max-width:62ch;line-height:1.7"><li>Open the program.</li><li>Go to Licence.</li><li>Enter your licence key again and choose Update my modules.</li></ol><p>Nothing is reinstalled, and your company file stays as it is.</p>');
    exit;
}
if (($o['plan'] ?? 'own') === 'rent') {   // a rental is for the web version only: nothing to download, no Windows key
    echo page('Thank you. ' . ($p['name'] ?? '') . ' is rented.',
        '<p>Rented by <b>' . h($o['name']) . '</b>. A copy of this page has been sent to ' . h($o['email']) . '.</p>'
        . '<p style="max-width:62ch">This is the <b>web version</b>: you work in your browser, so there is nothing to download or install.</p>'
        . '<ol style="max-width:62ch;line-height:1.7"><li>Open <a href="' . h(web_url()) . '/">' . h(web_url()) . '</a>.</li><li>Sign in with <b>' . h($o['email']) . '</b>. The first time, choose "Set or reset my password" to set one.</li><li>Create your company. This rental holds one company.</li></ol>'
        . '<p><a class="btn" href="' . h(web_url()) . '/">Open the web version</a></p>'
        . '<p style="max-width:62ch"><b>This is a monthly rental</b>, paid up to ' . gmdate('j M Y', (int)$o['expires']) . '. Paystack charges it each month. Cancel any time in the <a href="../portal.html">portal</a>: it keeps working until the paid date, then is view only, and you can still download your company.</p>');
    exit;
}
$key = '<div class="buy" style="max-width:560px;margin:22px 0"><div style="color:var(--mute);font-size:.93rem">Your licence key</div><div class="price" style="font-size:1.5rem;margin:6px 0 16px;user-select:all">' . h($o['lkey']) . '</div>';
if (($p['kind'] ?? '') === 'type') {
    echo page('Thank you. Your extra kind of business is added.',
        '<p>Licensed to <b>' . h($o['name']) . '</b>. A copy of this page has been sent to ' . h($o['email']) . '.</p>' . $key . '</div>'
        . '<p style="max-width:62ch">This key lets you open <b>' . h(substr((string)($p['name'] ?? ''), strpos((string)($p['name'] ?? ''), ': ') + 2)) . '</b> companies in the system you already own. You can open as many as you like. There is nothing more to download.</p>'
        . '<ol style="max-width:62ch;line-height:1.7"><li>Open your system.</li><li>Go to Licence.</li><li>Enter this key in the box and choose Update my modules.</li><li>Create the company: choose this kind of business on the first step.</li></ol>');
    exit;
}
if (is_addon($o)) {
    echo page('Thank you. ' . ($p['name'] ?? '') . ' is yours.',
        '<p>Licensed to <b>' . h($o['name']) . '</b>. A copy of this page has been sent to ' . h($o['email']) . '.</p>' . $key . '</div>'
        . '<p style="max-width:62ch">' . h($p['name'] ?? '') . ' is an add-on. It works inside <b>' . h(addon_hosts($o)) . '</b>, on the same company file. There is nothing more to download.</p>'
        . '<ol style="max-width:62ch;line-height:1.7"><li>Open the tool it works with.</li><li>Go to Licence.</li><li>Enter this key under Add-ons.</li></ol>');
    exit;
}
echo page('Thank you. ' . ($p['name'] ?? '') . ' is yours.',
    '<p>Licensed to <b>' . h($o['name']) . '</b>. A copy of this page has been sent to ' . h($o['email']) . '.</p>'
    . $key . '<a class="btn" href="' . h(download_url($o)) . '">Download the installer</a></div>' . ($o['product'] === 'suite' ? '<p>Your system holds:</p>' . $names(order_modules($o)) : '')
    . '<ol style="max-width:62ch;line-height:1.7"><li>Run the installer on your Windows computer.</li><li>Open the tool and set up your sign-in for that computer.</li><li>Enter the licence key when asked. It activates up to ' . (int)(setting('max_devices') ?: 4) . ' computers of your own.</li></ol>'
    . (($o['plan'] ?? 'own') === 'rent' ? '<p style="max-width:62ch"><b>This is a monthly rental</b>, paid up to ' . gmdate('j M Y', (int)$o['expires']) . '. Paystack charges it each month, and the program renews itself the next time it is online. Cancel any time in the <a href="../portal.html">portal</a>: it keeps working until the paid date, and your records always stay on your computer.</p><p style="max-width:62ch"><b>Also on the web.</b> This rental opens one company in your browser at <a href="' . h(web_url()) . '/">' . h(web_url()) . '</a>. Sign in with ' . h($o['email']) . '. The first time, choose "Set or reset my password" to set one.</p>' : '') . '<p>No internet on that computer? <a href="offline.php">Activate it with a licence file</a>.</p>');
