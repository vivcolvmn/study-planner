#!/usr/bin/env bash
# Rebuilds a database from schema.sql and the migrations in order.
# DESTRUCTIVE: the database is dropped first, so it asks you to confirm.
# Usage: bash db/rebuild.sh [database_name] [--yes]
set -euo pipefail

DB="study_planner"
ASSUME_YES=false
for arg in "$@"; do
  case "$arg" in
    --yes|-y) ASSUME_YES=true ;;
    *) DB="$arg" ;;
  esac
done

cd "$(dirname "$0")"

if [ "$ASSUME_YES" != true ]; then
  echo "This will DROP the database \"$DB\" and recreate it empty."
  read -r -p "Type the database name to continue: " answer
  [ "$answer" = "$DB" ] || { echo "Cancelled."; exit 1; }
fi

dropdb --if-exists "$DB"
createdb "$DB"
psql -v ON_ERROR_STOP=1 -q "$DB" -f schema.sql
for file in migrations/*.sql; do
  echo "Applying $file"
  psql -v ON_ERROR_STOP=1 -q "$DB" -f "$file"
done
echo "Database \"$DB\" is ready."