'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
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
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { AnimatedShinyText } from '@/components/ui/animated-shiny-text';
import { BlurFade } from '@/components/ui/blur-fade';
import { MagicCard } from '@/components/ui/magic-card';
import { ScrollProgress } from '@/components/ui/scroll-progress';
import { ShimmerButton } from '@/components/ui/shimmer-button';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="Athe Auth & Security home">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-sky-400/30 bg-gradient-to-br from-sky-400/25 to-cyan-500/5 text-sky-300 shadow-[0_0_24px_-8px_rgba(56,189,248,0.8)]">
        <ShieldCheck size={19} strokeWidth={2.1} aria-hidden="true" />
      </span>
      <span className="brand-text">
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
      <div className="min-w-0 flex-1">{children}</div>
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
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--subtle)]">{hint}</p>}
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
          aria-label={visible ? 'Hide characters' : 'Show characters'}
          aria-controls={id}
          title={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--text)] lg:right-1.5 lg:size-8"
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
      {strength && (
        <>
          <div className="strength-meter" data-score={score} aria-hidden="true"><span /><span /><span /><span /></div>
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--subtle)]">{labels[score]}</p>
        </>
      )}
      {!strength && hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--subtle)]">{hint}</p>}
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'shimmer';
  size?: 'sm' | 'md' | 'lg';
}) {
  if (variant === 'shimmer') {
    return (
      <ShimmerButton
        {...rest}
        type={type}
        className={cn(
          'min-h-10 gap-2 px-4 py-0 text-sm font-semibold text-[#04131d] transition-transform duration-200 hover:brightness-105 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none motion-reduce:hover:brightness-100',
          size === 'sm' && 'min-h-8 px-3 text-[13px]',
          size === 'lg' && 'min-h-12 px-6 text-[15px]',
          className,
        )}
        shimmerColor="#ffffff"
        shimmerDuration="3.4s"
        shimmerSize="0.06em"
        borderRadius="10px"
        background="linear-gradient(135deg, #38bdf8, #22d3ee)"
      >
        {children}
      </ShimmerButton>
    );
  }
  const variantCls = variant === 'secondary' ? 'secondary' : variant === 'danger' ? 'danger' : variant === 'ghost' ? 'ghost' : '';
  const sizeCls = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';
  return (
    <button type={type} {...rest} className={cn('btn', variantCls, sizeCls, className)}>
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', dot = false, children, className = '' }: {
  tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`badge ${tone === 'neutral' ? '' : tone} ${className}`.trim()}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Card({ title, description, icon, action, children, className = '' }: {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('card', className)}>
      {(title || action || description) && (
        <div className="card-head">
          <div className={icon ? 'flex min-w-0 items-start gap-3' : 'min-w-0'}>
            {icon && <span className="icon-chip mt-0.5" aria-hidden="true">{icon}</span>}
            <div className="min-w-0">
              {title && <h3>{title}</h3>}
              {description && <p>{description}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function SpotlightCard({
  title,
  description,
  icon,
  action,
  children,
  className = '',
  gradientOpacity = 0.1,
}: {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  gradientOpacity?: number;
}) {
  return (
    <MagicCard
      className={cn('rounded-2xl', className)}
      gradientColor="#38bdf8"
      gradientOpacity={gradientOpacity}
      gradientSize={280}
      gradientFrom="#38bdf8"
      gradientTo="#34d399"
    >
      <div className="relative p-6">
        {(title || action || description) && (
          <div className="card-head">
            <div className={icon ? 'flex min-w-0 items-start gap-3' : 'min-w-0'}>
              {icon && <span className="icon-chip mt-0.5" aria-hidden="true">{icon}</span>}
              <div className="min-w-0">
                {title && <h3>{title}</h3>}
                {description && <p>{description}</p>}
              </div>
            </div>
            {action}
          </div>
        )}
        {children}
      </div>
    </MagicCard>
  );
}

export function StatCard({ label, value, hint, icon, tone = 'brand' }: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'brand' | 'ok' | 'warn' | 'danger';
}) {
  const toneCls = tone === 'brand' ? '' : tone;
  return (
    <div className="stat">
      <div className="space-between gap-2">
        <div className="k">{label}</div>
        {icon && (
          <span className={`icon-chip ${toneCls} size-8 rounded-lg`} aria-hidden="true">
            {icon}
          </span>
        )}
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
    <div className="space-between mb-6">
      <div className="min-w-0">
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
        <thead>
          <tr>{headers.map((h, i) => <th key={`${h}-${i}`} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-[var(--line-strong)] px-4 py-10 text-center text-sm text-[var(--muted)]">{children}</div>;
}

export function Disclosure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="disclosure">
      <summary>
        <span>{label}</span>
        <ChevronDown size={15} className="chevron shrink-0 text-[var(--subtle)]" aria-hidden="true" />
      </summary>
      <div className="p-4">{children}</div>
    </details>
  );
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
  const toggleRef = useRef<HTMLButtonElement>(null);

  const isAdmin = !!user?.is_superadmin || (user?.permissions || []).some(p => p.startsWith('users:') || p.startsWith('roles:') || p.startsWith('audit:') || p.startsWith('sessions:') || p.startsWith('security:manage'));
  const initials = (user?.full_name || user?.email || 'U').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('');

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onMqChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    if (!mq.matches) document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    mq.addEventListener('change', onMqChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      mq.removeEventListener('change', onMqChange);
    };
  }, [menuOpen]);

  const navSection = (label: string, items: typeof accountNav) => (
    <div key={label}>
      <div className="group">{label}</div>
      {items.map(({ href, label: itemLabel, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={cn('sidebar-nav-link', active && 'active')}
            onClick={() => setMenuOpen(false)}
            aria-current={active ? 'page' : undefined}
          >
            {active && (
              <motion.span
                layoutId="app-nav-active"
                className="pointer-events-none absolute inset-0 rounded-[9px] border border-sky-400/25 bg-sky-400/12"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <Icon size={16} className="relative z-10 shrink-0" aria-hidden="true" />
            <span className="relative z-10">{itemLabel}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <>
      <ScrollProgress className="h-[2px] bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400" />
      {menuOpen && <div className="sidebar-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} />}
      <header className="topbar">
        <div className="row gap-3">
          <button
            ref={toggleRef}
            type="button"
            className="btn ghost btn-sm app-header-mobile-toggle px-2"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="app-sidebar"
            onClick={() => setMenuOpen(v => !v)}
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
          <BrandMark compact />
          <span className="hidden text-xs font-medium text-[var(--subtle)] md:inline">Identity control plane</span>
        </div>
        <div className="row gap-3">
          <Badge tone="ok" dot className="hidden sm:inline-flex">Secure session</Badge>
          <span
            className="flex size-8 items-center justify-center rounded-full border border-sky-400/25 bg-sky-400/10 text-xs font-bold text-sky-300"
            title={user?.email}
            aria-hidden="true"
          >
            {initials || 'U'}
          </span>
        </div>
      </header>
      <div className="container">
        <div className="shell">
          <aside id="app-sidebar" aria-label="Sidebar navigation" className={cn('sidebar', menuOpen && 'open')}>
            <div className="sidebar-close justify-end mb-3">
              <button type="button" className="btn ghost btn-sm px-2" aria-label="Close menu" onClick={() => { setMenuOpen(false); toggleRef.current?.focus(); }}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-sky-400/30 bg-sky-400/10 text-xs font-bold text-sky-300" aria-hidden="true">
                {initials || 'U'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-[var(--text)]">{user?.full_name || 'Account'}</div>
                <div className="truncate text-xs text-[var(--muted)]">{user?.email}</div>
              </div>
            </div>
            <nav aria-label="Main navigation">
              {navSection('Account', accountNav)}
              {isAdmin && navSection('Administration', adminNav)}
            </nav>
            <div className="mt-4 border-t border-[var(--line)] pt-3">
              <button
                type="button"
                className="btn secondary w-full"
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

export function AuthShell({
  title,
  subtitle,
  children,
  asideTitle = 'Identity, engineered for trust.',
  asideCopy = 'A standalone authentication and security control plane you can deploy and integrate into your own applications.',
}: {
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
          numSquares={20}
          maxOpacity={0.13}
          duration={4.5}
          repeatDelay={0.8}
          className="text-sky-300/35 [mask-image:radial-gradient(ellipse_at_top_left,white_10%,transparent_78%)]"
        />
        <div className="relative z-10 flex items-center justify-between">
          <BrandMark />
        </div>
        <div className="relative z-10 max-w-md">
          <div className="hero-eyebrow !mb-5">
            <AnimatedShinyText shimmerWidth={70} className="mx-0 max-w-none text-xs text-sky-100/85 dark:text-sky-100/85">Standalone identity platform</AnimatedShinyText>
          </div>
          <p className="mb-4 text-3xl font-bold leading-[1.12] tracking-tight text-[var(--text)] lg:text-[2.5rem]">{asideTitle}</p>
          <p className="mb-8 text-[15px] leading-relaxed text-[var(--muted)]">{asideCopy}</p>
          <ul className="space-y-3.5 text-sm text-[#c8d6ea]">
            {[
              'Refresh token rotation with reuse detection',
              'TOTP multi-factor auth and one-time recovery codes',
              'Session inventory, RBAC, and immutable audit logs',
            ].map(item => (
              <li key={item} className="flex items-center gap-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/12 text-emerald-300">
                  <CheckCircle2 size={13} aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative z-10 flex items-center justify-between text-xs text-[var(--subtle)]">
          <span>© 2026 Athe Auth &amp; Security</span>
          <Link href="/" className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)]">
            <ChevronLeft size={13} aria-hidden="true" />
            Back to overview
          </Link>
        </div>
      </aside>
      <main id="main-content" className="auth-panel">
        <BlurFade duration={0.3} offset={8} className="auth-form-card">
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <BrandMark />
            <Link href="/" className="text-xs font-medium text-[var(--muted)] hover:text-[var(--text)]">Home</Link>
          </div>
          <MagicCard
            className="rounded-2xl shadow-[0_28px_70px_-32px_rgba(0,0,0,0.9)]"
            gradientColor="#38bdf8"
            gradientOpacity={0.11}
            gradientSize={320}
            gradientFrom="#38bdf8"
            gradientTo="#34d399"
          >
            <div className="relative p-6 sm:p-8">
              <div>
                <Badge tone="brand">Athe Auth &amp; Security</Badge>
                <h1 className="page-title mt-4">{title}</h1>
                {subtitle && <p className="page-sub mt-2 leading-relaxed">{subtitle}</p>}
              </div>
              <div className="mt-6">{children}</div>
            </div>
          </MagicCard>
          <p className="mt-5 text-center text-xs text-[var(--subtle)]">Encrypted transport · Audited authentication events</p>
        </BlurFade>
      </main>
    </div>
  );
}

export function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-16" role="status" aria-live="polite">
      <div className="card flex items-center gap-4 p-5">
        <span className="icon-chip" aria-hidden="true">
          <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-[var(--text)]">Loading…</div>
          <div className="skeleton mt-2 h-2 w-2/3" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Loading content">
      <span className="sr-only">Loading…</span>
      <div className="grid grid-4" aria-hidden="true">
        {[0, 1, 2, 3].map(i => <div key={i} className="stat-skeleton"><div className="skeleton h-3 w-1/2" /><div className="skeleton mt-3 h-8 w-2/3" /></div>)}
      </div>
      <div className="card stack" aria-hidden="true">
        <div className="skeleton h-4 w-1/3" />
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-full" />
      </div>
    </div>
  );
}
