export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000/api/v1';
export const CSRF_COOKIE_NAME = process.env.NEXT_PUBLIC_CSRF_COOKIE_NAME || 'ass_csrf';

type Opts = RequestInit & { token?: string | null; csrf?: boolean; skipRefresh?: boolean };

let tokenRefreshHandler: ((token: string) => void) | null = null;
let authExpiredHandler: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAuthCallbacks(onRefresh: (token: string) => void, onExpired: () => void): void {
  tokenRefreshHandler = onRefresh;
  authExpiredHandler = onExpired;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()\[\]\\/+^])/g, '\\$1') + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const r = await api<{ access_token: string }>('/auth/refresh', { method: 'POST', csrf: true, skipRefresh: true });
        tokenRefreshHandler?.(r.access_token);
        return r.access_token;
      } catch {
        authExpiredHandler?.();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function request<T>(path: string, opts: Opts = {}, overrideToken?: string | null): Promise<T> {
  const headers = new Headers(opts.headers || {});
  if (!headers.has('Content-Type') && opts.body && !(opts.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const bearer = overrideToken !== undefined ? overrideToken : opts.token;
  if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
  if (opts.csrf) {
    const csrf = getCookie(CSRF_COOKIE_NAME);
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers, credentials: 'include' });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
  if (!res.ok) {
    const msg = data?.detail || data?.message || `Request failed (${res.status})`;
    const err: any = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  try {
    return await request<T>(path, opts);
  } catch (err: any) {
    if (err.status !== 401 || !opts.token || opts.skipRefresh || path.startsWith('/auth/refresh')) throw err;
    const next = await refreshAccessToken();
    if (!next) throw err;
    return request<T>(path, opts, next);
  }
}

export type User = {
  id: string; email: string; full_name: string; is_active: boolean; is_email_verified: boolean;
  is_superadmin: boolean; totp_enabled: boolean; tenant_id: string; roles: {id:string;name:string;description:string}[];
  permissions: string[]; created_at?: string; last_login_at?: string | null;
};
export type TokenOut = { access_token: string; token_type: string; expires_in: number; user: User; mfa_required: boolean; mfa_challenge_token?: string | null };
export type SessionRow = { id: string; created_at: string; last_seen_at: string; expires_at: string; revoked_at?: string|null; revoked_reason?: string|null; ip_address: string; user_agent: string; device_label: string; is_current?: boolean; is_active: boolean };

export const AuthApi = {
  register: (body: any) => api<{user:User; email_verification_required:boolean}>('/auth/register', { method:'POST', body: JSON.stringify(body) }),
  login: (body: any) => api<TokenOut>('/auth/login', { method:'POST', body: JSON.stringify(body) }),
  verifyMfa: (body: any) => api<TokenOut>('/auth/2fa/verify', { method:'POST', body: JSON.stringify(body) }),
  refresh: () => api<{access_token:string; token_type:string; expires_in:number}>('/auth/refresh', { method:'POST', csrf:true }),
  logout: () => api<{message:string}>('/auth/logout', { method:'POST', csrf:true }),
  logoutAll: () => api<{message:string}>('/auth/logout-all', { method:'POST', csrf:true }),
  me: (token:string) => api<User>('/auth/me', { token }),
  forgotPassword: (body:any) => api<any>('/auth/forgot-password', { method:'POST', body: JSON.stringify(body) }),
  resetPassword: (body:any) => api<any>('/auth/reset-password', { method:'POST', body: JSON.stringify(body) }),
  verifyEmail: (token:string) => api<any>('/auth/verify-email', { method:'POST', body: JSON.stringify({token}) }),
  resendVerification: (body:any) => api<any>('/auth/resend-verification', { method:'POST', body: JSON.stringify(body) }),
  changePassword: (token:string, body:any) => api<any>('/auth/change-password', { method:'POST', token, body: JSON.stringify(body) }),
  csrf: () => api<any>('/auth/csrf'),
};
export const SecurityApi = {
  sessions: (token:string) => api<{items:SessionRow[]}>('/security/sessions', { token }),
  revokeSession: (token:string, id:string) => api<any>(`/security/sessions/${id}/revoke`, { method:'POST', token }),
  revokeAll: (token:string, exceptCurrent=true) => api<any>(`/security/sessions/revoke-all?except_current=${exceptCurrent?'true':'false'}`, { method:'POST', token }),
  setup2fa: (token:string) => api<{secret:string; otpauth_uri:string; qr_code_data_url:string}>('/security/2fa/setup', { method:'POST', token }),
  confirm2fa: (token:string, code:string) => api<{recovery_codes:string[]}>('/security/2fa/confirm', { method:'POST', token, body: JSON.stringify({code}) }),
  disable2fa: (token:string, body:any) => api<any>('/security/2fa/disable', { method:'POST', token, body: JSON.stringify(body) }),
  regenerateRecovery: (token:string) => api<{recovery_codes:string[]}>('/security/2fa/recovery-codes/regenerate', { method:'POST', token }),
  events: (token:string, limit=50, offset=0) => api<any>(`/security/events?limit=${limit}&offset=${offset}`, { token }),
};
export const AdminApi = {
  stats: (token:string) => api<any>('/admin/stats', { token }),
  users: (token:string, q='', isActive: boolean | null = null, limit=25, offset=0) => api<any>(`/admin/users?limit=${limit}&offset=${offset}${q?`&email=${encodeURIComponent(q)}`:''}${isActive!==null?`&is_active=${isActive?'true':'false'}`:''}`, { token }),
  setUserStatus: (token:string, id:string, is_active:boolean) => api<any>(`/admin/users/${id}/status`, { method:'PATCH', token, body: JSON.stringify({is_active}) }),
  userSessions: (token:string, id:string) => api<any>(`/admin/users/${id}/sessions`, { token }),
  revokeUserSession: (token:string, sessionId:string) => api<any>(`/admin/sessions/${sessionId}/revoke`, { method:'POST', token }),
  revokeAllUserSessions: (token:string, userId:string) => api<any>(`/admin/users/${userId}/sessions/revoke-all`, { method:'POST', token }),
  roles: (token:string) => api<any>('/admin/roles', { token }),
  permissions: (token:string) => api<any>('/admin/permissions', { token }),
  createRole: (token:string, body:any) => api<any>('/admin/roles', { method:'POST', token, body: JSON.stringify(body) }),
  updateRole: (token:string, id:string, body:any) => api<any>(`/admin/roles/${id}`, { method:'PUT', token, body: JSON.stringify(body) }),
  deleteRole: (token:string, id:string) => api<any>(`/admin/roles/${id}`, { method:'DELETE', token }),
  assignRole: (token:string, userId:string, roleId:string) => api<any>(`/admin/users/${userId}/roles`, { method:'POST', token, body: JSON.stringify({role_id:roleId}) }),
  removeRole: (token:string, userId:string, roleId:string) => api<any>(`/admin/users/${userId}/roles/${roleId}`, { method:'DELETE', token }),
  auditLogs: (token:string, action='') => api<any>(`/admin/audit-logs?limit=100&offset=0${action?`&action=${encodeURIComponent(action)}`:''}`, { token }),
};
export const SystemApi = { config: () => api<any>('/config'), health: async () => { const r = await fetch(`${API_BASE.replace(/\/api\/v1$/,'')}/health`); return r.json(); } };
