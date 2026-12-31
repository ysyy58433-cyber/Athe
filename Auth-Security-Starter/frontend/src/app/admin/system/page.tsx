'use client';
import { useEffect, useState } from 'react';
import { AppShell, Alert, Button } from '@/components/ui';
import { SystemApi } from '@/lib/api';

export default function AdminSystem(){
  const [config,setConfig]=useState<any>(null); const [health,setHealth]=useState<any>(null); const [err,setErr]=useState<string|null>(null);
  async function load(){ setErr(null); try{ const [c,h]=await Promise.all([SystemApi.config(), SystemApi.health()]); setConfig(c); setHealth(h);} catch(e:any){ setErr(e.message);} }
  useEffect(()=>{ load(); }, []);
  return <AppShell title="System health & configuration" subtitle="Public runtime configuration and backend health status.">
    {err && <Alert kind="error">{err}</Alert>}
    <div className="grid grid-2">
      <div className="card stack"><div className="space-between"><h3 style={{margin:0}}>Backend health</h3><Button variant="secondary" onClick={load}>Check</Button></div>
        <div className="code">{health ? JSON.stringify(health, null, 2) : 'Checking…'}</div>
      </div>
      <div className="card stack"><h3 style={{margin:0}}>Runtime configuration</h3>
        <div className="code">{config ? JSON.stringify(config, null, 2) : 'Checking…'}</div>
        <div className="small muted">Secrets are never exposed by the public config endpoint. OAuth providers are shown only when a tested integration is configured.</div>
      </div>
    </div>
  </AppShell>;
}
