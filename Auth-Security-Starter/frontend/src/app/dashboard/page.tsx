'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, CircleAlert, KeyRound, MailCheck, MonitorSmartphone, Shield, ShieldCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Card, PageSkeleton, SpotlightCard, StatCard } from '@/components/ui';
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar';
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
  const checks = [
    { label: 'Email address verified', detail: 'Confirms ownership of your email inbox', done: !!user?.is_email_verified, weight: 30 },
    { label: 'Multi-factor authentication', detail: 'Adds a TOTP authenticator layer to sign-in', done: !!user?.totp_enabled, weight: 50 },
    { label: 'Account in good standing', detail: 'Account is active and not administratively disabled', done: !!user?.is_active, weight: 20 },
  ];
  const score = checks.reduce((sum, c) => sum + (c.done ? c.weight : 0), 0);

  return (
    <AppShell title="Account overview" subtitle="Your identity, security posture, and recent session status.">
      {err && <Alert kind="error">{err}</Alert>}
      {loading ? <PageSkeleton /> : (
        <>
          <div className="grid grid-4">
            <StatCard
              label="Email status"
              value={user?.is_email_verified ? 'Verified' : 'Unverified'}
              hint={user?.is_email_verified ? 'Sign-in active' : 'Verification required'}
              tone={user?.is_email_verified ? 'ok' : 'warn'}
              icon={<MailCheck size={16} />}
            />
            <StatCard
              label="MFA"
              value={user?.totp_enabled ? 'Enabled' : 'Off'}
              hint={user?.totp_enabled ? 'TOTP protection active' : 'Recommended to enable'}
              tone={user?.totp_enabled ? 'ok' : 'warn'}
              icon={<KeyRound size={16} />}
            />
            <StatCard label="Active sessions" value={active} hint="Signed-in devices" tone="brand" icon={<MonitorSmartphone size={16} />} />
            <StatCard label="Roles" value={(user?.roles || []).length} hint="Assigned access roles" icon={<Shield size={16} />} />
          </div>

          <div className="grid grid-2">
            <SpotlightCard
              title="Security readiness"
              description="Calculated from your live account security settings."
              icon={<ShieldCheck size={18} />}
              action={<Badge tone={score >= 80 ? 'ok' : score >= 50 ? 'warn' : 'danger'}>{score >= 80 ? 'Strong' : 'Action recommended'}</Badge>}
            >
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="gauge-pct shrink-0" role="img" aria-label={`Security readiness score: ${score} out of 100`}>
                  <AnimatedCircularProgressBar
                    value={score}
                    min={0}
                    max={100}
                    gaugePrimaryColor="#38bdf8"
                    gaugeSecondaryColor="rgba(148, 163, 184, 0.15)"
                    className="size-40 text-3xl font-bold text-[var(--text)]"
                  />
                </div>
                <ul className="w-full flex-1 space-y-3 text-left">
                  {checks.map(c => (
                    <li key={c.label} className="flex items-start gap-2.5">
                      {c.done
                        ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />
                        : <CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />}
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text)]">{c.label}</div>
                        <div className="text-xs leading-snug text-[var(--subtle)]">{c.done ? `+${c.weight} points` : `${c.detail} (+${c.weight} points)`}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </SpotlightCard>

            <Card
              title="Identity snapshot"
              description="Identity details associated with your account."
              icon={<Shield size={18} />}
              action={<Badge tone={user?.is_active ? 'ok' : 'danger'} dot>{user?.is_active ? 'Active' : 'Inactive'}</Badge>}
            >
              <dl className="stack small" style={{ gap: 11 }}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
                  <dt className="muted">Name</dt><dd className="m-0 font-medium">{user?.full_name || '—'}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
                  <dt className="muted">Email</dt><dd className="m-0 font-medium">{user?.email}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="muted">User ID</dt><dd className="code m-0 px-2 py-1 text-[11px]">{user?.id}</dd>
                </div>
              </dl>
              <div className="mt-5 border-t border-[var(--line)] pt-4">
                <div className="eyebrow mb-3">Security shortcuts</div>
                <div className="row">
                  <Link className="btn secondary btn-sm" href="/dashboard/mfa"><KeyRound size={14} aria-hidden="true" /> MFA settings</Link>
                  <Link className="btn secondary btn-sm" href="/dashboard/sessions"><MonitorSmartphone size={14} aria-hidden="true" /> Active sessions</Link>
                  <Link className="btn ghost btn-sm" href="/dashboard/activity"><Activity size={14} aria-hidden="true" /> Activity</Link>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
