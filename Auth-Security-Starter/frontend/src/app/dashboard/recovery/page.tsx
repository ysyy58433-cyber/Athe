'use client';
import Link from 'next/link';
import { AppShell, Alert } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function RecoverySettings(){
  const {user} = useAuth();
  return <AppShell title="Account recovery settings" subtitle="Recovery options available for this account.">
    <div className="stack">
      <Alert kind="info">Recovery options are based on real account state. No external identity provider is configured unless shown.</Alert>
      <div className="card"><h3 style={{marginTop:0}}>Password recovery</h3><p className="muted">Enabled via verified email. You can request a reset link from the sign-in screen.</p><Link className="btn secondary" href="/forgot-password">Request password reset</Link></div>
      <div className="card"><h3 style={{marginTop:0}}>MFA recovery codes</h3><p className="muted">Status: {user?.totp_enabled ? 'MFA is enabled. Recovery codes can be regenerated from the MFA page (this replaces old codes).' : 'MFA is not enabled. Enable MFA to receive recovery codes.'}</p><Link className="btn secondary" href="/dashboard/mfa">Manage MFA & recovery codes</Link></div>
      <div className="card"><h3 style={{marginTop:0}}>Connected authentication providers</h3><p className="muted">No OAuth/OIDC providers are configured on this deployment. Sign-in is available via local account credentials.</p></div>
    </div>
  </AppShell>;
}
