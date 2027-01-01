'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Activity, KeyRound, MailCheck, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Card, PageSkeleton, StatCard } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function Dashboard() {
  const { user, token } = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      if (!token) return;
      try { const r = await SecurityApi.sessions(token); setSessions(r.items || []); }
      catch (e: any) { setErr(e.message); }
      finally { setLoading(false); }
    })();
  }, [token]);
  const active = sessions.filter(s => s.is_active).length;
  return (
    <AppShell title="Account overview" subtitle="Your identity, security posture, and recent session status.">
      {err && <Alert kind="error">{err}</Alert>}
      {loading ? <PageSkeleton /> : (
        <>
          <div className="grid grid-4">
            <StatCard label="Email status" value={user?.is_email_verified ? 'Verified' : 'Unverified'} hint={user?.is_email_verified ? 'Sign-in active' : 'Verification required'} icon={<MailCheck size={17} />} />
            <StatCard label="MFA" value={user?.totp_enabled ? 'Enabled' : 'Off'} hint={user?.totp_enabled ? 'TOTP protection active' : 'Recommended'} icon={<KeyRound size={17} />} />
            <StatCard label="Active sessions" value={active} hint="Signed-in devices" icon={<MonitorSmartphone size={17} />} />
            <StatCard label="Roles" value={(user?.roles || []).length} hint="Assigned access roles" icon={<ShieldCheck size={17} />} />
          </div>
          <div className="grid grid-2">
            <Card title="Profile" description="Identity details associated with your account." action={<Badge tone={user?.is_active ? 'ok' : 'danger'}>{user?.is_active ? 'Active' : 'Inactive'}</Badge>}>
              <dl className="stack small" style={{ gap: 12 }}>
                <div className="space-between"><dt className="muted">Name</dt><dd style={{ margin: 0 }}>{user?.full_name || '—'}</dd></div>
                <div className="space-between"><dt className="muted">Email</dt><dd style={{ margin: 0 }}>{user?.email}</dd></div>
                <div className="space-between"><dt className="muted">User ID</dt><dd className="code" style={{ padding: '3px 8px' }}>{user?.id}</dd></div>
                <div className="space-between"><dt className="muted">Tenant</dt><dd className="code" style={{ padding: '3px 8px' }}>{user?.tenant_id}</dd></div>
              </dl>
            </Card>
            <Card title="Permissions" description="Effective administrative permissions from your roles.">
              <div className="row mb-5">{(user?.permissions || []).length
                ? (user?.permissions || []).map(p => <Badge key={p} tone="brand">{p}</Badge>)
                : <span className="small muted">No administrative permissions (standard user).</span>}
              </div>
              <div className="border-t border-[var(--line)] pt-4">
                <div className="eyebrow mb-3">Security shortcuts</div>
                <div className="row">
                  <Link className="btn secondary btn-sm" href="/dashboard/mfa"><KeyRound size={14} aria-hidden="true" /> MFA settings</Link>
                  <Link className="btn secondary btn-sm" href="/dashboard/sessions"><MonitorSmartphone size={14} aria-hidden="true" /> Active sessions</Link>
                  <Link className="btn ghost btn-sm" href="/dashboard/activity"><Activity size={14} aria-hidden="true" /> Security activity</Link>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
