'use client';
import { User } from 'lucide-react';
import { AppShell, Alert, Badge, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <AppShell title="Profile" subtitle="Your account identity details.">
      <Card
        title="Identity"
        description="Profile information captured for this account."
        icon={<User size={18} />}
        className="max-w-[860px]"
      >
        <div className="grid grid-2" style={{ gap: 22 }}>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">Full name</div>
            <div className="mt-1.5 font-semibold text-[var(--text)]">{user?.full_name || '—'}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">Email</div>
            <div className="mt-1.5 break-all font-semibold text-[var(--text)]">{user?.email}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">Email verified</div>
            <div className="mt-2">{user?.is_email_verified ? <Badge tone="ok" dot>Verified</Badge> : <Badge tone="warn" dot>Not verified</Badge>}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">Account active</div>
            <div className="mt-2">{user?.is_active ? <Badge tone="ok" dot>Active</Badge> : <Badge tone="danger" dot>Inactive</Badge>}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">User ID</div>
            <div className="code mt-2 text-[11.5px]">{user?.id}</div>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.5)] p-4">
            <div className="small muted">Tenant</div>
            <div className="code mt-2 text-[11.5px]">{user?.tenant_id}</div>
          </div>
        </div>
        <div className="mt-6 border-t border-[var(--line)] pt-5">
          <div className="small muted mb-2.5">Assigned roles</div>
          <div className="row">{(user?.roles || []).length ? (user?.roles || []).map(r => <Badge key={r.id} tone="brand">{r.name}</Badge>) : <span className="small muted">Standard user (no administrative roles)</span>}</div>
        </div>
        <div className="mt-6"><Alert kind="info">Profile name is captured at registration. Identity-critical changes should be handled through verified flows.</Alert></div>
      </Card>
    </AppShell>
  );
}
