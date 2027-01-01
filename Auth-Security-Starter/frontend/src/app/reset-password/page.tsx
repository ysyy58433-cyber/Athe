'use client';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useState, Suspense } from 'react';
import { KeyRound } from 'lucide-react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Field, Loading, PasswordField } from '@/components/ui';

function Inner() {
  const sp = useSearchParams(); const router = useRouter();
  const [token, setToken] = useState(sp.get('token') || ''); const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try { const r = await AuthApi.resetPassword({ token, new_password: pw }); setMsg(r.message || 'Password reset successful.'); setTimeout(() => router.push('/login'), 1200); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell title="Choose a new password" subtitle="The reset token is single-use and expires quickly.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok"><span>{msg}</span></Alert>}
        <Field label="Reset token" value={token} onChange={e => setToken(e.target.value)} required />
        <PasswordField label="New password" name="new_password" type="password" value={pw} onChange={e => setPw(e.target.value)} required autoComplete="new-password" strength />
        <Button variant="shimmer" disabled={loading} type="submit" className="w-full min-h-11">
          <KeyRound size={16} aria-hidden="true" />
          {loading ? 'Resetting…' : 'Reset password'}
        </Button>
      </form>
      <div className="mt-6 border-t border-[var(--line)] pt-5 text-center text-xs text-[var(--muted)]">
        <Link href="/login" className="font-medium text-[var(--muted)] hover:text-[var(--text)]">Back to sign in</Link>
      </div>
    </AuthShell>
  );
}
export default function Page() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
