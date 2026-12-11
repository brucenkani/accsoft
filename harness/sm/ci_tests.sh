#!/bin/bash
# Runs every web and desktop test suite from a fresh checkout (GitHub Actions: website-release.yml, job "tests").
# Needs Python 3.11 with reportlab, Node 22 with playwright and pdfjs-dist installed globally, Chromium for
# Playwright, PHP 8 (cli, sqlite3, curl, zip, mbstring) and xvfb. Uses the throwaway test keys (testkeys.js), never
# the real ones. Exits non-zero if any suite fails.
set -euo pipefail
R=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
# the scripts expect the original workspace paths
if [ "$(readlink -f /home/claude/books 2>/dev/null)" != "$R/books" ]; then
  [ -d /home/claude ] || sudo install -d -o "$(id -u)" -g "$(id -g)" /home/claude
  for d in books server desk site; do ln -sfn "$R/$d" "/home/claude/$d"; done
fi
mkdir -p /tmp/claude-0/jspdf/dist && ln -sfn "$R/harness" /tmp/claude-0/sm
cp "$R/harness/jspdf/jspdf.umd.min.js" /tmp/claude-0/jspdf/dist/
cp "$R/harness/assets/html2canvas.min.js" /tmp/claude-0/h2c.js
cp "$R/books/pwa/icon-512.png" /tmp/claude-0/logo512.png
# Electron for the desktop tests (checksum from desk/dl/SHASUMS256.txt)
if [ ! -x "$R/desk/elin/electron" ]; then
  Z=/tmp/claude-0/electron-linux.zip
  curl -sSfL -o "$Z" https://github.com/electron/electron/releases/download/v44.5.1/electron-v44.5.1-linux-x64.zip
  echo "$(grep 'electron-v44.5.1-linux-x64.zip' "$R/desk/dl/SHASUMS256.txt" | cut -d' ' -f1)  $Z" | sha256sum -c -
  mkdir -p "$R/desk/elin" && unzip -q -o "$Z" -d "$R/desk/elin"
fi
# bank statement fixtures, then the pages and the desktop app archive the tests run
python3 "$R/books/test/mkstatements.py" >/dev/null
bash "$R/harness/devbuild.sh" >/dev/null
bash "$R/harness/runall.sh"; bash "$R/harness/rundesk.sh"
cat /tmp/claude-0/runlogs/summary /tmp/claude-0/runlogs/dsummary
BAD=$(cat /tmp/claude-0/runlogs/summary /tmp/claude-0/runlogs/dsummary | grep -v '^DONE$' | grep -v ' exit=0 ' || true)
[ "$(grep -c '^DONE$' /tmp/claude-0/runlogs/summary /tmp/claude-0/runlogs/dsummary | grep -c ':1$')" = 2 ] || { echo "::error::a test run did not finish"; exit 1; }
if [ -n "$BAD" ]; then echo "::error::test suites failed:"; echo "$BAD"; for n in $(echo "$BAD" | cut -d' ' -f1); do echo "---- $n"; tail -30 /tmp/claude-0/runlogs/$n.log /tmp/claude-0/runlogs/d_$n.log 2>/dev/null || true; done; exit 1; fi
echo "all test suites passed"
