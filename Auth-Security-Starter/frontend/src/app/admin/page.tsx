'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminOverview(){
  const {token} = useAuth();
  const [stats,setStats]=useState<any>(null); const [err,setErr]=useState<string|null>(null);
  useEffect(()=>{ (async()=>{ if(!token) return; try{ setStats(await AdminApi.stats(token)); } catch(e:any){ setErr(e.message);} })(); }, [token]);
  return <AppShell title="Admin overview" subtitle="Real-time administrative metrics from the backend.">
    {err && <Alert kind="error">{err}</Alert>}
    <div className="grid grid-3">
      <div className="stat"><div className="muted small">Total users</div><div className="v">{stats?.total_users ?? '—'}</div></div>
      <div className="stat"><div className="muted small">Verified users</div><div className="v">{stats?.verified_users ?? '—'}</div></div>
      <div className="stat"><div className="muted small">Active sessions</div><div className="v">{stats?.active_sessions ?? '—'}</div></div>
      <div className="stat"><div className="muted small">Locked users</div><div className="v">{stats?.locked_users ?? '—'}</div></div>
      <div className="stat"><div className="muted small">MFA enabled</div><div className="v">{stats?.mfa_enabled_users ?? '—'}</div></div>
      <div className="stat"><div className="muted small">Roles</div><div className="v">{stats?.roles_count ?? '—'}</div></div>
    </div>
    <div className="card">
      <h3 style={{marginTop:0}}>Recent security events</h3>
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>IP</th></tr></thead>
        <tbody>
          {(stats?.recent_security_events||[]).map((e:any)=>(<tr key={e.id}><td className="small">{new Date(e.created_at).toLocaleString()}</td><td><span className="badge">{e.action}</span></td><td className="small">{e.actor_user_id || '—'}</td><td className="small">{e.ip_address || '—'}</td></tr>))}
          {!stats?.recent_security_events?.length && <tr><td colSpan={4} className="muted">No events yet.</td></tr>}
        </tbody></table>
      </div>
    </div>
  </AppShell>;
}
