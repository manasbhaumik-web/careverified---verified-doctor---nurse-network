import React, { useCallback, useEffect, useId, useState } from 'react';
import { Plus, Search, ShieldCheck } from 'lucide-react';
import { useTr } from '../../locale';
import PaymentDialog from '../../components/PaymentDialog';

interface Recipient { id: string; name: string; relationship: string | null; birthYear: number | null; address: string | null; city: string | null; state: string | null; needs: string | null }
interface Caregiver { id: string; name: string; specialty: string; city: string | null; languages: string[]; bio: string; ratePerHour: number; validUntil: string | null; badge: string; experienceYears: number | null }
interface Visit {
  id: string; status: 'requested' | 'accepted' | 'confirmed' | 'completed' | 'declined' | 'cancelled' | 'expired';
  date: string; startTime: string; hours: number; ratePerHour: number; total: number;
  caregiver: { id: string; name: string }; recipient: { id: string; name: string } | null;
  familyNote: string | null; declineReason: string | null; visitNote: string | null; acceptedAt: string | null;
}

const api = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
const myr = (n: number) => `RM ${n.toFixed(2)}`;
const emptyRec = { name: '', relationship: '', birthYear: '', address: '', city: '', state: '', needs: '' };

const STATUS: Record<Visit['status'], { label: string; cls: string }> = {
  requested: { label: 'Waiting for the caregiver', cls: 'bg-amber-50 border-amber-300 text-amber-950' },
  accepted: { label: 'Accepted: pay to confirm', cls: 'bg-[color:var(--t-100)] border-[color:var(--t-600)] text-[color:var(--ink)]' },
  confirmed: { label: 'Confirmed', cls: 'bg-emerald-50 border-emerald-300 text-emerald-900' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 border-emerald-300 text-emerald-900' },
  declined: { label: 'Declined', cls: 'bg-red-50 border-red-300 text-red-900' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 border-slate-300 text-slate-800' },
  expired: { label: 'Expired', cls: 'bg-slate-100 border-slate-300 text-slate-800' },
};

/** Home care for a family: the people you care for, verified caregivers you can ask, and your visits (ask, pay, read the visit note). */
export default function FamilyHomeCare() {
  const tx = useTr();
  // This panel can be on the page twice, so every field id carries its own suffix for its label to work
  const uid = useId();
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rec, setRec] = useState(emptyRec);
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [adding, setAdding] = useState(false);
  const [askFor, setAskFor] = useState<Caregiver | null>(null);
  const [form, setForm] = useState({ recipientId: '', date: '', startTime: '09:00', hours: 4, note: '' });
  const [paying, setPaying] = useState<Visit | null>(null);

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([api('/api/me/care-recipients'), api('/api/homecare/caregivers'), api('/api/homecare/requests')]);
    if (a.status === 'success') setRecipients(a.data);
    if (b.status === 'success') setCaregivers(b.data);
    if (c.status === 'success') setVisits(c.data);
  }, []);
  useEffect(() => { load().catch(() => setMsg({ ok: false, text: tx('Could not load.') })); }, [load]);

  const done = (r: any, okText: string) => { setMsg({ ok: r.status === 'success', text: r.status === 'success' ? okText : r.message || tx('Could not save.') }); if (r.status === 'success') load(); return r.status === 'success'; };

  const saveRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { ...rec, birthYear: rec.birthYear ? Number(rec.birthYear) : null };
    const r = editing ? await api(`/api/me/care-recipients/${editing}`, 'PUT', body) : await api('/api/me/care-recipients', 'POST', body);
    if (done(r, tx('Saved.'))) { setRec(emptyRec); setEditing(null); setAdding(false); }
  };
  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askFor) return;
    if (done(await api('/api/homecare/requests', 'POST', { ...form, caregiverId: askFor.id }), tx('Request sent. The caregiver has 48 hours to answer.'))) setAskFor(null);
  };

  const field = (k: keyof typeof emptyRec, label: string, type = 'text', placeholder?: string) => (
    <div><label htmlFor={`hc-${k}-${uid}`} className="form-label">{tx(label)}</label><input id={`hc-${k}-${uid}`} type={type} className="form-input" placeholder={placeholder ? tx(placeholder) : undefined} value={rec[k]} onChange={e => setRec({ ...rec, [k]: e.target.value })} /></div>
  );

  // Same summary strip, list and side panel as the other workspace pages
  const kinds = Array.from(new Set(caregivers.map(c => c.specialty).filter(Boolean)));
  const qq = query.trim().toLowerCase();
  const shown = caregivers
    .filter(c => kind === 'all' || c.specialty === kind)
    .filter(c => !qq || `${c.name} ${c.city ?? ''} ${c.specialty}`.toLowerCase().includes(qq));
  const waiting = visits.filter(v => v.status === 'requested').length;
  const upcoming = visits.filter(v => v.status === 'confirmed').length;
  const closePanel = () => { setAskFor(null); setAdding(false); setEditing(null); setRec(emptyRec); };
  const panelTitle = 'text-base font-bold text-slate-900';
  const closeBtn = (
    <button type="button" onClick={closePanel} aria-label={tx('Close')} className="h-9 w-9 shrink-0 inline-flex items-center justify-center bg-white border border-[color:var(--t-200)] text-[color:var(--t-700)] text-base font-bold cursor-pointer">×</button>
  );

  return (
    <section aria-labelledby="hc-h" className="space-y-5">
      <div>
        <h2 id="hc-h" className="text-lg font-extrabold">{tx('Home care for your family')}</h2>
        <p className="text-sm text-slate-700">{tx('Ask a verified caregiver to visit someone you care for. You pay only after the caregiver accepts.')}</p>
      </div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-xs font-bold p-3 border ${msg.ok ? 'text-emerald-900 bg-emerald-50 border-emerald-200' : 'text-red-900 bg-red-50 border-red-300'}`}>{msg.text}</p>}

      <section aria-label={tx('Home care at a glance')} className="ws-strip">
        <div className="ws-stat"><p className="text-xs font-semibold text-slate-600">{tx('People you care for')}</p><p className="text-2xl font-bold tabular-nums text-slate-900">{recipients.length}</p><p className="text-xs text-slate-600">{recipients.map(r => r.relationship).filter(Boolean).join(', ') || tx('Add the first person')}</p></div>
        <div className="ws-stat"><p className="text-xs font-semibold text-slate-600">{tx('Verified caregivers')}</p><p className="text-2xl font-bold tabular-nums text-slate-900">{caregivers.length}</p><p className="text-xs text-slate-600">{tx('Licence checked by MediCred')}</p></div>
        <div className="ws-stat"><p className="text-xs font-semibold text-slate-600">{tx('Waiting for an answer')}</p><p className="text-2xl font-bold tabular-nums text-slate-900">{waiting}</p><p className="text-xs text-slate-600">{tx('Caregivers answer within 48 hours')}</p></div>
        <div className="ws-stat"><p className="text-xs font-semibold text-slate-600">{tx('Upcoming visits')}</p><p className="text-2xl font-bold tabular-nums text-slate-900">{upcoming}</p><p className="text-xs text-slate-600">{tx('Paid and confirmed')}</p></div>
      </section>

      <div className="ws-two-col">
        <div className="space-y-5 min-w-0">
          <section aria-labelledby={`hc-cg-${uid}`} className="ws-list-card">
            <div className="p-4 space-y-3">
              <h3 id={`hc-cg-${uid}`} className="text-sm font-bold text-slate-900">{tx('Verified caregivers')}</h3>
              <div className="relative">
                <label htmlFor={`hc-q-${uid}`} className="sr-only">{tx('Search by city or name')}</label>
                <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input id={`hc-q-${uid}`} type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder={tx('Search by city or name')} className="ws-search-input" />
              </div>
              {kinds.length > 1 && (
                <div role="group" aria-label={tx('Type of care')} className="flex flex-wrap gap-2">
                  {[['all', tx('All')] as const, ...kinds.map(k => [k, k] as const)].map(([k, label]) => {
                    const on = kind === k;
                    const n = k === 'all' ? caregivers.length : caregivers.filter(c => c.specialty === k).length;
                    return (
                      <button key={k} type="button" aria-pressed={on} onClick={() => setKind(k)} className={`ws-chip ${on ? 'ws-chip-on' : 'ws-chip-off'}`}>
                        {label}<span className={`ws-chip-count ${on ? 'bg-white/25 text-white' : 'bg-[color:var(--t-50)] text-[color:var(--t-800)]'}`}>{n}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="ws-thead">
                    <th scope="col" className="px-4 py-2">{tx('Caregiver')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Verified')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Years')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Rate')}</th>
                    <th scope="col" className="px-4 py-2"><span className="sr-only">{tx('Actions')}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--t-100)]">
                  {shown.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center"><p className="text-sm font-bold text-slate-800">{tx('No caregivers match yet.')}</p><p className="text-xs text-slate-600 mt-1">{tx('Try another search or type of care.')}</p></td></tr>
                  )}
                  {shown.map(c => {
                    const on = askFor?.id === c.id;
                    return (
                      <tr key={c.id} className={on ? 'ws-row-on' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-3">
                          <span className="block text-sm font-bold text-slate-900">{c.name}</span>
                          <span className="block text-xs text-slate-600">{[c.specialty, c.city].filter(Boolean).join(' · ')}</span>
                        </td>
                        <td className="px-4 py-3">
                          <a href={`/verify?badge=${encodeURIComponent(c.badge)}`} className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline whitespace-nowrap">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{c.validUntil ? `${tx('Until')} ${c.validUntil}` : tx('Verified')}
                          </a>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-800">{c.experienceYears ?? '—'}</td>
                        <td className="px-4 py-3 whitespace-nowrap"><b className="text-sm text-slate-900">{myr(c.ratePerHour)}</b><span className="text-slate-600"> / {tx('hour')}</span></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" className="btn btn-sm btn-primary whitespace-nowrap" disabled={recipients.length === 0 || on}
                            title={recipients.length === 0 ? tx('Add the person you care for first') : undefined}
                            onClick={() => { setAdding(false); setEditing(null); setAskFor(c); setForm({ ...form, recipientId: recipients[0]?.id ?? '' }); }}>
                            {on ? tx('Selected') : tx('Request a visit')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {caregivers.length}</p>
          </section>

          <section aria-labelledby={`hc-v-${uid}`} className="ws-list-card">
            <h3 id={`hc-v-${uid}`} className="px-4 pt-4 text-sm font-bold text-slate-900">{tx('Your visits')}</h3>
            {visits.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-bold text-slate-900">{tx('No visits yet.')}</p>
                <p className="text-xs text-slate-600 mt-1 max-w-[52ch] mx-auto">{tx('Request a visit from a caregiver above. It shows here while you wait, and you pay once they accept.')}</p>
              </div>
            ) : (
              <ul className="p-4 space-y-3">
                {visits.map(v => (
                  <li key={v.id} className="border border-[color:var(--t-200)] bg-white p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><p className="font-bold text-sm text-slate-900">{v.caregiver.name} · {v.recipient?.name}</p><p className="text-xs text-slate-600">{v.date} {tx('at')} {v.startTime} · {v.hours} {tx('hours')} · {myr(v.total)}</p></div>
                      <span className={`text-xs font-bold px-2.5 py-1 border ${STATUS[v.status].cls}`}>{tx(STATUS[v.status].label)}</span>
                    </div>
                    {v.declineReason && <p className="text-xs text-rose-900">{tx('Reason')}: {v.declineReason}</p>}
                    {v.visitNote && <p className="text-sm bg-[color:var(--t-50)] border border-[color:var(--t-200)] p-3"><b>{tx('Visit note')}:</b> {v.visitNote}</p>}
                    <div className="flex flex-wrap gap-2">
                      {v.status === 'accepted' && <button type="button" className="btn btn-sm btn-primary" onClick={() => setPaying(v)}>{tx('Pay now')}</button>}
                      {['requested', 'accepted', 'confirmed'].includes(v.status) && <button type="button" className="btn btn-sm btn-secondary" onClick={async () => { const r = await api(`/api/homecare/requests/${v.id}/cancel`, 'POST'); done(r, r.message || tx('Cancelled.')); }}>{tx('Cancel visit')}</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {askFor ? (
          <form onSubmit={sendRequest} aria-labelledby={`hc-rq-${uid}`} className="ws-panel space-y-3 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 id={`hc-rq-${uid}`} className={panelTitle}>{tx('Request a visit')}</h3>
                <p className="text-xs text-slate-600 mt-0.5">{tx('From')} {askFor.name} · {askFor.specialty} · {myr(askFor.ratePerHour)} / {tx('hour')}</p>
              </div>
              {closeBtn}
            </div>
            <div><label htmlFor={`rq-who-${uid}`} className="form-label">{tx('Care for')}</label><select id={`rq-who-${uid}`} className="form-input" value={form.recipientId} onChange={e => setForm({ ...form, recipientId: e.target.value })} required>{recipients.map(r => <option key={r.id} value={r.id}>{r.name}{r.relationship ? ` · ${r.relationship}` : ''}</option>)}</select></div>
            <div className="grid grid-cols-[1.3fr_1fr_80px] gap-2.5">
              <div><label htmlFor={`rq-d-${uid}`} className="form-label">{tx('Date')}</label><input id={`rq-d-${uid}`} type="date" className="form-input" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required /></div>
              <div><label htmlFor={`rq-t-${uid}`} className="form-label">{tx('Start time')}</label><input id={`rq-t-${uid}`} type="time" className="form-input" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} required /></div>
              <div><label htmlFor={`rq-h-${uid}`} className="form-label">{tx('Hours')}</label><input id={`rq-h-${uid}`} type="number" min={1} max={12} className="form-input" value={form.hours} onChange={e => setForm({ ...form, hours: Number(e.target.value) })} required /></div>
            </div>
            <div><label htmlFor={`rq-n-${uid}`} className="form-label">{tx('Note for the caregiver')}</label><textarea id={`rq-n-${uid}`} rows={2} className="form-input" placeholder={tx('Anything they should know before the visit')} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></div>
            <div className="flex items-center justify-between gap-3 border border-[color:var(--t-200)] bg-[color:var(--t-50)] px-3.5 py-3">
              <span className="text-xs text-slate-700">{tx('Estimated price')} · {form.hours || 0} {tx('hours')}</span>
              <b className="text-lg text-slate-900 tabular-nums">{myr(askFor.ratePerHour * (form.hours || 0))}</b>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{tx('Service tax, if any, is added when you pay.')} {tx('The caregiver has 48 hours to answer, and nothing is charged until they accept.')}</p>
            <button type="submit" className="btn btn-primary w-full">{tx('Send request')}</button>
          </form>
        ) : adding || editing ? (
          <form onSubmit={saveRecipient} aria-labelledby={`hc-ap-${uid}`} className="ws-panel space-y-3 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 id={`hc-ap-${uid}`} className={panelTitle}>{editing ? tx('Edit person') : tx('Add a person')}</h3>
                <p className="text-xs text-slate-600 mt-0.5">{tx('Who the caregiver visits, and where.')}</p>
              </div>
              {closeBtn}
            </div>
            {field('name', 'Name')}
            <div className="grid grid-cols-2 gap-2.5">{field('relationship', 'Relationship', 'text', 'e.g. Mother')}{field('birthYear', 'Birth year', 'number')}</div>
            {field('address', 'Address for the visit')}
            {field('city', 'City')}
            <div><label htmlFor={`hc-needs-${uid}`} className="form-label">{tx('Care needs')}</label><textarea id={`hc-needs-${uid}`} rows={3} className="form-input" placeholder={tx('e.g. help with meals and walking')} value={rec.needs} onChange={e => setRec({ ...rec, needs: e.target.value })} /></div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary flex-1">{editing ? tx('Save changes') : tx('Add person')}</button>
              <button type="button" className="btn btn-secondary" onClick={closePanel}>{tx('Cancel')}</button>
            </div>
          </form>
        ) : (
          <aside aria-labelledby={`hc-pp-${uid}`} className="ws-panel space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <h3 id={`hc-pp-${uid}`} className="text-sm font-bold text-slate-900">{tx('People you care for')}</h3>
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full border text-xs font-bold tabular-nums bg-[color:var(--t-50)] text-[color:var(--t-700)] border-[color:var(--t-200)]">{recipients.length}</span>
            </div>
            {recipients.length === 0 && <p className="text-xs text-slate-600 bg-slate-50 px-3 py-4">{tx('Add the first person you care for to ask for a visit.')}</p>}
            <ul className="space-y-2">
              {recipients.map(r => (
                <li key={r.id} className="border border-[color:var(--t-100)] bg-slate-50 px-3.5 py-3 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-slate-700 min-w-0"><b className="text-sm text-slate-900">{r.name}</b>{r.relationship ? ` · ${r.relationship}` : ''}{r.birthYear ? `, ${tx('born')} ${r.birthYear}` : ''}</p>
                    <span className="flex gap-1 shrink-0">
                      <button type="button" className="btn btn-sm btn-secondary" aria-label={`${tx('Edit')} ${r.name}`} onClick={() => { setAskFor(null); setAdding(false); setEditing(r.id); setRec({ name: r.name, relationship: r.relationship ?? '', birthYear: r.birthYear ? String(r.birthYear) : '', address: r.address ?? '', city: r.city ?? '', state: r.state ?? '', needs: r.needs ?? '' }); }}>{tx('Edit')}</button>
                      <button type="button" className="btn btn-sm btn-secondary" aria-label={`${tx('Remove')} ${r.name}`} onClick={async () => done(await api(`/api/me/care-recipients/${r.id}`, 'DELETE'), tx('Removed.'))}>{tx('Remove')}</button>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{[r.address, r.city].filter(Boolean).join(', ') || tx('No address yet')}</p>
                  {r.needs && <p className="text-xs text-slate-700 leading-relaxed">{r.needs}</p>}
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-secondary w-full inline-flex items-center justify-center gap-1.5" onClick={() => { setAskFor(null); setEditing(null); setRec(emptyRec); setAdding(true); }}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />{tx('Add a person')}
            </button>
          </aside>
        )}
      </div>

      {paying && (
        <PaymentDialog kind="care" refId={paying.id} description={`${paying.caregiver.name}, ${paying.date} ${paying.startTime}`}
          onPaid={() => { setPaying(null); setMsg({ ok: true, text: tx('Paid. Your visit is confirmed.') }); load(); }} onCancel={() => setPaying(null)} />
      )}
    </section>
  );
}
