'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Activity, ArrowRight, ShieldCheck, UserCheck, Users } from 'lucide-react';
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
            <StatCard label="Total users" value={metric(stats?.total_users)} hint="Registered accounts" icon={<Users size={16} />} />
            <StatCard label="Verified users" value={metric(stats?.verified_users)} hint="Completed email verification" tone="ok" icon={<UserCheck size={16} />} />
            <StatCard label="Active sessions" value={metric(stats?.active_sessions)} hint="Live authenticated sessions" icon={<Activity size={16} />} />
            <StatCard label="Locked users" value={metric(stats?.locked_users)} hint="Blocked by security policy" tone="warn" icon={<ShieldCheck size={16} />} />
            <StatCard label="MFA enabled" value={metric(stats?.mfa_enabled_users)} hint="Accounts with TOTP" tone="ok" icon={<ShieldCheck size={16} />} />
            <StatCard label="Roles" value={metric(stats?.roles_count)} hint="Configured RBAC roles" icon={<Users size={16} />} />
          </div>

          {stats ? (
            <Card
              title="Recent security events"
              description="Latest authentication and administrative activity."
              icon={<Activity size={18} />}
              action={<Link className="btn ghost btn-sm" href="/admin/audit-logs">View full trail <ArrowRight size={13} aria-hidden="true" /></Link>}
              className="card-flush"
            >
              <Table headers={['Time', 'Action', 'Actor', 'IP address']}>
                {(stats?.recent_security_events || []).map((e: any) => (
                  <tr key={e.id}>
                    <td className="small whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
                    <td><Badge tone="brand" className="font-mono">{e.action}</Badge></td>
                    <td className="small font-mono text-xs">{e.actor_user_id || '—'}</td>
                    <td className="small font-mono text-xs">{e.ip_address || '—'}</td>
                  </tr>
                ))}
                {!stats?.recent_security_events?.length && <tr><td colSpan={4} className="py-12 text-center small muted">No events yet.</td></tr>}
              </Table>
            </Card>
          ) : (
            <Card title="Scoped administrative access" description="Your role has limited administrative visibility." icon={<ShieldCheck size={18} />}>
              <p className="small muted mt-0">Platform-wide user statistics require elevated permissions. You can still use the administrative sections permitted by your assigned roles.</p>
              <div className="row mt-4">
                <Link className="btn secondary btn-sm" href="/admin/audit-logs">Open audit logs</Link>
                <Link className="btn ghost btn-sm" href="/dashboard">Return to account overview</Link>
              </div>
            </Card>
          )}

          <div className="row">
            <Link className="btn secondary btn-sm" href="/admin/users">Manage users <ArrowRight size={13} aria-hidden="true" /></Link>
            <Link className="btn secondary btn-sm" href="/admin/roles">Roles &amp; permissions <ArrowRight size={13} aria-hidden="true" /></Link>
            <Link className="btn ghost btn-sm" href="/admin/system">System health</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
