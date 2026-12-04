import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, MoreHorizontal, Search, Building2 } from 'lucide-react';
import { useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

interface Pending {
  id: string; name: string; kind: string; city: string | null; state: string | null; phone: string | null; email: string | null;
  licenceNo: string | null; licenceChecked: boolean; licenceExpiry: string | null; licenceReference: string | null; registeredAt: string | null;
}
interface Facility {
  id: string; name: string; kind: string; city: string | null; state: string | null; active: boolean; approvalStatus: string | null;
  licenceNo: string | null; licenceExpiry: string | null; licenceReference: string | null; licenceCheckedAt: string | null;
}

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const day = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const todayStr = () => new Date().toISOString().slice(0, 10);
const in90 = () => new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
const cap = (s: string) => s.replace(/^\w/, c => c.toUpperCase());
const where = (f: { kind: string; city: string | null; state: string | null }) => [cap(f.kind), [f.city, f.state].filter((v, i, a) => v && a.indexOf(v) === i).join(', ')].filter(Boolean).join(' · ');

type LicState = 'valid' | 'soon' | 'expired' | 'none';
const licState = (f: Facility): LicState => (!f.licenceExpiry ? 'none' : f.licenceExpiry < todayStr() ? 'expired' : f.licenceExpiry <= in90() ? 'soon' : 'valid');
type Filter = 'all' | 'soon' | 'expired' | 'unchecked' | 'hidden';

const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;
const GREEN = 'bg-emerald-50 text-emerald-800 border-emerald-200', AMBER = 'bg-amber-50 text-amber-900 border-amber-200',
  RED = 'bg-red-50 text-red-800 border-red-200', GREY = 'bg-slate-100 text-slate-700 border-slate-300';
const chipCls = (on: boolean) =>
  `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
    on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
  }`;
const input = 'h-10 w-full border border-slate-300 px-3 text-sm bg-white focus:outline-none focus:border-[color:var(--t-600)]';
const lbl = 'text-xs font-semibold text-slate-700';
const btnPrimary = 'h-10 px-4 inline-flex items-center gap-1.5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed';
const btnSecondary = 'h-10 px-3.5 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap';
const btnDanger = 'h-10 px-3.5 inline-flex items-center gap-1.5 bg-white border border-red-300 hover:bg-red-50 text-xs font-semibold text-red-800 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed';

function StepDot({ n, state }: { n: number; state: 'done' | 'todo' | 'off' }) {
  const cls = state === 'done' ? 'bg-emerald-50 text-emerald-800 border-emerald-500' : state === 'todo' ? 'bg-amber-50 text-amber-900 border-amber-500' : 'bg-slate-100 text-slate-500 border-slate-300';
  return <span aria-hidden="true" className={`h-7 w-7 shrink-0 rounded-full border-[1.5px] flex items-center justify-center text-xs font-bold ${cls}`}>{state === 'done' ? '✓' : n}</span>;
}

/** The licence check form: shared by the approval queue and "Update licence" in the register. */
function LicenceForm({ id, initialNo, initialExpiry, onSaved, onCancel }: { id: string; initialNo: string | null; initialExpiry?: string | null; onSaved: () => void; onCancel?: () => void }) {
  const tx = useTr();
  const [no, setNo] = useState(initialNo ?? '');
  const [expiry, setExpiry] = useState(initialExpiry && initialExpiry > todayStr() ? initialExpiry : '');
  const [ref, setRef] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setErr(null);
    const d = await jreq(`/api/admin/tourism/facilities/${id}/licence`, 'POST', { licenceNo: no.trim(), licenceExpiry: expiry, reference: ref.trim(), confirmed });
    setBusy(false);
    if (d.status === 'success') onSaved(); else setErr(d.message || tx('Could not save the licence check.'));
  };
  const ready = no.trim() && expiry > todayStr() && ref.trim() && confirmed;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.8fr_1.6fr] gap-3">
        <label className={lbl}>{tx('Licence number')}<input className={`${input} mt-1 font-mono`} value={no} onChange={e => setNo(e.target.value)} maxLength={60} /></label>
        <label className={lbl}>{tx('Valid until')}<input type="date" className={`${input} mt-1`} value={expiry} min={todayStr()} onChange={e => setExpiry(e.target.value)} /></label>
        <label className={lbl}>{tx('How you checked')}<input className={`${input} mt-1`} value={ref} onChange={e => setRef(e.target.value)} maxLength={200} placeholder={tx('e.g. CKAPS online register, ref. 2026/1182')} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
          <input type="checkbox" className="h-4 w-4" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
          {tx('I checked this licence with the regulator myself')}
        </label>
        <span className="flex-1" />
        {onCancel && <button type="button" className={btnSecondary} onClick={onCancel}>{tx('Cancel')}</button>}
        <button type="button" className={btnPrimary} disabled={!ready || busy} onClick={save}>{busy ? tx('Saving…') : tx('Save check')}</button>
      </div>
      {err && <p role="alert" className="text-xs font-bold p-2 border text-red-900 bg-red-50 border-red-200">{err}</p>}
    </div>
  );
}

/** Act 586 facility licensing: approve self-registered facilities (after a recorded licence check) and keep the licence register current. */
export default function AdminFacilityApprovals() {
  const tx = useTr();
  const [pending, setPending] = useState<Pending[] | null>(null);
  const [all, setAll] = useState<Facility[] | null>(null);
  const [allDenied, setAllDenied] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const loadPending = useCallback(() => jreq('/api/admin/facilities/pending').then(r => setPending(r.status === 'success' ? r.data : [])).catch(() => setPending([])), []);
  const loadAll = useCallback(() => jreq('/api/admin/tourism/facilities')
    .then(r => { if (r.status === 'success') { setAll(r.data); setAllDenied(false); } else setAllDenied(true); })
    .catch(() => setAllDenied(true)), []);
  const reload = useCallback(() => { loadPending(); loadAll(); }, [loadPending, loadAll]);
  useEffect(() => { reload(); }, [reload]);

  // Close an open ⋯ menu on outside click or Escape
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      rootRef.current?.querySelectorAll('details[open]').forEach(d => { if (!(e.target instanceof Node) || !d.contains(e.target) || e instanceof KeyboardEvent) d.removeAttribute('open'); });
    };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);

  const decide = async (f: Pending, decision: 'approve' | 'reject') => {
    setMsg(null);
    const r = await jreq(`/api/admin/facilities/${f.id}/approval`, 'POST', { decision, note: notes[f.id] ?? '' });
    if (r.status === 'success') { setMsg({ ok: true, text: decision === 'approve' ? tx('{name} is approved and now public.', { name: f.name }) : tx('{name} was not approved. They have been told why.', { name: f.name }) }); reload(); }
    else setMsg({ ok: false, text: r.message || tx('Could not save.') });
  };
  const askApprove = (f: Pending) => setModal({
    title: tx('Approve {name}?', { name: f.name }),
    description: tx('Its profile becomes public and it can post vacancies and packages.'),
    tone: 'brand', confirmLabel: tx('Approve'),
    onConfirm: async () => { await decide(f, 'approve'); },
  });
  const setListed = (f: Facility, active: boolean) => setModal({
    title: active ? tx('Show {name} again?', { name: f.name }) : tx('Hide {name}?', { name: f.name }),
    description: active ? tx('It is listed for patients again, as long as its licence is valid.') : tx('Patients no longer see it or its packages. Its account and data stay.'),
    tone: active ? 'brand' : 'warning', confirmLabel: active ? tx('Show listing') : tx('Hide listing'),
    onConfirm: async () => {
      const d = await jreq(`/api/admin/tourism/facilities/${f.id}/active`, 'POST', { active });
      if (d.status !== 'success') throw new Error(d.message || tx('Could not update.'));
      loadAll();
    },
  });

  // Register: approved (or older, pre-approval) facilities, soonest expiry first
  const register = useMemo(() => (all ?? []).filter(f => f.approvalStatus !== 'pending' && f.approvalStatus !== 'rejected')
    .sort((a, b) => (a.licenceExpiry ?? '0000').localeCompare(b.licenceExpiry ?? '0000')), [all]);
  const matches = (f: Facility, fl: Filter) => fl === 'all' ? true : fl === 'soon' ? licState(f) === 'soon' : fl === 'expired' ? licState(f) === 'expired'
    : fl === 'unchecked' ? !f.licenceCheckedAt : !f.active;
  const count = (fl: Filter) => register.filter(f => matches(f, fl)).length;
  const rows = register.filter(f => matches(f, filter) && (!q.trim() || [f.name, f.city ?? '', f.state ?? '', f.licenceNo ?? ''].some(v => v.toLowerCase().includes(q.trim().toLowerCase()))));

  const waiting = pending ?? [];
  const oldest = waiting.reduce<Pending | null>((a, p) => (!a || (p.registeredAt ?? '') < (a.registeredAt ?? '') ? p : a), null);
  const missingCheck = waiting.filter(p => !p.licenceChecked).length + register.filter(f => !f.licenceCheckedAt).length;
  const soon = count('soon') + count('expired');
  const nextExpiry = register.filter(f => f.licenceExpiry && f.licenceExpiry >= todayStr()).map(f => f.licenceExpiry!).sort()[0];
  const hospitals = register.filter(f => f.kind === 'hospital').length;

  return (
    <div ref={rootRef} className="space-y-4 mb-4">
      {/* Page title section (unchanged) */}
      <div className="pb-3 border-b border-[color:var(--t-600)]">
        <div className="text-2xs font-extrabold uppercase tracking-widest text-[color:var(--t-700)]">{tx('Act 586 Licensing')}</div>
        <h2 id="fa-h" className="mt-0.5 font-display text-base font-bold text-slate-900">{tx('Facilities Waiting for Approval')} ({waiting.length})</h2>
      </div>

      <section aria-label={tx('Facility licences at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Waiting for approval'), pending ? waiting.length : '—', oldest?.registeredAt ? tx('Oldest registered {d}', { d: day(oldest.registeredAt) }) : tx('Nobody waiting'), waiting.length ? 'text-amber-800' : ''],
          [tx('Licence check missing'), pending && all ? missingCheck : '—', tx('Must be recorded before approval'), missingCheck ? 'text-amber-800' : ''],
          [tx('Licences expiring in 90 days'), all ? soon : '—', nextExpiry ? tx('Next expiry {d}', { d: day(nextExpiry) }) : tx('No expiry dates recorded'), soon ? 'text-red-800' : ''],
          [tx('Approved facilities'), all ? register.length : '—', all ? tx('{h} hospitals, {c} clinics', { h: hospitals, c: register.length - hospitals }) : '', ''],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, sub, tone]) => (
          <div key={label} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600">{sub}</p>
          </div>
        ))}
      </section>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-xs font-bold p-3 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>{msg.text}</p>}

      {/* Approval queue */}
      <section aria-labelledby="fq-h" className="bg-white border border-[color:var(--t-200)]">
        <div className="px-4 sm:px-5 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
          <div>
            <h3 id="fq-h" className="text-base font-bold text-slate-900">{tx('Approval queue')}</h3>
            <p className="text-xs text-slate-600">{tx('Oldest first')}</p>
          </div>
          {waiting.length > 0 && <span className="text-xs text-slate-600">{tx('{n} waiting', { n: waiting.length })}</span>}
        </div>
        {!pending ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading…')}</p>
          : waiting.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <CheckCircle2 className="h-6 w-6 text-emerald-700 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-800">{tx('No facilities waiting')}</p>
              <p className="text-xs text-slate-600">{tx('Clinics and hospitals that register themselves appear here for a licence check and a decision.')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[color:var(--t-200)]">
              {[...waiting].sort((a, b) => (a.registeredAt ?? '').localeCompare(b.registeredAt ?? '')).map(f => (
                <li key={f.id} className="p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold text-slate-900">{f.name}</p>
                      <p className="text-sm text-slate-600">{where(f)}{f.registeredAt ? <> · {tx('registered {d}', { d: day(f.registeredAt) })}</> : null}</p>
                    </div>
                    {pill(AMBER, tx('Waiting for approval'))}
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-3 border-y border-slate-100 text-sm">
                    <div><dt className="text-xs font-semibold text-slate-600">{tx('Email')}</dt><dd>{f.email ? <a className="underline text-[color:var(--t-700)] break-all" href={`mailto:${f.email}`}>{f.email}</a> : '—'}</dd></div>
                    <div><dt className="text-xs font-semibold text-slate-600">{tx('Phone')}</dt><dd>{f.phone ? <a className="underline text-[color:var(--t-700)]" href={`tel:${f.phone}`}>{f.phone}</a> : '—'}</dd></div>
                    <div><dt className="text-xs font-semibold text-slate-600">{tx('Licence number given')}</dt><dd className="font-mono">{f.licenceNo ?? '—'}</dd></div>
                  </dl>

                  <ol className="space-y-4">
                    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
                      <StepDot n={1} state={f.licenceChecked ? 'done' : 'todo'} />
                      <div className="space-y-2 min-w-0">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{tx('Record the licence check')}</p>
                          {f.licenceChecked
                            ? <p className="text-xs text-emerald-800">{tx('Checked: {no}, valid until {d}. {ref}', { no: f.licenceNo ?? '', d: day(f.licenceExpiry), ref: f.licenceReference ? `(${f.licenceReference})` : '' })}</p>
                            : <p className="text-xs text-slate-600">{tx('Check the number with the regulator (KKM / CKAPS), then record what you found. Approval stays locked until this is saved.')}</p>}
                        </div>
                        {!f.licenceChecked && <LicenceForm id={f.id} initialNo={f.licenceNo} onSaved={() => { setMsg({ ok: true, text: tx('Licence check saved for {name}.', { name: f.name }) }); reload(); }} />}
                      </div>
                    </li>
                    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 pt-4 border-t border-slate-100">
                      <StepDot n={2} state={f.licenceChecked ? 'todo' : 'off'} />
                      <div className="space-y-2 min-w-0">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{tx('Decide')}</p>
                          <p className="text-xs text-slate-600">{tx('Approving makes the facility’s profile public and lets it post vacancies. Rejecting needs a reason, which the facility sees.')}</p>
                        </div>
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="flex items-center gap-2">
                            <button type="button" className={btnPrimary} disabled={!f.licenceChecked} onClick={() => askApprove(f)}><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{tx('Approve')}</button>
                            {!f.licenceChecked && <span className="text-xs text-slate-600">{tx('Save the licence check first')}</span>}
                          </div>
                          <span aria-hidden="true" className="hidden md:block w-px h-10 bg-slate-200" />
                          <label className={`${lbl} flex-1 min-w-[240px]`} htmlFor={`fa-n-${f.id}`}>{tx('Reason for rejecting')}
                            <input id={`fa-n-${f.id}`} className={`${input} mt-1`} placeholder={tx('Required to reject, e.g. licence number not found on the register')} value={notes[f.id] ?? ''} onChange={e => setNotes({ ...notes, [f.id]: e.target.value })} maxLength={500} />
                          </label>
                          <button type="button" className={btnDanger} disabled={!(notes[f.id] ?? '').trim()} onClick={() => decide(f, 'reject')}>{tx('Reject')}</button>
                        </div>
                      </div>
                    </li>
                  </ol>
                </li>
              ))}
            </ul>
          )}
      </section>

      {/* Licence register */}
      <section aria-labelledby="fr-h" className="space-y-3">
        <h3 id="fr-h" className="text-base font-bold text-slate-900">
          {tx('Licence register')} <span className="font-semibold text-slate-600">· {tx('{n} approved facilities, soonest expiry first', { n: register.length })}</span>
        </h3>
        {allDenied ? <p className="text-xs text-slate-600 bg-white border border-[color:var(--t-200)] p-4">{tx('Your Board role cannot open the facility register.')}</p> : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div role="group" aria-label={tx('Filter facilities')} className="flex flex-wrap gap-2">
                {([['all', tx('All')], ['soon', tx('Expiring in 90 days')], ['expired', tx('Expired')], ['unchecked', tx('Not checked')], ['hidden', tx('Hidden')]] as const).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={chipCls(filter === id)}>
                    {label}{all && <span className="tabular-nums opacity-80">{count(id)}</span>}
                  </button>
                ))}
              </div>
              <div className="relative sm:w-80">
                <label htmlFor="fr-search" className="sr-only">{tx('Search facilities')}</label>
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input id="fr-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Search facility, city or licence')}
                  className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
              </div>
            </div>
            <div className="bg-white border border-[color:var(--t-200)] overflow-x-auto">
              {!all ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading…')}</p>
                : rows.length === 0 ? (
                  <div className="p-8 text-center space-y-1">
                    <Building2 className="h-6 w-6 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-bold text-slate-800">{register.length ? tx('No facilities match these filters') : tx('No approved facilities yet')}</p>
                    {register.length > 0 && <button type="button" onClick={() => { setFilter('all'); setQ(''); }} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all facilities')}</button>}
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                        <th scope="col" className="px-4 py-2">{tx('Facility')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Licence number')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Valid until')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Licence')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Check')}</th>
                        <th scope="col" className="px-4 py-2">{tx('For patients')}</th>
                        <th scope="col" className="px-2 py-2"><span className="sr-only">{tx('Actions')}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {rows.map(f => {
                        const ls = licState(f);
                        return (
                          <React.Fragment key={f.id}>
                            <tr className="hover:bg-slate-50 align-top">
                              <td className="px-4 py-3"><span className="block font-semibold text-slate-900">{f.name}</span><span className="block text-xs text-slate-600">{where(f)}</span></td>
                              <td className="px-4 py-3 font-mono text-xs">{f.licenceNo ?? '—'}</td>
                              <td className="px-4 py-3 whitespace-nowrap tabular-nums">{day(f.licenceExpiry)}</td>
                              <td className="px-4 py-3">{ls === 'valid' ? pill(GREEN, tx('Valid')) : ls === 'soon' ? pill(AMBER, tx('Expires soon')) : ls === 'expired' ? pill(RED, tx('Expired')) : pill(GREY, tx('No date'))}</td>
                              <td className="px-4 py-3">{f.licenceCheckedAt ? pill(GREEN, tx('Checked')) : pill(AMBER, tx('Not checked'))}</td>
                              <td className="px-4 py-3">{f.active && ls !== 'expired' ? pill(GREEN, tx('Listed')) : pill(GREY, f.active ? tx('Hidden: licence expired') : tx('Hidden'))}</td>
                              <td className="px-2 py-3 text-right">
                                <details className="relative inline-block text-left">
                                  <summary aria-label={tx('More actions for {name}', { name: f.name })} className="list-none [&::-webkit-details-marker]:hidden h-9 w-9 inline-flex items-center justify-center border border-transparent hover:border-[color:var(--t-200)] cursor-pointer">
                                    <MoreHorizontal className="h-4 w-4 text-slate-600" aria-hidden="true" />
                                  </summary>
                                  <div className="absolute right-0 z-20 mt-1 w-48 bg-white border border-[color:var(--t-200)] shadow-lg py-1">
                                    <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                                      onClick={e => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; setEditing(f.id); }}>{tx('Update licence')}</button>
                                    <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                                      onClick={e => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; setListed(f, !f.active); }}>{f.active ? tx('Hide from patients') : tx('Show to patients')}</button>
                                  </div>
                                </details>
                              </td>
                            </tr>
                            {editing === f.id && (
                              <tr className="bg-[color:var(--t-50)]">
                                <td colSpan={7} className="px-4 py-3">
                                  <p className="text-sm font-bold text-slate-900 mb-2">{tx('Update the licence for {name}', { name: f.name })}</p>
                                  <LicenceForm id={f.id} initialNo={f.licenceNo} initialExpiry={f.licenceExpiry}
                                    onCancel={() => setEditing(null)}
                                    onSaved={() => { setEditing(null); setMsg({ ok: true, text: tx('Licence updated for {name}.', { name: f.name }) }); loadAll(); }} />
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                )}
            </div>
          </>
        )}
      </section>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
