'use client';
import { useEffect, useState } from 'react';
import { Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, SpotlightCard } from '@/components/ui';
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
      <div className="grid grid-2 items-start">
        <Card title="Existing roles" description={`${roles.length} role${roles.length === 1 ? '' : 's'} configured`} icon={<ShieldCheck size={18} />} className="stack">
          {roles.map((r: any) => (
            <div key={r.id} className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.55)] p-4 stack transition-colors hover:border-[var(--line-strong)]" style={{ gap: 12 }}>
              <div className="space-between items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[14px] text-[var(--text)]">{r.name}</strong>
                    {r.is_system && <Badge tone="brand">system</Badge>}
                  </div>
                  <div className="small muted mt-1">{r.description || '—'}</div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Button variant="secondary" size="sm" onClick={() => startEdit(r)}><Pencil size={13} aria-hidden="true" /> Edit</Button>
                  {!r.is_system && <Button variant="danger" size="sm" onClick={() => remove(r)}><Trash2 size={13} aria-hidden="true" /> Delete</Button>}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {(r.permissions || []).map((p: string) => <Badge key={p} className="font-mono text-[11px]">{p}</Badge>)}
                {(!r.permissions || !r.permissions.length) && <span className="small muted">No permissions</span>}
              </div>
            </div>
          ))}
          {!roles.length && <div className="small muted py-8 text-center">No roles found.</div>}
        </Card>

        <SpotlightCard title={editing ? `Edit role: ${editing.name}` : 'Create role'} description="Permissions define the actions this role grants.">
          <form className="stack" onSubmit={submit}>
            <Field label="Role name" value={name} onChange={e => setName(e.target.value)} required disabled={!!editing?.is_system} placeholder="support_admin" />
            <Field label="Description" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Read-only auditor" />
            <div>
              <div className="small muted mb-2.5">Permissions{editing?.is_system ? ' (system role permissions are fixed)' : ` · ${selected.length} selected`}</div>
              <div className="stack rounded-xl border border-[var(--line)] bg-[rgba(7,11,20,0.35)] p-2.5 pr-2" style={{ gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {perms.map((p: any) => {
                  const checked = selected.includes(p.code);
                  return (
                    <label
                      key={p.id}
                      className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${checked ? 'border-sky-400/40 bg-sky-400/[0.07]' : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--line-strong)]'}`}
                      style={{ marginBottom: 0, cursor: editing?.is_system ? 'not-allowed' : 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        disabled={!!editing?.is_system}
                        checked={checked}
                        onChange={() => togglePerm(p.code)}
                        style={{ width: 17, height: 17, marginTop: 2 }}
                      />
                      <span className="min-w-0">
                        <span className="block break-all font-mono text-xs font-semibold text-[var(--text)]">{p.code}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[var(--muted)]">{p.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="row pt-1">
              <Button type="submit">{editing ? 'Save changes' : 'Create role'}</Button>
              {editing && <Button variant="secondary" type="button" onClick={resetForm}>Cancel</Button>}
            </div>
          </form>
        </SpotlightCard>
      </div>
    </AppShell>
  );
}
