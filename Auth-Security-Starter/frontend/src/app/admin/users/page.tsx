'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

const PAGE_SIZE = 25;

export default function AdminUsers(){
  const {token} = useAuth();
  const [items,setItems]=useState<any[]>([]); const [q,setQ]=useState('');
  const [activeFilter,setActiveFilter]=useState<string>('');
  const [offset,setOffset]=useState(0); const [total,setTotal]=useState(0);
  const [err,setErr]=useState<string|null>(null); const [msg,setMsg]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  const [roles,setRoles]=useState<any[]>([]);
  async function load(){ if(!token) return; setLoading(true); setErr(null);
    try{
      const [u,r]=await Promise.all([
        AdminApi.users(token, q, activeFilter===''?null:activeFilter==='true', PAGE_SIZE, offset),
        AdminApi.roles(token).catch(()=>({items:[]}))
      ]);
      setItems(u.items||[]); setTotal(u.total||0); setRoles(r.items||[]);
    } catch(e:any){ setErr(e.message); } finally{ setLoading(false); } }
  useEffect(()=>{ load(); }, [token, offset]);
  function search(e:React.FormEvent){ e.preventDefault(); setOffset(0); load(); }
  async function toggle(u:any){ if(!token) return; try{ await AdminApi.setUserStatus(token,u.id,!u.is_active); setMsg(`User ${u.email} ${u.is_active?'deactivated':'activated'}.`); await load(); } catch(e:any){ setErr(e.message);} }
  async function assignRole(userId:string, roleId:string){ if(!token||!roleId) return; try{ await AdminApi.assignRole(token,userId,roleId); setMsg('Role assigned.'); await load(); } catch(e:any){ setErr(e.message);} }
  async function removeRole(userId:string, roleId:string){ if(!token) return; try{ await AdminApi.removeRole(token,userId,roleId); setMsg('Role removed.'); await load(); } catch(e:any){ setErr(e.message);} }
  return <AppShell title="User management" subtitle="View users, activation state, MFA status, and role assignments.">
    {err && <Alert kind="error">{err}</Alert>}
    {msg && <Alert kind="ok">{msg}</Alert>}
    <div className="card">
      <form className="row" style={{marginBottom:12}} onSubmit={search}>
        <div style={{flex:1, minWidth:200}}><Field label="Filter by email" value={q} onChange={e=>setQ(e.target.value)} placeholder="user@example.com" /></div>
        <div style={{minWidth:150}}><label htmlFor="active-filter">Account status</label>
          <select id="active-filter" value={activeFilter} onChange={e=>{setActiveFilter(e.target.value); setOffset(0);}}>
            <option value="">All</option><option value="true">Active</option><option value="false">Inactive</option>
          </select>
        </div>
        <div style={{marginTop:22}} className="row"><Button type="submit" disabled={loading}>Search</Button><Button variant="secondary" type="button" onClick={()=>{setQ('');setActiveFilter('');setOffset(0);}}>Reset</Button></div>
      </form>
      <div className="muted small" style={{marginBottom:10}}>{total} user{total===1?'':'s'} · Page {Math.floor(offset/PAGE_SIZE)+1} of {Math.max(1, Math.ceil(total/PAGE_SIZE))}</div>
      <div style={{overflowX:'auto'}}>
        <table className="table"><thead><tr><th>User</th><th>Status</th><th>MFA</th><th>Roles</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map((u:any)=>(<tr key={u.id}>
            <td><div style={{fontWeight:600}}>{u.full_name || u.email}</div><div className="muted small">{u.email}</div><div className="muted small">{u.id}</div></td>
            <td>{u.is_active ? <span className="badge ok">Active</span> : <span className="badge danger">Inactive</span>} {u.is_email_verified ? <span className="badge ok">Verified</span> : <span className="badge warn">Unverified</span>}</td>
            <td>{u.totp_enabled ? <span className="badge ok">Enabled</span> : <span className="badge">Off</span>}</td>
            <td>
              <div className="row">{(u.roles||[]).map((r:any)=><span key={r.id} className="badge">{r.name} <button style={{marginLeft:6, background:'none', border:'none', color:'#ffb8c2', cursor:'pointer'}} onClick={()=>removeRole(u.id,r.id)} title="Remove role">×</button></span>)}</div>
              <div className="row" style={{marginTop:8}}>
                <select defaultValue="" onChange={e=>{ if(e.target.value) { assignRole(u.id,e.target.value); e.target.value=''; } }} style={{maxWidth:220}}>
                  <option value="">Assign role…</option>
                  {roles.map((r:any)=><option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
            </td>
            <td><div className="stack" style={{gap:8}}><Button variant="secondary" onClick={()=>toggle(u)}>{u.is_active?'Deactivate':'Activate'}</Button><a href={`/admin/sessions?user_id=${encodeURIComponent(u.id)}`} className="small">View sessions</a></div></td>
          </tr>))}
          {!items.length && <tr><td colSpan={5} className="muted">No users found.</td></tr>}
        </tbody></table>
      </div>
      <div className="row" style={{marginTop:14}}>
        <Button variant="secondary" disabled={loading || offset===0} onClick={()=>setOffset(Math.max(0,offset-PAGE_SIZE))}>Previous</Button>
        <Button variant="secondary" disabled={loading || offset+PAGE_SIZE>=total} onClick={()=>setOffset(offset+PAGE_SIZE)}>Next</Button>
      </div>
    </div>
  </AppShell>;
}
