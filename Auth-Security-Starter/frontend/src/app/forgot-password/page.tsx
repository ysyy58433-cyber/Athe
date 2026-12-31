'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Field } from '@/components/ui';

export default function ForgotPassword() {
  const [email,setEmail]=useState(''); const [tenantId,setTenantId]=useState(''); const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try { const r = await AuthApi.forgotPassword({email, tenant_id: tenantId || null}); setMsg(r.message || 'If the account exists, a reset email was sent.'); }
    catch(e:any){ setErr(e.message); } finally{ setLoading(false);} }
  return <AuthShell title="Reset your password" subtitle="We'll send a password reset link if the account exists.">
    <form className="stack" onSubmit={onSubmit}>
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <Field label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
      <Field label="Tenant ID (optional / multi-tenant)" value={tenantId} onChange={e=>setTenantId(e.target.value)} />
      <Button disabled={loading} type="submit">{loading?'Sending…':'Send reset link'}</Button>
    </form>
    <div style={{marginTop:16}}><Link href="/login">Back to sign in</Link></div>
  </AuthShell>;
}
