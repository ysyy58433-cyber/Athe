#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="prod"
REMOVE_VOLUMES=false
for arg in "$@"; do
  case "$arg" in
    --dev) MODE="dev" ;;
    --prod) MODE="prod" ;;
    --volumes) REMOVE_VOLUMES=true ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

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

if [[ "$REMOVE_VOLUMES" == "true" ]]; then
  "${COMPOSE[@]}" down -v
else
  "${COMPOSE[@]}" down
fi
