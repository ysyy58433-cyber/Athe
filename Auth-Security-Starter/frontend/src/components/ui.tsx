'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { useAuth } from '@/lib/auth-context';

export function Alert({kind='info', children}:{kind?:'info'|'error'|'ok'; children:React.ReactNode}) {
  const cls = kind==='error' ? 'alert error' : kind==='ok' ? 'alert ok' : 'alert';
  return <div className={cls}>{children}</div>;
}
export function Field(props: React.InputHTMLAttributes<HTMLInputElement> & {label:string}) {
  const {label, ...rest} = props;
  const id = props.id || props.name || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return <div><label htmlFor={id}>{label}</label><input {...rest} id={id} name={props.name || id} /></div>;
}
export function Button(props: React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:'primary'|'secondary'|'danger'}) {
  const {variant='primary', className='', ...rest} = props;
  const cls = `btn ${variant==='secondary'?'secondary':variant==='danger'?'danger':''} ${className}`.trim();
  return <button {...rest} className={cls} />;
}

export function AppShell({title, subtitle, children}:{title:string; subtitle?:string; children:React.ReactNode}) {
  const {user, logout} = useAuth();
  const pathname = usePathname();
  const isAdmin = !!user?.is_superadmin || (user?.permissions||[]).some(p=>p.startsWith('users:')||p.startsWith('roles:')||p.startsWith('audit:'));
  const NavLink = ({href,label}:{href:string;label:string}) => <Link href={href} className={pathname===href?'active':''}>{label}</Link>;
  return (
    <div className="container">
      <div className="shell">
        <aside className="card sidebar">
          <div style={{fontWeight:700, marginBottom:4}}>{user?.full_name || user?.email || 'Account'}</div>
          <div className="muted small" style={{marginBottom:12}}>{user?.email}</div>
          <div className="group">Account</div>
          <Link href="/dashboard">Overview</Link>
          <Link href="/dashboard/profile">Profile</Link>
          <Link href="/dashboard/security">Password &amp; Security</Link>
          <Link href="/dashboard/mfa">Multi-factor auth</Link>
          <Link href="/dashboard/sessions">Active sessions</Link>
          <Link href="/dashboard/activity">Security activity</Link>
          <Link href="/dashboard/recovery">Account recovery</Link>
          {isAdmin && <><div className="group">Administration</div>
            <Link href="/admin">Admin overview</Link>
            <Link href="/admin/users">Users</Link>
            <Link href="/admin/roles">Roles &amp; permissions</Link>
            <Link href="/admin/sessions">Session management</Link>
            <Link href="/admin/audit-logs">Audit logs</Link>
            <Link href="/admin/system">System health</Link>
          </>}
          <div style={{marginTop:16}}>
            <button className="btn secondary" style={{width:'100%'}} onClick={() => logout().then(()=>{window.location.href='/login';})}>Sign out</button>
          </div>
        </aside>
        <main className="stack">
          <div className="space-between">
            <div>
              <h1 className="page-title">{title}</h1>
              {subtitle && <p className="page-sub">{subtitle}</p>}
            </div>
            <div className="nav">
              <NavLink href="/dashboard" label="Dashboard" />
              {isAdmin && <NavLink href="/admin" label="Admin" />}
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthShell({title, subtitle, children}:{title:string; subtitle?:string; children:React.ReactNode}) {
  return (
    <div className="container" style={{maxWidth:760, paddingTop:32}}>
      <div className="card">
        <div style={{marginBottom:18}}>
          <div className="badge">Athe Auth &amp; Security</div>
          <h1 className="page-title" style={{marginTop:12}}>{title}</h1>
          {subtitle && <p className="page-sub" style={{marginBottom:0}}>{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Loading() { return <div className="container"><div className="card muted">Loading…</div></div>; }
