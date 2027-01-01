#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="prod"
OUTPUT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dev) MODE="dev"; shift ;;
    --prod) MODE="prod"; shift ;;
    -*) echo "Unknown option: $1" >&2; exit 2 ;;
    *) OUTPUT="$1"; shift ;;
  esac
done

if [[ ! -f "$ROOT/.env" ]]; then
  echo "Missing $ROOT/.env" >&2
  exit 1
fi
set -a
source "$ROOT/.env"
set +a

if [[ -z "$OUTPUT" ]]; then
  OUTPUT="$ROOT/backups/athe-$(date -u +%Y%m%dT%H%M%SZ).dump"
fi
mkdir -p "$(dirname "$OUTPUT")"

COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.yml")
if [[ "$MODE" == "dev" ]]; then
  COMPOSE+=(-f "$ROOT/docker/docker-compose.dev.yml")
else
  COMPOSE+=(-f "$ROOT/docker/docker-compose.prod.yml")
fi

"${COMPOSE[@]}" exec -T postgres pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB" > "$OUTPUT"
chmod 600 "$OUTPUT"
sha256sum "$OUTPUT"
echo "Backup written to $OUTPUT"
