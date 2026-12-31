# Integration Examples

These are minimal, real request examples for integrating an external app with Athe Auth & Security. They do not require the Athe frontend; the Athe frontend is a reference/admin UI.

## JavaScript/TypeScript (browser, cookie refresh)
```ts
const BASE = "http://localhost:8000/api/v1";

async function login(email: string, password: string) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    credentials: "include", // receives ass_refresh + ass_csrf cookies
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail);
  return data; // { access_token, user, mfa_required, ... }
}

function getCsrf() {
  const m = document.cookie.match(/(?:^|;\s*)ass_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function refresh() {
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": getCsrf() },
  });
  if (!res.ok) throw new Error("refresh failed");
  return (await res.json()).access_token as string;
}

async function me(accessToken: string) {
  const res = await fetch(`${BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: "include",
  });
  return res.json();
}
```

## Python (requests.Session)
```python
import requests
BASE = "http://localhost:8000/api/v1"
s = requests.Session()
login = s.post(f"{BASE}/auth/login", json={"email":"user@example.com","password":"StrongPass123!"}).json()
access = login["access_token"]
me = s.get(f"{BASE}/auth/me", headers={"Authorization": f"Bearer {access}"}).json()
# refresh uses cookies held by the session
csrf = s.cookies.get("ass_csrf")
new_access = s.post(f"{BASE}/auth/refresh", headers={"X-CSRF-Token": csrf}).json()["access_token"]
```

## cURL (end-to-end)
```bash
BASE=http://localhost:8000/api/v1
JAR=cookies.txt

# register
curl -s -c $JAR -X POST $BASE/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"StrongPass123!","full_name":"User"}'

# (verify email using token from email/log) 
# curl -X POST $BASE/auth/verify-email -H 'Content-Type: application/json' -d '{"token":"<TOKEN>"}'

# login (captures refresh+csrf cookies)
LOGIN=$(curl -s -c $JAR -b $JAR -X POST $BASE/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"StrongPass123!"}')
ACCESS=$(echo "$LOGIN" | python -c 'import sys,json; print(json.load(sys.stdin)["access_token"])')

# me
curl -s $BASE/auth/me -H "Authorization: Bearer $ACCESS"

# refresh (needs CSRF header from cookie)
CSRF=$(grep ass_csrf $JAR | awk '{print $7}')
curl -s -c $JAR -b $JAR -X POST $BASE/auth/refresh -H "X-CSRF-Token: $CSRF"

# logout
curl -s -c $JAR -b $JAR -X POST $BASE/auth/logout -H "X-CSRF-Token: $CSRF"
```

## Protecting your own backend (JWT verification)
Athe access tokens are HS256 JWTs signed with `SECRET_KEY`. Your service can verify them with the shared secret and enforce claims:
- `type == "access"`
- `exp` not expired
- `tenant_id` matches expected tenant (multi-tenant)
- `roles`/`permissions` contain required RBAC

For revocation-sensitive enforcement, also call `GET /api/v1/auth/me` (or introspect via your own gateway) since access tokens are invalidated by token_version/session checks server-side.

## Runnable files
- `examples/python/example.py`
- `examples/typescript/example.ts`
