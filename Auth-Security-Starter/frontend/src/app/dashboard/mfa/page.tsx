'use client';
import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card, Field, PasswordField } from '@/components/ui';
import { MagicCard } from '@/components/ui/magic-card';
import { ShineBorder } from '@/components/ui/shine-border';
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
      <div className="grid grid-2">
        <MagicCard className="rounded-2xl" gradientColor="#0ea5e9" gradientOpacity={0.12} gradientFrom="#38bdf8" gradientTo="#34d399">
          <div className="card relative rounded-2xl">
            <ShineBorder shineColor={['#38bdf8', '#34d399']} duration={16} />
            <div className="relative z-10 stack">
              <div className="card-head" style={{ marginBottom: 0 }}>
                <div>
                  <h3>Status</h3>
                  <p>TOTP authenticator protection</p>
                </div>
                <Badge tone={user?.totp_enabled ? 'ok' : 'warn'}>{user?.totp_enabled ? 'Enabled' : 'Not enabled'}</Badge>
              </div>
              <p className="small muted" style={{ margin: 0 }}>MFA is currently {user?.totp_enabled ? <Badge tone="ok">Enabled</Badge> : <Badge tone="warn">Not enabled</Badge>}.</p>
              {!user?.totp_enabled && !setup && (
                <div><Button onClick={startSetup} disabled={loading}><KeyRound size={16} aria-hidden="true" />{loading ? 'Preparing…' : 'Set up authenticator app'}</Button></div>
              )}
              {setup && <div className="stack">
                <Alert kind="info">Scan this QR code with Google Authenticator, Microsoft Authenticator, or any TOTP app, then enter the 6-digit code to confirm.</Alert>
                <div className="inline-block rounded-xl border border-[var(--line)] bg-white p-3 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={setup.qr_code_data_url} alt="TOTP QR code" width={208} height={208} />
                </div>
                <div>
                  <div className="small muted mb-1.5">Manual secret</div>
                  <div className="code">{setup.secret}</div>
                </div>
                <Field label="Authenticator code" value={confirmCode} onChange={e => setConfirmCode(e.target.value)} placeholder="123456" autoComplete="one-time-code" />
                <div className="row"><Button onClick={confirm} disabled={loading || confirmCode.length < 6}>Confirm &amp; enable MFA</Button><Button variant="secondary" onClick={() => setSetup(null)}>Cancel</Button></div>
              </div>}
              {user?.totp_enabled && (
                <form className="stack border-t border-[var(--line)] pt-5" onSubmit={disable}>
                  <h4 style={{ margin: 0 }}>Disable MFA</h4>
                  <PasswordField label="Current password" type="password" value={disablePw} onChange={e => setDisablePw(e.target.value)} required autoComplete="current-password" />
                  <Field label="Current MFA/recovery code" value={disableCode} onChange={e => setDisableCode(e.target.value)} required autoComplete="one-time-code" />
                  <div><Button variant="danger" type="submit" disabled={loading}>Disable MFA</Button></div>
                </form>
              )}
            </div>
          </div>
        </MagicCard>
        <Card title="Recovery codes" description="Shown only when generated. Store them securely. Each code works once." action={<ShieldCheck size={20} className="text-emerald-300" aria-hidden="true" />}>
          {user?.totp_enabled && <div className="mb-4"><Button variant="secondary" onClick={regen} disabled={loading}>Regenerate recovery codes</Button></div>}
          {recoveryCodes.length > 0 && <div className="code" style={{ whiteSpace: 'pre-wrap', letterSpacing: '0.08em' }}>{recoveryCodes.join('\n')}</div>}
          {!recoveryCodes.length && <div className="rounded-xl border border-dashed border-[var(--line-strong)] p-5 text-center small muted">No recovery codes displayed. Generate them by enabling MFA or regenerating codes.</div>}
        </Card>
      </div>
    </AppShell>
  );
}
