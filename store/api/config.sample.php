<?php
/* Copy to store-config.php two folders above this one (outside the web folder), or to config.php here, and fill in.
   NEVER commit the real file: it holds the Paystack secret key and the key that signs licences. */
return [
    'site' => 'https://accsoft.store',              // the store's address, no slash at the end
    'api_url' => 'https://accsoft.store/api',       // where these files are served
    'email' => 'hello@accsoft.store',
    'mail_from' => 'Accounting Software <hello@accsoft.store>',
    'paystack_secret_key' => 'sk_test_…',              // Paystack dashboard: Settings, API Keys & Webhooks
    'paystack_secret_key_test' => '',                  // optional, for the Live/Test switch in admin Settings: the Paystack TEST secret key (sk_test_…)
    'paystack_public_key_test' => '',                  // and the TEST public key (pk_test_…), which is safe to show
    'charge_currency' => 'ZAR',                        // what the Paystack account can charge (USD needs a Nigeria or Kenya based account)
    'rate' => 18.50,                                   // store currency (USD) to charge currency; ignored when they are the same
    'licence_secret_key' => '',                        // leave empty: the service makes its own key on first use and keeps it beside the orders
    'max_devices' => 4,                                // 3 computers and the buyer's own server
    'db' => __DIR__ . '/../../store-data/orders.sqlite',
    'installers' => __DIR__ . '/../../store-installers',
    'admin_setup_code' => '',                          // to create the first admin: put 16 or more random characters here, open admin.php?p=setup, then empty it again
];
