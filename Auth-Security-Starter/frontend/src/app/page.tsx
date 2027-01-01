import Link from 'next/link';
import { Activity, KeyRound, ShieldCheck } from 'lucide-react';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { AnimatedShinyText } from '@/components/ui/animated-shiny-text';
import { BentoCard, BentoGrid } from '@/components/ui/bento-grid';
import { BlurFade } from '@/components/ui/blur-fade';
import { MagicCard } from '@/components/ui/magic-card';
import { Badge, BrandMark } from '@/components/ui';

const capabilities = [
  {
    name: 'Authentication',
    description: 'Registration, email verification, password reset, secure cookies, refresh rotation, and account lockout.',
    href: '/register',
    cta: 'Create account',
    Icon: ShieldCheck,
    background: (
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(56,189,248,0.18),transparent_55%)]" />
    ),
    className: 'lg:col-span-1',
  },
  {
    name: 'MFA & Sessions',
    description: 'TOTP authenticator apps, recovery codes, active session inventory, and remote revocation.',
    href: '/login',
    cta: 'Sign in',
    Icon: KeyRound,
    background: (
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_85%,rgba(52,211,153,0.16),transparent_55%)]" />
    ),
    className: 'lg:col-span-1',
  },
  {
    name: 'RBAC & Audit',
    description: 'Role/permission management, admin controls, and immutable security event records.',
    href: '/admin',
    cta: 'Admin console',
    Icon: Activity,
    background: (
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(129,140,248,0.15),transparent_55%)]" />
    ),
    className: 'lg:col-span-1',
  },
];

export default function Home() {
  return (
    <>
      <header className="topbar">
        <BrandMark />
        <nav className="nav" aria-label="Primary">
          <Link href="/login">Sign in</Link>
          <Link href="/register" className="btn btn-sm">Create account</Link>
        </nav>
      </header>
      <main id="main-content">
        <section className="hero">
          <div className="hero-gradient" />
          <AnimatedGridPattern
            numSquares={28}
            maxOpacity={0.18}
            duration={4}
            repeatDelay={0.7}
            className="text-sky-300/40 [mask-image:linear-gradient(to_bottom,white,transparent_85%)]"
          />
          <div className="container relative z-10">
            <BlurFade duration={0.35} offset={8}>
              <div className="eyebrow mb-5">
                <AnimatedShinyText className="text-sky-300">Production-ready identity foundation</AnimatedShinyText>
              </div>
              <h1>Secure authentication, without rebuilding it every time.</h1>
              <p>
                Athe Auth &amp; Security provides login, MFA, sessions, RBAC, audit logging, and an admin control plane
                as an independent product you can deploy and integrate into your own applications.
              </p>
              <div className="row" style={{ marginTop: 30 }}>
                <Link className="btn" href="/register">Create account</Link>
                <Link className="btn secondary" href="/login">Sign in</Link>
                <Link className="btn ghost" href="/admin">Admin console →</Link>
              </div>
            </BlurFade>
            <BlurFade duration={0.4} delay={0.1} offset={10} className="mt-12">
              <MagicCard
                className="rounded-2xl"
                gradientColor="#0ea5e9"
                gradientOpacity={0.12}
                gradientFrom="#38bdf8"
                gradientTo="#34d399"
              >
                <div className="space-between card-tight gap-4">
                  {[
                    ['Token transport', 'httpOnly refresh cookie + CSRF origin checks'],
                    ['Password hashing', 'Argon2id with rotation on reset'],
                    ['Threat response', 'Session revocation & reuse detection'],
                    ['Observability', 'Audited authentication events'],
                  ].map(([label, detail]) => (
                    <div key={label} className="min-w-[200px] flex-1">
                      <Badge tone="brand">{label}</Badge>
                      <div className="mt-2 text-xs text-[var(--muted)]">{detail}</div>
                    </div>
                  ))}
                </div>
              </MagicCard>
            </BlurFade>
          </div>
        </section>

        <section className="container" style={{ paddingTop: 24 }}>
          <BlurFade inView duration={0.4} offset={10} className="mb-6">
            <div className="eyebrow mb-2">Platform capabilities</div>
            <h2 style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', fontWeight: 680, margin: 0 }}>Everything needed for a defensible login surface</h2>
          </BlurFade>
          <BentoGrid className="lg:auto-rows-[19rem]">
            {capabilities.map(c => (
              <BentoCard key={c.name} {...c} />
            ))}
          </BentoGrid>
          <footer className="site-footer flex justify-between flex-wrap gap-3">
            <span>© 2026 Athe Auth &amp; Security. All authentication actions are audited.</span>
            <span>Standalone identity platform</span>
          </footer>
        </section>
      </main>
    </>
  );
}
