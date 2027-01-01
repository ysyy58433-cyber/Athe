#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="prod"
for arg in "$@"; do
  case "$arg" in
    --dev) MODE="dev" ;;
    --prod) MODE="prod" ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

if [[ ! -f "$ROOT/.env" ]]; then
  echo "Missing $ROOT/.env. Copy .env.production.example (prod) or .env.example (dev) and fill required values." >&2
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

"${COMPOSE[@]}" up --build -d
echo "Services started ($MODE). Check readiness:"
echo "  curl -fsS http://localhost:${BACKEND_PORT:-8000}/health/ready"
echo "  curl -fsS http://localhost:${FRONTEND_PORT:-3000}"
