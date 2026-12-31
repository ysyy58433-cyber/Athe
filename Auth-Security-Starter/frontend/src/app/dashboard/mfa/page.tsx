'use client';
import { useState } from 'react';
import { AppShell, Alert, Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { SecurityApi } from '@/lib/api';

export default function MfaPage(){
  const {user, token, refreshMe} = useAuth();
  const [setup,setSetup]=useState<{secret:string;otpauth_uri:string;qr_code_data_url:string}|null>(null);
  const [confirmCode,setConfirmCode]=useState('');
  const [disablePw,setDisablePw]=useState(''); const [disableCode,setDisableCode]=useState('');
  const [recoveryCodes,setRecoveryCodes]=useState<string[]>([]);
  const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null); const [loading,setLoading]=useState(false);
  async function startSetup(){ if(!token) return; setErr(null); setMsg(null); setLoading(true); try{ const r=await SecurityApi.setup2fa(token); setSetup(r); } catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  async function confirm(){ if(!token) return; setErr(null); setMsg(null); setLoading(true); try{ const r=await SecurityApi.confirm2fa(token, confirmCode); setRecoveryCodes(r.recovery_codes||[]); setSetup(null); setConfirmCode(''); setMsg('MFA enabled. Save your recovery codes now.'); await refreshMe(); } catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  async function disable(e:React.FormEvent){ e.preventDefault(); if(!token) return; setErr(null); setMsg(null); setLoading(true); try{ const r=await SecurityApi.disable2fa(token,{password:disablePw, code:disableCode||null}); setMsg(r.message||'MFA disabled.'); setDisablePw(''); setDisableCode(''); setRecoveryCodes([]); await refreshMe(); } catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  async function regen(){ if(!token) return; setErr(null); setMsg(null); setLoading(true); try{ const r=await SecurityApi.regenerateRecovery(token); setRecoveryCodes(r.recovery_codes||[]); setMsg('Recovery codes regenerated. Old codes are no longer valid.'); } catch(e:any){ setErr(e.message);} finally{setLoading(false);} }
  return <AppShell title="Multi-factor authentication" subtitle="Protect your account with a TOTP authenticator app and recovery codes.">
    {err && <Alert kind="error">{err}</Alert>}
    {msg && <Alert kind="ok">{msg}</Alert>}
    <div className="grid grid-2">
      <div className="card stack">
        <h3 style={{marginTop:0}}>Status</h3>
        <div>MFA is currently {user?.totp_enabled ? <span className="badge ok">Enabled</span> : <span className="badge warn">Not enabled</span>}.</div>
        {!user?.totp_enabled && !setup && <Button onClick={startSetup} disabled={loading}>{loading?'Preparing…':'Set up authenticator app'}</Button>}
        {setup && <div className="stack">
          <Alert kind="info">Scan this QR code with Google Authenticator, Microsoft Authenticator, or any TOTP app, then enter the 6-digit code to confirm.</Alert>
          <div style={{background:'white', padding:12, borderRadius:12, width:'fit-content'}}><img src={setup.qr_code_data_url} alt="TOTP QR code" width={220} height={220} /></div>
          <div><div className="muted small">Manual secret</div><div className="code">{setup.secret}</div></div>
          <Field label="Authenticator code" value={confirmCode} onChange={e=>setConfirmCode(e.target.value)} placeholder="123456" />
          <div className="row"><Button onClick={confirm} disabled={loading || confirmCode.length < 6}>Confirm & enable MFA</Button><Button variant="secondary" onClick={()=>setSetup(null)}>Cancel</Button></div>
        </div>}
        {user?.totp_enabled && <form className="stack" onSubmit={disable}>
          <h4 style={{marginBottom:0}}>Disable MFA</h4>
          <Field label="Current password" type="password" value={disablePw} onChange={e=>setDisablePw(e.target.value)} required />
          <Field label="Current MFA/recovery code" value={disableCode} onChange={e=>setDisableCode(e.target.value)} required />
          <Button variant="danger" type="submit" disabled={loading}>Disable MFA</Button>
        </form>}
      </div>
      <div className="card stack">
        <h3 style={{marginTop:0}}>Recovery codes</h3>
        <p className="muted small">Recovery codes are shown only when generated. Store them securely. Each code works once.</p>
        {user?.totp_enabled && <Button variant="secondary" onClick={regen} disabled={loading}>Regenerate recovery codes</Button>}
        {recoveryCodes.length > 0 && <div className="code" style={{whiteSpace:'pre-wrap'}}>{recoveryCodes.join('\n')}</div>}
        {!recoveryCodes.length && <div className="muted small">No recovery codes displayed. Generate them by enabling MFA or regenerating codes.</div>}
      </div>
    </div>
  </AppShell>;
}
