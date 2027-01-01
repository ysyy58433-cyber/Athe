'use client';
import { useEffect, useState } from 'react';
import { MonitorSmartphone, RefreshCw } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, PageSkeleton, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi, type SessionRow } from '@/lib/api';

export default function SessionsPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<SessionRow[]>([]);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  async function load() {
    if (!token) return; setLoading(true); setErr(null);
    try { const r = await SecurityApi.sessions(token); setItems(r.items || []); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [token]);
  async function revoke(id: string) {
    if (!token) return; if (!confirm('Revoke this session?')) return;
    try { await SecurityApi.revokeSession(token, id); setMsg('Session revoked.'); await load(); } catch (e: any) { setErr(e.message); }
  }
  async function revokeAll() {
    if (!token) return; if (!confirm('Revoke all other sessions?')) return;
    try { await SecurityApi.revokeAll(token, true); setMsg('Other sessions revoked.'); await load(); } catch (e: any) { setErr(e.message); }
  }
  return (
    <AppShell title="Active sessions" subtitle="See where your account is signed in and revoke access.">
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      {loading ? <PageSkeleton /> : (
        <Card
          title="Session inventory"
          description="Revoking a session invalidates its refresh token immediately."
          action={<div className="row"><Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={14} aria-hidden="true" /> Refresh</Button><Button variant="danger" onClick={revokeAll} disabled={loading}>Revoke other sessions</Button></div>}
          className="card-flush"
        >
          <Table headers={['Device', 'IP', 'Last seen', 'Expires', 'Status', '']}>
            {items.map(s => (
              <tr key={s.id}>
                <td>
                  <div className="flex items-center gap-2 font-semibold">
                    <MonitorSmartphone size={15} className="text-sky-300" aria-hidden="true" />
                    {s.device_label || 'Session'} {s.is_current && <Badge tone="ok">Current</Badge>}
                  </div>
                  <div className="small muted mt-1 max-w-[340px] truncate">{s.user_agent || '—'}</div>
                </td>
                <td className="small">{s.ip_address || '—'}</td>
                <td className="small">{new Date(s.last_seen_at).toLocaleString()}</td>
                <td className="small">{new Date(s.expires_at).toLocaleString()}</td>
                <td>{s.is_active ? <Badge tone="ok">Active</Badge> : <Badge tone="warn">Revoked/Expired</Badge>}</td>
                <td>{s.is_active && !s.is_current && <Button variant="secondary" className="btn-sm" onClick={() => revoke(s.id)}>Revoke</Button>}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={6} className="py-10 text-center small muted">No sessions found.</td></tr>}
          </Table>
        </Card>
      )}
    </AppShell>
  );
}
