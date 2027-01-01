'use client';
import Link from 'next/link';
import { KeyRound, MailCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function RecoverySettings() {
  const { user } = useAuth();
  return (
    <AppShell title="Account recovery settings" subtitle="Recovery options available for this account.">
      <Alert kind="info">Recovery options are based on real account state. No external identity provider is configured unless shown.</Alert>
      <div className="grid grid-2">
        <Card title="Password recovery" description="Enabled via verified email." action={<MailCheck size={20} className="text-sky-300" aria-hidden="true" />}>
          <p className="small muted mb-4">You can request a single-use reset link from the sign-in screen.</p>
          <Link className="btn secondary" href="/forgot-password">Request password reset</Link>
        </Card>
        <Card title="MFA recovery codes" description="One-time codes for authenticator loss." action={<KeyRound size={20} className="text-emerald-300" aria-hidden="true" />}>
          <p className="small muted mb-4">{user?.totp_enabled ? 'MFA is enabled. Recovery codes can be regenerated from the MFA page (this replaces old codes).' : 'MFA is not enabled. Enable MFA to receive recovery codes.'}</p>
          <Link className="btn secondary" href="/dashboard/mfa">Manage MFA &amp; recovery codes</Link>
        </Card>
        <Card title="Connected authentication providers" description="External identity integrations." action={<Badge>Local credentials</Badge>}>
          <p className="small muted" style={{ margin: 0 }}>No OAuth/OIDC providers are configured on this deployment. Sign-in is available via local account credentials.</p>
        </Card>
      </div>
    </AppShell>
  );
}
