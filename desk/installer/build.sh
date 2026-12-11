#!/bin/bash
set -euo pipefail
D=/home/claude/desk; I=$D/installer; export GOFLAGS=-mod=mod GOPROXY=off GOSUMDB=off
cd $I
go build -o /tmp/mksyso ./tools/mksyso
/tmp/mksyso $D/tools/BizManager.ico setup/rsrc_windows_amd64.syso "BizManager Setup" "BizManager Setup.exe" 1.30.6.0
/tmp/mksyso $D/tools/BizManager.ico uninstall/rsrc_windows_amd64.syso "Uninstall BizManager" "Uninstall BizManager.exe" 1.30.6.0
GOOS=windows GOARCH=amd64 go vet ./win ./setup ./uninstall 2>&1 | grep -v "^#" | grep -v "possible misuse of unsafe.Pointer" || true
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H=windowsgui -s -w" -o /tmp/uninstall.exe ./uninstall
# payload
P=/tmp/payload; rm -rf $P && mkdir -p $P && cd $P
unzip -q $D/dl/ew.zip
rm -f electron.exe resources/default_app.asar
find locales -type f ! -name 'en-US.pak' ! -name 'en-GB.pak' -delete
$D/tools/brand/brand <(cat /dev/null) /dev/null /dev/null x x x x x >/dev/null 2>&1 || true
cd $D && python3 tools/asar.py app $P/resources/app.asar
unzip -q -o dl/ew.zip electron.exe -d /tmp/wx2 && $D/tools/brand/brand /tmp/wx2/electron.exe tools/BizManager.ico $P/BizManager.exe "BizManager" "BizManager" "BizManager" "1.30.6.0" "BizManager.exe"
cp /tmp/uninstall.exe "$P/Uninstall BizManager.exe"
cd $P && rm -f $I/setup/payload.zip && zip -q -r -9 $I/setup/payload.zip . && cd $I
ls -la setup/payload.zip
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H=windowsgui -s -w" -o "$D/build/BizManager Setup 1.30.6.exe" ./setup
ls -la "$D/build/BizManager Setup 1.30.6.exe"
