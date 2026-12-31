from __future__ import annotations

import asyncio

import httpx

from app.main import app


def test_content_length_exceeding_limit_returns_413(client):
    payload = b"{" + b"a" * 70000 + b"}"
    r = client.post(
        "/api/v1/auth/login",
        content=payload,
        headers={"content-type": "application/json", "content-length": str(len(payload))},
    )
    assert r.status_code == 413
    assert r.json()["detail"] == "Request body too large"


def test_normal_request_within_limit_not_broken(client):
    # Body must pass through middleware intact so FastAPI can parse/validate it.
    r = client.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "wrong"})
    assert r.status_code in (400, 401, 422)
    assert r.status_code != 413


def test_oversized_body_without_content_length_returns_413(client):
    # `client` fixture ensures app DB/session overrides are initialized.
    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:

            async def body_gen():
                # No content-length is set by httpx when using an async generator.
                for _ in range(80):
                    yield b"x" * 1024

            r = await ac.post("/api/v1/auth/login", content=body_gen(), headers={"content-type": "application/json"})
            return r

    r = asyncio.run(run())
    assert r.status_code == 413
    assert r.json()["detail"] == "Request body too large"


def test_chunked_streamed_oversized_request_rejected_before_full_buffer(client):
    async def run():
        transport = httpx.ASGITransport(app=app)

        async def body_gen():
            # Many chunks; middleware should reject once limit exceeded.
            for _ in range(200):
                yield b"z" * 1024

        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            r = await ac.post("/api/v1/auth/login", content=body_gen(), headers={"content-type": "application/json"})
        return r

    r = asyncio.run(run())
    assert r.status_code == 413
    assert r.json()["detail"] == "Request body too large"


def test_streamed_request_within_limit_passes_through(client):
    async def run():
        transport = httpx.ASGITransport(app=app)
        body = b'{"email":"nobody@example.com","password":"wrong"}'

        async def body_gen():
            yield body[:20]
            yield body[20:]

        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            r = await ac.post(
                "/api/v1/auth/login",
                content=body_gen(),
                headers={"content-type": "application/json"},
            )
        return r

    r = asyncio.run(run())
    assert r.status_code in (400, 401, 422)
    assert r.status_code != 413
