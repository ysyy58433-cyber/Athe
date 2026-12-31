'use client';
import Link from 'next/link';
import { Alert, AuthShell } from '@/components/ui';

export default function RecoveryPage(){
  return <AuthShell title="Account recovery" subtitle="Use the available recovery options to regain access.">
    <div className="stack">
      <Alert kind="info">If you lost access to your password, use the password reset flow. If you lost your authenticator app but have a recovery code, sign in with your password and enter the recovery code on the MFA step.</Alert>
      <div className="card" style={{background:'#10182b'}}>
        <h3 style={{marginTop:0}}>Password recovery</h3>
        <p className="muted">Request a single-use reset link sent to your verified email address.</p>
        <Link className="btn secondary" href="/forgot-password">Go to password reset</Link>
      </div>
      <div className="card" style={{background:'#10182b'}}>
        <h3 style={{marginTop:0}}>MFA recovery code</h3>
        <p className="muted">Recovery codes are generated when you enable MFA. Each code can be used once. If you still have a valid recovery code, use it on the MFA screen during sign-in.</p>
        <Link className="btn secondary" href="/login">Sign in and use recovery code</Link>
      </div>
      <div className="small muted">For security, support/admin recovery actions should be performed through audited administrative procedures.</div>
    </div>
  </AuthShell>;
}
