'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Disclosure, Field } from '@/components/ui';

export default function ForgotPassword() {
  const [email, setEmail] = useState(''); const [tenantId, setTenantId] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try { const r = await AuthApi.forgotPassword({ email, tenant_id: tenantId || null }); setMsg(r.message || 'If the account exists, a reset email was sent.'); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell title="Reset your password" subtitle="Enter your account email and we will send a single-use password reset link.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok"><span>{msg}</span></Alert>}
        <Field label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@company.com" />
        <Disclosure label="Multi-tenant options">
          <Field label="Tenant ID (optional / multi-tenant)" value={tenantId} onChange={e => setTenantId(e.target.value)} />
        </Disclosure>
        <Button variant="shimmer" disabled={loading} type="submit" className="w-full min-h-11">
          <Mail size={16} aria-hidden="true" />
          {loading ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
      <div className="mt-6 border-t border-[var(--line)] pt-5 text-center text-xs text-[var(--muted)]">
        <Link href="/login" className="font-medium text-[var(--muted)] hover:text-[var(--text)]">Back to sign in</Link>
      </div>
    </AuthShell>
  );
}
