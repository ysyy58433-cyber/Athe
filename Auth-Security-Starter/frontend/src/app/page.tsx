import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Globe,
  KeyRound,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { AnimatedGradientText } from '@/components/ui/animated-gradient-text';
import { AnimatedShinyText } from '@/components/ui/animated-shiny-text';
import { BorderBeam } from '@/components/ui/border-beam';
import { BentoCard, BentoGrid } from '@/components/ui/bento-grid';
import { BlurFade } from '@/components/ui/blur-fade';
import { MagicCard } from '@/components/ui/magic-card';
import { ShineBorder } from '@/components/ui/shine-border';
import { Badge, BrandMark } from '@/components/ui';

const pillars = [
  { label: 'Token transport', detail: 'httpOnly refresh cookie with CSRF checks', Icon: Lock },
  { label: 'Password hashing', detail: 'Argon2id with rotation on reset', Icon: ShieldCheck },
  { label: 'Threat response', detail: 'Session revocation and reuse detection', Icon: KeyRound },
  { label: 'Observability', detail: 'Audited authentication and admin events', Icon: Activity },
];

const capabilities = [
  {
    name: 'Core authentication',
    tag: 'Credentials',
    description: 'Registration, email verification, password reset, httpOnly cookies, refresh rotation, and account lockout protection.',
    href: '/register',
    cta: 'Create account',
    Icon: ShieldCheck,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_5%,rgba(56,189,248,0.16),transparent_55%)]" />,
  },
  {
    name: 'Multi-factor auth',
    tag: 'TOTP',
    description: 'Time-based one-time passwords with QR code enrollment and single-use recovery codes for authenticator loss.',
    href: '/dashboard/mfa',
    cta: 'Explore MFA',
    Icon: KeyRound,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_95%,rgba(52,211,153,0.14),transparent_55%)]" />,
  },
  {
    name: 'Session control',
    tag: 'Devices',
    description: 'Live inventory of signed-in devices with per-session remote revocation and global sign-out controls.',
    href: '/dashboard/sessions',
    cta: 'View sessions',
    Icon: MonitorSmartphone,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_90%,rgba(34,211,238,0.13),transparent_55%)]" />,
  },
  {
    name: 'Roles & permissions',
    tag: 'RBAC',
    description: 'Granular permission codes, composable roles, and least-privilege access enforcement across administrative APIs.',
    href: '/admin/roles',
    cta: 'Manage roles',
    Icon: Users,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(129,140,248,0.14),transparent_55%)]" />,
  },
  {
    name: 'Audit trail',
    tag: 'Events',
    description: 'Every authentication and administrative action recorded with actor, IP address, metadata, and timestamp.',
    href: '/admin/audit-logs',
    cta: 'Browse audit logs',
    Icon: Activity,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(52,211,153,0.13),transparent_55%)]" />,
  },
  {
    name: 'Flexible tenancy',
    tag: 'Deploy',
    description: 'Run single-tenant out of the box or enable tenant isolation with organization-level configuration.',
    href: '/admin/system',
    cta: 'Inspect configuration',
    Icon: Globe,
    background: <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_90%,rgba(56,189,248,0.13),transparent_55%)]" />,
  },
];

const endpoints = [
  { method: 'POST', path: '/api/v1/auth/login', tone: 'text-sky-300' },
  { method: 'POST', path: '/api/v1/auth/2fa/verify', tone: 'text-sky-300' },
  { method: 'POST', path: '/api/v1/auth/refresh', tone: 'text-sky-300' },
  { method: 'GET', path: '/api/v1/security/sessions', tone: 'text-emerald-300' },
  { method: 'POST', path: '/api/v1/security/2fa/setup', tone: 'text-sky-300' },
  { method: 'GET', path: '/api/v1/admin/audit-logs', tone: 'text-emerald-300' },
];

export default function Home() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <BrandMark />
          <nav className="nav" aria-label="Primary">
            <Link href="#capabilities" className="hidden md:inline-block">Capabilities</Link>
            <Link href="#architecture" className="hidden md:inline-block">Integration</Link>
            <Link href="/login">Sign in</Link>
            <Link href="/register" className="btn btn-sm ml-1">Create account</Link>
          </nav>
        </div>
      </header>
      <main id="main-content">
        <section className="hero">
          <div className="hero-gradient" aria-hidden="true" />
          <AnimatedGridPattern
            numSquares={24}
            maxOpacity={0.13}
            duration={5}
            repeatDelay={0.8}
            className="text-sky-300/35 [mask-image:radial-gradient(ellipse_65%_60%_at_50%_28%,white_15%,transparent_80%)]"
          />
          <div className="container relative z-10 pt-0">
            <BlurFade duration={0.35} offset={10}>
              <div className="text-center">
                <div className="hero-eyebrow">
                  <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" aria-hidden="true" />
                  <AnimatedShinyText shimmerWidth={80} className="mx-0 max-w-none text-xs text-sky-100/85 dark:text-sky-100/85">
                    Production-ready identity foundation
                  </AnimatedShinyText>
                </div>
                <h1 className="mx-auto max-w-4xl">
                  Secure authentication,{' '}
                  <AnimatedGradientText colorFrom="#38bdf8" colorTo="#34d399" speed={0.7} className="block pb-2">
                    without rebuilding it every time.
                  </AnimatedGradientText>
                </h1>
                <p className="hero-lead">
                  Athe Auth &amp; Security provides login, MFA, sessions, RBAC, audit logging, and an admin control plane
                  as an independent service you can deploy and integrate into your own applications.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link className="btn btn-lg" href="/register">
                    Create account
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link className="btn secondary btn-lg" href="/login">Sign in</Link>
                  <Link className="btn ghost btn-lg" href="/admin">Admin console</Link>
                </div>
              </div>
            </BlurFade>

            <BlurFade duration={0.4} delay={0.1} offset={12} className="mt-12">
              <MagicCard
                className="rounded-2xl"
                gradientColor="#38bdf8"
                gradientOpacity={0.08}
                gradientFrom="#38bdf8"
                gradientTo="#34d399"
              >
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                  {pillars.map(({ label, detail, Icon }) => (
                    <div key={label} className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[rgba(16,24,43,0.6)] p-3.5">
                      <span className="icon-chip size-9 rounded-lg" aria-hidden="true"><Icon size={17} /></span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text)]">{label}</div>
                        <div className="mt-0.5 text-xs leading-snug text-[var(--muted)]">{detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </MagicCard>
            </BlurFade>

            <BlurFade duration={0.45} delay={0.18} offset={14} className="mt-8">
              <div className="relative overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] shadow-[0_40px_100px_-44px_rgba(56,189,248,0.3)]">
                <BorderBeam size={200} duration={14} colorFrom="#38bdf8" colorTo="#34d399" borderWidth={1.5} />
                <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-2)] px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex gap-1.5" aria-hidden="true">
                      <span className="size-2.5 rounded-full bg-slate-600/70" />
                      <span className="size-2.5 rounded-full bg-slate-600/70" />
                      <span className="size-2.5 rounded-full bg-slate-600/70" />
                    </span>
                    <span className="hidden font-mono text-xs text-[var(--muted)] sm:inline">athe-control-plane</span>
                  </div>
                  <Badge tone="brand">Console preview</Badge>
                </div>
                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
                  <div className="rounded-xl border border-[var(--line)] bg-[rgba(14,23,41,0.85)] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--muted)]">Two-factor challenge</span>
                      <KeyRound size={15} className="text-sky-300" aria-hidden="true" />
                    </div>
                    <div className="mt-4 flex gap-1.5" aria-hidden="true">
                      {['4', '8', '2', '9', '1', '0'].map((d, i) => (
                        <span key={i} className="flex h-10 flex-1 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/8 font-mono text-base font-semibold text-sky-100">
                          {d}
                        </span>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="text-[var(--subtle)]">TOTP · 30s window</span>
                      <span className="font-semibold text-emerald-300">Verified</span>
                    </div>
                  </div>
                  <div className="hidden rounded-xl border border-[var(--line)] bg-[rgba(14,23,41,0.85)] p-4 md:block">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--muted)]">Session inventory</span>
                      <MonitorSmartphone size={15} className="text-sky-300" aria-hidden="true" />
                    </div>
                    <div className="mt-3 space-y-2.5 text-xs">
                      {[
                        ['Chrome · Linux', 'This device'],
                        ['Firefox · macOS', 'Verified IP'],
                        ['Mobile · iOS', 'TOTP active'],
                      ].map(([device, meta]) => (
                        <div key={device} className="flex items-center justify-between rounded-lg bg-[rgba(7,11,20,0.6)] px-3 py-2">
                          <span className="font-medium text-[var(--text)]">{device}</span>
                          <span className="text-[11px] text-[var(--subtle)]">{meta}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="hidden rounded-xl border border-[var(--line)] bg-[rgba(14,23,41,0.85)] p-4 md:block">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--muted)]">Request stream</span>
                      <Terminal size={15} className="text-emerald-300" aria-hidden="true" />
                    </div>
                    <div className="mt-3 space-y-2 font-mono text-[11px]">
                      {[
                        ['POST', '/auth/login', '200'],
                        ['POST', '/auth/2fa/verify', '200'],
                        ['POST', '/auth/refresh', '200'],
                      ].map(([method, route, status]) => (
                        <div key={route} className="flex items-center justify-between gap-2 rounded-lg bg-[rgba(7,11,20,0.6)] px-2.5 py-2">
                          <span className="truncate text-[var(--muted)]"><span className="text-sky-300">{method}</span> {route}</span>
                          <span className="text-emerald-300">{status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </BlurFade>
          </div>
        </section>

        <section id="capabilities" className="container scroll-mt-20 pt-6">
          <BlurFade inView duration={0.4} offset={10} className="mb-8 max-w-2xl">
            <div className="eyebrow">Platform capabilities</div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Everything needed for a defensible login surface</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              Modular capabilities that work together out of the box — from first sign-in to administrative oversight.
            </p>
          </BlurFade>
          <BentoGrid>
            {capabilities.map(c => (
              <BentoCard key={c.name} {...c} />
            ))}
          </BentoGrid>
        </section>

        <section id="architecture" className="container scroll-mt-20 pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <BlurFade inView duration={0.4} offset={10}>
              <div className="eyebrow">Integration surface</div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Drop it behind your stack in minutes.</h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                Deploy Athe independently behind Postgres and Redis, configure SMTP, and integrate over a clean versioned REST API.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#c8d6ea]">
                {[
                  'Bearer access tokens paired with rotating httpOnly refresh cookies',
                  'CSRF origin verification on cookie-authenticated endpoints',
                  'Environment-driven tenant mode, SMTP, and OAuth configuration',
                ].map(item => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sky-400/12 text-sky-300">
                      <CheckCircle2 size={13} aria-hidden="true" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </BlurFade>
            <BlurFade inView duration={0.4} delay={0.08} offset={12}>
              <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[#080e1a] shadow-[var(--shadow)]">
                <ShineBorder shineColor={['#38bdf8', '#34d399', '#0ea5e9']} duration={22} borderWidth={1} />
                <div className="flex items-center justify-between border-b border-[var(--line)] bg-[rgba(16,24,43,0.7)] px-5 py-3.5">
                  <span className="text-xs font-semibold text-[var(--text)]">Versioned REST API</span>
                  <Badge tone="brand">/api/v1</Badge>
                </div>
                <div className="space-y-1.5 p-5 font-mono text-xs sm:text-[13px]">
                  {endpoints.map(({ method, path, tone }) => (
                    <div key={path} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sky-400/5">
                      <span className={`w-11 shrink-0 font-semibold ${tone}`}>{method}</span>
                      <span className="truncate text-[var(--text)]">{path}</span>
                    </div>
                  ))}
                </div>
              </div>
            </BlurFade>
          </div>
        </section>

        <section className="container pt-20">
          <BlurFade inView duration={0.4} offset={10}>
            <div className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-gradient-to-br from-sky-500/12 via-[#0c1425] to-emerald-500/8 p-8 text-center sm:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),transparent_65%)]"
              />
              <div className="relative z-10">
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to secure your application?</h2>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                  Create an account to explore your security dashboard, or sign in to manage sessions and multi-factor settings.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <Link className="btn btn-lg" href="/register">Create account</Link>
                  <Link className="btn secondary btn-lg" href="/login">Sign in</Link>
                </div>
              </div>
            </div>
          </BlurFade>
          <footer className="site-footer flex flex-wrap items-center justify-between gap-3">
            <span>© 2026 Athe Auth &amp; Security · Standalone identity platform</span>
            <div className="row gap-4">
              <Link href="/login" className="text-xs text-[var(--muted)] hover:text-[var(--text)]">Sign in</Link>
              <Link href="/recovery" className="text-xs text-[var(--muted)] hover:text-[var(--text)]">Account recovery</Link>
              <Link href="/admin/system" className="text-xs text-[var(--muted)] hover:text-[var(--text)]">System health</Link>
            </div>
          </footer>
        </section>
      </main>
    </>
  );
}
