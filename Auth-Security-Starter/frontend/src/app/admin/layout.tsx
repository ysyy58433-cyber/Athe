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
    <main id="main-content" className="flex min-h-screen items-center justify-center px-4 py-16">
      <div className="card stack w-full max-w-lg text-center p-8 sm:p-10">
        <div className="icon-chip danger mx-auto flex !size-12 !rounded-2xl">
          <ShieldX size={24} aria-hidden="true" />
        </div>
        <div>
          <h1 className="m-0 text-xl font-bold tracking-tight">Access restricted</h1>
          <p className="page-sub mt-1.5">This area is limited to administrative roles.</p>
        </div>
        <Alert kind="error">You do not have permission to access the admin console.</Alert>
        <div className="flex justify-center pt-1">
          <Link className="btn secondary" href="/dashboard">Return to account overview</Link>
        </div>
      </div>
    </main>
  );
  return <>{children}</>;
}
