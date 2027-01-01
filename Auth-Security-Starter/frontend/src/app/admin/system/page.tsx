'use client';
import { useEffect, useState } from 'react';
import { Activity, SlidersHorizontal } from 'lucide-react';
import { AppShell, Alert, Badge, Button, Card } from '@/components/ui';
import { SystemApi } from '@/lib/api';

export default function AdminSystem() {
  const [config, setConfig] = useState<any>(null); const [health, setHealth] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(true);
  async function load() {
    setErr(null); setLoading(true);
    try { const [c, h] = await Promise.all([SystemApi.config(), SystemApi.health()]); setConfig(c); setHealth(h); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  return (
    <AppShell title="System health & configuration" subtitle="Public runtime configuration and backend health status.">
      {err && <Alert kind="error">{err}</Alert>}
      <div className="grid grid-2 items-start">
        <Card
          title="Backend health"
          description="Live status from the public health endpoint."
          icon={<Activity size={18} />}
          action={
            <div className="row" style={{ gap: 8 }}>
              <Badge tone={health?.status === 'ok' ? 'ok' : 'warn'} dot>{health?.status === 'ok' ? 'Operational' : 'Checking'}</Badge>
              <Button variant="secondary" size="sm" onClick={load} disabled={loading}>Check</Button>
            </div>
          }
          className="stack"
        >
          <div className="code">{health ? JSON.stringify(health, null, 2) : 'Checking…'}</div>
          <div className="small muted">Unauthenticated probe · checks API reachability and dependency readiness.</div>
        </Card>
        <Card
          title="Runtime configuration"
          description="Non-secret settings exposed by the public config endpoint."
          icon={<SlidersHorizontal size={18} />}
          className="stack"
        >
          <div className="code">{config ? JSON.stringify(config, null, 2) : 'Checking…'}</div>
          <div className="small muted">Secrets are never exposed by the public config endpoint. OAuth providers are shown only when a tested integration is configured.</div>
        </Card>
      </div>
    </AppShell>
  );
}
