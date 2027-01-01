'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MonitorSmartphone,
  Shield,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { AnimatedShinyText } from '@/components/ui/animated-shiny-text';
import { BlurFade } from '@/components/ui/blur-fade';
import { MagicCard } from '@/components/ui/magic-card';
import { ScrollProgress } from '@/components/ui/scroll-progress';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import { ShineBorder } from '@/components/ui/shine-border';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="Athe Auth & Security home">
      <span className="inline-flex size-9 items-center justify-center rounded-[10px] border border-sky-400/30 bg-gradient-to-br from-sky-400/25 to-cyan-500/5 text-sky-300 shadow-[0_0_24px_-8px_rgba(56,189,248,0.8)]">
        <ShieldCheck size={19} strokeWidth={2.1} aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[15px] font-bold tracking-tight text-[var(--text)]">Athe</span>
        {!compact && <span className="text-[11px] font-medium text-[var(--muted)]">Auth &amp; Security</span>}
      </span>
    </Link>
  );
}

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'error' | 'ok'; children: React.ReactNode }) {
  const cls = kind === 'error' ? 'alert error' : kind === 'ok' ? 'alert ok' : 'alert';
  const Icon = kind === 'error' ? AlertCircle : kind === 'ok' ? CheckCircle2 : Info;
  return (
    <div className={cls} role={kind === 'error' ? 'alert' : 'status'} aria-live={kind === 'error' ? 'assertive' : 'polite'}>
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Field({
  label,
  hint,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = rest.id || rest.name || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      <input {...rest} id={id} name={rest.name || id} aria-describedby={hint ? `${id}-hint` : rest['aria-describedby']} />
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

export function PasswordField({
  label,
  hint,
  strength = false,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; strength?: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = rest.id || rest.name || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const value = String(rest.value ?? '');
  const score = [/[a-z]/.test(value) && /[A-Z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value), value.length >= 12]
    .filter(Boolean).length;
  const labels = ['Use 12+ characters with upper/lowercase, number, and symbol', 'Add mixed case', 'Add a number', 'Add a symbol', 'Strong password'];
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          {...rest}
          id={id}
          name={rest.name || id}
          type={visible ? 'text' : 'password'}
          className="pr-11"
          aria-describedby={hint || strength ? `${id}-hint` : rest['aria-describedby']}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
      {strength && (
        <>
          <div className="strength-meter" data-score={score} aria-hidden="true"><span /><span /><span /><span /></div>
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--muted)]">{labels[score]}</p>
        </>
      )}
      {!strength && hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  if (variant === 'primary') {
    return (
      <ShimmerButton
        {...rest}
        className={`min-h-[40px] text-sm font-semibold disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
        shimmerColor="#bae6fd"
        shimmerDuration="3.5s"
        borderRadius="10px"
        background="linear-gradient(135deg, #0ea5e9, #0284c7)"
      >
        {children}
      </ShimmerButton>
    );
  }
  const cls = `btn ${variant === 'secondary' ? 'secondary' : variant === 'danger' ? 'danger' : 'ghost'} ${className}`.trim();
  return <button {...rest} className={cls}>{children}</button>;
}

export function Badge({ tone = 'neutral', children, className = '' }: {
  tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={`badge ${tone === 'neutral' ? '' : tone} ${className}`.trim()}>{children}</span>;
}

export function Card({ title, description, action, children, className = '' }: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || action) && (
        <div className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, icon }: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="stat">
      <div className="space-between">
        <div className="k">{label}</div>
        {icon && <span className="text-sky-400/70" aria-hidden="true">{icon}</span>}
      </div>
      <div className="v">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="space-between" style={{ marginBottom: 22 }}>
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="py-10 text-center text-sm text-[var(--muted)]">{children}</div>;
}

const accountNav = [
  { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
  { href: '/dashboard/profile', label: 'Profile', Icon: User },
  { href: '/dashboard/security', label: 'Password & Security', Icon: Lock },
  { href: '/dashboard/mfa', label: 'Multi-factor auth', Icon: KeyRound },
  { href: '/dashboard/sessions', label: 'Active sessions', Icon: MonitorSmartphone },
  { href: '/dashboard/activity', label: 'Security activity', Icon: Activity },
  { href: '/dashboard/recovery', label: 'Account recovery', Icon: Shield },
];

const adminNav = [
  { href: '/admin', label: 'Admin overview', Icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', Icon: Users },
  { href: '/admin/roles', label: 'Roles & permissions', Icon: ShieldCheck },
  { href: '/admin/sessions', label: 'Session management', Icon: MonitorSmartphone },
  { href: '/admin/audit-logs', label: 'Audit logs', Icon: Activity },
  { href: '/admin/system', label: 'System health', Icon: Activity },
];

export function AppShell({ title, subtitle, actions, children }: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = !!user?.is_superadmin || (user?.permissions || []).some(p => p.startsWith('users:') || p.startsWith('roles:') || p.startsWith('audit:'));
  const initials = (user?.full_name || user?.email || 'U').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('');

  const navSection = (label: string, items: typeof accountNav) => (
    <>
      <div className="group">{label}</div>
      {items.map(({ href, label: itemLabel, Icon }) => (
        <Link key={href} href={href} className={pathname === href ? 'active' : ''} onClick={() => setMenuOpen(false)} aria-current={pathname === href ? 'page' : undefined}>
          <Icon size={16} aria-hidden="true" />
          <span>{itemLabel}</span>
        </Link>
      ))}
    </>
  );

  return (
    <>
      <ScrollProgress className="h-[2px] bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400" />
      <header className="topbar">
        <div className="row">
          <button
            type="button"
            className="btn ghost btn-sm app-header-mobile-toggle"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMenuOpen(v => !v)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
          <BrandMark compact />
        </div>
        <div className="row">
          <span className="badge brand hidden sm:inline-flex">Secure session</span>
          <span className="small muted hidden sm:inline">{user?.email}</span>
        </div>
      </header>
      <div className="container">
        <div className="shell">
          <aside id="app-sidebar" className={`card sidebar card-tight ${menuOpen ? 'open' : ''}`}>
            <div className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-sky-400/30 bg-sky-400/10 text-sm font-bold text-sky-300">
                {initials || 'U'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[var(--text)]">{user?.full_name || 'Account'}</div>
                <div className="truncate text-xs text-[var(--muted)]">{user?.email}</div>
              </div>
            </div>
            <nav aria-label="Main navigation">
              {navSection('Account', accountNav)}
              {isAdmin && navSection('Administration', adminNav)}
            </nav>
            <div className="mt-5 border-t border-[var(--line)] pt-4">
              <button
                type="button"
                className="btn secondary"
                style={{ width: '100%' }}
                onClick={() => logout().then(() => { window.location.href = '/login'; })}
              >
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </aside>
          <main id="main-content" className="min-w-0">
            <PageHeader title={title} subtitle={subtitle} actions={actions} />
            <div className="stack">{children}</div>
            <footer className="site-footer">© 2026 Athe Auth &amp; Security · All authentication actions are audited.</footer>
          </main>
        </div>
      </div>
    </>
  );
}

export function AuthShell({ title, subtitle, children, asideTitle = 'Identity, engineered for trust.', asideCopy = 'A standalone authentication and security control plane you can deploy and integrate into your own applications.' }: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  asideTitle?: string;
  asideCopy?: string;
}) {
  return (
    <div className="auth-layout">
      <aside className="auth-aside" aria-label="About Athe Auth & Security">
        <AnimatedGridPattern
          numSquares={24}
          maxOpacity={0.16}
          duration={4}
          repeatDelay={0.8}
          className="text-sky-300/40 [mask-image:linear-gradient(to_bottom_right,white,transparent_75%)]"
        />
        <div className="relative z-10">
          <BrandMark />
        </div>
        <div className="relative z-10 max-w-md">
          <div className="eyebrow mb-4">
            <AnimatedShinyText className="text-sky-300">Standalone identity platform</AnimatedShinyText>
          </div>
          <h2 className="mb-4 text-3xl font-bold tracking-tight lg:text-4xl">{asideTitle}</h2>
          <p className="mb-8 text-[15px] text-[var(--muted)]">{asideCopy}</p>
          <ul className="space-y-3 text-sm text-[#c8d6ea]">
            {[
              'Refresh token rotation with reuse detection',
              'TOTP multi-factor auth and one-time recovery codes',
              'Session inventory, RBAC, and immutable audit logs',
            ].map(item => (
              <li key={item} className="flex items-center gap-3">
                <span className="flex size-5 items-center justify-center rounded-full bg-emerald-400/12 text-emerald-300">
                  <CheckCircle2 size={14} aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative z-10 text-xs text-[#6f829e]">© 2026 Athe Auth &amp; Security</div>
      </aside>
      <div className="auth-panel" id="main-content">
        <BlurFade duration={0.3} offset={8} className="auth-form-card">
          <div className="mb-6 lg:hidden"><BrandMark /></div>
          <MagicCard
            className="card rounded-2xl"
            gradientColor="#0ea5e9"
            gradientOpacity={0.14}
            gradientFrom="#38bdf8"
            gradientTo="#34d399"
          >
            <div className="relative rounded-2xl p-7 sm:p-8">
              <ShineBorder shineColor={['#38bdf8', '#34d399', '#0ea5e9']} duration={18} />
              <div className="mb-6">
                <Badge tone="brand">Athe Auth &amp; Security</Badge>
                <h1 className="page-title mt-4">{title}</h1>
                {subtitle && <p className="page-sub mt-2">{subtitle}</p>}
              </div>
              {children}
            </div>
          </MagicCard>
          <p className="mt-5 text-center text-xs text-[#6f829e]">Protected by audited authentication controls.</p>
        </BlurFade>
      </div>
    </div>
  );
}

export function Loading() {
  return (
    <div className="container" role="status" aria-live="polite">
      <div className="card max-w-md mx-auto mt-16 stack">
        <div className="row">
          <span className="skeleton size-9 rounded-full" />
          <div className="flex-1 stack" style={{ gap: 8 }}>
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-3 w-1/2" />
          </div>
        </div>
        <div className="muted small">Loading…</div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="stack" aria-hidden="true">
      <div className="grid grid-4">
        {[0, 1, 2, 3].map(i => <div key={i} className="stat"><div className="skeleton h-3 w-1/2" /><div className="skeleton h-8 w-2/3 mt-3" /></div>)}
      </div>
      <div className="card stack">
        <div className="skeleton h-4 w-1/3" />
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-full" />
      </div>
    </div>
  );
}
