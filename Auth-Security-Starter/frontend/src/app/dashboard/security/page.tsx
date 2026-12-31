'use client';
import { useState } from 'react';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AuthApi } from '@/lib/api';

export default function SecurityPage(){
  const {token, logout} = useAuth();
  const [currentPassword,setCurrent]=useState(''); const [newPassword,setNew]=useState('');
  const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function onSubmit(e:React.FormEvent){ e.preventDefault(); if(!token) return; setLoading(true); setErr(null); setMsg(null);
    try{ const r = await AuthApi.changePassword(token, {current_password:currentPassword, new_password:newPassword}); setMsg(r.message || 'Password changed.'); setTimeout(async()=>{ await logout(); window.location.href='/login'; }, 1200); }
    catch(e:any){ setErr(e.message); } finally{ setLoading(false);} }
  return <AppShell title="Password & security" subtitle="Change your password and review security-sensitive settings.">
    <div className="card" style={{maxWidth:720}}>
      <h3 style={{marginTop:0}}>Change password</h3>
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok">{msg}</Alert>}
        <Field label="Current password" type="password" value={currentPassword} onChange={e=>setCurrent(e.target.value)} required />
        <Field label="New password" type="password" value={newPassword} onChange={e=>setNew(e.target.value)} required />
        <div className="small muted">Changing your password revokes all active sessions and requires sign-in again.</div>
        <Button disabled={loading} type="submit">{loading?'Updating…':'Change password'}</Button>
      </form>
    </div>
  </AppShell>;
}
