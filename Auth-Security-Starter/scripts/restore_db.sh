#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="prod"
BACKUP=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dev) MODE="dev"; shift ;;
    --prod) MODE="prod"; shift ;;
    -*) echo "Unknown option: $1" >&2; exit 2 ;;
    *) BACKUP="$1"; shift ;;
  esac
done

if [[ -z "$BACKUP" || ! -f "$BACKUP" ]]; then
  echo "Usage: $0 [--dev|--prod] BACKUP_FILE" >&2
  exit 2
fi
if [[ "${ATHE_CONFIRM_RESTORE:-}" != "yes" ]]; then
  echo "This replaces all data in the configured PostgreSQL database. Set ATHE_CONFIRM_RESTORE=yes to proceed." >&2
  exit 1
fi
if [[ ! -f "$ROOT/.env" ]]; then
  echo "Missing $ROOT/.env" >&2
  exit 1
fi
set -a
source "$ROOT/.env"
set +a

COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.yml")
if [[ "$MODE" == "dev" ]]; then
  COMPOSE+=(-f "$ROOT/docker/docker-compose.dev.yml")
else
  COMPOSE+=(-f "$ROOT/docker/docker-compose.prod.yml")
fi

"${COMPOSE[@]}" exec -T postgres pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$BACKUP"
"${COMPOSE[@]}" exec -T backend alembic upgrade head
echo "Restore completed from $BACKUP"
