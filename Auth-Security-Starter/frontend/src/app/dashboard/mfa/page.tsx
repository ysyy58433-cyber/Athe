'use client';
import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, PasswordField, SpotlightCard } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function MfaPage() {
  const { user, token, refreshMe } = useAuth();
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string; qr_code_data_url: string } | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [disablePw, setDisablePw] = useState(''); const [disableCode, setDisableCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function startSetup() {
    if (!token) return; setErr(null); setMsg(null); setLoading(true);
    try { const r = await SecurityApi.setup2fa(token); setSetup(r); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  async function confirm() {
    if (!token) return; setErr(null); setMsg(null); setLoading(true);
    try {
      const r = await SecurityApi.confirm2fa(token, confirmCode);
      setRecoveryCodes(r.recovery_codes || []); setSetup(null); setConfirmCode('');
      setMsg('MFA enabled. Save your recovery codes now.'); await refreshMe();
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  async function disable(e: React.FormEvent) {
    e.preventDefault(); if (!token) return; setErr(null); setMsg(null); setLoading(true);
    try {
      const r = await SecurityApi.disable2fa(token, { password: disablePw, code: disableCode || null });
      setMsg(r.message || 'MFA disabled.'); setDisablePw(''); setDisableCode(''); setRecoveryCodes([]); await refreshMe();
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  async function regen() {
    if (!token) return; setErr(null); setMsg(null); setLoading(true);
    try {
      const r = await SecurityApi.regenerateRecovery(token);
      setRecoveryCodes(r.recovery_codes || []); setMsg('Recovery codes regenerated. Old codes are no longer valid.');
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AppShell title="Multi-factor authentication" subtitle="Protect your account with a TOTP authenticator app and recovery codes.">
      {err && <Alert kind="error">{err}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}
      <div className="grid grid-2 items-start">
        <SpotlightCard
          title="Status"
          description="TOTP authenticator protection"
          icon={<KeyRound size={18} />}
          action={<Badge tone={user?.totp_enabled ? 'ok' : 'warn'} dot>{user?.totp_enabled ? 'Enabled' : 'Not enabled'}</Badge>}
        >
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>
              {user?.totp_enabled
                ? 'Authenticator verification is required after password sign-in. You can regenerate recovery codes or disable MFA below.'
                : 'MFA is not active yet. Set up an authenticator app to require a one-time code on every new sign-in.'}
            </p>
            {!user?.totp_enabled && !setup && (
              <div className="pt-1">
                <Button onClick={startSetup} disabled={loading}>
                  <KeyRound size={16} aria-hidden="true" />
                  {loading ? 'Preparing…' : 'Set up authenticator app'}
                </Button>
              </div>
            )}
            {setup && (
              <div className="stack rounded-xl border border-[var(--line)] bg-[rgba(7,11,20,0.35)] p-4">
                <Alert kind="info">Scan this QR code with Google Authenticator, Microsoft Authenticator, or any TOTP app, then enter the 6-digit code to confirm.</Alert>
                <div className="flex justify-center py-1">
                  <div className="rounded-2xl bg-white p-3 shadow-[0_0_40px_-12px_rgba(56,189,248,0.35)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={setup.qr_code_data_url} alt="TOTP QR code" width={196} height={196} />
                  </div>
                </div>
                <div>
                  <div className="small muted mb-1.5">Manual secret</div>
                  <div className="code text-center text-[13px] font-semibold tracking-wider text-sky-100">{setup.secret}</div>
                </div>
                <Field label="Authenticator code" value={confirmCode} onChange={e => setConfirmCode(e.target.value)} placeholder="123456" autoComplete="one-time-code" />
                <div className="row">
                  <Button onClick={confirm} disabled={loading || confirmCode.length < 6}>Confirm &amp; enable MFA</Button>
                  <Button variant="secondary" onClick={() => setSetup(null)}>Cancel</Button>
                </div>
              </div>
            )}
            {user?.totp_enabled && (
              <form className="stack rounded-xl border border-rose-400/20 bg-rose-500/[0.04] p-4" onSubmit={disable}>
                <div>
                  <h4 className="m-0 text-sm font-semibold text-[var(--text)]">Disable MFA</h4>
                  <p className="m-0 mt-1 text-xs text-[var(--muted)]">Requires your current password and an authenticator or recovery code.</p>
                </div>
                <PasswordField label="Current password" type="password" value={disablePw} onChange={e => setDisablePw(e.target.value)} required autoComplete="current-password" />
                <Field label="Current MFA/recovery code" value={disableCode} onChange={e => setDisableCode(e.target.value)} required autoComplete="one-time-code" />
                <div><Button variant="danger" type="submit" disabled={loading}>Disable MFA</Button></div>
              </form>
            )}
          </div>
        </SpotlightCard>

        <Card
          title="Recovery codes"
          description="Shown only when generated. Store them securely offline — each code works once."
          icon={<ShieldCheck size={18} />}
          action={user?.totp_enabled ? (
            <Button variant="secondary" size="sm" onClick={regen} disabled={loading}>Regenerate recovery codes</Button>
          ) : undefined}
        >
          <div className="stack">
            {recoveryCodes.length > 0 ? (
              <>
                <Alert kind="info">Copy or download these codes now. For your security, they are never shown again after you leave this page.</Alert>
                <div className="code text-center text-[13px] leading-7 tracking-wider text-[var(--text)]">{recoveryCodes.join('\n')}</div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[rgba(7,11,20,0.3)] px-5 py-10 text-center">
                <ShieldCheck size={28} className="mx-auto mb-3 text-[var(--subtle)]" aria-hidden="true" />
                <p className="small muted m-0">No recovery codes displayed. Generate them by enabling MFA or regenerating codes.</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
