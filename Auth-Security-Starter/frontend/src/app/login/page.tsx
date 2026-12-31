'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, AuthShell, Button, Field } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const {setSession} = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [err, setErr] = useState<string|null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setLoading(true);
    try {
      const r = await AuthApi.login({email, password, tenant_id: tenantId || null});
      if (r.mfa_required && r.mfa_challenge_token) {
        sessionStorage.setItem('ass_mfa_challenge', r.mfa_challenge_token);
        sessionStorage.setItem('ass_mfa_email', email);
        router.push('/mfa');
        return;
      }
      setSession(r.access_token, r.user);
      router.push('/dashboard');
    } catch (e:any) { setErr(e.message || 'Login failed'); }
    finally { setLoading(false); }
  }
  return (
    <AuthShell title="Sign in" subtitle="Access your account securely.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        <Field label="Email" name="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" />
        <Field label="Password" name="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password" />
        <Field label="Tenant ID (only if multi-tenant mode is enabled)" name="tenant_id" value={tenantId} onChange={e=>setTenantId(e.target.value)} />
        <Button type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <div className="row" style={{marginTop:16}}>
        <Link href="/forgot-password">Forgot password?</Link>
        <span className="muted">·</span>
        <Link href="/register">Create account</Link>
        <span className="muted">·</span>
        <Link href="/resend-verification">Resend verification</Link>
        <span className="muted">·</span>
        <Link href="/recovery">Account recovery</Link>
      </div>
    </AuthShell>
  );
}
