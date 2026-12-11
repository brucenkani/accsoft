#!/bin/bash
# g.sh <label> [compare-with]: syntax check, build, refresh preview, Zambian snapshot and comparison (short output)
cd /home/claude && node -e "new Function(require('fs').readFileSync('books/app.js','utf8'))" || exit 1
cd books && python3 build.py | tail -1 && cd ../desk && python3 tools/asar.py app elin/resources/app.asar >/dev/null && node /tmp/claude-0/sm/mkprev.js
curl -s -o /dev/null http://localhost:8765/prev.html || (cd /tmp/claude-0/sm && bash static.sh >/dev/null 2>&1; sleep 1)
cd /tmp/claude-0/sm && node zm_golden.js $1 | tail -4 | cut -c1-300 && node zm_golden.js diff ${2:-step2} $1 | tail -${3:-14} | cut -c1-230
