'use client';
import { useEffect, useState } from 'react';
import { Activity, Filter, RefreshCw } from 'lucide-react';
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
      <Card
        title="Audit records"
        description={loading ? 'Loading audit events…' : `Showing ${items.length} record${items.length === 1 ? '' : 's'}.`}
        icon={<Activity size={18} />}
        className="card-flush"
      >
        <form className="row items-end gap-3 border-b border-[var(--line)] bg-[rgba(16,24,43,0.4)] p-5" onSubmit={e => { e.preventDefault(); load(); }}>
          <div className="min-w-[220px] flex-1">
            <Field label="Filter by action" value={action} onChange={e => setAction(e.target.value)} placeholder="auth.login_success" />
          </div>
          <div className="row">
            <Button type="submit" disabled={loading}><Filter size={15} aria-hidden="true" /> Filter</Button>
            <Button variant="secondary" type="button" onClick={() => { setAction(''); load(''); }}>Clear</Button>
            <Button variant="ghost" type="button" onClick={() => load()} aria-label="Refresh audit logs"><RefreshCw size={15} aria-hidden="true" /></Button>
          </div>
        </form>
        <Table headers={['Time', 'Action', 'Actor', 'Target', 'IP address', 'Metadata']}>
          {items.map((e: any) => (
            <tr key={e.id}>
              <td className="small whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
              <td><Badge tone="brand" className="font-mono">{e.action}</Badge></td>
              <td className="small font-mono text-xs">{e.actor_user_id || '—'}</td>
              <td className="small font-mono text-xs">{e.target_user_id || '—'}</td>
              <td className="small font-mono text-xs">{e.ip_address || '—'}</td>
              <td className="font-mono text-xs text-[var(--muted)]" style={{ maxWidth: 340, overflowWrap: 'anywhere' }}>{e.metadata_json ? JSON.stringify(e.metadata_json) : '—'}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={6} className="py-12 text-center small muted">No audit logs found.</td></tr>}
        </Table>
      </Card>
    </AppShell>
  );
}
