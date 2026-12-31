/**
 * Minimal Athe Auth & Security integration example (TypeScript/Node 18+).
 * Run: npx tsx example.ts  (or compile with tsc)
 *
 * Notes:
 * - Uses fetch + manual cookie handling for clarity.
 * - In browsers, prefer `credentials: "include"` and read `ass_csrf` cookie for refresh/logout.
 */
const BASE = process.env.AUTH_BASE_URL ?? "http://localhost:8000/api/v1";

type Json = Record<string, any>;

async function req(path: string, init: RequestInit = {}, cookieJar?: { value: string }) {
  const headers = new Headers(init.headers);
  if (cookieJar?.value) headers.set("cookie", cookieJar.value);
  if (!headers.has("content-type") && init.body) headers.set("content-type", "application/json");
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  const setCookie = (res.headers as any).getSetCookie?.() ?? [];
  if (cookieJar && setCookie.length) {
    // naive jar for example only
    const pairs = setCookie.map((c: string) => c.split(";")[0]);
    cookieJar.value = pairs.join("; ");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`);
  return { data, res, cookies: cookieJar?.value ?? "" };
}

function csrfFromJar(jar: string): string {
  const m = jar.match(/(?:^|;\s*)ass_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function main() {
  const jar = { value: "" };

  // Register
  const reg = await req("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: "demo-ts@example.com", password: "StrongPass123!", full_name: "Demo TS" }),
  }, jar);
  console.log("register", reg.data.user.email);

  // Login (after verification in real flow)
  const login = await req("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "demo-ts@example.com", password: "StrongPass123!" }),
  }, jar);
  let access = login.data.access_token as string;
  if (login.data.mfa_required) {
    const mfa = await req("/auth/2fa/verify", {
      method: "POST",
      body: JSON.stringify({ challenge_token: login.data.mfa_challenge_token, code: process.env.MFA_CODE }),
    }, jar);
    access = mfa.data.access_token;
  }

  // Me
  const me = await req("/auth/me", { headers: { Authorization: `Bearer ${access}` } }, jar);
  console.log("me", me.data.email, me.data.permissions);

  // Refresh (CSRF header + cookies)
  const refreshed = await req("/auth/refresh", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfFromJar(jar.value) },
  }, jar);
  access = refreshed.data.access_token;
  console.log("refreshed", Boolean(access));

  // Logout
  const out = await req("/auth/logout", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfFromJar(jar.value) },
  }, jar);
  console.log("logout", out.data.message);
}

main().catch((e) => { console.error(e); process.exit(1); });
