#!/bin/bash
# usage: done.sh <test> : restore desktop settings as after f1, fresh server, run one desktop test
cd /home/claude/desk; eval "$(node /tmp/claude-0/sm/testkeys.js)"; rm -rf /root/.config/BizManager; tar xzf /tmp/claude-0/${CFG:-cfg_after_f1}.tgz -C /root
bash /tmp/claude-0/sm/restart.sh >/dev/null; node tools/sign.js testlic >/dev/null; AFS_TEST_NOAUTH=1 timeout 900 xvfb-run -a node $1.js > /tmp/claude-0/fix/$1.log 2>&1; echo "$1 exit=$? ok=$(grep -c '^  ok' /tmp/claude-0/fix/$1.log)"; grep -v "^  ok" /tmp/claude-0/fix/$1.log | grep -v '^\s*$' | head -${2:-9} | cut -c1-400
