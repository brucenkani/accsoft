#!/bin/bash
curl -s -o /dev/null localhost:8765/ && exit 0
cd /tmp/claude-0/sm && setsid nohup python3 -m http.server 8765 > /tmp/claude-0/static.log 2>&1 < /dev/null &
sleep 1
