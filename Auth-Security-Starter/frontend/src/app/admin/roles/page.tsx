'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminRoles(){
  const {token} = useAuth();
  const [roles,setRoles]=useState<any[]>([]); const [perms,setPerms]=useState<any[]>([]);
  const [name,setName]=useState(''); const [desc,setDesc]=useState(''); const [selected,setSelected]=useState<string[]>([]);
  const [editing,setEditing]=useState<any|null>(null);
  const [err,setErr]=useState<string|null>(null); const [msg,setMsg]=useState<string|null>(null);
  async function load(){ if(!token) return; try{ const [r,p]=await Promise.all([AdminApi.roles(token), AdminApi.permissions(token)]); setRoles(r.items||[]); setPerms(p.items||[]);} catch(e:any){ setErr(e.message);} }
  useEffect(()=>{ load(); }, [token]);
  function togglePerm(code:string){ setSelected(s=>s.includes(code)?s.filter(x=>x!==code):[...s,code]); }
  function startEdit(role:any){ setEditing(role); setName(role.name); setDesc(role.description||''); setSelected(role.permissions||[]); setErr(null); setMsg(null); window.scrollTo({top:0,behavior:'smooth'}); }
  function resetForm(){ setEditing(null); setName(''); setDesc(''); setSelected([]); }
  async function submit(e:React.FormEvent){ e.preventDefault(); if(!token) return; setErr(null); setMsg(null);
    try{
      if(editing){ await AdminApi.updateRole(token, editing.id, {description:desc, ...(editing.is_system?{}:{name, permissions:selected})}); setMsg('Role updated.'); }
      else { await AdminApi.createRole(token,{name, description:desc, permissions:selected}); setMsg('Role created.'); }
      resetForm(); await load();
    } catch(e:any){ setErr(e.message);} }
  async function remove(role:any){ if(!token) return; if(!confirm(`Delete role ${role.name}?`)) return; try{ await AdminApi.deleteRole(token, role.id); setMsg('Role deleted.'); await load(); } catch(e:any){ setErr(e.message);} }
  return <AppShell title="Roles & permissions" subtitle="Manage RBAC roles and permission assignments.">
    {err && <Alert kind="error">{err}</Alert>}
    {msg && <Alert kind="ok">{msg}</Alert>}
    <div className="grid grid-2">
      <div className="card">
        <h3 style={{marginTop:0}}>Existing roles</h3>
        <div className="stack">
          {roles.map((r:any)=>(<div key={r.id} className="card" style={{padding:16, background:'#10182b'}}>
            <div className="space-between"><div><strong>{r.name}</strong> {r.is_system && <span className="badge">system</span>}<div className="muted small">{r.description || '—'}</div></div>
              <div className="row">
                <Button variant="secondary" onClick={()=>startEdit(r)}>Edit</Button>
                {!r.is_system && <Button variant="danger" onClick={()=>remove(r)}>Delete</Button>}
              </div></div>
            <div className="row" style={{marginTop:10}}>{(r.permissions||[]).map((p:string)=><span className="badge" key={p}>{p}</span>)}{(!r.permissions||!r.permissions.length) && <span className="muted small">No permissions</span>}</div>
          </div>))}
          {!roles.length && <div className="muted">No roles found.</div>}
        </div>
      </div>
      <div className="card">
        <h3 style={{marginTop:0}}>{editing ? `Edit role: ${editing.name}` : 'Create role'}</h3>
        <form className="stack" onSubmit={submit}>
          <Field label="Role name" value={name} onChange={e=>setName(e.target.value)} required disabled={!!editing?.is_system} placeholder="support_admin" />
          <Field label="Description" value={desc} onChange={e=>setDesc(e.target.value)} />
          <div><div className="muted small" style={{marginBottom:8}}>Permissions{editing?.is_system ? ' (system role permissions are fixed)' : ''}</div>
            <div className="stack">{perms.map((p:any)=>(<label key={p.id} style={{display:'flex', gap:10, alignItems:'flex-start', color:'var(--text)'}}>
              <input type="checkbox" disabled={!!editing?.is_system} checked={selected.includes(p.code)} onChange={()=>togglePerm(p.code)} style={{width:18, marginTop:2}} />
              <span><div>{p.code}</div><div className="muted small">{p.description}</div></span>
            </label>))}</div>
          </div>
          <div className="row"><Button type="submit">{editing?'Save changes':'Create role'}</Button>{editing && <Button variant="secondary" type="button" onClick={resetForm}>Cancel</Button>}</div>
        </form>
      </div>
    </div>
  </AppShell>;
}
