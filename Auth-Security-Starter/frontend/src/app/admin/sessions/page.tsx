'use client';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, Loading, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

function Inner() {
  const sp = useSearchParams();
  const { token } = useAuth();
  const [userId, setUserId] = useState(sp.get('user_id') || '');
  const [items, setItems] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  async function load(id = userId) {
    if (!token || !id) return; setErr(null);
    try { const r = await AdminApi.userSessions(token, id); setItems(r.items || []); }
    catch (e: any) { setErr(e.message); }
  }
  async function revoke(id: string) {
    if (!token) return;
    try { await AdminApi.revokeUserSession(token, id); setMsg('Session revoked.'); await load(); } catch (e: any) { setErr(e.message); }
  }
  async function revokeAll() {
    if (!token || !userId) return; if (!confirm('Revoke all sessions for this user?')) return;
    try { const r = await AdminApi.revokeAllUserSessions(token, userId); setMsg(r.message); await load(); } catch (e: any) { setErr(e.message); }
  }
  return (
    <AppShell title="Session management" subtitle="Inspect and revoke sessions for a specific user ID.">
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <Card className="card-flush">
        <form className="row items-end gap-3 p-5 border-b border-[var(--line)]" onSubmit={e => { e.preventDefault(); load(); }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <Field label="User ID" value={userId} onChange={e => setUserId(e.target.value)} placeholder="Paste a user ID from User management" />
          </div>
          <div><Button type="submit"><Search size={15} aria-hidden="true" /> Load sessions</Button></div>
        </form>
        {items.length > 0 && (
          <div className="space-between px-5 py-3 small muted">
            <span>{items.length} session{items.length === 1 ? '' : 's'}</span>
            <Button variant="danger" className="btn-sm" onClick={revokeAll}>Revoke all</Button>
          </div>
        )}
        <Table headers={['Device', 'IP', 'Created', 'Last seen', 'Status', '']}>
          {items.map((s: any) => (
            <tr key={s.id}>
              <td className="small" style={{ maxWidth: 320 }}>{s.device_label || s.user_agent || '—'}</td>
              <td className="small">{s.ip_address || '—'}</td>
              <td className="small">{new Date(s.created_at).toLocaleString()}</td>
              <td className="small">{new Date(s.last_seen_at).toLocaleString()}</td>
              <td>{s.is_active ? <Badge tone="ok">Active</Badge> : <Badge tone="warn">{s.revoked_reason || 'Inactive'}</Badge>}</td>
              <td>{s.is_active && <Button variant="secondary" className="btn-sm" onClick={() => revoke(s.id)}>Revoke</Button>}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan={6} className="py-10 text-center small muted">Enter a user ID to view sessions.</td></tr>}
        </Table>
      </Card>
    </AppShell>
  );
}
export default function Page() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
