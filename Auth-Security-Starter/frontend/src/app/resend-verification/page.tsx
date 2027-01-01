'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Field } from '@/components/ui';

export default function ResendVerification() {
  const [email, setEmail] = useState(''); const [tenantId, setTenantId] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try { const r = await AuthApi.resendVerification({ email, tenant_id: tenantId || null }); setMsg(r.message || 'If the account exists, a verification email was sent.'); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell title="Resend verification email" subtitle="Request a new verification link.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok">{msg}</Alert>}
        <Field label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@company.com" />
        <details className="rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3">
          <summary className="cursor-pointer text-xs font-medium text-[var(--muted)]">Multi-tenant options</summary>
          <div className="mt-3">
            <Field label="Tenant ID (optional / multi-tenant)" value={tenantId} onChange={e => setTenantId(e.target.value)} />
          </div>
        </details>
        <Button disabled={loading} type="submit">{loading ? 'Sending…' : 'Resend verification'}</Button>
      </form>
      <div className="mt-6 text-center text-xs text-[var(--muted)]"><Link href="/login">Back to sign in</Link></div>
    </AuthShell>
  );
}
