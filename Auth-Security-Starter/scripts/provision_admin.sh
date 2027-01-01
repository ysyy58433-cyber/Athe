#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="prod"
SUPERADMIN=false
FULL_NAME="Administrator"
TENANT_SLUG="default"
EMAIL=""
POSITIONAL=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dev) MODE="dev"; shift ;;
    --prod) MODE="prod"; shift ;;
    --superadmin) SUPERADMIN=true; shift ;;
    --full-name) FULL_NAME="$2"; shift 2 ;;
    --tenant-slug) TENANT_SLUG="$2"; shift 2 ;;
    -*) echo "Unknown option: $1" >&2; exit 2 ;;
    *) POSITIONAL+=("$1"); shift ;;
  esac
done

if [[ ${#POSITIONAL[@]} -ne 1 ]]; then
  echo "Usage: $0 [--dev|--prod] [--superadmin] [--full-name NAME] [--tenant-slug SLUG] EMAIL" >&2
  exit 2
fi
EMAIL="${POSITIONAL[0]}"

if [[ -n "${ATHE_ADMIN_PASSWORD:-}" ]]; then
  PASSWORD="$ATHE_ADMIN_PASSWORD"
else
  read -r -s -p "Admin password: " PASSWORD
  echo >&2
fi

if [[ ! -f "$ROOT/.env" ]]; then
  echo "Missing $ROOT/.env" >&2
  exit 1
fi

COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.yml")
if [[ "$MODE" == "dev" ]]; then
  COMPOSE+=(-f "$ROOT/docker/docker-compose.dev.yml")
else
  COMPOSE+=(-f "$ROOT/docker/docker-compose.prod.yml")
fi

ARGS=(--email "$EMAIL" --password-stdin --full-name "$FULL_NAME" --tenant-slug "$TENANT_SLUG")
if [[ "$SUPERADMIN" == "true" ]]; then
  ARGS+=(--superadmin)
fi

printf '%s\n' "$PASSWORD" | "${COMPOSE[@]}" exec -T backend python -m app.scripts.create_admin "${ARGS[@]}"
