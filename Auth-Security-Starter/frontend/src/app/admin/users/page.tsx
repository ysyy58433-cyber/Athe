'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RefreshCw, Search, Users, X } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, PageSkeleton, Table } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

const PAGE_SIZE = 25;

export default function AdminUsers() {
  const { token } = useAuth();
  const [items, setItems] = useState<any[]>([]); const [q, setQ] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('');
  const [offset, setOffset] = useState(0); const [total, setTotal] = useState(0);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<any[]>([]);
  async function load() {
    if (!token) return; setLoading(true); setErr(null);
    try {
      const [u, r] = await Promise.all([
        AdminApi.users(token, q, activeFilter === '' ? null : activeFilter === 'true', PAGE_SIZE, offset),
        AdminApi.roles(token).catch(() => ({ items: [] })),
      ]);
      setItems(u.items || []); setTotal(u.total || 0); setRoles(r.items || []);
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [token, offset]);
  function search(e: React.FormEvent) { e.preventDefault(); setOffset(0); load(); }
  async function toggle(u: any) {
    if (!token) return;
    try { await AdminApi.setUserStatus(token, u.id, !u.is_active); setMsg(`User ${u.email} ${u.is_active ? 'deactivated' : 'activated'}.`); await load(); }
    catch (e: any) { setErr(e.message); }
  }
  async function assignRole(userId: string, roleId: string) {
    if (!token || !roleId) return;
    try { await AdminApi.assignRole(token, userId, roleId); setMsg('Role assigned.'); await load(); }
    catch (e: any) { setErr(e.message); }
  }
  async function removeRole(userId: string, roleId: string) {
    if (!token) return;
    try { await AdminApi.removeRole(token, userId, roleId); setMsg('Role removed.'); await load(); }
    catch (e: any) { setErr(e.message); }
  }
  return (
    <AppShell title="User management" subtitle="View users, activation state, MFA status, and role assignments.">
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <Card className="card-flush">
        <form className="row items-end gap-3 border-b border-[var(--line)] bg-[rgba(16,24,43,0.4)] p-5" onSubmit={search}>
          <div className="min-w-[210px] flex-1">
            <Field label="Filter by email" value={q} onChange={e => setQ(e.target.value)} placeholder="user@example.com" />
          </div>
          <div className="min-w-[150px]">
            <label htmlFor="active-filter">Account status</label>
            <select id="active-filter" value={activeFilter} onChange={e => { setActiveFilter(e.target.value); setOffset(0); }}>
              <option value="">All</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
          </div>
          <div className="row">
            <Button type="submit" disabled={loading}><Search size={15} aria-hidden="true" /> Search</Button>
            <Button variant="secondary" type="button" onClick={() => { setQ(''); setActiveFilter(''); setOffset(0); }}>Reset</Button>
          </div>
        </form>
        {loading ? <div className="p-5"><PageSkeleton /></div> : (
          <>
            <div className="space-between border-b border-[var(--line)] px-5 py-3 small muted">
              <span>{total} user{total === 1 ? '' : 's'} · Page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
              <Button variant="ghost" size="sm" onClick={load}><RefreshCw size={14} aria-hidden="true" /> Refresh</Button>
            </div>
            <Table headers={['User', 'Status', 'MFA', 'Roles', 'Actions']}>
              {items.map((u: any) => (
                <tr key={u.id}>
                  <td>
                    <div className="font-semibold">{u.full_name || u.email}</div>
                    <div className="small muted">{u.email}</div>
                    <div className="code mt-1.5 inline-block text-[10.5px] text-[var(--muted)]" style={{ padding: '2px 7px' }}>{u.id}</div>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 5 }}>
                      <Badge tone={u.is_active ? 'ok' : 'danger'}>{u.is_active ? 'Active' : 'Inactive'}</Badge>
                      <Badge tone={u.is_email_verified ? 'ok' : 'warn'}>{u.is_email_verified ? 'Verified' : 'Unverified'}</Badge>
                    </div>
                  </td>
                  <td><Badge tone={u.totp_enabled ? 'ok' : 'neutral'}>{u.totp_enabled ? 'Enabled' : 'Off'}</Badge></td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {(u.roles || []).map((r: any) => (
                        <span key={r.id} className="badge brand gap-1.5 pr-1.5">
                          {r.name}
                          <button
                            type="button"
                            aria-label={`Remove role ${r.name}`}
                            onClick={() => removeRole(u.id, r.id)}
                            className="inline-flex size-4 items-center justify-center rounded-full text-sky-200 hover:bg-rose-400/25 hover:text-rose-200"
                          >
                            <X size={11} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                      {!(u.roles || []).length && <span className="small muted">No roles</span>}
                    </div>
                    <select
                      className="mt-2.5"
                      defaultValue=""
                      aria-label={`Assign role to ${u.email}`}
                      onChange={e => { if (e.target.value) { assignRole(u.id, e.target.value); e.target.value = ''; } }}
                      style={{ maxWidth: 210, padding: '7px 30px 7px 10px', fontSize: 12 }}
                    >
                      <option value="">Assign role…</option>
                      {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <div className="stack" style={{ gap: 8 }}>
                      <Button variant="secondary" size="sm" onClick={() => toggle(u)}>{u.is_active ? 'Deactivate' : 'Activate'}</Button>
                      <Link href={`/admin/sessions?user_id=${encodeURIComponent(u.id)}`} className="small whitespace-nowrap text-xs">View sessions →</Link>
                    </div>
                  </td>
                </tr>
              ))}
              {!items.length && (
                <tr><td colSpan={5} className="py-12 text-center">
                  <Users size={24} className="mx-auto mb-2 text-[var(--subtle)]" aria-hidden="true" />
                  <span className="small muted">No users found.</span>
                </td></tr>
              )}
            </Table>
            <div className="space-between border-t border-[var(--line)] px-5 py-4">
              <span className="small muted">{total ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, total)} of ${total}` : '0 results'}</span>
              <div className="row">
                <Button variant="secondary" size="sm" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</Button>
                <Button variant="secondary" size="sm" disabled={loading || offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </AppShell>
  );
}
