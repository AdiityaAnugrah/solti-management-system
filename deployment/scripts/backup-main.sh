#!/usr/bin/env bash
set -euo pipefail
umask 077
# Credentials are root-owned 0600; no passwords appear in process arguments.
exec /usr/bin/node /opt/solti/current/private/deployment/scripts/database-backup.mjs --mode=backup --database=solti_management --credentials=/etc/solti/main-backup.cnf --out=/var/backups/solti/main --keep=14
