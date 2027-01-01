'use client';
import Link from 'next/link';
import { KeyRound, MailCheck } from 'lucide-react';
import { Alert, AuthShell, Badge, Card } from '@/components/ui';

export default function RecoveryPage() {
  return (
    <AuthShell title="Account recovery" subtitle="Use the available recovery options to regain access.">
      <div className="stack">
        <Alert kind="info">If you lost access to your password, use the password reset flow. If you lost your authenticator app but have a recovery code, sign in with your password and enter the recovery code on the MFA step.</Alert>
        <Card title="Password recovery" description="Single-use reset link sent to your verified email address." action={<MailCheck size={20} className="text-sky-300" aria-hidden="true" />}>
          <Link className="btn secondary" href="/forgot-password">Go to password reset</Link>
        </Card>
        <Card title="MFA recovery code" description="Generated when you enable MFA. Each code can be used once." action={<KeyRound size={20} className="text-emerald-300" aria-hidden="true" />}>
          <p className="small muted mb-4">If you still have a valid recovery code, use it on the MFA screen during sign-in.</p>
          <Link className="btn secondary" href="/login">Sign in and use recovery code</Link>
        </Card>
        <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <Badge>Admin recovery</Badge>
          Support/admin recovery actions are performed through audited administrative procedures.
        </div>
      </div>
    </AuthShell>
  );
}
