'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, Suspense } from 'react';
import { MailCheck } from 'lucide-react';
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
        {msg && (
          <Alert kind="ok">
            <div>
              <div>{msg}</div>
              <Link href="/login" className="mt-2 inline-block text-xs font-semibold text-emerald-200 hover:text-white">Sign in to your account</Link>
            </div>
          </Alert>
        )}
        <Field label="Verification token" value={token} onChange={e => setToken(e.target.value)} required />
        <Button variant="shimmer" disabled={loading} type="submit" className="w-full min-h-11">
          <MailCheck size={16} aria-hidden="true" />
          {loading ? 'Verifying…' : 'Verify email'}
        </Button>
      </form>
      <div className="mt-6 border-t border-[var(--line)] pt-5 text-center text-xs text-[var(--muted)]">
        Need a new link? <Link href="/resend-verification" className="font-semibold text-[#7dd3fc] hover:text-sky-200">Resend verification</Link>
      </div>
    </AuthShell>
  );
}
export default function Page() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
