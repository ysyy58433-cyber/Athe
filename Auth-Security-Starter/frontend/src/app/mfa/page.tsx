'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Alert, AuthShell, Button, Field } from '@/components/ui';

export default function MfaPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => { setChallenge(sessionStorage.getItem('ass_mfa_challenge') || ''); }, []);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setLoading(true);
    try {
      const r = await AuthApi.verifyMfa({ challenge_token: challenge, code });
      sessionStorage.removeItem('ass_mfa_challenge');
      setSession(r.access_token, r.user);
      router.push('/dashboard');
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell title="Two-factor verification" subtitle="Enter the 6-digit code from your authenticator app, or a recovery code.">
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {!challenge && <Alert kind="error">Missing MFA challenge. Please sign in again.</Alert>}
        <Field label="MFA code or recovery code" value={code} onChange={e => setCode(e.target.value)} required autoComplete="one-time-code" placeholder="123456 or XXXXX-XXXXX" />
        <Button disabled={loading || !challenge} type="submit">{loading ? 'Verifying…' : 'Verify'}</Button>
      </form>
    </AuthShell>
  );
}
