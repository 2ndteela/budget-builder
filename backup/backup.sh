#!/bin/sh
# Weekly SQLite snapshots. Checks every 12 hours and takes a backup whenever the newest one is
# at least 7 days old, so a backup missed while the server was off happens on next start.
# Keeps the 12 most recent backups plus the first backup of each of the last 12 months.
set -u

DB=/data/budget.db
DIR=/backups

backup() {
  name="budget-$(date +%F).db"
  tmp="/tmp/$name"
  rm -f "$tmp"
  # .backup gives a consistent copy, including anything still in the write-ahead log.
  if sqlite3 "$DB" ".backup '$tmp'" && [ "$(sqlite3 "$tmp" 'PRAGMA integrity_check')" = "ok" ]; then
    gzip -c "$tmp" > "$DIR/$name.gz.partial" && mv "$DIR/$name.gz.partial" "$DIR/$name.gz"
    echo "$(date -Iseconds) backed up to $name.gz ($(du -k "$DIR/$name.gz" | cut -f1) KB)"
  else
    echo "$(date -Iseconds) backup FAILED"
  fi
  rm -f "$tmp"
}

prune() {
  ls "$DIR"/budget-*.db.gz 2>/dev/null | sort > /tmp/all
  { tail -n 12 /tmp/all; awk -F- '!seen[$2 "-" $3]++' /tmp/all | tail -n 12; } > /tmp/keep
  grep -vxFf /tmp/keep /tmp/all | while read -r old; do rm -f "$old" && echo "pruned $(basename "$old")"; done
}

while true; do
  if [ -f "$DB" ] && ! find "$DIR" -name 'budget-*.db.gz' -mtime -7 | grep -q .; then
    backup
    prune
  fi
  sleep 43200
done
