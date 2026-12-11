#!/bin/bash
cd /home/claude/desk; L=/tmp/claude-0/runlogs; rm -f $L/dsummary
for t in r1 r2 i1; do bash /tmp/claude-0/sm/restart.sh >/dev/null; timeout 900 xvfb-run -a node $t.js > $L/d_$t.log 2>&1; echo "$t exit=$? $(tail -1 $L/d_$t.log)" >> $L/dsummary; done
echo DONE >> $L/dsummary
