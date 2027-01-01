'use client';
import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminRoles() {
  const { token } = useAuth();
  const [roles, setRoles] = useState<any[]>([]); const [perms, setPerms] = useState<any[]>([]);
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null);
  async function load() {
    if (!token) return;
    try { const [r, p] = await Promise.all([AdminApi.roles(token), AdminApi.permissions(token)]); setRoles(r.items || []); setPerms(p.items || []); }
    catch (e: any) { setErr(e.message); }
  }
  useEffect(() => { load(); }, [token]);
  function togglePerm(code: string) { setSelected(s => s.includes(code) ? s.filter(x => x !== code) : [...s, code]); }
  function startEdit(role: any) {
    setEditing(role); setName(role.name); setDesc(role.description || ''); setSelected(role.permissions || []);
    setErr(null); setMsg(null); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function resetForm() { setEditing(null); setName(''); setDesc(''); setSelected([]); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!token) return; setErr(null); setMsg(null);
    try {
      if (editing) {
        await AdminApi.updateRole(token, editing.id, { description: desc, ...(editing.is_system ? {} : { name, permissions: selected }) });
        setMsg('Role updated.');
      } else {
        await AdminApi.createRole(token, { name, description: desc, permissions: selected });
        setMsg('Role created.');
      }
      resetForm(); await load();
    } catch (e: any) { setErr(e.message); }
  }
  async function remove(role: any) {
    if (!token) return; if (!confirm(`Delete role ${role.name}?`)) return;
    try { await AdminApi.deleteRole(token, role.id); setMsg('Role deleted.'); await load(); } catch (e: any) { setErr(e.message); }
  }
  return (
    <AppShell title="Roles & permissions" subtitle="Manage RBAC roles and permission assignments.">
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <div className="grid grid-2">
        <Card title="Existing roles" description={`${roles.length} role${roles.length === 1 ? '' : 's'} configured`} className="stack">
          {roles.map((r: any) => (
            <div key={r.id} className="card card-subtle card-tight stack" style={{ gap: 10 }}>
              <div className="space-between">
                <div>
                  <strong>{r.name}</strong> {r.is_system && <Badge tone="brand">system</Badge>}
                  <div className="small muted">{r.description || '—'}</div>
                </div>
                <div className="row">
                  <Button variant="secondary" className="btn-sm" onClick={() => startEdit(r)}><Pencil size={13} aria-hidden="true" /> Edit</Button>
                  {!r.is_system && <Button variant="danger" className="btn-sm" onClick={() => remove(r)}><Trash2 size={13} aria-hidden="true" /> Delete</Button>}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {(r.permissions || []).map((p: string) => <Badge key={p} tone="brand">{p}</Badge>)}
                {(!r.permissions || !r.permissions.length) && <span className="small muted">No permissions</span>}
              </div>
            </div>
          ))}
          {!roles.length && <div className="small muted py-6 text-center">No roles found.</div>}
        </Card>
        <Card title={editing ? `Edit role: ${editing.name}` : 'Create role'} description="Permissions define the actions this role grants.">
          <form className="stack" onSubmit={submit}>
            <Field label="Role name" value={name} onChange={e => setName(e.target.value)} required disabled={!!editing?.is_system} placeholder="support_admin" />
            <Field label="Description" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Read-only auditor" />
            <div>
              <div className="small muted mb-2">Permissions{editing?.is_system ? ' (system role permissions are fixed)' : ''}</div>
              <div className="stack" style={{ gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {perms.map((p: any) => (
                  <label key={p.id} className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 hover:border-[var(--line-strong)]" style={{ marginBottom: 0, cursor: editing?.is_system ? 'not-allowed' : 'pointer' }}>
                    <input type="checkbox" disabled={!!editing?.is_system} checked={selected.includes(p.code)} onChange={() => togglePerm(p.code)} style={{ width: 17, height: 17, marginTop: 2 }} />
                    <span>
                      <span className="block font-mono text-xs font-semibold text-[var(--text)]">{p.code}</span>
                      <span className="block text-xs text-[var(--muted)]">{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="row"><Button type="submit">{editing ? 'Save changes' : 'Create role'}</Button>{editing && <Button variant="secondary" type="button" onClick={resetForm}>Cancel</Button>}</div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
