#!/bin/bash
# Test build without the licence key: rebuilds the pages (build.py), the website files an update package has
# (site_extra.py --update-package) and the desktop app archive the desktop tests run, then puts back the
# release-only files in site/ (setup key, deployment guide, latest.json, installer placeholder) from git.
# A real release still needs the full build in "README - START HERE.txt", which requires the licence key.
set -euo pipefail
R=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
cd "$R/books" && python3 build.py && python3 site_extra.py --update-package
cd "$R" && git checkout HEAD -- site/latest.json "site/DEPLOY – DirectAdmin.txt" site/public_html/api/setup-key.php site/public_html/download/PUT-THE-INSTALLER-HERE.txt
cd "$R/desk" && python3 tools/asar.py app elin/resources/app.asar
