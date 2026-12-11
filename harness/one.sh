#!/bin/bash
# usage: one.sh name cmd...   (fresh server, runs one suite, prints non-ok lines)
cd /tmp/claude-0/sm; eval "$(node testkeys.js)"; bash restart.sh >/dev/null; bash static.sh >/dev/null
n=$1; shift; mkdir -p /tmp/claude-0/fix; timeout 900 "$@" > /tmp/claude-0/fix/$n.log 2>&1; echo "$n exit=$? ok=$(grep -c '^  ok' /tmp/claude-0/fix/$n.log) fail=$(grep -c 'FAIL' /tmp/claude-0/fix/$n.log) :: $(tail -1 /tmp/claude-0/fix/$n.log | cut -c1-100)"
