import { createHmac } from 'crypto';
import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_BASE_URL || 'http://localhost:8000/api/v1';
const SMTP_HTTP = process.env.E2E_SMTP_HTTP || 'http://127.0.0.1:8026';
const FRONTEND = process.env.E2E_FRONTEND_URL || 'http://localhost:3000';
const RUN = process.env.E2E_RUN || Date.now().toString(36);
const USER_EMAIL = `e2e-${RUN}@example.com`;
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || `admin-${RUN}@example.com`;
const PASS1 = 'InitialPass123!';
const PASS2 = 'ChangedPass456!';
const PASS3 = process.env.E2E_ADMIN_PASSWORD || 'RootKey9#Vortex42';

type SmtpMessage = { to: string; from: string; subject: string; body: string };

async function smtpMessages(): Promise<SmtpMessage[]> {
  const r = await fetch(`${SMTP_HTTP}/messages`);
  expect(r.ok).toBeTruthy();
  return (await r.json()).items;
}
async function clearSmtp(): Promise<void> {
  await fetch(`${SMTP_HTTP}/messages`, { method: 'DELETE' });
}
async function waitForEmail(to: string, subject: string): Promise<SmtpMessage> {
  for (let i = 0; i < 60; i++) {
    const msgs = (await smtpMessages()).filter(m => m.to.includes(to) && m.subject.includes(subject));
    if (msgs.length) return msgs[msgs.length - 1];
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for email to ${to} with subject ${subject}`);
}
function extractLink(body: string): string {
  const m = body.match(/https?:\/\/\S+/);
  if (!m) throw new Error(`No link in email body: ${body}`);
  return m[0];
}
function base32Decode(s: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of s.toUpperCase().replace(/=+$/, '')) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totp(secret: string, step = Math.floor(Date.now() / 30000)): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, '0');
}
async function apiFetch(page: Page, path: string, init: RequestInit = {}) {
  return page.evaluate(async ({ url, method, body, csrf, bearer }) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (bearer) headers['Authorization'] = `Bearer ${bearer}`;
    if (csrf) {
      const m = document.cookie.match(/(?:^|; )ass_csrf=([^;]*)/);
      if (m) headers['X-CSRF-Token'] = decodeURIComponent(m[1]);
    }
    const r = await fetch(url, { method, headers, credentials: 'include', body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.text() };
  }, {
    url: `${API}${path}`, method: init.method || 'GET', body: init.body as any,
    csrf: Boolean((init as any).csrf), bearer: (init as any).bearer || null,
  });
}
async function apiFetchAuthed(page: Page, path: string, init: RequestInit = {}) {
  const token = await page.evaluate(() => sessionStorage.getItem('ass_access_token'));
  return apiFetch(page, path, { ...init, bearer: token } as any);
}
async function loginUi(page: Page, email: string, password: string, expectSuccess = true) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  if (expectSuccess) await expect(page).toHaveURL(/\/(dashboard|mfa)$/);
}
async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe.serial('Phase 4 end-to-end frontend -> backend -> Postgres -> Redis -> SMTP', () => {
  let totpSecret = '';
  let recoveryCodes: string[] = [];
  let registeredUserId = '';

  test('1-3: register, receive SMTP verification email, block unverified login, verify email', async ({ page }) => {
    await clearSmtp();
    await page.goto('/register');
    await page.getByLabel('Full name').fill('E2E User');
    await page.getByLabel('Email').fill(USER_EMAIL);
    await page.getByLabel('Password').fill(PASS1);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Account created for')).toBeVisible();

    const mail = await waitForEmail(USER_EMAIL, 'Verify your email');
    const link = extractLink(mail.body);
    expect(link).toContain(`${FRONTEND}/verify-email?token=`);

    await loginUi(page, USER_EMAIL, PASS1, false);
    await expect(page.getByText('Email verification required')).toBeVisible();

    await page.goto(link);
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByText('Email verified')).toBeVisible();
  });

  test('4-7: login, valid credentials, automatic refresh, logout revokes session', async ({ page }) => {
    await loginUi(page, USER_EMAIL, PASS1);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(USER_EMAIL, { exact: true }).first()).toBeVisible();

  const token = await page.evaluate(() => {
    try { return sessionStorage.getItem('ass_access_token'); } catch { return null; }
  });
    expect(token).toBeTruthy();
    const me = await apiFetch(page, '/auth/me', { bearer: token } as any);
    expect(me.status).toBe(200);
    registeredUserId = JSON.parse(me.body).id;
    const csrf = await page.evaluate(() => document.cookie.match(/(?:^|; )ass_csrf=([^;]*)/)?.[1]);
    expect(csrf).toBeTruthy();

    const explicitRefresh = await apiFetch(page, '/auth/refresh', { method: 'POST', csrf: true } as any);
    expect(explicitRefresh.status).toBe(200);
    const refreshed = JSON.parse(explicitRefresh.body);
    expect(refreshed.access_token).toBeTruthy();
    expect(refreshed.expires_in).toBeGreaterThan(0);

    await page.evaluate(() => sessionStorage.setItem('ass_access_token', 'expired-or-invalid-token'));
    await page.goto('/dashboard/profile');
    await expect(page.getByText(USER_EMAIL, { exact: true }).first()).toBeVisible();
    const newToken = await page.evaluate(() => sessionStorage.getItem('ass_access_token'));
    expect(newToken).not.toBe('expired-or-invalid-token');

    const activeToken = await page.evaluate(() => sessionStorage.getItem('ass_access_token'));
    await signOut(page);
    const afterLogout = await apiFetch(page, '/auth/me', { bearer: activeToken } as any);
    expect(afterLogout.status).toBe(401);
  });

  test('8-9: forgot password via SMTP and complete password reset', async ({ page }) => {
    await clearSmtp();
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill(USER_EMAIL);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('If the account exists')).toBeVisible();

    const mail = await waitForEmail(USER_EMAIL, 'Reset your password');
    const link = extractLink(mail.body);
    expect(link).toContain(`${FRONTEND}/reset-password?token=`);

    await page.goto(link);
    await page.getByLabel('New password').fill(PASS2);
    await page.getByRole('button', { name: 'Reset password' }).click();
    await expect(page.getByText('Password reset successful')).toBeVisible();

    await loginUi(page, USER_EMAIL, PASS1, false);
    await expect(page.getByText('Invalid credentials')).toBeVisible();
    await loginUi(page, USER_EMAIL, PASS2);
    await expect(page).toHaveURL(/\/dashboard$/);
    await signOut(page);
  });

  test('10-12: enable TOTP 2FA, verify login with TOTP, regenerate and use recovery code once', async ({ page }) => {
    await loginUi(page, USER_EMAIL, PASS2);
    await page.goto('/dashboard/mfa');
    await page.getByRole('button', { name: 'Set up authenticator app' }).click();
    await expect(page.getByAltText('TOTP QR code')).toBeVisible();
    const secretText = await page.locator('.code').filter({ hasText: /^[A-Z2-7]{32}$/ }).first().innerText();
    totpSecret = secretText.trim();
    expect(totpSecret).toMatch(/^[A-Z2-7]{32}$/);

    await page.getByLabel('Authenticator code').fill(totp(totpSecret));
    await page.getByRole('button', { name: 'Confirm & enable MFA' }).click();
    await expect(page.getByText('MFA enabled. Save your recovery codes now.')).toBeVisible();
    const codes = (await page.locator('.code').filter({ hasText: /^[A-Z2-9]{5}-[A-Z2-9]{5}$/m }).first().innerText())
      .trim().split(/\s+/).filter(Boolean);
    expect(codes.length).toBe(10);

    await signOut(page);
    await loginUi(page, USER_EMAIL, PASS2);
    await expect(page).toHaveURL(/\/mfa$/);
    await page.getByLabel('MFA code or recovery code').fill(totp(totpSecret));
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/dashboard/mfa');
    await page.getByRole('button', { name: 'Regenerate recovery codes' }).click();
    await expect(page.getByText('Recovery codes regenerated')).toBeVisible();
    recoveryCodes = (await page.locator('.code').filter({ hasText: /^[A-Z2-9]{5}-[A-Z2-9]{5}$/m }).first().innerText())
      .trim().split(/\s+/).filter(Boolean);
    expect(recoveryCodes.length).toBe(10);

    await signOut(page);
    await loginUi(page, USER_EMAIL, PASS2);
    await page.getByLabel('MFA code or recovery code').fill(recoveryCodes[0]);
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await loginUi(page, USER_EMAIL, PASS2);
    await page.getByLabel('MFA code or recovery code').fill(recoveryCodes[0]);
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByText('Invalid MFA code')).toBeVisible();
  });

  test('13-15: active sessions, remote session revocation, protected route and authorization enforcement', async ({ page, browser }) => {
    await loginUi(page, USER_EMAIL, PASS2);
    await page.getByLabel('MFA code or recovery code').fill(totp(totpSecret));
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/dashboard/sessions');
    page.once('dialog', d => d.accept());
    await page.getByRole('button', { name: 'Revoke other sessions' }).click();
    await expect(page.getByText('Other sessions revoked.')).toBeVisible();

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await loginUi(otherPage, USER_EMAIL, PASS2);
    await otherPage.getByLabel('MFA code or recovery code').fill(totp(totpSecret));
    await otherPage.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(otherPage).toHaveURL(/\/dashboard$/);
    const otherToken = await otherPage.evaluate(() => sessionStorage.getItem('ass_access_token'));

    await page.reload();
    await expect(page.getByText('Current', { exact: true })).toBeVisible();
    await expect(page.getByText('Active', { exact: true })).toHaveCount(2);
    const activeRows = page.locator('tbody tr').filter({ has: page.getByText('Active', { exact: true }) });
    await expect(activeRows).toHaveCount(2);
    const otherRow = activeRows.filter({ hasNotText: 'Current' });
    page.once('dialog', d => d.accept());
    await otherRow.getByRole('button', { name: 'Revoke' }).click();
    await expect(page.getByText('Session revoked.')).toBeVisible();

    const revokedMe = await apiFetch(otherPage, '/auth/me', { bearer: otherToken } as any);
    expect(revokedMe.status).toBe(401);
    await other.close();

    await expect(page.getByText('Active', { exact: true })).toHaveCount(1);
    await page.goto('/dashboard/activity');
    await expect(page.getByText('auth.login_success').first()).toBeVisible();
    await expect(page.getByText('auth.session_revoked').first()).toBeVisible();

    await page.goto('/admin');
    await expect(page.getByText('You do not have permission to access the admin console')).toBeVisible();
    const adminStats = await apiFetchAuthed(page, '/admin/stats');
    expect(adminStats.status).toBe(403);

    const unauth = await browser.newContext();
    const anon = await unauth.newPage();
    await anon.goto('/dashboard');
    await expect(anon).toHaveURL(/\/login$/);
    await unauth.close();
  });

  test('16-18: bootstrap admin, create and assign role, verify permission enforcement, view audit logs', async ({ page, browser }) => {
    await loginUi(page, USER_EMAIL, PASS2);
    await page.getByLabel('MFA code or recovery code').fill(totp(totpSecret));
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginUi(adminPage, ADMIN_EMAIL, PASS3);
    await expect(adminPage).toHaveURL(/\/dashboard$/);
    await adminPage.goto('/admin');
    await expect(adminPage.getByRole('heading', { name: 'Admin overview' })).toBeVisible();
    const statsText = await adminPage.locator('.stat').first().innerText();
    expect(statsText).toContain('Total users');

    await adminPage.goto('/admin/roles');
    const roleName = `auditor-${RUN}`;
    await adminPage.getByLabel('Role name').fill(roleName);
    await adminPage.getByLabel('Description').fill('Read-only auditor');
    await adminPage.getByLabel('audit:read', { exact: false }).check();
    await adminPage.getByRole('button', { name: 'Create role', exact: true }).click();
    await expect(adminPage.getByText('Role created.')).toBeVisible();

    const rolesR = await apiFetchAuthed(adminPage, '/admin/roles');
    expect(rolesR.status).toBe(200);
    const role = (JSON.parse(rolesR.body).items as any[]).find(r => r.name === roleName);
    expect(role.permissions).toEqual(['audit:read']);
    await adminPage.getByRole('button', { name: 'Edit' }).first();

    await adminPage.goto('/admin/users');
    await adminPage.getByLabel('Filter by email').fill(USER_EMAIL);
    await adminPage.getByRole('button', { name: 'Search' }).click();
    const row = adminPage.locator('tbody tr').filter({ hasText: USER_EMAIL });
    await expect(row).toBeVisible();
    await row.locator('select').selectOption(role.id);
    await expect(adminPage.getByText('Role assigned.')).toBeVisible();

    await adminPage.goto('/admin/audit-logs');
    await expect(adminPage.getByText('admin.role_created').first()).toBeVisible();
    await expect(adminPage.getByText('admin.role_assigned').first()).toBeVisible();
    await adminPage.getByLabel('Filter by action').fill('auth.2fa_enabled');
    await adminPage.getByRole('button', { name: 'Filter' }).click();
    await expect(adminPage.getByText('auth.2fa_enabled').first()).toBeVisible();

    await adminPage.goto('/admin/sessions');
    await adminPage.getByLabel('User ID').fill(registeredUserId);
    await adminPage.getByRole('button', { name: 'Load sessions' }).click();
    await expect(adminPage.getByText('Active', { exact: true }).first()).toBeVisible();

    await adminPage.goto('/admin/system');
    await expect(adminPage.getByText('"status": "ok"')).toBeVisible();
    await expect(adminPage.getByText('"oauth_providers": []')).toBeVisible();

    const permsBefore = await apiFetchAuthed(page, '/auth/me');
    const perms = (JSON.parse(permsBefore.body) as any).permissions as string[];
    expect(perms).toContain('audit:read');
    const auditAllowed = await apiFetchAuthed(page, '/admin/audit-logs');
    expect(auditAllowed.status).toBe(200);
    const usersDenied = await apiFetchAuthed(page, '/admin/users');
    expect(usersDenied.status).toBe(403);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin overview' })).toBeVisible();

    const removeR = await apiFetchAuthed(adminPage, `/admin/users/${registeredUserId}/roles/${role.id}`, { method: 'DELETE' });
    expect(removeR.status).toBe(200);
    const auditDenied = await apiFetchAuthed(page, '/admin/audit-logs');
    expect(auditDenied.status).toBe(403);

    await adminContext.close();
  });
});
