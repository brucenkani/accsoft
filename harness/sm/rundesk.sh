#!/bin/bash
cd /home/claude/desk; eval "$(node /tmp/claude-0/sm/testkeys.js)"; L=/tmp/claude-0/runlogs; mkdir -p $L; rm -f $L/dsummary
python3 -I /home/claude/harness/mkstm.py >/dev/null; python3 -I /home/claude/books/test/mkstatements.py /tmp/claude-0/stm-za >/dev/null   # made-up bank statements for the statement tests
[ -e /tmp/claude-0/sm/assets ] || ln -s /home/claude/site/public_html/assets /tmp/claude-0/sm/assets   # the built assets for the test preview
bash /tmp/claude-0/sm/restart.sh >/dev/null
for t in r1 r2 i1 b5 d_stmt d_lock d_srv d_pos d_auth; do bash /tmp/claude-0/sm/restart.sh >/dev/null; node tools/sign.js testlic >/dev/null; AFS_TEST_NOAUTH=1 timeout 900 xvfb-run -a node $t.js > $L/d_$t.log 2>&1; echo "$t exit=$? $(tail -1 $L/d_$t.log)" >> $L/dsummary; done
echo DONE >> $L/dsummary
