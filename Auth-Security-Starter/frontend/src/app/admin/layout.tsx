'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldX } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Alert, Loading } from '@/components/ui';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, user, router]);
  if (loading || !user) return <Loading />;
  const allowed = !!user.is_superadmin || (user.permissions || []).some(p => ['users:read', 'roles:read', 'audit:read', 'sessions:read', 'security:manage'].includes(p));
  if (!allowed) return (
    <div className="container" id="main-content">
      <div className="card max-w-xl mx-auto mt-16 text-center stack">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-rose-400/30 bg-rose-400/10 text-rose-300">
          <ShieldX size={24} aria-hidden="true" />
        </div>
        <Alert kind="error">You do not have permission to access the admin console.</Alert>
        <div><Link className="btn secondary" href="/dashboard">Return to account overview</Link></div>
      </div>
    </div>
  );
  return <>{children}</>;
}
