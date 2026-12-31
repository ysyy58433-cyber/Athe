'use client';
import { AppShell, Alert } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
export default function ProfilePage(){
  const {user} = useAuth();
  return <AppShell title="Profile" subtitle="Your account identity details.">
    <div className="card stack">
      <Alert kind="info">Profile name is captured at registration. Identity-critical changes should be handled through verified flows in a future release.</Alert>
      <div className="grid grid-2">
        <div><div className="muted small">Full name</div><div style={{marginTop:6}}>{user?.full_name || '—'}</div></div>
        <div><div className="muted small">Email</div><div style={{marginTop:6}}>{user?.email}</div></div>
        <div><div className="muted small">Email verified</div><div style={{marginTop:6}}>{user?.is_email_verified ? <span className="badge ok">Verified</span> : <span className="badge warn">Not verified</span>}</div></div>
        <div><div className="muted small">Account active</div><div style={{marginTop:6}}>{user?.is_active ? <span className="badge ok">Active</span> : <span className="badge danger">Inactive</span>}</div></div>
      </div>
    </div>
  </AppShell>;
}
