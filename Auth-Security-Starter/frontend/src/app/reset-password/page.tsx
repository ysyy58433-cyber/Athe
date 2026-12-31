'use client';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useState, Suspense } from 'react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Field } from '@/components/ui';

function Inner() {
  const sp = useSearchParams(); const router = useRouter();
  const [token,setToken]=useState(sp.get('token')||''); const [pw,setPw]=useState(''); const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try { const r = await AuthApi.resetPassword({token, new_password: pw}); setMsg(r.message || 'Password reset successful.'); setTimeout(()=>router.push('/login'), 1200); }
    catch(e:any){ setErr(e.message); } finally{ setLoading(false);} }
  return <AuthShell title="Choose a new password" subtitle="The reset token is single-use and expires quickly.">
    <form className="stack" onSubmit={onSubmit}>
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <Field label="Reset token" value={token} onChange={e=>setToken(e.target.value)} required />
      <Field label="New password" type="password" value={pw} onChange={e=>setPw(e.target.value)} required />
      <div className="small muted">Must be 12+ chars with upper/lowercase, number, and symbol.</div>
      <Button disabled={loading} type="submit">{loading?'Resetting…':'Reset password'}</Button>
    </form>
    <div style={{marginTop:16}}><Link href="/login">Back to sign in</Link></div>
  </AuthShell>;
}
export default function Page(){ return <Suspense fallback={<div className="container"><div className="card">Loading…</div></div>}><Inner/></Suspense>; }
