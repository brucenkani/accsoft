"""Builds store/api/connect.php from the BizFin 1.9.20 connect.php (kept in store/test/bf/connect_src.php) for AccSoft's web server."""
import re, sys
src = open(sys.argv[1]).read()
s = src
# names that clash with, or are missing from, AccSoft's own helpers: prefix them
for n in ['str','fail','out','q','all','one','val','rid','now','me','body','norm_email','email_ok','site_url','client_ip']:
    s = re.sub(r"(?<![\w$>:'\"])" + n + r"\(", 'cn_' + n + '(', s)
for n in ['load_company','is_demo_copy','log_act','company_licence','pm_mail_schema','pm_sent_once','pm_days','pm_fmt','mail_wrap','mail_para','send_mail_full']:
    s = re.sub(r"(?<![\w$>:'\"])" + n + r"\(", 'cn_' + n + '(', s)
s = s.replace('$u = cn_me(); need_verified($u); ', '$u = cn_me(); ')
s = s.replace("static $d = false; if ($d) return; $d = true; global $CFG;\n    $my = ($CFG['db_driver'] ?? 'mysql') !== 'sqlite';", "static $d = false; if ($d) return; $d = true;\n    $my = false;")
s = s.replace("global $CFG;\n", "")
s = re.sub(r"\(!empty\(\$CFG\['hooks_allow_local'\]\) && [^\n]*?\) return null;", "false) return null;", s) if False else s
s = s.replace("$CFG['hooks_allow_local']", "cfg_safe('hooks_allow_local')").replace("$CFG['site_url'] ?? ''", "cn_site_url()")
for a, b in [('FROM companies','FROM cn_companies'),('JOIN companies','JOIN cn_companies'),('FROM users','FROM cn_users'),('JOIN users','JOIN cn_users'),('company_members','cn_members'),('FROM activity','FROM cn_activity')]:
    s = s.replace(a, b)
s = s.replace("cn_val('SELECT data FROM cn_companies WHERE id = ?', [$cid])", "cn_data_json($cid)")
s = s.replace("'bf_'", "'as_'").replace("'bfs_'", "'ass_'").replace('^bf_[a-f0-9]{48}$', '^as_[a-f0-9]{48}$')
s = s.replace('X-BizFin-', 'X-AccSoft-').replace('BizFin-Notifications', 'AccSoft-Notifications').replace('BizFin notifications', 'Accounting Software notifications')
s = s.replace("'tpin'", "'tax_number'")
s = s.replace("if ($p['tax_number'] !== '' && strlen($p['tax_number']) !== 10) cn_fail('A TPIN has 10 digits.');", "if ($p['tax_number'] !== '' && (strlen($p['tax_number']) < 8 || strlen($p['tax_number']) > 15)) cn_fail('A tax number has 8 to 15 digits.');")
s = s.replace("A TPIN has 10 digits.", "A tax number has 8 to 15 digits.")
s = s.replace("INSERT INTO activity (id, company_id, firm_id, user_id, action, detail, created_at) VALUES (?,?,?,?,?,?,?)", "INSERT INTO cn_activity (company_id, action, detail, created_at) VALUES (?,?,?,?)")
s = s.replace("[cn_rid(), $cid, $row['firm_id'], null, $act,", "[$cid, $act,")
s = s.replace("'currency' => 'ZMW', 'yearEnd' => $c['year_end']", "'currency' => (string)($f ? (($f['co'] ?? [])['cur'] ?? '') : ''), 'yearEnd' => ($c['year_end'] ?? null)")
s = s.replace("'K')", "'')").replace("'Africa/Lusaka'", "'UTC'")
s = s.replace('not BizFin itself', 'not Accounting Software itself').replace('using BizFin', 'using Accounting Software').replace('(via BizFin)', '(via Accounting Software)').replace('(BizFin)', '(Accounting Software)').replace('This is a test from BizFin', 'This is a test from Accounting Software')
s = s.replace('Keys are created in BizFin under Connected apps', 'Keys are created in the web version under Connected apps').replace('active BizFin licence', 'active rental')
s = s.replace('Open the company in BizFin', 'Open the company').replace('in BizFin', 'in Accounting Software').replace('BizFin on the user', 'The program on the user').replace('appear in BizFin', 'appear in Accounting Software').replace('BizFin', 'Accounting Software')
shim = open(__file__.rsplit('/', 1)[0] + '/connect_shim.php').read()
s = s.replace('<?php\n', '', 1)
s = s.replace("connect_schema(): void {\n    static $d = false; if ($d) return; $d = true;", "connect_schema(): void {\n    static $d = false; if ($d) return; $d = true; cn_views();")
s = s.replace("cn_site_url() . '/api/v1'", "cn_api_base()")
open(sys.argv[2], 'w').write(shim + '\n' + s)
