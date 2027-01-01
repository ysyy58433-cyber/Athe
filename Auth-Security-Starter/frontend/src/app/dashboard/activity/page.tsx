'use client';
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, PageSkeleton, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function ActivityPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<any[]>([]); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  async function load() {
    if (!token) return; setLoading(true); setErr(null);
    try { const r = await SecurityApi.events(token, 100, 0); setItems(r.items || []); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [token]);
  return (
    <AppShell title="Security activity" subtitle="Recent security events for your account (from real audit records).">
      {err && <Alert kind="error">{err}</Alert>}
      {loading ? <PageSkeleton /> : (
        <Card
          title="Audit trail"
          description="Showing your own audit events."
          action={<Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={14} aria-hidden="true" /> Refresh</Button>}
          className="card-flush"
        >
          <Table headers={['Time', 'Action', 'IP', 'Metadata']}>
            {items.map((e: any) => (
              <tr key={e.id}>
                <td className="small">{new Date(e.created_at).toLocaleString()}</td>
                <td><Badge tone="brand">{e.action}</Badge></td>
                <td className="small">{e.ip_address || '—'}</td>
                <td className="small code" style={{ maxWidth: 420 }}>{e.metadata_json ? JSON.stringify(e.metadata_json) : '—'}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={4} className="py-10 text-center small muted">No security events yet.</td></tr>}
          </Table>
        </Card>
      )}
    </AppShell>
  );
}
