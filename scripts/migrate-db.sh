#!/usr/bin/env bash
# Copies the local SQLite database to the server's data directory.
#   scripts/migrate-db.sh user@host
# Run it before the first deploy. If the server already has a database, set FORCE=1 to
# stop the container, keep the old file as budget.db.replaced-<timestamp>, and swap in yours.
set -euo pipefail

HOST="${1:?usage: scripts/migrate-db.sh user@host}"
DATA_DIR="${BUDGET_DATA_DIR:-/srv/budget-balancer/data}"
SRC="$(cd "$(dirname "$0")/.." && pwd)/server/db/budget.db"
FORCE="${FORCE:-0}"

[ -f "$SRC" ] || { echo "No database at $SRC"; exit 1; }

# .backup takes a consistent snapshot that includes anything still in the -wal file,
# so this is safe even while the local server is running.
SNAPSHOT="$(mktemp -d)/budget.db"
sqlite3 "$SRC" ".backup '$SNAPSHOT'"
echo "Snapshot: $(sqlite3 "$SNAPSHOT" 'select count(*) from Transactions') transactions"

scp "$SNAPSHOT" "$HOST:/tmp/budget.db.upload"

# File operations run in a throwaway container rather than through sudo: the data directory
# belongs to the app's UID 1654, and the deploy user is already in the docker group.
ssh "$HOST" "DATA_DIR='$DATA_DIR' FORCE='$FORCE' bash -s" <<'REMOTE'
set -euo pipefail
in_data() {
  docker run --rm -v "$DATA_DIR":/data -v /tmp/budget.db.upload:/upload.db:ro busybox sh -c "$1"
}
if in_data 'test -e /data/budget.db'; then
  if [ "$FORCE" != "1" ]; then
    echo "$DATA_DIR/budget.db already exists. Re-run with FORCE=1 to replace it."
    rm -f /tmp/budget.db.upload
    exit 1
  fi
  docker stop budget-balancer >/dev/null 2>&1 || true
  in_data "mv /data/budget.db /data/budget.db.replaced-$(date +%Y%m%d-%H%M%S) && rm -f /data/budget.db-wal /data/budget.db-shm"
fi
in_data 'cp /upload.db /data/budget.db && chown -R 1654:1654 /data'
rm -f /tmp/budget.db.upload
docker start budget-balancer >/dev/null 2>&1 && echo "Container restarted." || true
echo "Database installed at $DATA_DIR/budget.db"
REMOTE
