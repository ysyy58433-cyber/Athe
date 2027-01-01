'use client';
import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppShell, Alert, Button, Card, PasswordField } from '@/components/ui';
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
      <Card title="Change password" description="Use a unique, high-entropy password of at least 12 characters." className="max-w-[720px]">
        <form className="stack" onSubmit={onSubmit}>
          {err && <Alert kind="error">{err}</Alert>}
          {msg && <Alert kind="ok">{msg}</Alert>}
          <PasswordField label="Current password" type="password" value={currentPassword} onChange={e => setCurrent(e.target.value)} required autoComplete="current-password" />
          <PasswordField label="New password" type="password" value={newPassword} onChange={e => setNew(e.target.value)} required autoComplete="new-password" strength />
          <div className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
            Changing your password revokes all active sessions and requires sign-in again.
          </div>
          <div><Button disabled={loading} type="submit">{loading ? 'Updating…' : 'Change password'}</Button></div>
        </form>
      </Card>
    </AppShell>
  );
}
