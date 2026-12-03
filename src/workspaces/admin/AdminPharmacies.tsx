import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Search, X } from 'lucide-react';
import { useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const post = (url: string, body?: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());

const SERVICES = ['24 hours', 'Home delivery', 'Drive-through', 'Vaccinations', 'Online ordering'];
type Filter = 'all' | 'verified' | 'unverified' | 'nologin' | 'inactive';

interface Summary {
  verification: { licenceNumber: string; pharmacistName: string; pharmacistRegNo: string; verifiedAt: string; licenceExpiry: string | null; pharmacistApcExpiry: string | null; problem: string | null } | null;
  account: { name: string; email: string; mustChangePassword: boolean; twoFactor: boolean } | null;
  staffCount: number; inbox: number; inProgress: number; dispensed: number;
  lastActivity: string | null; avgResponseMinutes: number | null;
  sharedWith?: { id: string; name: string; field: 'licence' | 'pharmacist' }[];
}

const input = 'border border-slate-300 bg-white px-3 h-10 text-sm';
const primary = 'h-10 px-4 bg-[color:var(--t-700)] hover:bg-[color:var(--t-800)] text-white text-sm font-bold cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed';
const secondary = 'h-10 px-4 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-sm font-semibold text-slate-900 cursor-pointer';

/** Partner pharmacies: verify each licence and pharmacist, then give the pharmacy a workspace login. */
export default function AdminPharmacies() {
  const tx = useTr();
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, Summary>>({});
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const blankPharm = { name: '', address: '', city: '', phone: '', hours: '', services: [] as string[] };
  const [newPharm, setNewPharm] = useState(blankPharm);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(blankPharm);
  const [issued, setIssued] = useState<{ id: string; pin: string } | null>(null);
  const [loginFor, setLoginFor] = useState<string | null>(null);
  const [loginDraft, setLoginDraft] = useState({ name: '', email: '' });
  const [loginIssued, setLoginIssued] = useState<{ pharmacy: string; email: string; password: string } | null>(null);
  const [verifyFor, setVerifyFor] = useState<string | null>(null);
  const blankVerify = { licenceNumber: '', pharmacistName: '', pharmacistRegNo: '', licenceExpiry: '', pharmacistApcExpiry: '', registryReference: '', confirmed: false };
  const [verifyDraft, setVerifyDraft] = useState(blankVerify);
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);

  const load = async () => {
    const [ph, sm] = await Promise.all([
      fetch('/api/admin/pharmacies').then(r => r.json()),
      fetch('/api/admin/pharmacies/summary').then(r => r.json()).catch(() => null),
    ]);
    if (ph.status === 'success') setPharmacies(ph.data);
    if (sm?.status === 'success') setSummary(sm.data);
    setLoaded(true);
  };
  useEffect(() => { load().catch(() => setMsg(tx('Could not load the pharmacies.'))); }, []);

  const toggleService = (list: string[], s: string) => (list.includes(s) ? list.filter(x => x !== s) : [...list, s]);
  const addPharmacy = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = await post('/api/admin/pharmacies', newPharm);
    if (d.status === 'success') { setIssued(d.data); setNewPharm(blankPharm); setAdding(false); load(); } else setMsg(d.message || tx('Could not add the pharmacy.'));
  };
  const startEdit = (p: any) => { setEditing(p.id); setDraft({ name: p.name, address: p.address, city: p.city ?? '', phone: p.phone ?? '', hours: p.hours ?? '', services: p.services ?? [] }); };
  const saveEdit = async (id: string) => {
    const d = await fetch(`/api/admin/pharmacies/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }).then(r => r.json());
    if (d.status === 'success') { setEditing(null); load(); } else setMsg(d.message || tx('Could not save.'));
  };
  const setActive = (p: any, active: boolean) => {
    if (active) { post(`/api/admin/pharmacies/${p.id}/active`, { active: true }).then(load); return; }
    setModal({
      title: tx('Deactivate {name}?', { name: p.name }),
      description: tx('Patients will no longer see it or be able to send it prescriptions. You can activate it again later.'),
      tone: 'warning',
      confirmLabel: tx('Deactivate'),
      onConfirm: async () => { await post(`/api/admin/pharmacies/${p.id}/active`, { active: false }); load(); },
    });
  };
  const createLogin = async (p: any) => {
    const d = await post(`/api/admin/pharmacies/${p.id}/account`, loginDraft);
    if (d.status === 'success') { setLoginIssued({ pharmacy: p.name, ...d.data }); setLoginFor(null); setLoginDraft({ name: '', email: '' }); load(); }
    else setMsg(d.message || tx('Could not create the login.'));
  };
  const resetLogin = (p: any) => setModal({
    title: tx('Reset the login for {name}?', { name: p.name }),
    description: tx('They get a new temporary password, two-factor sign-in is turned off, and everyone signed in is signed out.'),
    tone: 'warning',
    confirmLabel: tx('Reset login'),
    onConfirm: async () => {
      const d = await post(`/api/admin/pharmacies/${p.id}/account/reset`);
      if (d.status === 'success') setLoginIssued({ pharmacy: p.name, ...d.data }); else setMsg(d.message || tx('Could not reset the password.'));
      load();
    },
  });
  const verifyPharmacy = async (p: any) => {
    const d = await post(`/api/admin/pharmacies/${p.id}/verification`, verifyDraft);
    if (d.status === 'success') { setVerifyFor(null); setVerifyDraft(blankVerify); setMsg(''); load(); } else setMsg(d.message || tx('Could not record the verification.'));
  };
  const minutes = (m: number | null | undefined) => (m == null ? '—' : m < 60 ? `${m} min` : m < 1440 ? `${(m / 60).toFixed(1)} h` : `${(m / 1440).toFixed(1)} d`);

  const today = new Date().toISOString().slice(0, 10);
  const statusOf = (p: any): { key: 'verified' | 'unverified' | 'problem' | 'inactive'; label: string } => {
    const v = summary[p.id]?.verification;
    if (!p.active) return { key: 'inactive', label: tx('Inactive') };
    if (v?.problem) return { key: 'problem', label: tx('Suspended') };
    if (v) return { key: 'verified', label: tx('Verified') };
    return { key: 'unverified', label: tx('Not verified') };
  };
  const PILL = {
    verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    unverified: 'bg-slate-100 text-slate-700 border-slate-300',
    problem: 'bg-red-50 text-red-800 border-red-200',
    inactive: 'bg-slate-100 text-slate-600 border-slate-300',
  } as const;

  const matches = (p: any, f: Filter) => {
    const s = summary[p.id];
    if (f === 'verified') return !!s?.verification && !!p.active;
    if (f === 'unverified') return !s?.verification;
    if (f === 'nologin') return !s?.account;
    if (f === 'inactive') return !p.active;
    return true;
  };
  const q = query.trim().toLowerCase();
  const searched = useMemo(() => pharmacies.filter(p => !q || [p.name, p.address, p.city, p.id, summary[p.id]?.verification?.licenceNumber, summary[p.id]?.verification?.pharmacistName]
    .some(v => typeof v === 'string' && v.toLowerCase().includes(q))), [pharmacies, summary, q]);
  const shown = searched.filter(p => matches(p, filter));

  // Each pair of pharmacies that shares a licence and/or a pharmacist, once.
  const clashes = useMemo(() => {
    const byPair = new Map<string, { a: string; b: string; licence?: string; pharmacist?: string }>();
    for (const p of pharmacies) {
      const v = summary[p.id]?.verification;
      for (const o of summary[p.id]?.sharedWith ?? []) {
        const key = [p.id, o.id].sort().join('|');
        const c: { a: string; b: string; licence?: string; pharmacist?: string } = byPair.get(key) ?? { a: p.name, b: o.name };
        if (o.field === 'licence') c.licence = v?.licenceNumber; else c.pharmacist = v?.pharmacistRegNo;
        byPair.set(key, c);
      }
    }
    return [...byPair.values()];
  }, [pharmacies, summary]);

  const chip = (on: boolean) =>
    `min-h-[36px] px-3 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
      on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
    }`;
  const FILTERS: { id: Filter; label: string }[] = [
    { id: 'all', label: tx('All') },
    { id: 'verified', label: tx('Verified') },
    { id: 'unverified', label: tx('Not verified') },
    { id: 'nologin', label: tx('No login yet') },
    { id: 'inactive', label: tx('Inactive') },
  ];

  const expiryCell = (d: string | null | undefined, verified: boolean) => {
    if (!verified) return <span className="text-slate-500">—</span>;
    if (!d) return <span className="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold bg-amber-50 text-amber-900 border-amber-200">{tx('Not on file')}</span>;
    const days = Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000);
    if (days < 0) return <span className="text-xs font-semibold text-red-800">{tx('Ended {date}', { date: d })}</span>;
    if (days <= 60) return <span className="text-xs font-semibold text-amber-900">{tx('{date} · in {n} days', { date: d, n: days })}</span>;
    return <span className="text-xs text-slate-700 tabular-nums">{d}</span>;
  };

  const servicesBoxes = (value: string[], onChange: (v: string[]) => void) => (
    <fieldset className="flex flex-wrap gap-x-4 gap-y-1 items-center">
      <legend className="text-xs font-semibold text-slate-700 mb-1">{tx('Services')}</legend>
      {SERVICES.map(s => (
        <label key={s} className="text-sm inline-flex items-center gap-1.5 cursor-pointer min-h-[32px]">
          <input type="checkbox" checked={value.includes(s)} onChange={() => onChange(toggleService(value, s))} /> {tx(s)}
        </label>
      ))}
    </fieldset>
  );

  return (
    <div className="space-y-4 text-slate-800">
      {clashes.map((c, i) => (
        <div key={i} role="alert" className="flex items-start gap-3 p-4 bg-red-50 border border-red-300 text-red-900">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-bold">{c.licence ? tx('Two pharmacies share one licence') : tx('One pharmacist is registered at two pharmacies')}</p>
            <p className="text-slate-900">
              {c.licence
                ? tx('{a} and {b} are both recorded with licence {v}', { a: c.a, b: c.b, v: c.licence })
                : tx('{a} and {b} both list pharmacist registration {v}', { a: c.a, b: c.b, v: c.pharmacist })}
              {c.licence && c.pharmacist ? tx(', and the same pharmacist registration ({v}).', { v: c.pharmacist }) : '.'}{' '}
              {c.licence
                ? tx('Check the register and correct the wrong one before patients send prescriptions.')
                : tx('That can be right, but check that the pharmacist really works at both.')}
            </p>
          </div>
        </div>
      ))}

      {msg && (
        <p role="alert" className="flex items-start justify-between gap-2 p-3 bg-red-50 border border-red-200 text-sm text-red-900 font-semibold">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} aria-label={tx('Dismiss')} className="cursor-pointer"><X className="h-4 w-4" /></button>
        </p>
      )}
      {issued && (
        <p role="status" className="text-sm bg-amber-50 border border-amber-300 p-3 font-semibold">
          {tx('Give the pharmacy these counter sign-in details now; the PIN is not shown again.')} {tx('ID:')} <span className="font-mono font-bold">{issued.id}</span> · {tx('PIN:')} <span className="font-mono font-bold">{issued.pin}</span>{' '}
          <button type="button" className="underline ml-2 cursor-pointer" onClick={() => setIssued(null)}>{tx('Done')}</button>
        </p>
      )}
      {loginIssued && (
        <p role="status" className="text-sm bg-amber-50 border border-amber-300 p-3 font-semibold [overflow-wrap:anywhere]">
          {tx('Workspace login for {name}. Share it now; the password is not shown again.', { name: loginIssued.pharmacy })} {tx('Email:')} <span className="font-mono font-bold">{loginIssued.email}</span> · {tx('Temporary password:')} <span className="font-mono font-bold">{loginIssued.password}</span>{' '}
          <button type="button" className="underline ml-2 cursor-pointer" onClick={() => setLoginIssued(null)}>{tx('Done')}</button>
        </p>
      )}

      <section aria-label={tx('Pharmacies')} className="bg-white border border-[color:var(--t-200)] shadow-xs">
        <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <label htmlFor="pharmacy-search" className="sr-only">{tx('Search pharmacies')}</label>
              <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="pharmacy-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tx('Search by name, place, licence or pharmacist')}
                className="w-full pl-10 pr-3 h-11 bg-white border border-[color:var(--t-200)] text-sm placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]"
              />
            </div>
            <button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)} className={`${primary} h-11 inline-flex items-center justify-center gap-1.5`}>
              <Plus className="h-4 w-4" aria-hidden="true" /> {tx('Add pharmacy')}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Filter pharmacies')}>
            {FILTERS.map(f => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={chip(filter === f.id)}>
                {f.label}
                <span className="tabular-nums opacity-80">{searched.filter(p => matches(p, f.id)).length}</span>
              </button>
            ))}
          </div>
        </div>

        {adding && (
          <form onSubmit={addPharmacy} className="p-4 bg-slate-50 border-b border-[color:var(--t-200)] space-y-3">
            <h3 className="text-sm font-bold text-slate-900">{tx('New pharmacy')}</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Name')}<input className={`${input} w-full`} value={newPharm.name} onChange={e => setNewPharm({ ...newPharm, name: e.target.value })} required /></label>
              <label className="text-xs font-semibold text-slate-700 space-y-1 lg:col-span-2">{tx('Address')}<input className={`${input} w-full`} value={newPharm.address} onChange={e => setNewPharm({ ...newPharm, address: e.target.value })} required /></label>
              <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('City')}<input className={`${input} w-full`} value={newPharm.city} onChange={e => setNewPharm({ ...newPharm, city: e.target.value })} maxLength={60} /></label>
              <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Phone')}<input className={`${input} w-full`} value={newPharm.phone} onChange={e => setNewPharm({ ...newPharm, phone: e.target.value })} /></label>
              <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Opening hours')}<input className={`${input} w-full`} placeholder={tx('e.g. Mon–Sat 9am–10pm')} value={newPharm.hours} onChange={e => setNewPharm({ ...newPharm, hours: e.target.value })} maxLength={120} /></label>
            </div>
            {servicesBoxes(newPharm.services, (v) => setNewPharm({ ...newPharm, services: v }))}
            <div className="flex gap-2">
              <button className={primary}>{tx('Add pharmacy')}</button>
              <button type="button" className={secondary} onClick={() => { setAdding(false); setNewPharm(blankPharm); }}>{tx('Cancel')}</button>
            </div>
            <p className="text-xs text-slate-600">{tx('Next, verify its licence and pharmacist. Patients only see verified pharmacies.')}</p>
          </form>
        )}

        {!loaded ? (
          <p role="status" className="p-4 text-sm text-slate-600">{tx('Loading pharmacies…')}</p>
        ) : shown.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">{pharmacies.length ? tx('No pharmacies match these filters.') : tx('No partner pharmacies yet.')}</p>
            {pharmacies.length > 0 && <button type="button" onClick={() => { setQuery(''); setFilter('all'); }} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all')}</button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-[color:var(--t-200)] text-xs text-slate-600 font-semibold [&>th]:normal-case [&>th]:tracking-normal">
                  <th scope="col" className="px-4 py-2.5">{tx('Pharmacy')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Licence and pharmacist')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Status')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Licence expiry')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Workspace login')}</th>
                  <th scope="col" className="px-4 py-2.5"><span className="sr-only">{tx('Actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map(p => {
                  const s = summary[p.id];
                  const v = s?.verification;
                  const st = statusOf(p);
                  const isOpen = open === p.id;
                  const place = [p.city || p.address, p.hours].filter(Boolean).join(' · ');
                  const shared = s?.sharedWith ?? [];
                  return (
                    <React.Fragment key={p.id}>
                      <tr className={`border-t border-[color:var(--t-100)] align-top ${isOpen ? 'bg-[color:var(--t-50)]' : 'hover:bg-slate-50'}`}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-600">{place}</p>
                        </td>
                        <td className="px-4 py-3">
                          {v ? (
                            <>
                              <p className="font-semibold text-slate-900 whitespace-nowrap">{v.licenceNumber}</p>
                              <p className="text-xs text-slate-600">{v.pharmacistName} · {v.pharmacistRegNo}</p>
                              {shared.map(o => (
                                <p key={o.id + o.field} className="text-xs font-bold text-red-800">
                                  {o.field === 'licence' ? tx('Same licence as {name}', { name: o.name }) : tx('Same pharmacist as {name}', { name: o.name })}
                                </p>
                              ))}
                            </>
                          ) : <span className="text-xs text-slate-600">{tx('Not checked yet')}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${PILL[st.key]}`}>{st.label}</span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{expiryCell(v?.licenceExpiry, !!v)}</td>
                        <td className="px-4 py-3 text-xs">
                          {s?.account ? (
                            <>
                              <p className="text-slate-800">{s.staffCount === 1 ? tx('1 staff login') : tx('{n} staff logins', { n: s.staffCount })}</p>
                              {!s.account.twoFactor && <p className="font-semibold text-amber-900">{tx('Two-factor off')}</p>}
                              {s.account.mustChangePassword && <p className="font-semibold text-amber-900">{tx('Temporary password not changed')}</p>}
                            </>
                          ) : <span className="text-slate-600">{v ? tx('No login yet') : tx('Verify first')}</span>}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!v ? (
                            <button type="button" className={primary} onClick={() => { setOpen(p.id); setVerifyFor(p.id); setVerifyDraft(blankVerify); }}>{tx('Verify')}</button>
                          ) : (
                            <button type="button" aria-expanded={isOpen} aria-controls={`ph-${p.id}`} className={`${secondary} inline-flex items-center gap-1`} onClick={() => setOpen(isOpen ? null : p.id)}>
                              {isOpen ? tx('Close') : tx('Open')}
                              {isOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr id={`ph-${p.id}`} className="bg-[color:var(--t-50)]">
                          <td colSpan={6} className="px-4 pb-4">
                            <div className="bg-white border border-[color:var(--t-200)] p-4 space-y-4">
                              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                                <div><dt className="text-slate-600">{tx('Address')}</dt><dd className="text-slate-900">{p.address}{p.city && !String(p.address).toLowerCase().includes(String(p.city).toLowerCase()) ? `, ${p.city}` : ''}</dd></div>
                                <div><dt className="text-slate-600">{tx('Phone')}</dt><dd className="text-slate-900">{p.phone || '—'}</dd></div>
                                <div><dt className="text-slate-600">{tx('Services')}</dt><dd className="text-slate-900">{p.services?.length ? p.services.map((x: string) => tx(x)).join(', ') : '—'}</dd></div>
                                <div><dt className="text-slate-600">{tx('Counter ID')}</dt><dd className="font-mono text-slate-900">{p.id}</dd></div>
                                {v && <div><dt className="text-slate-600">{tx('Verified on')}</dt><dd className="text-slate-900">{new Date(v.verifiedAt).toLocaleDateString()}</dd></div>}
                                {v && <div><dt className="text-slate-600">{tx('Pharmacist certificate expires')}</dt><dd>{expiryCell(v.pharmacistApcExpiry, true)}</dd></div>}
                                {s?.account && <div><dt className="text-slate-600">{tx('Login email')}</dt><dd className="text-slate-900 [overflow-wrap:anywhere]">{s.account.email}</dd></div>}
                                {s?.account && <div><dt className="text-slate-600">{tx('Prescriptions')}</dt><dd className="text-slate-900">{tx('{a} new · {b} in progress · {c} dispensed', { a: s.inbox, b: s.inProgress, c: s.dispensed })}</dd></div>}
                                {s?.account && <div><dt className="text-slate-600">{tx('Average reply, 30 days')}</dt><dd className="text-slate-900">{minutes(s.avgResponseMinutes)}</dd></div>}
                                {s?.account && <div><dt className="text-slate-600">{tx('Last activity')}</dt><dd className="text-slate-900">{s.lastActivity ? new Date(s.lastActivity).toLocaleString() : tx('None yet')}</dd></div>}
                              </dl>
                              {v?.problem && <p role="alert" className="text-sm font-semibold text-red-900 bg-red-50 border border-red-200 p-2">{v.problem} {tx('The pharmacy is suspended and hidden from patients.')}</p>}

                              {verifyFor === p.id ? (
                                <form onSubmit={e => { e.preventDefault(); verifyPharmacy(p); }} className="border border-slate-200 bg-slate-50 p-3 space-y-3">
                                  <h4 className="text-sm font-bold text-slate-900">{v ? tx('Renew or update the licence check') : tx('Verify this pharmacy')}</h4>
                                  <div className="grid gap-2 sm:grid-cols-3">
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Pharmacy licence number')}<input required className={`${input} w-full`} value={verifyDraft.licenceNumber} onChange={e => setVerifyDraft({ ...verifyDraft, licenceNumber: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Pharmacist name')}<input required className={`${input} w-full`} value={verifyDraft.pharmacistName} onChange={e => setVerifyDraft({ ...verifyDraft, pharmacistName: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Pharmacist registration number')}<input required className={`${input} w-full`} value={verifyDraft.pharmacistRegNo} onChange={e => setVerifyDraft({ ...verifyDraft, pharmacistRegNo: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Licence expires')}<input type="date" required className={`${input} w-full`} value={verifyDraft.licenceExpiry} onChange={e => setVerifyDraft({ ...verifyDraft, licenceExpiry: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Pharmacist retention certificate expires')}<input type="date" required className={`${input} w-full`} value={verifyDraft.pharmacistApcExpiry} onChange={e => setVerifyDraft({ ...verifyDraft, pharmacistApcExpiry: e.target.value })} /></label>
                                  </div>
                                  <label className="block text-xs font-semibold text-slate-700 space-y-1">{tx('How you checked it')}<input required placeholder={tx('Register link, who confirmed, or a reference')} className={`${input} w-full`} value={verifyDraft.registryReference} onChange={e => setVerifyDraft({ ...verifyDraft, registryReference: e.target.value })} /></label>
                                  <label className="text-sm inline-flex items-start gap-2 cursor-pointer"><input type="checkbox" className="mt-1" checked={verifyDraft.confirmed} onChange={e => setVerifyDraft({ ...verifyDraft, confirmed: e.target.checked })} /> {tx('I checked these details against the official pharmacy and pharmacist registers.')}</label>
                                  <div className="flex gap-2">
                                    <button disabled={!verifyDraft.confirmed} className={primary}>{tx('Record verification')}</button>
                                    <button type="button" className={secondary} onClick={() => { setVerifyFor(null); if (!v) setOpen(null); }}>{tx('Cancel')}</button>
                                  </div>
                                </form>
                              ) : editing === p.id ? (
                                <div className="border border-slate-200 bg-slate-50 p-3 space-y-3">
                                  <h4 className="text-sm font-bold text-slate-900">{tx('Edit details')}</h4>
                                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Name')}<input className={`${input} w-full`} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1 lg:col-span-2">{tx('Address')}<input className={`${input} w-full`} value={draft.address} onChange={e => setDraft({ ...draft, address: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('City')}<input className={`${input} w-full`} value={draft.city} onChange={e => setDraft({ ...draft, city: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Phone')}<input className={`${input} w-full`} value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Opening hours')}<input className={`${input} w-full`} value={draft.hours} onChange={e => setDraft({ ...draft, hours: e.target.value })} /></label>
                                  </div>
                                  {servicesBoxes(draft.services, (val) => setDraft({ ...draft, services: val }))}
                                  <div className="flex gap-2">
                                    <button type="button" className={primary} onClick={() => saveEdit(p.id)}>{tx('Save')}</button>
                                    <button type="button" className={secondary} onClick={() => setEditing(null)}>{tx('Cancel')}</button>
                                  </div>
                                </div>
                              ) : loginFor === p.id ? (
                                <form onSubmit={e => { e.preventDefault(); createLogin(p); }} className="border border-slate-200 bg-slate-50 p-3 space-y-3">
                                  <h4 className="text-sm font-bold text-slate-900">{tx('Create the workspace login')}</h4>
                                  <div className="grid gap-2 sm:grid-cols-2">
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Contact name')}<input className={`${input} w-full`} value={loginDraft.name} onChange={e => setLoginDraft({ ...loginDraft, name: e.target.value })} /></label>
                                    <label className="text-xs font-semibold text-slate-700 space-y-1">{tx('Login email')}<input type="email" required className={`${input} w-full`} value={loginDraft.email} onChange={e => setLoginDraft({ ...loginDraft, email: e.target.value })} /></label>
                                  </div>
                                  <div className="flex gap-2">
                                    <button className={primary}>{tx('Create login')}</button>
                                    <button type="button" className={secondary} onClick={() => setLoginFor(null)}>{tx('Cancel')}</button>
                                  </div>
                                </form>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {v && !s?.account && <button type="button" className={primary} onClick={() => { setLoginFor(p.id); setLoginDraft({ name: p.name, email: '' }); }}>{tx('Create login')}</button>}
                                  <button type="button" className={secondary} onClick={() => { setVerifyFor(p.id); setVerifyDraft({ ...blankVerify, licenceNumber: v?.licenceNumber ?? '', pharmacistName: v?.pharmacistName ?? '', pharmacistRegNo: v?.pharmacistRegNo ?? '' }); }}>
                                    {v ? tx('Renew or update licence') : tx('Verify pharmacy')}
                                  </button>
                                  <button type="button" className={secondary} onClick={() => startEdit(p)}>{tx('Edit details')}</button>
                                  {s?.account && <button type="button" className={secondary} onClick={() => resetLogin(p)}>{tx('Reset login')}</button>}
                                  <button type="button" className={`${secondary} !text-red-800`} onClick={() => setActive(p, !p.active)}>{p.active ? tx('Deactivate') : tx('Activate')}</button>
                                </div>
                              )}
                              <p className="text-xs text-slate-600">{tx('The owner login adds the pharmacy\'s own staff. The counter ID and PIN still work at /pharmacy for quick lookups.')}</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {loaded && shown.length > 0 && (
          <p className="px-4 py-2.5 border-t border-[color:var(--t-200)] text-xs text-slate-600">{tx('Showing {a} of {b}', { a: shown.length, b: pharmacies.length })}</p>
        )}
      </section>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
