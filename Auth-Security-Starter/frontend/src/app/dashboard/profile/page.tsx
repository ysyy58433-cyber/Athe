'use client';
import { AppShell, Alert, Badge, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <AppShell title="Profile" subtitle="Your account identity details.">
      <Card title="Identity" description="Profile information captured for this account.">
        <Alert kind="info">Profile name is captured at registration. Identity-critical changes should be handled through verified flows in a future release.</Alert>
        <div className="grid grid-2 mt-5" style={{ gap: 20 }}>
          <div>
            <div className="small muted">Full name</div>
            <div className="mt-1.5 font-medium">{user?.full_name || '—'}</div>
          </div>
          <div>
            <div className="small muted">Email</div>
            <div className="mt-1.5 font-medium">{user?.email}</div>
          </div>
          <div>
            <div className="small muted">Email verified</div>
            <div className="mt-1.5">{user?.is_email_verified ? <Badge tone="ok">Verified</Badge> : <Badge tone="warn">Not verified</Badge>}</div>
          </div>
          <div>
            <div className="small muted">Account active</div>
            <div className="mt-1.5">{user?.is_active ? <Badge tone="ok">Active</Badge> : <Badge tone="danger">Inactive</Badge>}</div>
          </div>
          <div>
            <div className="small muted">User ID</div>
            <div className="code mt-1.5">{user?.id}</div>
          </div>
          <div>
            <div className="small muted">Roles</div>
            <div className="row mt-1.5">{(user?.roles || []).length ? (user?.roles || []).map(r => <Badge key={r.id}>{r.name}</Badge>) : <span className="small muted">Standard user</span>}</div>
          </div>
        </div>
      </Card>
    </AppShell>
  );
}
