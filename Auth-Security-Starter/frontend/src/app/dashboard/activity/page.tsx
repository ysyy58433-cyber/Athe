'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function ActivityPage(){
  const {token} = useAuth();
  const [items,setItems]=useState<any[]>([]); const [err,setErr]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function load(){ if(!token) return; setLoading(true); setErr(null); try{ const r=await SecurityApi.events(token,100,0); setItems(r.items||[]);} catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  useEffect(()=>{ load(); }, [token]);
  return <AppShell title="Security activity" subtitle="Recent security events for your account (from real audit records).">
    {err && <Alert kind="error">{err}</Alert>}
    <div className="card">
      <div className="space-between" style={{marginBottom:12}}><div className="muted small">Showing your own audit events.</div><Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button></div>
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>Time</th><th>Action</th><th>IP</th><th>Metadata</th></tr></thead>
        <tbody>
          {items.map((e:any)=>(<tr key={e.id}><td className="small">{new Date(e.created_at).toLocaleString()}</td><td><span className="badge">{e.action}</span></td><td className="small">{e.ip_address || '—'}</td><td className="small code" style={{maxWidth:420}}>{e.metadata_json ? JSON.stringify(e.metadata_json) : '—'}</td></tr>))}
          {!items.length && <tr><td colSpan={4} className="muted">No security events yet.</td></tr>}
        </tbody></table>
      </div>
    </div>
  </AppShell>;
}
