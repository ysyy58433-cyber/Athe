'use client';
import { useEffect, useState } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminAuditLogs() {
  const { token } = useAuth();
  const [items, setItems] = useState<any[]>([]); const [action, setAction] = useState('');
  const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(true);
  async function load(filter = action) {
    if (!token) return; setLoading(true); setErr(null);
    try { const r = await AdminApi.auditLogs(token, filter); setItems(r.items || []); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(''); }, [token]);
  return (
    <AppShell title="Audit logs" subtitle="Audit trail of authentication and administrative actions.">
      {err && <Alert kind="error">{err}</Alert>}
      <Card className="card-flush">
        <form className="row items-end gap-3 p-5 border-b border-[var(--line)]" onSubmit={e => { e.preventDefault(); load(); }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <Field label="Filter by action" value={action} onChange={e => setAction(e.target.value)} placeholder="auth.login_success" />
          </div>
          <div className="row">
            <Button type="submit" disabled={loading}><Filter size={15} aria-hidden="true" /> Filter</Button>
            <Button variant="secondary" type="button" onClick={() => { setAction(''); load(''); }}>Clear</Button>
            <Button variant="ghost" type="button" onClick={() => load()} aria-label="Refresh audit logs"><RefreshCw size={15} aria-hidden="true" /></Button>
          </div>
        </form>
        <Table headers={['Time', 'Action', 'Actor', 'Target', 'IP', 'Metadata']}>
          {items.map((e: any) => (
            <tr key={e.id}>
              <td className="small">{new Date(e.created_at).toLocaleString()}</td>
              <td><Badge tone="brand">{e.action}</Badge></td>
              <td className="small">{e.actor_user_id || '—'}</td>
              <td className="small">{e.target_user_id || '—'}</td>
              <td className="small">{e.ip_address || '—'}</td>
              <td className="small code" style={{ maxWidth: 340 }}>{e.metadata_json ? JSON.stringify(e.metadata_json) : '—'}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={6} className="py-10 text-center small muted">No audit logs found.</td></tr>}
        </Table>
      </Card>
    </AppShell>
  );
}
