'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AuthApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, AuthShell, Button, Disclosure, Field, PasswordField } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setLoading(true);
    try {
      const r = await AuthApi.login({ email, password, tenant_id: tenantId || null });
      if (r.mfa_required && r.mfa_challenge_token) {
        sessionStorage.setItem('ass_mfa_challenge', r.mfa_challenge_token);
        sessionStorage.setItem('ass_mfa_email', email);
        router.push('/mfa');
        return;
      }
      setSession(r.access_token, r.user);
      router.push('/dashboard');
    } catch (e: any) { setErr(e.message || 'Login failed'); }
    finally { setLoading(false); }
  }
  return (
    <AuthShell title="Sign in" subtitle="Welcome back. Enter your credentials to access your account.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        <Field label="Email" name="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@company.com" />
        <div>
          <PasswordField label="Password" name="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
          <div className="mt-2 flex justify-end">
            <Link href="/forgot-password" className="text-xs font-medium text-[var(--muted)] hover:text-sky-300">Forgot password?</Link>
          </div>
        </div>
        <Disclosure label="Multi-tenant options">
          <Field label="Tenant ID (only if multi-tenant mode is enabled)" name="tenant_id" value={tenantId} onChange={e => setTenantId(e.target.value)} hint="Leave blank for single-tenant deployments." />
        </Disclosure>
        <Button variant="shimmer" type="submit" disabled={loading} className="w-full min-h-11">
          {loading ? 'Signing in…' : 'Sign in'}
          {!loading && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>
      <div className="mt-6 space-y-3 border-t border-[var(--line)] pt-5 text-center text-xs text-[var(--muted)]">
        <div>New here? <Link href="/register" className="font-semibold text-[#7dd3fc] hover:text-sky-200">Create account</Link></div>
        <div className="flex items-center justify-center gap-3">
          <Link href="/resend-verification" className="text-[var(--muted)] hover:text-[var(--text)]">Resend verification</Link>
          <span aria-hidden="true" className="text-[var(--line-strong)]">·</span>
          <Link href="/recovery" className="text-[var(--muted)] hover:text-[var(--text)]">Account recovery</Link>
        </div>
      </div>
    </AuthShell>
  );
}
