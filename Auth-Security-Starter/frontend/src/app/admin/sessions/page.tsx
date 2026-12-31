'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

function Inner(){
  const sp = useSearchParams();
  const {token} = useAuth();
  const [userId,setUserId]=useState(sp.get('user_id')||''); const [items,setItems]=useState<any[]>([]); const [err,setErr]=useState<string|null>(null); const [msg,setMsg]=useState<string|null>(null);
  async function load(id=userId){ if(!token||!id) return; setErr(null); try{ const r=await AdminApi.userSessions(token,id); setItems(r.items||[]);} catch(e:any){ setErr(e.message);} }
  async function revoke(id:string){ if(!token) return; try{ await AdminApi.revokeUserSession(token,id); setMsg('Session revoked.'); await load(); } catch(e:any){ setErr(e.message);} }
  async function revokeAll(){ if(!token||!userId) return; if(!confirm('Revoke all sessions for this user?')) return; try{ const r=await AdminApi.revokeAllUserSessions(token,userId); setMsg(r.message); await load(); } catch(e:any){ setErr(e.message);} }
  return <AppShell title="Session management" subtitle="Inspect and revoke sessions for a specific user ID.">
    {err && <Alert kind="error">{err}</Alert>}
    {msg && <Alert kind="ok">{msg}</Alert>}
    <div className="card stack">
      <div className="row"><div style={{flex:1}}><Field label="User ID" value={userId} onChange={e=>setUserId(e.target.value)} placeholder="Paste a user ID from User management" /></div><div style={{marginTop:22}}><Button onClick={()=>load()}>Load sessions</Button></div></div>
      {items.length > 0 && <div className="space-between"><div className="muted small">{items.length} sessions</div><Button variant="danger" onClick={revokeAll}>Revoke all</Button></div>}
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>Device</th><th>IP</th><th>Created</th><th>Last seen</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {items.map((s:any)=>(<tr key={s.id}><td className="small" style={{maxWidth:320}}>{s.device_label || s.user_agent || '—'}</td><td className="small">{s.ip_address || '—'}</td><td className="small">{new Date(s.created_at).toLocaleString()}</td><td className="small">{new Date(s.last_seen_at).toLocaleString()}</td><td>{s.is_active ? <span className="badge ok">Active</span> : <span className="badge warn">{s.revoked_reason || 'Inactive'}</span>}</td><td>{s.is_active && <Button variant="secondary" onClick={()=>revoke(s.id)}>Revoke</Button>}</td></tr>))}
          {!items.length && <tr><td colSpan={6} className="muted">Enter a user ID to view sessions.</td></tr>}
        </tbody></table>
      </div>
    </div>
  </AppShell>;
}

export default function Page(){ return <Suspense fallback={<div className="container"><div className="card">Loading…</div></div>}><Inner/></Suspense>; }
