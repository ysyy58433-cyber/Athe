'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi, type SessionRow } from '@/lib/api';

export default function SessionsPage(){
  const {token} = useAuth();
  const [items,setItems]=useState<SessionRow[]>([]); const [err,setErr]=useState<string|null>(null); const [msg,setMsg]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function load(){ if(!token) return; setLoading(true); setErr(null); try{ const r=await SecurityApi.sessions(token); setItems(r.items||[]);} catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  useEffect(()=>{ load(); }, [token]);
  async function revoke(id:string){ if(!token) return; if(!confirm('Revoke this session?')) return; try{ await SecurityApi.revokeSession(token,id); setMsg('Session revoked.'); await load(); } catch(e:any){ setErr(e.message);} }
  async function revokeAll(){ if(!token) return; if(!confirm('Revoke all other sessions?')) return; try{ await SecurityApi.revokeAll(token,true); setMsg('Other sessions revoked.'); await load(); } catch(e:any){ setErr(e.message);} }
  return <AppShell title="Active sessions" subtitle="See where your account is signed in and revoke access.">
    {err && <Alert kind="error">{err}</Alert>}
    {msg && <Alert kind="ok">{msg}</Alert>}
    <div className="card">
      <div className="space-between" style={{marginBottom:12}}>
        <div className="muted small">Current session is marked. Revoking a session invalidates its refresh token.</div>
        <div className="row"><Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button><Button variant="danger" onClick={revokeAll} disabled={loading}>Revoke other sessions</Button></div>
      </div>
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>Device</th><th>IP</th><th>Last seen</th><th>Expires</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {items.map(s=>(<tr key={s.id}>
            <td><div style={{fontWeight:600}}>{s.device_label || 'Session'} {s.is_current && <span className="badge ok">Current</span>}</div><div className="muted small" style={{maxWidth:360, overflow:'hidden', textOverflow:'ellipsis'}}>{s.user_agent || '—'}</div></td>
            <td>{s.ip_address || '—'}</td>
            <td className="small">{new Date(s.last_seen_at).toLocaleString()}</td>
            <td className="small">{new Date(s.expires_at).toLocaleString()}</td>
            <td>{s.is_active ? <span className="badge ok">Active</span> : <span className="badge warn">Revoked/Expired</span>}</td>
            <td>{s.is_active && !s.is_current && <Button variant="secondary" onClick={()=>revoke(s.id)}>Revoke</Button>}</td>
          </tr>))}
          {!items.length && <tr><td colSpan={6} className="muted">No sessions found.</td></tr>}
        </tbody></table>
      </div>
    </div>
  </AppShell>;
}
