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
  const signedInCount = items.filter(s => s.is_active).length;
  return (
    <AppShell
      title="Active sessions"
      subtitle="See where your account is signed in and revoke access."
      actions={
        <div className="row">
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}><RefreshCw size={14} aria-hidden="true" /> Refresh</Button>
          <Button variant="danger" onClick={revokeAll} disabled={loading}>Revoke other sessions</Button>
        </div>
      }
    >
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      {loading ? <PageSkeleton /> : (
        <Card
          title="Session inventory"
          description="Revoking a session invalidates its refresh token immediately."
          icon={<MonitorSmartphone size={18} />}
          className="card-flush"
        >
          <div className="border-b border-[var(--line)] bg-[rgba(7,11,20,0.25)] px-6 py-3 text-xs text-[var(--muted)]">
            {signedInCount} signed-in device{signedInCount === 1 ? '' : 's'} · {items.length} session{items.length === 1 ? '' : 's'} recorded
          </div>
          <Table headers={['Device', 'IP address', 'Last seen', 'Expires', 'Status', '']}>
            {items.map(s => (
              <tr key={s.id}>
                <td>
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <MonitorSmartphone size={15} className="text-sky-300" aria-hidden="true" />
                    <span>{s.device_label || 'Session'}</span>
                    {s.is_current && <Badge tone="brand">Current</Badge>}
                  </div>
                  <div className="small muted mt-1 max-w-[320px] truncate" title={s.user_agent}>{s.user_agent || '—'}</div>
                </td>
                <td className="small font-mono text-xs">{s.ip_address || '—'}</td>
                <td className="small whitespace-nowrap">{new Date(s.last_seen_at).toLocaleString()}</td>
                <td className="small whitespace-nowrap">{new Date(s.expires_at).toLocaleString()}</td>
                <td>{s.is_active ? <Badge tone="ok">Active</Badge> : <Badge tone="neutral">Revoked/Expired</Badge>}</td>
                <td>{s.is_active && !s.is_current && <Button variant="secondary" size="sm" onClick={() => revoke(s.id)}>Revoke</Button>}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={6} className="py-12 text-center small muted">No sessions found.</td></tr>}
          </Table>
        </Card>
      )}
    </AppShell>
  );
}
