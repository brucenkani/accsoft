#!/bin/bash
cd /tmp/claude-0/sm; eval "$(node testkeys.js)"; L=/tmp/claude-0/runlogs; mkdir -p $L; rm -f $L/*
python3 -I /home/claude/harness/mkstm.py >/dev/null; python3 -I /home/claude/books/test/mkstatements.py /tmp/claude-0/stm-za >/dev/null   # made-up bank statements for the statement tests
[ -e /tmp/claude-0/sm/assets ] || ln -s /home/claude/site/public_html/assets /tmp/claude-0/sm/assets   # the built assets for the test preview
r(){ n=$1; shift; timeout 900 "$@" > $L/$n.log 2>&1; echo "$n exit=$? $(tail -1 $L/$n.log)" >> $L/summary; }
bash restart.sh >/dev/null; bash static.sh >/dev/null
r api node /home/claude/server/test/api_test.js
bash restart.sh >/dev/null; r vault node /home/claude/server/test/vault_test.js
bash restart.sh >/dev/null; r vault_ui node /home/claude/books/test/vault_ui.js
bash restart.sh >/dev/null; r savefail node savefail_test.js
bash restart.sh >/dev/null; r chunk node chunk_test.js
bash restart.sh >/dev/null; r conflict node conflict_test.js
bash restart.sh >/dev/null; r cloud_ui node cloud_ui.js
bash restart.sh >/dev/null; r stmt_ui node stmt_ui.js
r prev node prev.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r lists node /home/claude/books/test/lists_ui.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r mfg node /home/claude/books/test/mfg_ui.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r wh_appr node /home/claude/books/test/wh_appr_ui.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r lcmatch node /home/claude/books/test/lcmatch_ui.js
bash static.sh >/dev/null; r web_ifrs2 node web_ifrs2.js
bash static.sh >/dev/null; r entity node entity_ui.js
r tbi node tbi_ui.js
r coa node coa_ent.js
r fa node fa_ui.js
r exist node ex_ui.js
r derec node derec_ui.js
r exist2 node ex2_ui.js
r web_pack node web_pack.js
r pos_ui node /home/claude/books/test/pos_ui.js
r pos2_ui node /home/claude/books/test/pos2_ui.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r scan_phone node /home/claude/books/test/scan_phone.js
bash restart.sh >/dev/null; r pos_api node /home/claude/server/test/pos_api_test.js
bash restart.sh >/dev/null; r pwa node /home/claude/books/test/pwa_ui.js
bash restart.sh >/dev/null; r pos_off node /home/claude/books/test/pos_off.js
r acts node /home/claude/books/test/acts_unique.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r payfunds node /home/claude/books/test/payfunds_ui.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r mortgage node /home/claude/books/test/mortgage_ui.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r dn_grn node /home/claude/books/test/dn_grn.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r inv_final node /home/claude/books/test/inv_final.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r cat_pick node /home/claude/books/test/cat_pick.js
r areview node /home/claude/books/test/areview_ui.js
r outreach node /home/claude/books/test/outreach_ui.js
bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r std_chart node /home/claude/books/test/std_chart.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r v120 node /home/claude/books/test/v120.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r v130_pay node /home/claude/books/test/v130_pay.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r v130_fin node /home/claude/books/test/v130_fin.js
bash restart.sh >/dev/null; r pack_api node /home/claude/server/test/pack_test.js
bash restart.sh >/dev/null; bash static.sh >/dev/null; node mkprev.js >/dev/null 2>&1; r pack_ui node /home/claude/books/test/pack_ui.js
bash restart.sh >/dev/null; r requp node /home/claude/server/test/requp_test.js
bash restart.sh >/dev/null; r signoff node /home/claude/server/test/signoff_test.js
r firstyear node /home/claude/books/test/firstyear_cf.js
r taxrec node /home/claude/books/test/tax_rec.js
r taxrates node /home/claude/books/test/tax_rates.js
r stmt_node node /home/claude/books/test/stmt_node.mjs
r tbi_newaccs node /home/claude/books/test/tbi_newaccs.js
r closed node /home/claude/server/test/closed_test.js
r firm_site node /home/claude/books/test/firm_site_ui.js
r desktop_ui node /home/claude/books/test/desktop_ui.js
[ -x /home/claude/desk/elin/electron ] && r d_acc xvfb-run -a node /home/claude/desk/d_acc.js
echo DONE >> $L/summary
