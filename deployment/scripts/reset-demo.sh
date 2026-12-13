#!/usr/bin/env bash
set -euo pipefail
umask 077
exec 9>/run/solti-demo-reset/reset.lock
flock -n 9 || exit 0
BASE=/var/lib/solti-demo/baseline.sql.gz
# A root-owned, tested baseline generated from DEMO data only.
test -f "$BASE" && test -f "$BASE.json"
test "$(stat -c %U "$BASE")" = root
/usr/bin/node /opt/solti/current/private/deployment/scripts/database-backup.mjs --mode=verify --database=solti_demo_public --credentials=/etc/solti/demo-reset.cnf --file="$BASE" --ack=solti_demo_public
systemctl stop solti-demo.service
# Failure intentionally leaves demo stopped for investigation; main service is untouched.
/usr/bin/node /opt/solti/current/private/deployment/scripts/database-backup.mjs --mode=restore --database=solti_demo_public --credentials=/etc/solti/demo-reset.cnf --file="$BASE" --ack=solti_demo_public
systemctl start solti-demo.service
