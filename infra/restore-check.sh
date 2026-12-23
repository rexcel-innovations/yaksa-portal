#!/bin/sh
# T14: back up the Compose database, restore it into a separate database and compare them.
# Run from the repository root against a disposable stack:
#   COMPOSE_PROJECT_NAME=yaksa-m6 sh infra/restore-check.sh [backup-file]
# Exits non-zero when any table differs or the source changed during the backup.
set -eu
export MSYS_NO_PATHCONV=1   # Git Bash on Windows: keep container paths as written
out=${1:-$(mktemp -t yaksa-backup-XXXXXX.dump)}
sql() { docker compose exec -T db psql -U yaksa -v ON_ERROR_STOP=1 -At -d "$@"; }

# Row count and a content fingerprint for every table.
tables=$(sql yaksa -c "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1")
summary() {
  for t in $tables; do
    sql "$1" -c "SELECT '$t', count(*), md5(coalesce(string_agg(x::text,'|' ORDER BY x::text),'')) FROM \"$t\" x"
  done
}

before=$(summary yaksa)
docker compose exec -T db pg_dump -U yaksa -Fc -f /tmp/yaksa.dump yaksa
after=$(summary yaksa)
[ "$before" = "$after" ] || { echo "FAIL the database changed during the backup. Stop writes and retry." >&2; exit 1; }
host=$out; command -v cygpath >/dev/null 2>&1 && host=$(cygpath -w "$out")   # Windows path for docker.exe
docker compose cp db:/tmp/yaksa.dump "$host" >/dev/null 2>&1

sql postgres -c "DROP DATABASE IF EXISTS yaksa_restore" -c "CREATE DATABASE yaksa_restore"
docker compose exec -T db pg_restore -U yaksa --no-owner --exit-on-error -d yaksa_restore /tmp/yaksa.dump
restored=$(summary yaksa_restore)
if [ "$before" != "$restored" ]; then
  echo "FAIL restored tables differ:" >&2
  printf '%s\n' "$before" > "$out.source"; printf '%s\n' "$restored" > "$out.restored"
  diff "$out.source" "$out.restored" >&2 || true
  exit 1
fi

# Samples for the evidence register, read from the restored copy.
sample() { sql yaksa_restore -c "SELECT (SELECT count(*) FROM \"$1\")||' · '||coalesce((SELECT string_agg(v,', ') FROM (SELECT $2 v FROM \"$1\" ORDER BY $3 LIMIT 3) s),'none')"; }
echo "Receipts: $(sample Entries "'YA-'||upper(left(replace(\"Id\"::text,'-',''),16))" '"Created"')"
echo "Member numbers: $(sample Members "'YAKSA-'||extract(year FROM \"Issued\"+interval '1 hour')||'-'||lpad(\"Id\"::text,5,'0')" '"Id"')"
echo "OK $(printf '%s\n' "$before" | wc -l | tr -d ' ') tables match in yaksa_restore. Backup: $out"
