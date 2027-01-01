'use client';
import Link from 'next/link';
import { useState } from 'react';
import { KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { AppShell, Alert, Button, Card, PasswordField, SpotlightCard } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AuthApi } from '@/lib/api';

export default function SecurityPage() {
  const { token, logout } = useAuth();
  const [currentPassword, setCurrent] = useState(''); const [newPassword, setNew] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); if (!token) return; setLoading(true); setErr(null); setMsg(null);
    try {
      const r = await AuthApi.changePassword(token, { current_password: currentPassword, new_password: newPassword });
      setMsg(r.message || 'Password changed.');
      setTimeout(async () => { await logout(); window.location.href = '/login'; }, 1200);
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AppShell title="Password & security" subtitle="Change your password and review security-sensitive settings.">
      <div className="grid grid-2 items-start">
        <SpotlightCard title="Change password" description="Use a unique, high-entropy password of at least 12 characters." icon={<Lock size={18} />}>
          <form className="stack" onSubmit={onSubmit}>
            {err && <Alert kind="error">{err}</Alert>}
            {msg && <Alert kind="ok">{msg}</Alert>}
            <PasswordField label="Current password" type="password" value={currentPassword} onChange={e => setCurrent(e.target.value)} required autoComplete="current-password" />
            <PasswordField label="New password" type="password" value={newPassword} onChange={e => setNew(e.target.value)} required autoComplete="new-password" strength />
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3.5 text-xs leading-relaxed text-amber-100/90">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
              Changing your password revokes all active sessions and requires sign-in again.
            </div>
            <div className="flex justify-end">
              <Button disabled={loading} type="submit">{loading ? 'Updating…' : 'Change password'}</Button>
            </div>
          </form>
        </SpotlightCard>
        <Card title="Additional protection" description="Strengthen your account against credential theft." icon={<KeyRound size={18} />}>
          <p className="small muted leading-relaxed">
            Passwords protect the first factor. Enable multi-factor authentication so a password alone is never enough to sign in to your account.
          </p>
          <ul className="mt-4 space-y-2.5 text-xs text-[var(--muted)]">
            <li className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> Six-digit TOTP codes that rotate every 30 seconds</li>
            <li className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> Ten single-use recovery codes for backup access</li>
            <li className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> Audited enrollment, regeneration, and disable events</li>
          </ul>
          <div className="mt-6 border-t border-[var(--line)] pt-4">
            <Link href="/dashboard/mfa" className="btn secondary">Manage multi-factor authentication</Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
