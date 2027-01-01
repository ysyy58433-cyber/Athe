import { KeyRound, MailCheck, Shield } from 'lucide-react';
import Link from 'next/link';
import { Alert, AuthShell, Badge, SpotlightCard } from '@/components/ui';

export default function RecoveryPage() {
  return (
    <AuthShell title="Account recovery" subtitle="Use the available recovery options to regain access.">
      <div className="stack">
        <Alert kind="info">If you lost access to your password, use the password reset flow. If you lost your authenticator app but have a recovery code, sign in with your password and enter the recovery code on the MFA step.</Alert>
        <SpotlightCard
          title="Password recovery"
          description="Single-use reset link sent to your verified email address."
          icon={<MailCheck size={18} />}
        >
          <Link className="btn secondary w-full sm:w-auto" href="/forgot-password">Go to password reset</Link>
        </SpotlightCard>
        <SpotlightCard
          title="MFA recovery code"
          description="Generated when you enable MFA. Each code can be used once."
          icon={<KeyRound size={18} />}
        >
          <p className="small muted mb-4">If you still have a valid recovery code, use it on the MFA screen during sign-in.</p>
          <Link className="btn secondary w-full sm:w-auto" href="/login">Sign in and use recovery code</Link>
        </SpotlightCard>
        <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.45)] p-4 text-xs leading-relaxed text-[var(--muted)]">
          <Shield size={16} className="mt-0.5 shrink-0 text-sky-300" aria-hidden="true" />
          <div className="space-y-2">
            <Badge>Admin recovery</Badge>
            <p className="m-0">Support/admin recovery actions are performed through audited administrative procedures.</p>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
