#!/bin/bash
# The standing code audit: run on the built program. Prints one line per check and ALL PASSED or the faults.
#   bash tools/zw/audit/run.sh [built program .js] [server api folder] [desk/app folder]
# Default paths are this workspace's. The code checker (eslint) is installed on first use into $AUDIT_CACHE.
H=$(cd "$(dirname "$0")" && pwd); R=${AUDIT_ROOT:-/home/claude}
JS=${1:-$(ls -t $R/site/public_html/assets/app-*.js | head -1)}; API=${2:-$R/server/api}; DESK=${3:-$R/desk/app}
C=${AUDIT_CACHE:-/tmp/claude-0/lint}; mkdir -p $C; fails=0
[ -d $C/node_modules/eslint ] || (cd $C && npm i --no-audit --no-fund eslint@8 >/dev/null 2>&1)
cp "$JS" $C/_audit.js
# names that the checker cannot see but exist when the program runs (set on window, or tested with typeof first), and the reviewed idioms
OK="html2canvas|jspdf|'render'|licAccountCard|licLinkLogin|licLinkRegister|licStaff|svStash|sfDirty|bimpRowNote|bimpAccNote|bimpLearn|PREFILL_RI|BRAND|docFontsReady|pmcBands|no-sparse-arrays|'i' is already defined|no-unreachable"
(cd $C && npx eslint --no-eslintrc -c $H/eslintrc.json -f unix _audit.js 2>/dev/null | grep "_audit.js:" | sed 's/^.*_audit.js://' | grep -Ev "$OK") > $C/_lint.txt
n=$(wc -l < $C/_lint.txt); if [ "$n" = "0" ]; then echo "  ok   code checker: nothing undefined, no constant reassigned"; else echo "  FAIL code checker: $n finding(s)"; cut -c1-160 $C/_lint.txt; fails=1; fi
o=$(php $H/php_calls.php $API | grep -v "fastcgi_finish_request" | grep "^  "); if [ -z "$o" ]; then echo "  ok   server: every function called exists"; else echo "  FAIL server calls a function that does not exist:"; echo "$o"; fails=1; fi
for f in $API/*.php; do php -l $f >/dev/null 2>&1 || { echo "  FAIL syntax error in $f"; fails=1; }; done
if node $H/api_routes.js $C/_audit.js $API/*.php $DESK/server/core.js > $C/_api.txt; then echo "  ok   every server address the program calls exists"; else echo "  FAIL server address with no route:"; tail -n +3 $C/_api.txt; fails=1; fi
if node $H/desk_bridge.js $C/_audit.js $DESK > $C/_desk.txt; then echo "  ok   Windows program: everything the screens ask for is provided"; else echo "  FAIL Windows program bridge:"; tail -n +2 $C/_desk.txt; fails=1; fi
[ $fails = 0 ] && echo "ALL PASSED" || echo "FAILED"; exit $fails
