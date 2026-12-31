"""Run the full Phase 4 E2E integration suite (frontend -> backend -> Postgres -> Redis -> SMTP).

Requires Docker (for ephemeral Postgres and Redis), Python 3.11+, Node 20+.
Run from the repository root: python3 scripts/run_integration_e2e.py
"""
from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
VENV = Path(os.environ.get("E2E_VENV", "/tmp/opencode/venv"))
PYTHON = str(VENV / "bin" / "python")
RUN = uuid.uuid4().hex[:8]
ADMIN_EMAIL = f"admin-{RUN}@example.com"
ADMIN_PASSWORD = "RootKey9#Vortex42"
SECRET_KEY = "e2e-secret-key-at-least-32-characters-long"
TOTP_KEY = "1111111111111111111111111111111111111111111111111111111111111111"

PG_PORT = 5433
REDIS_PORT = 6380
SMTP_PORT = 8025
SMTP_HTTP_PORT = 8026
BACKEND_PORT = 8000
FRONTEND_PORT = 3000
DB_NAME = "athe_e2e"


def run(cmd, *, cwd=None, env=None, check=True, quiet=False):
    if quiet:
        return subprocess.run(cmd, cwd=cwd, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=check)
    return subprocess.run(cmd, cwd=cwd, env=env, check=check)


def port_open(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def wait_for(port: int, label: str, timeout: float = 90):
    end = time.time() + timeout
    while time.time() < end:
        if port_open(port):
            return
        time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for {label} on port {port}")


def ensure_containers():
    for name, image, port, extra in [
        ("athe-e2e-redis", "redis:7-alpine", REDIS_PORT, []),
        ("athe-e2e-postgres", "postgres:16", PG_PORT, ["-e", "POSTGRES_DB=athe_e2e", "-e", "POSTGRES_USER=athe", "-e", "POSTGRES_PASSWORD=athe_e2e_pass"]),
    ]:
        exists = subprocess.run(["docker", "inspect", name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
        if not exists:
            run(["docker", "run", "-d", "--name", name, "-p", f"{port}:{port_in_container(port)}", *extra, image], quiet=True)
        if not port_open(port):
            run(["docker", "start", name], quiet=True)
        wait_for(port, name)
    run(["docker", "exec", "athe-e2e-redis", "redis-cli", "FLUSHALL"], quiet=True)
    run(["docker", "exec", "athe-e2e-postgres", "psql", "-U", "athe", "-d", "postgres", "-c", f"DROP DATABASE IF EXISTS {DB_NAME};"], quiet=True)
    run(["docker", "exec", "athe-e2e-postgres", "psql", "-U", "athe", "-d", "postgres", "-c", f"CREATE DATABASE {DB_NAME};"], quiet=True)


def port_in_container(port: int) -> int:
    return 6379 if port == REDIS_PORT else 5432


def main() -> int:
    if not PYTHON or not Path(PYTHON).exists():
        print(f"Python venv not found at {PYTHON}; create it and install backend/requirements.txt or set E2E_VENV", file=sys.stderr)
        return 1
    if not shutil.which("docker"):
        print("Docker is required for Postgres and Redis", file=sys.stderr)
        return 1

    print("== Starting ephemeral Postgres and Redis ==")
    ensure_containers()
    db_url = f"postgresql+psycopg://athe:athe_e2e_pass@127.0.0.1:{PG_PORT}/{DB_NAME}"
    redis_url = f"redis://127.0.0.1:{REDIS_PORT}/0"

    common_env = {
        **os.environ,
        "APP_ENV": "development",
        "DEBUG": "false",
        "SECRET_KEY": SECRET_KEY,
        "TOTP_ENCRYPTION_KEY": TOTP_KEY,
        "DATABASE_URL": db_url,
        "REDIS_URL": redis_url,
        "EMAIL_MODE": "smtp",
        "SMTP_HOST": "127.0.0.1",
        "SMTP_PORT": str(SMTP_PORT),
        "SMTP_USE_TLS": "false",
        "SMTP_FROM_EMAIL": "no-reply@athe.local",
        "CORS_ORIGINS": f"http://localhost:{FRONTEND_PORT}",
        "FRONTEND_BASE_URL": f"http://localhost:{FRONTEND_PORT}",
        "TRUSTED_HOSTS": "localhost,127.0.0.1,testserver",
        "ACCESS_TOKEN_EXPIRE_MINUTES": "2",
        "LOGIN_RATE_LIMIT_PER_MINUTE": "100",
        "REGISTER_RATE_LIMIT_PER_MINUTE": "100",
        "MFA_RATE_LIMIT_PER_MINUTE": "100",
        "PASSWORD_RESET_RATE_LIMIT_PER_MINUTE": "100",
        "VERIFY_EMAIL_RATE_LIMIT_PER_MINUTE": "100",
    }

    print("== Running Alembic migrations on clean PostgreSQL ==")
    run([PYTHON, "-m", "alembic", "upgrade", "head"], cwd=BACKEND, env=common_env)
    run([PYTHON, "-m", "app.scripts.create_admin", "--email", ADMIN_EMAIL, "--password", ADMIN_PASSWORD], cwd=BACKEND, env=common_env)

    procs = []
    try:
        print("== Starting SMTP capture server ==")
        procs.append(subprocess.Popen([sys.executable, str(ROOT / "scripts" / "smtp_capture.py")],
                                      env={**os.environ, "SMTP_CAPTURE_PORT": str(SMTP_PORT), "SMTP_CAPTURE_HTTP_PORT": str(SMTP_HTTP_PORT)},
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_for(SMTP_PORT, "smtp_capture")

        print("== Starting backend on port 8000 ==")
        backend_log = open("/tmp/opencode/e2e_backend.log", "w")
        procs.append(subprocess.Popen([PYTHON, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(BACKEND_PORT)],
                                      cwd=BACKEND, env=common_env, stdout=backend_log, stderr=subprocess.STDOUT))
        wait_for(BACKEND_PORT, "backend")

        print("== Building and starting frontend on port 3000 ==")
        run(["npm", "run", "build"], cwd=FRONTEND, env={**os.environ, "NEXT_PUBLIC_API_BASE_URL": f"http://localhost:{BACKEND_PORT}/api/v1"})
        procs.append(subprocess.Popen(["npm", "run", "start", "--", "-p", str(FRONTEND_PORT)],
                                      cwd=FRONTEND,
                                      env={**os.environ, "NEXT_PUBLIC_API_BASE_URL": f"http://localhost:{BACKEND_PORT}/api/v1"},
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        wait_for(FRONTEND_PORT, "frontend")

        print("== Running Playwright E2E integration tests ==")
        e2e_env = {
            **os.environ,
            "E2E_RUN": RUN,
            "E2E_ADMIN_EMAIL": ADMIN_EMAIL,
            "E2E_ADMIN_PASSWORD": ADMIN_PASSWORD,
            "E2E_API_BASE_URL": f"http://localhost:{BACKEND_PORT}/api/v1",
            "E2E_FRONTEND_URL": f"http://localhost:{FRONTEND_PORT}",
            "E2E_SMTP_HTTP": f"http://127.0.0.1:{SMTP_HTTP_PORT}",
        }
        rc = subprocess.call(["npx", "playwright", "test", "--config=playwright.config.ts"], cwd=FRONTEND, env=e2e_env)
        return rc
    finally:
        for p in reversed(procs):
            p.terminate()
            try:
                p.wait(timeout=8)
            except subprocess.TimeoutExpired:
                p.kill()


if __name__ == "__main__":
    raise SystemExit(main())
