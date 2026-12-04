import { CustomSelect } from '../shared/ui/CustomSelect';
import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Building2, Download, FolderOpen, Plane, Search as QSearchIcon } from 'lucide-react';
import DashboardHeader, { BannerBadge } from '../shared/ui/DashboardHeader';
import PractitionerHeroBanner from './PractitionerHeroBanner';
import WorkspaceHeader from '../shared/ui/WorkspaceHeader';
import { formatMoney, formatDate, useTr } from '../locale';

const jget = (url: string) => fetch(url).then(r => r.json());
const jsend = (method: string, url: string, body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());

const STATUS_LABEL: Record<string, string> = { enquiry: 'Enquiry', quoted: 'Quoted', accepted: 'Accepted', in_treatment: 'In treatment', completed: 'Completed', closed: 'Closed' };
const CATEGORIES: [string, string][] = [['procedure', 'Procedure'], ['doctor_fees', 'Doctor fees'], ['hospital_stay', 'Hospital stay'], ['tests', 'Tests'], ['medication', 'Medication'], ['follow_up', 'Follow-up'], ['interpreter', 'Interpreter'], ['transport', 'Transport'], ['accommodation', 'Accommodation'], ['other', 'Other']];
const ITIN: [string, string][] = [['arrival', 'Arrival'], ['consultation', 'Consultation'], ['tests', 'Tests'], ['procedure', 'Procedure'], ['recovery', 'Recovery'], ['follow_up', 'Follow-up'], ['discharge', 'Discharge'], ['departure', 'Departure'], ['other', 'Other']];
const input = 'form-input text-xs h-11 min-h-[44px]';
const select = 'form-select text-xs h-11 min-h-[44px]';
const btn = 'bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold px-3 py-2 cursor-pointer';

// ───────── Same summary strip, chips, list and side panel as the Credential Queue ─────────
const qStrip = 'ws-strip';
const qTwoCol = 'ws-two-col';
const qCard = 'ws-list-card';
const qPanel = 'ws-panel';
const qHead = 'ws-thead';
function QStat({ label, value, note, alert = false }: { label: string; value: React.ReactNode; note: React.ReactNode; alert?: boolean }) {
  return (
    <div className={`px-4 py-3 space-y-0.5 ${alert ? 'bg-red-50' : 'bg-white'}`}>
      <p className={`text-xs font-semibold ${alert ? 'text-red-800' : 'text-slate-600'}`}>{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${alert ? 'text-red-800' : 'text-slate-900'}`}>{value}</p>
      <p className={`text-xs ${alert ? 'text-red-800' : 'text-slate-600'}`}>{note}</p>
    </div>
  );
}
function QChip({ on, onClick, label, count }: { on: boolean; onClick: () => void; label: string; count?: number; key?: React.Key }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`ws-chip focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
        on ? 'ws-chip-on' : 'ws-chip-off'
      }`}
    >
      {label}
      {count !== undefined && <span className={`ws-chip-count ${on ? 'bg-white/25 text-white' : 'bg-[color:var(--t-50)] text-[color:var(--t-800)]'}`}>{count}</span>}
    </button>
  );
}
function QSearch({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{placeholder}</label>
      <QSearchIcon className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="ws-search-input" />
    </div>
  );
}

interface TourismDeskProps {
  isAdmin: boolean;
  currentUser?: any;
  professionals?: any[];
  reviews?: any[];
  bookings?: any[];
  embedded?: boolean;
  hideWorkspaceHeader?: boolean;
}

/** Facility staff (practitioners assigned to a facility) work cases; admins also manage facilities. */
export default function TourismDesk({
  isAdmin,
  currentUser,
  professionals = [],
  reviews = [],
  bookings = [],
  embedded = false,
  hideWorkspaceHeader = false,
}: TourismDeskProps) {
  const tx = useTr();
  const [tab, setTab] = useState<'cases' | 'facilities'>('cases');
  const [me, setMe] = useState<any>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { jget('/api/tourism/desk/me').then(d => d.status === 'success' && setMe(d.data)).catch(() => {}); }, []);

  const isPractitioner = currentUser?.role === 'practitioner' || (!isAdmin && currentUser);

  if (embedded) {
    return (
      <div className="space-y-6">
        {!hideWorkspaceHeader && (
          <WorkspaceHeader
            icon={Plane}
            eyebrow={tx('Medical Travel & Global Patient Flow · MHTC Registered')}
            title={tx('Cross-Border Medical Tourism & International Patient Inquiries')}
            description={tx('Facility medical travel coordination desk, treatment cost quotation estimations, and travel itinerary tracking.')}
            badges={<BannerBadge tone="brand">{tx('MHTC Healthcare Travel')}</BannerBadge>}
            tabs={isAdmin ? [
              { id: 'cases', label: 'Cross-Border Patient Cases', icon: Briefcase },
              { id: 'facilities', label: 'Facilities Management', icon: Building2 },
            ] : undefined}
            activeTab={tab}
            onTabChange={(id) => { setTab(id as any); setOpen(null); }}
          />
        )}
        {tab === 'cases' && (me && me.facilities.length === 0
          ? <p className="text-xs bg-white border border-dashed border-slate-300 p-6 text-center text-slate-600">{tx('You are not assigned to a facility yet. An admin adds you from Global Patient Services > Facilities.')}</p>
          : open ? <StaffCase id={open} onBack={() => setOpen(null)} /> : <CaseQueue onOpen={setOpen} isAdmin={isAdmin} />)}
        {tab === 'facilities' && isAdmin && <FacilityAdmin />}
      </div>
    );
  }

  return (
    <div className="w-full space-y-0">
      {isPractitioner ? (
        <PractitionerHeroBanner
          currentUser={currentUser}
          professionals={professionals}
          reviews={reviews}
          bookings={bookings}
          groupName="Global Patient Services"
          tabs={[
            { id: 'cases', label: 'Cases', icon: FolderOpen },
            ...(isAdmin ? [{ id: 'facilities', label: 'Facilities', icon: Building2 }] : []),
          ]}
          activeTab={tab}
          onTabChange={t => { setTab(t as any); setOpen(null); }}
          tabsLabel={tx('Global Patient Services Desk')}
        />
      ) : (
        <DashboardHeader
          icon={Briefcase} eyebrow={tx('Cross-Border Care & Referrals')} title={tx('Global Patient Services Desk')}
          description={tx('Manage international enquiries, review cross-border medical files, issue itemised hospital quotes, and author discharge summaries.')}
          tabs={[{ id: 'cases', label: 'Cases', icon: FolderOpen }, ...(isAdmin ? [{ id: 'facilities', label: 'Facilities', icon: Building2 }] : [])]}
          activeTab={tab} onTabChange={t => { setTab(t as any); setOpen(null); }}
        />
      )}
      <div className="page-w mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {isPractitioner && (
          <WorkspaceHeader
            icon={Briefcase}
            eyebrow={tx('Cross-Border Care & Referrals')}
            title={tx('Global Patient Services Desk')}
            description={tx('Manage international enquiries, review cross-border medical files, issue itemised hospital quotes, and author discharge summaries.')}
            badges={<BannerBadge tone="brand">{tx('MHTC Desk')}</BannerBadge>}
          />
        )}
        {tab === 'cases' && (me && me.facilities.length === 0
          ? <p className="text-xs bg-white border border-dashed border-slate-300 p-6 text-center text-slate-600">{tx('You are not assigned to a facility yet. An admin adds you from Global Patient Services > Facilities.')}</p>
          : open ? <StaffCase id={open} onBack={() => setOpen(null)} /> : <CaseQueue onOpen={setOpen} isAdmin={isAdmin} />)}
        {tab === 'facilities' && isAdmin && <FacilityAdmin />}
      </div>
    </div>
  );
}

function CaseQueue({ onOpen, isAdmin = false }: { onOpen: (id: string) => void; isAdmin?: boolean }) {
  const tx = useTr();
  const [list, setList] = useState<any[] | null>(null);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [facilities, setFacilities] = useState<any[] | null>(null);
  useEffect(() => { jget('/api/tourism/desk/cases').then(d => setList(d.status === 'success' ? d.data : [])).catch(() => setList([])); }, []);
  useEffect(() => { if (isAdmin) jget('/api/admin/tourism/facilities').then(d => d.status === 'success' && setFacilities(d.data)).catch(() => {}); }, [isAdmin]);
  const all = list ?? [];
  const count = (k: string) => all.filter(c => c.status === k).length;
  const open = all.filter(c => c.status !== 'completed' && c.status !== 'closed').length;
  const q = query.trim().toLowerCase();
  const shown = all
    .filter(c => !status || c.status === status)
    .filter(c => !q || `${c.patient} ${c.country ?? ''} ${c.facility} ${c.summary ?? ''}`.toLowerCase().includes(q));
  const current = all.find(c => c.id === picked) || null;
  const listed = facilities ? facilities.filter(f => f.active && !f.hiddenReason).length : 0;
  return (
    <div className="space-y-5">
      <section aria-label={tx('Cases at a glance')} className={qStrip}>
        <QStat label={tx('Open cases')} value={list ? open : '—'} note={tx('Enquiry to in treatment')} />
        <QStat label={tx('Quoted')} value={list ? count('quoted') : '—'} note={tx('Waiting for the patient')} />
        <QStat label={tx('Accepted')} value={list ? count('accepted') : '—'} note={tx('Ready to plan travel')} />
        {isAdmin
          ? <QStat label={tx('Facilities on the desk')} value={facilities ? facilities.length : '—'} note={facilities ? `${listed} ${tx('listed')} · ${facilities.length - listed} ${tx('hidden')}` : tx('Loading…')} />
          : <QStat label={tx('In treatment')} value={list ? count('in_treatment') : '—'} note={tx('Being treated now')} />}
      </section>

      <div className={qTwoCol}>
        <section aria-labelledby="cases-h" className={qCard}>
          <h3 id="cases-h" className="sr-only">{tx('Cross-border cases')}</h3>
          <div className="p-4 space-y-3">
            <QSearch id="case-search" value={query} onChange={setQuery} placeholder={tx('Search by country, facility or what the patient needs')} />
            <div role="group" aria-label={tx('Status filter')} className="flex flex-wrap gap-2">
              <QChip on={status === ''} onClick={() => setStatus('')} label={tx('All')} count={all.length} />
              {Object.entries(STATUS_LABEL).map(([k, l]) => <QChip key={k} on={status === k} onClick={() => setStatus(k)} label={tx(l)} count={count(k)} />)}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className={qHead}>
                  <th scope="col" className="px-4 py-2">{tx('Patient and need')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Facility')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Updated')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--t-100)]">
                {list && shown.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-10 text-center">
                    <p className="text-sm font-bold text-slate-800">{all.length === 0 ? tx('No cases.') : tx('No cases here')}</p>
                    <p className="text-xs text-slate-600 mt-1">{all.length === 0 ? tx('International patient enquiries appear here as they arrive.') : tx('Try another status or search.')}</p>
                  </td></tr>
                )}
                {shown.map(c => {
                  const on = picked === c.id;
                  return (
                    <tr key={c.id} onClick={() => setPicked(c.id)} className={`cursor-pointer transition-colors ${on ? 'ws-row-on' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3 max-w-[340px]">
                        <button type="button" onClick={() => setPicked(c.id)} className="text-left cursor-pointer w-full">
                          <span className="block text-sm font-bold text-slate-900">{c.patient} ({c.country ?? '—'})</span>
                          <span className="block text-xs text-slate-600 truncate">{c.summary}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-800">{c.facility}</td>
                      <td className="px-4 py-3"><span className="inline-flex px-2.5 py-1 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-800)] font-semibold">{tx(STATUS_LABEL[c.status] ?? c.status)}</span></td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{formatDate(c.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {all.length} · {tx('most recently updated first')}</p>
        </section>

        {!current ? (
          <div className={`${qPanel} text-center flex flex-col items-center gap-1.5`}>
            <Plane className="h-7 w-7 text-[color:var(--t-700)]" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-900 mt-1">{tx('Choose a case to work on')}</p>
            <p className="text-xs text-slate-600 max-w-[36ch]">{tx("The patient's request, the facility, the arrival date and the next step appear here.")}</p>
          </div>
        ) : (
          <aside aria-labelledby="case-pick-h" className={`${qPanel} space-y-3 text-xs`}>
            <div>
              <h3 id="case-pick-h" className="text-sm font-bold text-slate-900">{current.patient} ({current.country ?? '—'})</h3>
              <p className="text-slate-600">{current.facility} · {tx(STATUS_LABEL[current.status] ?? current.status)}</p>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">{current.summary}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="font-semibold text-slate-600">{tx('Updated')}</dt><dd className="text-slate-900">{formatDate(current.updatedAt)}</dd>
              <dt className="font-semibold text-slate-600">{tx('Wants to arrive')}</dt><dd className="text-slate-900">{current.preferredFrom ?? tx('Not given')}</dd>
            </dl>
            <button type="button" onClick={() => onOpen(current.id)} className={`${btn} w-full min-h-[40px]`}>{tx('Open the case')}</button>
          </aside>
        )}
      </div>
    </div>
  );
}

function StaffCase({ id, onBack }: { id: string; onBack: () => void }) {
  const tx = useTr();
  const [c, setC] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const load = useCallback(() => { jget(`/api/tourism/cases/${id}`).then(d => d.status === 'success' && setC(d.data)).catch(() => {}); }, [id]);
  useEffect(() => { load(); }, [load]);
  const say = (d: any, ok = 'Saved.') => { setMsg(d.status === 'success' ? ok : d.message); if (d.status === 'success') load(); return d; };
  if (!c) return <p className="text-xs text-slate-500">{tx('Loading…')}</p>;
  const n = c.needs ?? {};
  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs font-bold underline cursor-pointer">{tx('← All cases')}</button>
      {msg && <p className="text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 p-2" role="status">{msg}</p>}
      <section className="bg-white border border-slate-200 p-5 text-xs space-y-1">
        <h2 className="font-extrabold text-base">{c.patient.name} · {c.homeCountry ?? '—'} · <span className="text-[color:var(--t-700)]">{STATUS_LABEL[c.status] ?? c.status}</span></h2>
        <p>{c.patient.email}</p><p className="text-xs">{c.summary}</p>
        <p>Dates: {c.preferredFrom ?? '—'} to {c.preferredTo ?? '—'} · Needs: {['interpreter', 'airportPickup', 'halalFood', 'prayerRoom', 'accommodation'].filter(k => n[k]).join(', ') || 'none'}{n.interpreterLanguage ? ` (${n.interpreterLanguage})` : ''}</p>
        <p>Documents: {c.files.length ? c.files.map((f: any) => <a key={f.id} className="underline font-bold mr-3 inline-flex items-center gap-1" href={`/api/tourism/cases/${id}/files/${f.id}`}><Download className="h-3 w-3" />{f.kind} · {f.name}</a>) : c.filesHidden ? 'the patient has not agreed to share their files' : 'none uploaded'}</p>
      </section>

      {['enquiry', 'quoted', 'accepted'].includes(c.status) && <QuoteBuilder caseId={id} onDone={say} />}
      {c.quotes.length > 0 && <section className="bg-white border border-slate-200 p-4 text-xs space-y-1"><h3 className="font-black uppercase tracking-wide">{tx('Quotes sent')}</h3>{c.quotes.map((q: any) => <p key={q.id}>v{q.version} · {q.status} · {formatMoney(q.total)} · valid to {q.validUntil}</p>)}</section>}

      <Itinerary c={c} onDone={say} />

      <section className="bg-white border border-slate-200 p-4 text-xs space-y-2">
        <h3 className="font-black uppercase tracking-wide">{tx('Treatment')}</h3>
        <div className="flex flex-wrap gap-2">
          {c.status === 'accepted' && <button className={btn} onClick={async () => say(await jsend('POST', `/api/tourism/desk/cases/${id}/status`, { status: 'in_treatment' }), 'Treatment started.')}>{tx('Start treatment')}</button>}
          {c.status === 'in_treatment' && c.discharge && <button className={btn} onClick={async () => say(await jsend('POST', `/api/tourism/desk/cases/${id}/status`, { status: 'completed' }), 'Completed.')}>{tx('Mark completed')}</button>}
        </div>
        {['in_treatment', 'completed'].includes(c.status) && <Discharge c={c} onDone={say} />}
      </section>

      <section className="bg-white border border-slate-200 p-4 text-xs space-y-2">
        <h3 className="font-black uppercase tracking-wide">{tx('Messages')}</h3>
        <ul className="space-y-1.5">{c.messages.map((m: any) => <li key={m.id} className={`p-2 border ${m.mine ? 'bg-[color:var(--t-50)] border-[color:var(--t-200)]' : 'bg-slate-50 border-slate-200'}`}><b>{m.mine ? 'You' : m.senderName}</b> · {formatDate(m.ts)}<br />{m.text}</li>)}</ul>
        {c.status !== 'closed' && <form onSubmit={async e => { e.preventDefault(); const d = say(await jsend('POST', `/api/tourism/cases/${id}/messages`, { text }), 'Sent.'); if (d) setText(''); }} className="flex gap-2"><input className={`${input} flex-1`} value={text} onChange={e => setText(e.target.value)} placeholder={tx('Reply to the patient')} maxLength={2000} /><button className={btn}>{tx('Send')}</button></form>}
      </section>
    </div>
  );
}

function QuoteBuilder({ caseId, onDone }: { caseId: string; onDone: (d: any, ok?: string) => any }) {
  const tx = useTr();
  const blank = { label: '', category: 'procedure', amount: '' };
  const [items, setItems] = useState<any[]>([{ ...blank }]);
  const [f, setF] = useState({ inclusions: '', exclusions: '', cancellationTerms: '', paymentTerms: '', validUntil: '' });
  const set = (i: number, p: any) => setItems(items.map((it, k) => (k === i ? { ...it, ...p } : it)));
  const total = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = onDone(await jsend('POST', `/api/tourism/desk/cases/${caseId}/quotes`, { ...f, items: items.map(i => ({ ...i, amount: Number(i.amount) })) }), tx('Quote sent to the patient.'));
    if (d) setItems([{ ...blank }]);
  };
  return (
    <form onSubmit={submit} className="bg-white border border-slate-200 p-4 text-xs space-y-2">
      <h3 className="font-black uppercase tracking-wide">{tx('Send a quote (package price)')}</h3>
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-[1fr_9rem_7rem_auto] gap-2">
          <input className={input} required placeholder={tx('Item (e.g. Knee replacement, 5 nights ward)')} value={it.label} onChange={e => set(i, { label: e.target.value })} />
          <CustomSelect className={select} value={it.category} onChange={e => set(i, { category: e.target.value })}>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{tx(l)}</option>)}</CustomSelect>
          <input className={input} required type="number" min={0} step="0.01" placeholder={tx('RM')} value={it.amount} onChange={e => set(i, { amount: e.target.value })} />
          <button type="button" className="text-rose-700 font-bold cursor-pointer" onClick={() => items.length > 1 && setItems(items.filter((_, k) => k !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="font-bold underline cursor-pointer" onClick={() => setItems([...items, { ...blank }])}>{tx('Add item')}</button>
      <p className="font-bold">Subtotal {formatMoney(total)} <span className="font-normal text-slate-500">{tx('(service tax is added automatically where it applies)')}</span></p>
      <textarea className={`${input} w-full`} rows={2} placeholder={tx('Included (optional)')} value={f.inclusions} onChange={e => setF({ ...f, inclusions: e.target.value })} />
      <textarea className={`${input} w-full`} rows={2} required placeholder={tx('NOT included (required): complications, extra nights, flights, visa…')} value={f.exclusions} onChange={e => setF({ ...f, exclusions: e.target.value })} />
      <textarea className={`${input} w-full`} rows={2} required placeholder={tx('Cancellation and refund terms (required)')} value={f.cancellationTerms} onChange={e => setF({ ...f, cancellationTerms: e.target.value })} />
      <input className={`${input} w-full`} placeholder={tx('Payment terms (optional)')} value={f.paymentTerms} onChange={e => setF({ ...f, paymentTerms: e.target.value })} />
      <label className="flex items-center gap-2">{tx('Valid until')} <input className={input} type="date" required value={f.validUntil} onChange={e => setF({ ...f, validUntil: e.target.value })} /></label>
      <button className={btn}>{tx('Send quote')}</button>
    </form>
  );
}

function Itinerary({ c, onDone }: { c: any; onDone: (d: any, ok?: string) => any }) {
  const tx = useTr();
  const [v, setV] = useState({ date: '', kind: 'arrival', title: '', note: '' });
  return (
    <section className="bg-white border border-slate-200 p-4 text-xs space-y-2">
      <h3 className="font-black uppercase tracking-wide">{tx('Itinerary')}</h3>
      <ul className="space-y-1">{c.itinerary.map((i: any) => <li key={i.id}><b>{i.date}</b> · {i.title}{i.note ? ` — ${i.note}` : ''} <button className="text-rose-700 font-bold cursor-pointer" onClick={async () => onDone(await jsend('DELETE', `/api/tourism/desk/cases/${c.id}/itinerary/${i.id}`), 'Removed.')}>remove</button></li>)}</ul>
      {c.status !== 'closed' && (
        <form onSubmit={async e => { e.preventDefault(); const d = onDone(await jsend('POST', `/api/tourism/desk/cases/${c.id}/itinerary`, v), 'Added. The patient was notified.'); if (d) setV({ ...v, title: '', note: '' }); }} className="flex flex-wrap gap-2">
          <input type="date" className={input} required value={v.date} onChange={e => setV({ ...v, date: e.target.value })} />
          <CustomSelect className={select} value={v.kind} onChange={e => setV({ ...v, kind: e.target.value })}>{ITIN.map(([k, l]) => <option key={k} value={k}>{tx(l)}</option>)}</CustomSelect>
          <input className={`${input} flex-1 min-w-[10rem]`} required placeholder={tx('Title (e.g. Airport pickup 14:00)')} value={v.title} onChange={e => setV({ ...v, title: e.target.value })} />
          <input className={`${input} flex-1 min-w-[8rem]`} placeholder={tx('Note')} value={v.note} onChange={e => setV({ ...v, note: e.target.value })} />
          <button className={btn}>{tx('Add')}</button>
        </form>
      )}
    </section>
  );
}

function Discharge({ c, onDone }: { c: any; onDone: (d: any, ok?: string) => any }) {
  const tx = useTr();
  const [s, setS] = useState(c.discharge?.summary ?? '');
  const [p, setP] = useState(c.discharge?.followUpPlan ?? '');
  return (
    <form onSubmit={async e => { e.preventDefault(); onDone(await jsend('POST', `/api/tourism/desk/cases/${c.id}/discharge`, { summary: s, followUpPlan: p }), 'Discharge summary saved. The patient was notified.'); }} className="space-y-2">
      <p className="font-bold">{tx('Discharge summary (written by the treating doctor)')}</p>
      <textarea className={`${input} w-full`} rows={4} required minLength={20} maxLength={4000} value={s} onChange={e => setS(e.target.value)} placeholder={tx('Procedure done, findings, medicines at discharge, wound care…')} />
      <textarea className={`${input} w-full`} rows={2} maxLength={2000} value={p} onChange={e => setP(e.target.value)} placeholder={tx('Follow-up plan for the patient and their home doctor')} />
      <button className={btn}>{c.discharge ? 'Update summary' : 'Save summary'}</button>
    </form>
  );
}

// ───────── admin: facilities ─────────
const KIND_LABEL: Record<string, string> = { hospital: 'Hospital', specialist_centre: 'Specialist centre', clinic: 'Clinic', dental: 'Dental' };
const isListed = (f: any) => !!f.active && !f.hiddenReason;
const asList = (v: any): string[] => (Array.isArray(v) ? v : typeof v === 'string' && v ? v.split(',').map((x: string) => x.trim()) : []);
const placeOf = (f: any) => (f.state && f.state !== f.city ? [f.city, f.state] : [f.city]).filter(Boolean).join(', ') || '—';
const qLabel ='block text-xs font-semibold text-slate-700 mt-3';
const qInput = 'block w-full mt-1.5 h-10 px-2.5 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 focus:outline-none focus:border-[color:var(--t-600)]';
const qGhost = 'w-full min-h-[40px] bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-[color:var(--t-700)] text-xs font-bold cursor-pointer';
const qPill = 'inline-flex px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap';

function FacilityAdmin() {
  const tx = useTr();
  const [list, setList] = useState<any[] | null>(null);
  const [msg, setMsg] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'listed' | 'hidden' | 'unchecked' | 'accredited'>('all');
  const [picked, setPicked] = useState<string | null>(null);
  const [nf, setNf] = useState({ name: '', kind: 'hospital', city: '', state: '', languages: '', specialties: '' });
  const load = useCallback(() => { jget('/api/admin/tourism/facilities').then(d => setList(d.status === 'success' ? d.data : [])).catch(() => setList([])); }, []);
  useEffect(() => { load(); }, [load]);
  const say = (d: any, ok = 'Saved.') => { setMsg(d.status === 'success' ? tx(ok) : d.message); if (d.status === 'success') load(); };
  const csv = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

  const all = (list ?? []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const accredited = (f: any) => (f.allAccreditations ?? []).length > 0;
  const tests: Record<typeof filter, (f: any) => boolean> = {
    all: () => true,
    listed: isListed,
    hidden: f => !isListed(f),
    unchecked: f => !f.licenceChecked,
    accredited,
  };
  const n = (k: typeof filter) => all.filter(tests[k]).length;
  const q = query.trim().toLowerCase();
  const shown = all
    .filter(tests[filter])
    .filter(f => !q || `${f.name} ${f.city ?? ''} ${f.state ?? ''} ${asList(f.specialties).join(' ')}`.toLowerCase().includes(q));
  const current = all.find(f => f.id === picked) || null;
  const hospitals = all.filter(f => f.kind === 'hospital').length;
  const unchecked = all.filter(f => !f.licenceChecked);
  const withStaff = all.filter(f => (f.staff ?? []).length > 0).length;
  const accBodies = Array.from(new Set(all.flatMap(f => (f.allAccreditations ?? []).map((a: any) => a.body))));

  return (
    <div className="space-y-5">
      {msg && <p className="text-xs font-bold text-[color:var(--t-800)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-3 py-2" role="status">{msg}</p>}
      <section aria-label={tx('Facilities at a glance')} className={qStrip}>
        <QStat label={tx('Facilities on the desk')} value={list ? all.length : '—'} note={list ? `${hospitals} ${tx('hospitals')} · ${all.length - hospitals} ${tx('other facilities')}` : tx('Loading…')} />
        <QStat label={tx('Listed to patients')} value={list ? n('listed') : '—'} note={`${n('hidden')} ${tx('hidden from the desk')}`} />
        <QStat alert={unchecked.length > 0} label={tx('Licence not checked')} value={list ? unchecked.length : '—'} note={unchecked.length === 0 ? tx('Every licence checked') : unchecked.length === 1 ? unchecked[0].name : tx('Check before listing')} />
        <QStat label={tx('Accredited')} value={list ? n('accredited') : '—'} note={`${accBodies.length ? accBodies.join(', ') + ' · ' : ''}${withStaff} ${tx('with staff linked')}`} />
      </section>

      <div className={qTwoCol}>
        <section aria-labelledby="fac-h" className={qCard}>
          <h3 id="fac-h" className="sr-only">{tx('Facilities')}</h3>
          <div className="p-4 space-y-3">
            <QSearch id="fac-search" value={query} onChange={setQuery} placeholder={tx('Search by facility, city or specialty')} />
            <div role="group" aria-label={tx('Facility filter')} className="flex flex-wrap gap-2">
              <QChip on={filter === 'all'} onClick={() => setFilter('all')} label={tx('All')} count={n('all')} />
              <QChip on={filter === 'listed'} onClick={() => setFilter('listed')} label={tx('Listed')} count={n('listed')} />
              <QChip on={filter === 'hidden'} onClick={() => setFilter('hidden')} label={tx('Hidden')} count={n('hidden')} />
              <QChip on={filter === 'unchecked'} onClick={() => setFilter('unchecked')} label={tx('Licence not checked')} count={n('unchecked')} />
              <QChip on={filter === 'accredited'} onClick={() => setFilter('accredited')} label={tx('Accredited')} count={n('accredited')} />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className={qHead}>
                  <th scope="col" className="px-4 py-2">{tx('Facility')}</th>
                  <th scope="col" className="px-4 py-2">{tx('City')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Licence')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Accreditation')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Staff')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--t-100)]">
                {list && shown.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center">
                    <p className="text-sm font-bold text-slate-800">{all.length === 0 ? tx('No facilities yet') : tx('No facilities here')}</p>
                    <p className="text-xs text-slate-600 mt-1">{all.length === 0 ? tx('Add the first facility on the right.') : tx('Try another filter or search.')}</p>
                  </td></tr>
                )}
                {shown.map(f => {
                  const on = picked === f.id;
                  const specs = asList(f.specialties);
                  return (
                    <tr key={f.id} onClick={() => setPicked(f.id)} className={`cursor-pointer transition-colors ${on ? 'ws-row-on' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3 max-w-[300px]">
                        <button type="button" onClick={() => setPicked(f.id)} aria-pressed={on} className="text-left cursor-pointer w-full">
                          <span className="block text-sm font-bold text-slate-900">{f.name}</span>
                          <span className="block text-xs text-slate-600 truncate">{tx(KIND_LABEL[f.kind] ?? f.kind)}{specs.length ? ` · ${specs.join(', ')}` : ''}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-800">{placeOf(f)}</td>
                      <td className="px-4 py-3">{f.licenceChecked
                        ? <span className={`${qPill} bg-[color:var(--t-50)] text-[color:var(--t-800)]`}>{tx('Checked')}</span>
                        : <span className={`${qPill} bg-amber-100 text-amber-900`}>{tx('Not checked')}</span>}</td>
                      <td className="px-4 py-3">{accredited(f) ? <span className="text-slate-900">{(f.allAccreditations ?? []).map((a: any) => a.body).join(', ')}</span> : <span className="text-slate-600">{tx('None')}</span>}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-800">{(f.staff ?? []).length}</td>
                      <td className="px-4 py-3">{isListed(f)
                        ? <span className={`${qPill} bg-[color:var(--t-50)] text-[color:var(--t-800)]`}>{tx('Listed')}</span>
                        : <span className={`${qPill} bg-slate-100 text-slate-700`}>{tx('Hidden')}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {all.length} · {tx('A to Z')}</p>
        </section>

        {current ? (
          <FacilityPanel key={current.id} f={current} say={say} onClose={() => setPicked(null)} />
        ) : (
          <form
            aria-labelledby="fac-add-h"
            onSubmit={async e => { e.preventDefault(); say(await jsend('POST', '/api/admin/tourism/facilities', { ...nf, languages: csv(nf.languages), specialties: csv(nf.specialties), acceptsInternational: true, services: {} }), 'Facility added. Now record its licence and accreditation, and assign staff.'); setNf({ name: '', kind: 'hospital', city: '', state: '', languages: '', specialties: '' }); }}
            className={qPanel}
          >
            <h3 id="fac-add-h" className="text-sm font-bold text-slate-900">{tx('Add a facility')}</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tx('Record its licence and accreditation next, then link staff so case coordinators can quote with it.')}</p>
            <label htmlFor="nf-name" className={qLabel}>{tx('Facility name')}</label>
            <input id="nf-name" className={qInput} required value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="nf-kind" className={qLabel}>{tx('Type')}</label>
                <select id="nf-kind" className={qInput} value={nf.kind} onChange={e => setNf({ ...nf, kind: e.target.value })}>
                  {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{tx(l)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="nf-city" className={qLabel}>{tx('City')}</label>
                <input id="nf-city" className={qInput} value={nf.city} onChange={e => setNf({ ...nf, city: e.target.value })} />
              </div>
            </div>
            <label htmlFor="nf-state" className={qLabel}>{tx('State')}</label>
            <input id="nf-state" className={qInput} value={nf.state} onChange={e => setNf({ ...nf, state: e.target.value })} />
            <label htmlFor="nf-lang" className={qLabel}>{tx('Languages spoken')}</label>
            <input id="nf-lang" className={qInput} placeholder={tx('English, Malay')} value={nf.languages} onChange={e => setNf({ ...nf, languages: e.target.value })} />
            <label htmlFor="nf-spec" className={qLabel}>{tx('Specialties')}</label>
            <input id="nf-spec" className={qInput} placeholder={tx('Cardiology, Orthopaedics')} value={nf.specialties} onChange={e => setNf({ ...nf, specialties: e.target.value })} />
            <button className={`${btn} w-full min-h-[40px] mt-4`}>{tx('Add facility')}</button>
            <p className="text-xs text-slate-600 mt-3 leading-relaxed">{tx('Choose a facility in the list to check its licence, record accreditation, link staff or hide it.')}</p>
          </form>
        )}
      </div>
    </div>
  );
}

function FacilityPanel({ f, say, onClose }: { f: any; say: (d: any, ok?: string) => void; onClose: () => void; key?: React.Key }) {
  const tx = useTr();
  const [lic, setLic] = useState({ licenceNo: '', licenceExpiry: '', reference: '', confirmed: false });
  const [acc, setAcc] = useState({ body: 'JCI', number: '', validUntil: '', reference: '', confirmed: false });
  const [email, setEmail] = useState('');
  const langs = asList(f.languages);
  const specs = asList(f.specialties);
  const accs: any[] = f.allAccreditations ?? [];
  const staff: any[] = f.staff ?? [];
  const sec = 'border-t border-[color:var(--t-100)] pt-4';
  const secHead = 'flex items-center justify-between gap-2 text-[13px] font-bold text-slate-900';
  const okPill = `${qPill} bg-[color:var(--t-50)] text-[color:var(--t-800)]`;
  return (
    <aside aria-labelledby="fac-pick-h" className={`${qPanel} space-y-4 text-xs`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="fac-pick-h" className="text-base font-bold text-slate-900">{f.name}</h3>
          <p className="text-slate-600 mt-0.5">{tx(KIND_LABEL[f.kind] ?? f.kind)} · {placeOf(f)} · {isListed(f) ? tx('Listed to patients') : tx('Hidden')}</p>
          {f.hiddenReason && <p className="text-red-800 font-semibold mt-1">{tx('Hidden:')} {f.hiddenReason}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label={tx('Close')} className="h-9 w-9 shrink-0 inline-flex items-center justify-center bg-white border border-[color:var(--t-200)] text-[color:var(--t-700)] text-base font-bold cursor-pointer">×</button>
      </div>

      <dl className="grid grid-cols-2 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        <div className="bg-white px-3 py-2.5"><dt className="font-semibold text-slate-600">{tx('Languages')}</dt><dd className="font-bold text-slate-900 mt-0.5">{langs.join(', ') || '—'}</dd></div>
        <div className="bg-white px-3 py-2.5"><dt className="font-semibold text-slate-600">{tx('Specialties')}</dt><dd className="font-bold text-slate-900 mt-0.5">{specs.join(', ') || '—'}</dd></div>
      </dl>

      <form className={sec} onSubmit={async e => { e.preventDefault(); say(await jsend('POST', `/api/admin/tourism/facilities/${f.id}/licence`, lic), 'Licence recorded.'); }}>
        <h4 className={secHead}>{tx('Licence')}{f.licenceChecked ? <span className={okPill}>{tx('Checked')}</span> : <span className={`${qPill} bg-amber-100 text-amber-900`}>{tx('Not checked')}</span>}</h4>
        <p className="text-slate-700 mt-1.5 leading-relaxed">{f.licenceChecked ? `${tx('Valid until')} ${formatDate(f.licenceExpiry)}. ${tx('Record it again when the facility renews.')}` : tx('Record the MOH facility licence check before listing this facility.')}</p>
        <div className="grid grid-cols-2 gap-2.5">
          <div><label htmlFor="lic-no" className={qLabel}>{tx('Licence number')}</label><input id="lic-no" className={qInput} required value={lic.licenceNo} onChange={e => setLic({ ...lic, licenceNo: e.target.value })} /></div>
          <div><label htmlFor="lic-exp" className={qLabel}>{tx('Expires')}</label><input id="lic-exp" className={qInput} required type="date" value={lic.licenceExpiry} onChange={e => setLic({ ...lic, licenceExpiry: e.target.value })} /></div>
        </div>
        <label htmlFor="lic-ref" className={qLabel}>{tx('How you checked it')}</label>
        <input id="lic-ref" className={qInput} required placeholder={tx('Who confirmed it, reference')} value={lic.reference} onChange={e => setLic({ ...lic, reference: e.target.value })} />
        <label className="flex items-center gap-2 mt-3 font-semibold text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[color:var(--t-600)]" checked={lic.confirmed} onChange={e => setLic({ ...lic, confirmed: e.target.checked })} />{tx('I checked this with the regulator')}</label>
        <button className={`${btn} w-full min-h-[40px] mt-3`}>{tx('Record licence')}</button>
      </form>

      <form className={sec} onSubmit={async e => { e.preventDefault(); say(await jsend('POST', `/api/admin/tourism/facilities/${f.id}/accreditations`, acc), 'Accreditation recorded.'); }}>
        <h4 className={secHead}>{tx('Accreditation')}{accs.length > 0 ? <span className={okPill}>{accs.map(a => a.body).join(', ')}</span> : <span className={`${qPill} bg-slate-100 text-slate-700`}>{tx('None')}</span>}</h4>
        {accs.length > 0
          ? <ul className="mt-1.5 space-y-0.5 text-slate-700">{accs.map((a, i) => <li key={i}>{a.body} {a.number} · {tx('valid until')} {formatDate(a.validUntil)}</li>)}</ul>
          : <p className="text-slate-700 mt-1.5">{tx('No JCI or MSQH accreditation verified yet.')}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="acc-body" className={qLabel}>{tx('Body')}</label>
            <select id="acc-body" className={qInput} value={acc.body} onChange={e => setAcc({ ...acc, body: e.target.value })}><option value="JCI">JCI</option><option value="MSQH">MSQH</option><option value="other">{tx('Other')}</option></select>
          </div>
          <div><label htmlFor="acc-no" className={qLabel}>{tx('Certificate number')}</label><input id="acc-no" className={qInput} required value={acc.number} onChange={e => setAcc({ ...acc, number: e.target.value })} /></div>
          <div><label htmlFor="acc-until" className={qLabel}>{tx('Valid until')}</label><input id="acc-until" className={qInput} required type="date" value={acc.validUntil} onChange={e => setAcc({ ...acc, validUntil: e.target.value })} /></div>
          <div><label htmlFor="acc-ref" className={qLabel}>{tx('How you checked it')}</label><input id="acc-ref" className={qInput} required value={acc.reference} onChange={e => setAcc({ ...acc, reference: e.target.value })} /></div>
        </div>
        <label className="flex items-center gap-2 mt-3 font-semibold text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[color:var(--t-600)]" checked={acc.confirmed} onChange={e => setAcc({ ...acc, confirmed: e.target.checked })} />{tx('I checked this with the accrediting body')}</label>
        <button className={`${qGhost} mt-3`}>{tx('Record accreditation')}</button>
      </form>

      <div className={sec}>
        <h4 className={secHead}>{tx('Staff')}<span className={okPill}>{staff.length}</span></h4>
        {staff.length === 0 && <p className="text-slate-700 mt-1.5">{tx('No staff linked yet.')}</p>}
        {staff.map(s => (
          <div key={s.id} className="flex items-center justify-between gap-2 mt-2 px-2.5 py-2 border border-[color:var(--t-100)]">
            <span className="min-w-0"><b className="text-slate-900">{s.name}</b> <span className="text-slate-600 break-all">{s.email}</span></span>
            <button type="button" className="h-8 px-2.5 shrink-0 bg-white border border-slate-300 text-slate-700 font-semibold cursor-pointer hover:border-red-400 hover:text-red-800" onClick={async () => say(await jsend('DELETE', `/api/admin/tourism/facilities/${f.id}/staff/${s.id}`), 'Removed.')}>{tx('Remove')}</button>
          </div>
        ))}
        <form onSubmit={async e => { e.preventDefault(); say(await jsend('POST', `/api/admin/tourism/facilities/${f.id}/staff`, { email }), 'Staff added.'); setEmail(''); }} className="grid grid-cols-[1fr_auto] gap-2 mt-2">
          <label htmlFor="staff-email" className="sr-only">{tx('Practitioner email to add as staff')}</label>
          <input id="staff-email" className={`${qInput} mt-0`} type="email" required placeholder={tx('Practitioner email')} value={email} onChange={e => setEmail(e.target.value)} />
          <button className="h-10 px-3.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-[color:var(--t-700)] font-bold cursor-pointer">{tx('Link')}</button>
        </form>
      </div>

      <div className={sec}>
        <button type="button" className={qGhost} onClick={async () => say(await jsend('POST', `/api/admin/tourism/facilities/${f.id}/active`, { active: !f.active }), 'Updated.')}>{f.active ? tx('Hide from the desk') : tx('List this facility')}</button>
      </div>
    </aside>
  );
}
