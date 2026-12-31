import Link from 'next/link';

export default function Home() {
  return (
    <main className="container">
      <section className="hero">
        <div className="badge">Production-ready identity foundation</div>
        <h1>Secure authentication, without rebuilding it every time.</h1>
        <p>Athe Auth &amp; Security provides login, MFA, sessions, RBAC, audit logging, and an admin control plane as an independent product you can deploy and integrate into your own applications.</p>
        <div className="row" style={{marginTop:24}}>
          <Link className="btn" href="/register">Create account</Link>
          <Link className="btn secondary" href="/login">Sign in</Link>
          <Link className="btn secondary" href="/admin">Admin console</Link>
        </div>
      </section>
      <div className="grid grid-3" style={{marginTop:20}}>
        {[
          ['Authentication', 'Registration, verification, password reset, secure cookies, refresh rotation, and account lockout.'],
          ['MFA & Sessions', 'TOTP authenticator apps, recovery codes, active session inventory, and remote revocation.'],
          ['RBAC & Audit', 'Role/permission management, admin controls, and immutable security event records.'],
        ].map(([t,d]) => (
          <div className="card" key={t}><h3 style={{marginTop:0}}>{t}</h3><p className="muted" style={{marginBottom:0}}>{d}</p></div>
        ))}
      </div>
    </main>
  );
}
