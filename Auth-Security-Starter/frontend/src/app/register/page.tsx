'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AuthApi } from '@/lib/api';
import { Alert, AuthShell, Button, Disclosure, Field, PasswordField } from '@/components/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', tenant_name: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: string, v: string) => setForm(s => ({ ...s, [k]: v }));
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try {
      const r = await AuthApi.register({ email: form.email, password: form.password, full_name: form.full_name, tenant_name: form.tenant_name || null });
      setMsg(`Account created for ${r.user.email}. Check your email for a verification link before signing in.`);
      setTimeout(() => router.push('/login'), 1200);
    } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  return (
    <AuthShell
      title="Create account"
      subtitle="Passwords must be at least 12 characters and include upper/lowercase, number, and symbol."
    >
      <form className="stack" onSubmit={onSubmit}>
        {err && <Alert kind="error">{err}</Alert>}
        {msg && <Alert kind="ok"><span>{msg}</span></Alert>}
        <Field label="Full name" name="full_name" value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Ada Lovelace" autoComplete="name" />
        <Field label="Email" name="email" type="email" value={form.email} onChange={e => set('email', e.target.value)} required autoComplete="email" placeholder="you@company.com" />
        <PasswordField label="Password" name="password" value={form.password} onChange={e => set('password', e.target.value)} required autoComplete="new-password" strength />
        <Disclosure label="Organization (optional)">
          <Field label="Organization name (optional; used in multi-tenant mode)" name="tenant_name" value={form.tenant_name} onChange={e => set('tenant_name', e.target.value)} />
        </Disclosure>
        <Button variant="shimmer" disabled={loading} type="submit" className="w-full min-h-11">
          {loading ? 'Creating…' : 'Create account'}
          {!loading && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>
      <div className="mt-6 border-t border-[var(--line)] pt-5 text-center text-xs text-[var(--muted)]">
        Already have an account? <Link href="/login" className="font-semibold text-[#7dd3fc] hover:text-sky-200">Sign in</Link>
      </div>
    </AuthShell>
  );
}
