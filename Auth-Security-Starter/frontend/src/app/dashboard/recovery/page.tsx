'use client';
import Link from 'next/link';
import { Globe, KeyRound, MailCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Card } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function RecoverySettings() {
  const { user } = useAuth();
  return (
    <AppShell title="Account recovery settings" subtitle="Recovery options available for this account.">
      <Alert kind="info">Recovery options are based on real account state. No external identity provider is configured unless shown.</Alert>
      <div className="grid grid-2">
        <Card
          title="Password recovery"
          description="Enabled via verified email."
          icon={<MailCheck size={18} />}
          action={<Badge tone={user?.is_email_verified ? 'ok' : 'warn'}>{user?.is_email_verified ? 'Available' : 'Verify email first'}</Badge>}
        >
          <p className="small muted mb-5 leading-relaxed">You can request a single-use reset link from the sign-in screen. Reset links expire quickly and invalidate all existing sessions once used.</p>
          <Link className="btn secondary" href="/forgot-password">Request password reset</Link>
        </Card>
        <Card
          title="MFA recovery codes"
          description="One-time codes for authenticator loss."
          icon={<KeyRound size={18} />}
          action={<Badge tone={user?.totp_enabled ? 'ok' : 'neutral'}>{user?.totp_enabled ? 'MFA enabled' : 'MFA off'}</Badge>}
        >
          <p className="small muted mb-5 leading-relaxed">
            {user?.totp_enabled
              ? 'MFA is enabled. Recovery codes can be regenerated from the MFA page (this replaces old codes).'
              : 'MFA is not enabled. Enable MFA to receive recovery codes.'}
          </p>
          <Link className="btn secondary" href="/dashboard/mfa">Manage MFA &amp; recovery codes</Link>
        </Card>
        <Card
          title="Connected authentication providers"
          description="External identity integrations."
          icon={<Globe size={18} />}
          action={<Badge>Local credentials</Badge>}
          className="md:col-span-2"
        >
          <p className="small muted m-0">No OAuth/OIDC providers are configured on this deployment. Sign-in is available via local account credentials.</p>
        </Card>
      </div>
    </AppShell>
  );
}
