'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { AppShell, Alert, Badge, Card, PageSkeleton, StatCard, Table } from '@/components/ui';
import { NumberTicker } from '@/components/ui/number-ticker';
import { useAuth } from '@/lib/auth-context';
import { AdminApi } from '@/lib/api';

export default function AdminOverview() {
  const { token } = useAuth();
  const [stats, setStats] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      if (!token) return;
      try { setStats(await AdminApi.stats(token)); }
      catch (e: any) { setErr(e.message); }
      finally { setLoading(false); }
    })();
  }, [token]);
  const metric = (value: any) => typeof value === 'number' ? <NumberTicker value={value} className="text-[var(--text)]" /> : (value ?? '—');
  return (
    <AppShell title="Admin overview" subtitle="Real-time administrative metrics from the backend.">
      {err && <Alert kind="error">{err}</Alert>}
      {loading ? <PageSkeleton /> : (
        <>
          <div className="grid grid-3">
            <StatCard label="Total users" value={metric(stats?.total_users)} hint="Registered accounts" icon={<Users size={17} />} />
            <StatCard label="Verified users" value={metric(stats?.verified_users)} hint="Completed email verification" icon={<UserCheck size={17} />} />
            <StatCard label="Active sessions" value={metric(stats?.active_sessions)} hint="Live authenticated sessions" icon={<Activity size={17} />} />
            <StatCard label="Locked users" value={metric(stats?.locked_users)} hint="Blocked by security policy" icon={<ShieldCheck size={17} />} />
            <StatCard label="MFA enabled" value={metric(stats?.mfa_enabled_users)} hint="Accounts with TOTP" icon={<ShieldCheck size={17} />} />
            <StatCard label="Roles" value={metric(stats?.roles_count)} hint="Configured RBAC roles" icon={<Users size={17} />} />
          </div>
          <Card title="Recent security events" description="Latest authentication and administrative activity." className="card-flush">
            <Table headers={['Time', 'Action', 'Actor', 'IP']}>
              {(stats?.recent_security_events || []).map((e: any) => (
                <tr key={e.id}>
                  <td className="small">{new Date(e.created_at).toLocaleString()}</td>
                  <td><Badge tone="brand">{e.action}</Badge></td>
                  <td className="small">{e.actor_user_id || '—'}</td>
                  <td className="small">{e.ip_address || '—'}</td>
                </tr>
              ))}
              {!stats?.recent_security_events?.length && <tr><td colSpan={4} className="py-10 text-center small muted">No events yet.</td></tr>}
            </Table>
          </Card>
          <div className="row">
            <Link className="btn secondary btn-sm" href="/admin/users">Manage users →</Link>
            <Link className="btn secondary btn-sm" href="/admin/roles">Roles &amp; permissions →</Link>
            <Link className="btn ghost btn-sm" href="/admin/audit-logs">Full audit trail →</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
