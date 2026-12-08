#!/usr/bin/env bash
# Nightly backup of every tenant: pg_dump (custom format) + tar of photos/print spool.
# Keeps 14 days locally in /srv/backups; optionally syncs to remote storage with rclone
# (e.g. Infomaniak Swiss Backup / kDrive / S3) when RCLONE_REMOTE is set, normally in
# /etc/default/repair-backup (see README, "Off-site backups").
# Cron: 30 3 * * * /srv/repair-platform/infra/vps/scripts/backup.sh >> /var/log/repair-backup.log 2>&1
#
# A problem with one tenant does not stop the others; the script then exits with status 1 and
# says which tenant failed. Files are written under a .part name first, so a failed run never
# leaves a half-written file that looks like a good backup.
set -uo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
. "$HERE/scripts/lib.sh"
# Optional server-wide settings (RCLONE_REMOTE, KEEP_DAYS, BACKUP_DIR), so cron needs no environment.
# shellcheck disable=SC1091
[ -f /etc/default/repair-backup ] && . /etc/default/repair-backup
DEST="${BACKUP_DIR:-/srv/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M)"
mkdir -p "$DEST" || exit 1

backup_tenant() {
  local n="$1" f="$2" pg_user pg_db
  pg_user="$(env_get "$f" POSTGRES_USER postgres)"
  pg_db="$(env_get "$f" POSTGRES_DB repair_platform)"
  dc() { COMPOSE_PROJECT_NAME="$n" docker compose -f "$HERE/tenant/docker-compose.yml" --env-file "$f" "$@"; }

  echo "[$STAMP] $n: database"
  dc exec -T postgres pg_dump -U "$pg_user" -Fc "$pg_db" > "$DEST/$n-db-$STAMP.dump.part" || return 1
  [ -s "$DEST/$n-db-$STAMP.dump.part" ] || return 1
  mv "$DEST/$n-db-$STAMP.dump.part" "$DEST/$n-db-$STAMP.dump" || return 1

  echo "[$STAMP] $n: storage"
  dc run --rm --no-deps --entrypoint tar api -czf - -C /app storage > "$DEST/$n-storage-$STAMP.tgz.part" || return 1
  mv "$DEST/$n-storage-$STAMP.tgz.part" "$DEST/$n-storage-$STAMP.tgz" || return 1
}

failed=""
for f in "$HERE"/tenants/*.env; do
  n="$(basename "$f" .env)"
  [ "$n" = "example" ] && continue
  if ! backup_tenant "$n" "$f"; then
    echo "[$STAMP] $n: BACKUP FAILED" >&2
    rm -f "$DEST/$n-db-$STAMP.dump.part" "$DEST/$n-storage-$STAMP.tgz.part"
    failed="$failed $n"
  fi
done

find "$DEST" -type f -mtime +"$KEEP_DAYS" -delete

if [ -n "${RCLONE_REMOTE:-}" ] && command -v rclone >/dev/null 2>&1; then
  rclone sync "$DEST" "$RCLONE_REMOTE" --fast-list || failed="$failed rclone"
fi

if [ -n "$failed" ]; then
  echo "[$STAMP] backup finished WITH ERRORS:$failed" >&2
  exit 1
fi
echo "[$STAMP] backup finished"
