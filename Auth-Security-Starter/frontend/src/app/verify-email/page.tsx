'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, Suspense } from 'react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Field, Loading } from '@/components/ui';

function Inner() {
  const sp = useSearchParams();
  const [token, setToken] = useState(sp.get('token') || '');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setErr(null); setMsg(null);
    try { const r = await AuthApi.verifyEmail(token); setMsg(r.message || 'Email verified.'); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell title="Verify your email" subtitle="Confirm your email address to activate sign-in.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok">{msg} <Link href="/login">Sign in</Link></Alert>}
        <Field label="Verification token" value={token} onChange={e => setToken(e.target.value)} required />
        <Button disabled={loading} type="submit">{loading ? 'Verifying…' : 'Verify email'}</Button>
      </form>
    </AuthShell>
  );
}
export default function Page() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
