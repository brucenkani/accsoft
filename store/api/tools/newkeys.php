<?php
/* Makes the store's licence signing key. Run once, on your own computer or the server:  php store/api/tools/newkeys.php
   Put the secret in store-config.php (licence_secret_key) and the public key in the LICENCE_PUBLIC_KEY build setting.
   Keep a copy of the secret somewhere safe: without it no new licences can be issued for installed tools. */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$kp = sodium_crypto_sign_keypair();
echo "licence_secret_key (PRIVATE, for store-config.php):\n" . base64_encode(sodium_crypto_sign_secretkey($kp)) . "\n\nLICENCE_PUBLIC_KEY (public, for the build):\n" . base64_encode(sodium_crypto_sign_publickey($kp)) . "\n";
