import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import { useTr } from '../../locale';
import { bannerPrimaryBtn } from '../../shared/ui/DashboardHeader';
import { btnDanger, btnPlain, fieldLabel, fmtDate, jfetch } from './shared';

interface Member { id: string; name: string; email: string; active: boolean; isOwner: boolean; twoFactor: boolean; mustChangePassword: boolean; createdAt: string }

/** Owner account only: add the pharmacy's own staff so every action in the activity log is attributable to a person. */
export default function TeamTab() {
  const tx = useTr();
  const [team, setTeam] = useState<Member[] | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [issued, setIssued] = useState<{ who: string; email: string; password: string } | null>(null);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await jfetch('/api/pharmacy/staff');
    setTeam(d.status === 'success' ? d.data : []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const d = await jfetch('/api/pharmacy/staff', 'POST', { name, email });
    if (d.status === 'success') { setIssued({ who: name, ...d.data }); setName(''); setEmail(''); load(); }
    else setMsg({ ok: false, text: d.message || tx('Could not add the login.') });
  };
  const setActive = async (m: Member, active: boolean) => {
    const d = await jfetch(`/api/pharmacy/staff/${m.id}/status`, 'POST', { active });
    if (d.status === 'success') load(); else setMsg({ ok: false, text: d.message || tx('Could not update the login.') });
  };
  const reset = async (m: Member) => {
    const d = await jfetch(`/api/pharmacy/staff/${m.id}/reset`, 'POST');
    setConfirmResetId(null);
    if (d.status === 'success') { setIssued({ who: m.name, ...d.data }); load(); } else setMsg({ ok: false, text: d.message || tx('Could not reset the password.') });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
      <section aria-label={tx('Staff logins')} className="app-card rounded-none border border-slate-200 overflow-hidden min-w-0">
        <div className="p-5 border-b border-slate-200 bg-slate-50">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2"><Users className="h-4 w-4 text-[color:var(--t-600)]" /> {tx('Authorized Staff Logins')}</h2>
          <p className="text-xs text-slate-500 font-semibold mt-1">{tx('Staff members sign in individually so each clinical status update and dispense action in the audit trail is attributable. Staff can process prescriptions but cannot manage logins.')}</p>
        </div>
        {team === null ? <p className="p-5 text-xs text-slate-600 font-semibold">{tx('Loading authorized staff…')}</p> : (
          <ul className="divide-y divide-slate-200">
            {team.map(m => (
              <li key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 hover:bg-slate-50 transition-colors">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 [overflow-wrap:anywhere] flex items-center gap-2">
                    {m.name}
                    {m.isOwner && <span className="tag-pill font-black uppercase tracking-wider text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2 py-0.5 rounded-none">{tx('Owner')}</span>}
                    {!m.active && <span className="tag-pill font-black uppercase tracking-wider text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-none">{tx('Disabled')}</span>}
                  </p>
                  <p className="text-xs font-semibold text-slate-600 [overflow-wrap:anywhere] mt-0.5">{m.email} · added {fmtDate(m.createdAt)}</p>
                  <p className="text-xs mt-1 flex flex-wrap gap-x-3 gap-y-1 items-center">
                    <span className={m.twoFactor ? 'text-emerald-800 font-bold inline-flex items-center gap-1' : 'text-amber-800 font-bold bg-amber-50 border border-amber-200 px-1.5 py-0.5'}>{m.twoFactor && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}Two-factor {m.twoFactor ? tx('Active') : tx('Disabled')}</span>
                    {m.mustChangePassword && <span className="text-amber-800 font-bold bg-amber-50 border border-amber-200 px-1.5 py-0.5">{tx('Temporary password pending change')}</span>}
                  </p>
                </div>
                {!m.isOwner && (
                  <div className="flex flex-wrap items-center gap-2">
                    {confirmResetId === m.id ? (
                      <>
                        <span className="text-2xs font-bold text-red-800">{tx('Reset password & 2FA?')}</span>
                        <button type="button" onClick={() => reset(m)} className={btnDanger}>{tx('Confirm Reset')}</button>
                        <button type="button" onClick={() => setConfirmResetId(null)} className={btnPlain}>{tx('Cancel')}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => setConfirmResetId(m.id)} className={btnPlain}>{tx('Reset password')}</button>
                        {m.active ? <button type="button" onClick={() => setActive(m, false)} className={btnDanger}>{tx('Disable')}</button> : <button type="button" onClick={() => setActive(m, true)} className={btnPlain}>{tx('Enable')}</button>}
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={add} className="app-card rounded-none border border-slate-200 p-6 space-y-5 min-w-0">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">{tx('Provision Staff Account')}</h2>
          <p className="text-xs text-slate-500 font-semibold mt-1">{tx('Issue a secure sign-in for a licensed pharmacist or dispensary assistant.')}</p>
        </div>
        <label className="block"><span className={fieldLabel}>{tx('Staff Full Name')}</span><input value={name} onChange={e => setName(e.target.value)} required maxLength={100} className="h-10 w-full border border-slate-300 rounded-none px-3 bg-white text-xs font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] transition-colors" /></label>
        <label className="block"><span className={fieldLabel}>{tx('Staff Email Address')}</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="h-10 w-full border border-slate-300 rounded-none px-3 bg-white text-xs font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] transition-colors" /></label>
        <button type="submit" className={bannerPrimaryBtn}>{tx('Issue Staff Credentials')}</button>
        {msg && <p role="status" className={`text-xs font-bold p-3 border rounded-none ${msg.ok ? 'text-emerald-900 bg-emerald-50 border-emerald-300' : 'text-red-900 bg-red-50 border-red-300'}`}>{msg.text}</p>}
        {issued && (
          <div role="status" className="text-xs bg-amber-50 border border-amber-300 rounded-none p-4 font-semibold [overflow-wrap:anywhere] space-y-2">
            <p className="font-black uppercase tracking-wider text-amber-900">One-Time Temporary Credentials for {issued.who}</p>
            <p className="text-slate-700">{tx('Share these details immediately. The generated password cannot be retrieved again.')}</p>
            <div className="bg-white border border-amber-200 p-2.5 font-mono text-xs space-y-1">
              <div>{tx('Email:')} <span className="font-bold text-slate-900">{issued.email}</span></div>
              <div>{tx('Temporary password:')} <span className="font-bold text-[color:var(--t-700)]">{issued.password}</span></div>
            </div>
            <button type="button" className={`${btnPlain} w-full`} onClick={() => setIssued(null)}>{tx('Acknowledge & Close')}</button>
          </div>
        )}
      </form>
    </div>
  );
}
