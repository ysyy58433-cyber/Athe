'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Loading } from '@/components/ui';
export default function DashLayout({children}:{children:React.ReactNode}) {
  const {user, loading} = useAuth(); const router = useRouter();
  useEffect(()=>{ if(!loading && !user) router.replace('/login'); }, [loading,user,router]);
  if (loading || !user) return <Loading />;
  return <>{children}</>;
}
