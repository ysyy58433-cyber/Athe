'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminAuditLogs(){
  const {token} = useAuth();
  const [items,setItems]=useState<any[]>([]); const [action,setAction]=useState(''); const [err,setErr]=useState<string|null>(null);
  async function load(){ if(!token) return; setErr(null); try{ const r=await AdminApi.auditLogs(token,action); setItems(r.items||[]);} catch(e:any){ setErr(e.message);} }
  useEffect(()=>{ load(); }, [token]);
  return <AppShell title="Audit logs" subtitle="Audit trail of authentication and administrative actions.">
    {err && <Alert kind="error">{err}</Alert>}
    <div className="card">
      <div className="row" style={{marginBottom:12}}><div style={{flex:1}}><Field label="Filter by action" value={action} onChange={e=>setAction(e.target.value)} placeholder="auth.login_success" /></div><div style={{marginTop:22}} className="row"><Button onClick={load}>Filter</Button><Button variant="secondary" onClick={()=>{setAction('');}}>Clear</Button></div></div>
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>Time</th><th>Action</th><th>Actor</th><th>Target</th><th>IP</th><th>Metadata</th></tr></thead>
        <tbody>
          {items.map((e:any)=>(<tr key={e.id}><td className="small">{new Date(e.created_at).toLocaleString()}</td><td><span className="badge">{e.action}</span></td><td className="small">{e.actor_user_id || '—'}</td><td className="small">{e.target_user_id || '—'}</td><td className="small">{e.ip_address || '—'}</td><td className="small code" style={{maxWidth:340}}>{e.metadata_json ? JSON.stringify(e.metadata_json) : '—'}</td></tr>))}
          {!items.length && <tr><td colSpan={6} className="muted">No audit logs found.</td></tr>}
        </tbody></table>
      </div>
    </div>
  </AppShell>;
}
