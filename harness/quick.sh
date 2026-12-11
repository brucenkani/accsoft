#!/bin/bash
# a quick set of suites across the app (about 4 minutes)
T=/home/claude/books/test; cd /tmp/claude-0/sm
for s in "taxrates $T/tax_rates.js" "taxrec $T/tax_rec.js" "lists $T/lists_ui.js" "pos_ui $T/pos_ui.js" "mfg $T/mfg_ui.js" "entity entity_ui.js" "api /home/claude/server/test/api_test.js" "stmt_ui stmt_ui.js" "exist ex_ui.js" "coa coa_ent.js"; do set -- $s; [ -f "$2" ] || { echo "$1 MISSING $2"; continue; }; /tmp/claude-0/one.sh $1 node $2 | cut -c1-90; for p in $(lsof -t -i :8791 -i :8790 2>/dev/null); do kill $p; done; done
