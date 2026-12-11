#!/bin/bash
pkill -f "php -S localhos[t]:8770" ; sleep 0.5
rm -f /tmp/claude-0/afs-test.sqlite* /tmp/claude-0/afs-mail.log
AFS_CONFIG=/home/claude/server/test/config.php php /home/claude/server/api/index.php install >/dev/null
cd /home/claude/site/public_html && (AFS_CONFIG=/home/claude/server/test/config.php setsid nohup php -S localhost:8770 /home/claude/server/test/router.php > /tmp/claude-0/php8770.log 2>&1 < /dev/null &)
sleep 1; curl -s localhost:8770/api/health; echo
