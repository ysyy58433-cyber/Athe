import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, AuthApi, SecurityApi, AdminApi, SystemApi } from '../src/lib/api';

afterEach(() => { vi.unstubAllGlobals(); });

function mockFetch(status = 200, body: any = {}) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('api client', () => {
  it('sends bearer token and JSON body', async () => {
    const f = mockFetch(200, { message: 'ok' });
    await api('/auth/change-password', { method: 'POST', token: 'tok', body: JSON.stringify({ current_password: 'a', new_password: 'b' }) });
    const [url, init] = f.mock.calls[0] as any[];
    expect(url).toContain('/api/v1/auth/change-password');
    expect(init.credentials).toBe('include');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer tok');
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
  });

  it('surfaces backend error messages and status', async () => {
    mockFetch(403, { detail: 'CSRF validation failed' });
    await expect(AuthApi.refresh()).rejects.toMatchObject({ status: 403, message: 'CSRF validation failed' });
  });

  it('sends X-CSRF-Token from cookie on refresh/logout', async () => {
    const f = mockFetch(200, { access_token: 'x' });
    vi.stubGlobal('document', { cookie: 'ass_csrf=csrf-abc; other=1' });
    await AuthApi.refresh();
    expect(((f.mock.calls[0] as any[])[1].headers as Headers).get('X-CSRF-Token')).toBe('csrf-abc');
  });

  it('maps every public auth endpoint', async () => {
    const f = mockFetch(200, {});
    await AuthApi.register({ email: 'a@b.com', password: 'Password123!' });
    await AuthApi.login({ email: 'a@b.com', password: 'Password123!' });
    await AuthApi.verifyMfa({ challenge_token: 'c', code: '123456' });
    await AuthApi.logout();
    await AuthApi.logoutAll();
    await AuthApi.me('tok');
    await AuthApi.forgotPassword({ email: 'a@b.com' });
    await AuthApi.resetPassword({ token: 't', new_password: 'Password123!' });
    await AuthApi.verifyEmail('t');
    await AuthApi.resendVerification({ email: 'a@b.com' });
    await AuthApi.changePassword('tok', { current_password: 'a', new_password: 'b' });
    await AuthApi.csrf();
    const paths = f.mock.calls.map(([u]) => String(u).split('/api/v1')[1]);
    expect(paths).toEqual([
      '/auth/register', '/auth/login', '/auth/2fa/verify', '/auth/logout', '/auth/logout-all',
      '/auth/me', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email',
      '/auth/resend-verification', '/auth/change-password', '/auth/csrf'
    ]);
  });

  it('maps security and admin endpoints with filters', async () => {
    const f = mockFetch(200, { items: [] });
    await SecurityApi.sessions('tok');
    await SecurityApi.revokeSession('tok', 's1');
    await SecurityApi.revokeAll('tok', false);
    await SecurityApi.setup2fa('tok');
    await SecurityApi.confirm2fa('tok', '123456');
    await SecurityApi.disable2fa('tok', { password: 'p', code: '123456' });
    await SecurityApi.regenerateRecovery('tok');
    await SecurityApi.events('tok', 10, 5);
    await AdminApi.stats('tok');
    await AdminApi.users('tok', 'a@b', true, 25, 50);
    await AdminApi.setUserStatus('tok', 'u1', false);
    await AdminApi.userSessions('tok', 'u1');
    await AdminApi.revokeUserSession('tok', 's1');
    await AdminApi.revokeAllUserSessions('tok', 'u1');
    await AdminApi.roles('tok');
    await AdminApi.permissions('tok');
    await AdminApi.createRole('tok', { name: 'r', permissions: [] });
    await AdminApi.updateRole('tok', 'r1', { description: 'd' });
    await AdminApi.deleteRole('tok', 'r1');
    await AdminApi.assignRole('tok', 'u1', 'r1');
    await AdminApi.removeRole('tok', 'u1', 'r1');
    await AdminApi.auditLogs('tok', 'auth.login');
    await SystemApi.config();
    const paths = f.mock.calls.map(([u]) => String(u).split('/api/v1')[1]);
    expect(paths).toContain('/security/sessions');
    expect(paths).toContain('/security/sessions/s1/revoke');
    expect(paths).toContain('/security/sessions/revoke-all?except_current=false');
    expect(paths).toContain('/admin/users?limit=25&offset=50&email=a%40b&is_active=true');
    expect(paths).toContain('/admin/audit-logs?limit=100&offset=0&action=auth.login');
    expect(paths).toContain('/config');
  });
});
