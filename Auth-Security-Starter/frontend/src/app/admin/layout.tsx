'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Loading, Alert } from '@/components/ui';
export default function AdminLayout({children}:{children:React.ReactNode}) {
  const {user, loading} = useAuth(); const router = useRouter();
  useEffect(()=>{ if(!loading && !user) router.replace('/login'); }, [loading,user,router]);
  if (loading || !user) return <Loading />;
  const allowed = !!user.is_superadmin || (user.permissions||[]).some(p=>['users:read','roles:read','audit:read','sessions:read','security:manage'].includes(p));
  if (!allowed) return <div className="container"><div className="card"><Alert kind="error">You do not have permission to access the admin console.</Alert></div></div>;
  return <>{children}</>;
}
