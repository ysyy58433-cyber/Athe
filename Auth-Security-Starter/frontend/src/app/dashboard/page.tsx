'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function Dashboard() {
  const {user, token} = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const [err, setErr] = useState<string|null>(null);
  useEffect(()=>{ (async()=>{ if(!token) return; try{ const r = await SecurityApi.sessions(token); setSessions(r.items||[]);} catch(e:any){ setErr(e.message);} })(); }, [token]);
  const active = sessions.filter(s=>s.is_active).length;
  return <AppShell title="Account overview" subtitle="Your identity, security posture, and recent session status.">
    {err && <Alert kind="error">{err}</Alert>}
    <div className="grid grid-4">
      <div className="stat"><div className="muted small">Email status</div><div className="v">{user?.is_email_verified ? 'Verified' : 'Unverified'}</div></div>
      <div className="stat"><div className="muted small">MFA</div><div className="v">{user?.totp_enabled ? 'Enabled' : 'Off'}</div></div>
      <div className="stat"><div className="muted small">Active sessions</div><div className="v">{active}</div></div>
      <div className="stat"><div className="muted small">Roles</div><div className="v">{(user?.roles||[]).length}</div></div>
    </div>
    <div className="grid grid-2">
      <div className="card"><h3 style={{marginTop:0}}>Profile</h3>
        <div className="stack small">
          <div><span className="muted">Name:</span> {user?.full_name || '—'}</div>
          <div><span className="muted">Email:</span> {user?.email}</div>
          <div><span className="muted">User ID:</span> <span className="code" style={{padding:'2px 6px'}}>{user?.id}</span></div>
          <div><span className="muted">Tenant:</span> <span className="code" style={{padding:'2px 6px'}}>{user?.tenant_id}</span></div>
        </div>
      </div>
      <div className="card"><h3 style={{marginTop:0}}>Permissions</h3>
        <div className="row">{(user?.permissions||[]).length ? (user?.permissions||[]).map(p=><span className="badge" key={p}>{p}</span>) : <span className="muted">No administrative permissions (standard user).</span>}</div>
      </div>
    </div>
  </AppShell>;
}
