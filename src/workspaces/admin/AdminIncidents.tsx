import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, ShieldAlert, AlertTriangle, ChevronDown } from 'lucide-react';
import { useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const cap = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

interface Incident {
  id: string; kind: string; severity: 'critical' | 'high' | 'medium' | 'low' | string; description: string; relatedType: string | null; relatedId: string | null;
  status: 'new' | 'investigating' | 'resolved' | 'closed' | string; resolution: string | null; createdAt: string; resolvedAt: string | null; reporter?: string;
  events: { action: string; note: string | null; ts: string; actor: string | null }[];
}
type Filter = 'open' | 'investigating' | 'closed' | 'all';
const isClosed = (i: Incident) => i.status === 'resolved' || i.status === 'closed';
const inFilter = (i: Incident, f: Filter) => (f === 'all' ? true : f === 'open' ? i.status === 'new' : f === 'investigating' ? i.status === 'investigating' : isClosed(i));

const SEV_TONE: Record<string, string> = {
  critical: 'bg-red-100 text-red-900 border-red-300', high: 'bg-red-50 text-red-800 border-red-200',
  medium: 'bg-amber-50 text-amber-900 border-amber-200', low: 'bg-slate-100 text-slate-700 border-slate-300',
};
const STATUS: Record<string, [string, string]> = {
  new: ['Open', 'bg-sky-50 text-sky-900 border-sky-200'],
  investigating: ['Investigating', 'bg-amber-50 text-amber-900 border-amber-200'],
  resolved: ['Resolved', 'bg-emerald-50 text-emerald-800 border-emerald-200'],
  closed: ['Closed', 'bg-slate-100 text-slate-700 border-slate-300'],
};
const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;
const chipCls = (on: boolean) =>
  `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
    on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
  }`;
const btnSecondary = 'h-9 px-3 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap';
const btnPrimary = 'h-9 px-3.5 inline-flex items-center gap-1.5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer whitespace-nowrap';

/** Critical incidents reported by staff: triage, investigate, close with an outcome, or hand to Sanctions & Watchlist. */
export default function AdminIncidents({ say }: { say: (t: string) => void }) {
  const tx = useTr();
  const [list, setList] = useState<Incident[] | null>(null);
  const [filter, setFilter] = useState<Filter>('open');
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const load = useCallback(() => jreq('/api/admin/incidents').then(d => d.status === 'success' && setList(d.data)), []);
  useEffect(() => { load(); }, [load]);

  const all = list ?? [];
  const count = (f: Filter) => all.filter(i => inFilter(i, f)).length;
  const since90 = Date.now() - 90 * 86_400_000;
  const seriousOpen = all.filter(i => !isClosed(i) && (i.severity === 'critical' || i.severity === 'high')).length;
  const closed90 = all.filter(i => isClosed(i) && i.resolvedAt && Date.parse(i.resolvedAt) >= since90).length;
  const oldestNew = all.filter(i => i.status === 'new').reduce<Incident | null>((a, i) => (!a || i.createdAt < a.createdAt ? i : a), null);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all.filter(i => inFilter(i, filter) && (!n || [i.description, i.kind, cap(i.kind), i.reporter ?? '', i.relatedId ?? '', i.id].some(v => v.toLowerCase().includes(n))));
  }, [all, filter, q]);

  const update = (i: Incident, status: 'investigating' | 'resolved' | 'closed') => setModal({
    title: status === 'investigating' ? tx('Start the investigation?') : status === 'resolved' ? tx('Resolve this incident?') : tx('Close this incident?'),
    description: status === 'investigating'
      ? tx('The person who reported it is told the board is investigating.')
      : status === 'resolved' ? tx('Record what was found and what was done. The reporter sees this outcome.')
        : tx('Use Close when no action is needed. Record why; the reporter sees it.'),
    tone: status === 'closed' ? 'warning' : 'brand',
    inputLabel: status === 'investigating' ? tx('Note (optional)') : tx('Outcome and actions taken *'),
    inputRequired: status !== 'investigating',
    inputPlaceholder: tx('Findings, steps taken, or why no action is needed'),
    confirmLabel: status === 'investigating' ? tx('Start investigation') : status === 'resolved' ? tx('Resolve') : tx('Close incident'),
    onConfirm: async (note) => {
      const d = await jreq(`/api/admin/incidents/${i.id}/update`, 'POST', { status, note });
      if (d.status !== 'success') throw new Error(d.message || tx('Could not update the incident.'));
      say(tx('Incident updated.'));
      load();
    },
  });
  const escalate = (i: Incident) => window.dispatchEvent(new CustomEvent('medcred-admin-nav', {
    detail: { group: 'registry', tab: 'trust', sub: 'complaints', practitionerId: i.relatedId, incidentId: i.id, incidentReason: i.description },
  }));

  return (
    <div className="space-y-4">
      {/* Incidents at a glance */}
      <section aria-label={tx('Incidents at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Open incidents'), list ? count('open') : '—', oldestNew ? tx('Oldest reported {d}', { d: day(oldestNew.createdAt) }) : tx('Reported, not yet reviewed'), count('open') ? 'text-amber-800' : ''],
          [tx('Under investigation'), list ? count('investigating') : '—', tx('Being looked into'), ''],
          [tx('Serious, still open'), list ? seriousOpen : '—', tx('Critical or high severity'), seriousOpen ? 'text-red-800' : ''],
          [tx('Closed, last 90 days'), list ? closed90 : '—', tx('Resolved or closed with an outcome'), ''],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, sub, tone]) => (
          <div key={label} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600">{sub}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="inc-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
        <h3 id="inc-h" className="sr-only">{tx('Incidents')}</h3>
        <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div role="group" aria-label={tx('Filter incidents')} className="flex flex-wrap gap-2">
            {([['open', tx('Open')], ['investigating', tx('Investigating')], ['closed', tx('Closed')], ['all', tx('All')]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={chipCls(filter === id)}>
                {label}{list && <span className="tabular-nums opacity-80">{count(id)}</span>}
              </button>
            ))}
          </div>
          <div className="relative sm:w-72">
            <label htmlFor="inc-search" className="sr-only">{tx('Search incidents')}</label>
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input id="inc-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Search incidents')}
              className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
          </div>
        </div>

        {!list ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading incidents…')}</p>
          : rows.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <span aria-hidden="true" className="mx-auto h-10 w-10 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-700)] flex items-center justify-center"><AlertTriangle className="h-5 w-5" /></span>
              {all.length === 0 ? (
                <>
                  <p className="text-sm font-bold text-slate-800">{tx('No incidents reported')}</p>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">{tx('Critical incidents reported by facilities or staff appear here. Serious ones can be escalated to Sanctions & Watchlist from the row.')}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-slate-800">{tx('No incidents match these filters')}</p>
                  <button type="button" onClick={() => { setFilter('all'); setQ(''); }} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all incidents')}</button>
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                    <th scope="col" className="px-4 py-2 w-[130px]">{tx('Reported')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Reported by')}</th>
                    <th scope="col" className="px-4 py-2">{tx('What happened')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Severity')}</th>
                    <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                    <th scope="col" className="px-4 py-2"><span className="sr-only">{tx('Details')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(i => {
                    const isOpen = expanded === i.id;
                    const [sLabel, sTone] = STATUS[i.status] ?? [cap(i.status), STATUS.closed[1]];
                    const serious = !isClosed(i) && (i.severity === 'critical' || i.severity === 'high');
                    return (
                      <React.Fragment key={i.id}>
                        <tr className={`border-t border-[color:var(--t-100)] align-top ${isOpen ? 'bg-[color:var(--t-50)]' : 'hover:bg-slate-50'}`}>
                          <td className={`px-4 py-3 whitespace-nowrap text-xs text-slate-700 border-l-[3px] ${serious ? 'border-l-red-500' : 'border-l-transparent'}`}>{day(i.createdAt)}</td>
                          <td className="px-4 py-3 text-slate-900">{i.reporter || tx('Unknown')}</td>
                          <td className="px-4 py-3 min-w-[260px]">
                            <span className="block text-sm font-semibold text-slate-900">{tx(cap(i.kind))}</span>
                            <span className="block text-xs text-slate-600 line-clamp-2">{i.description}</span>
                          </td>
                          <td className="px-4 py-3">{pill(SEV_TONE[i.severity] ?? SEV_TONE.low, tx(cap(i.severity)))}</td>
                          <td className="px-4 py-3">{pill(sTone, tx(sLabel))}</td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" aria-expanded={isOpen} aria-controls={`inc-${i.id}`} onClick={() => setExpanded(isOpen ? null : i.id)} className={btnSecondary}>
                              {isOpen ? tx('Hide') : tx('Details')}<ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr id={`inc-${i.id}`} className="bg-[color:var(--t-50)]">
                            <td colSpan={6} className="px-4 pb-4 pt-1">
                              <div className="bg-white border border-[color:var(--t-200)] p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
                                <div className="space-y-3 min-w-0">
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600">{tx('What was reported')}</p>
                                    <p className="text-sm text-slate-900 whitespace-pre-wrap">{i.description}</p>
                                  </div>
                                  <p className="text-xs text-slate-600">
                                    {tx('Reported {t} by {name}', { t: when(i.createdAt), name: i.reporter || tx('unknown') })} · {i.id}
                                    {i.relatedType && <> · {tx('related {type}', { type: i.relatedType })}: <span className="font-mono">{i.relatedId}</span></>}
                                  </p>
                                  {i.resolution && (
                                    <div className="border border-emerald-200 bg-emerald-50 px-3 py-2">
                                      <p className="text-xs font-semibold text-emerald-900">{tx('Outcome')} · {day(i.resolvedAt)}</p>
                                      <p className="text-sm text-emerald-950 whitespace-pre-wrap">{i.resolution}</p>
                                    </div>
                                  )}
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    {i.status === 'new' && <button type="button" className={btnPrimary} onClick={() => update(i, 'investigating')}>{tx('Start investigation')}</button>}
                                    {!isClosed(i) && <button type="button" className={i.status === 'new' ? btnSecondary : btnPrimary} onClick={() => update(i, 'resolved')}>{tx('Resolve')}</button>}
                                    {!isClosed(i) && <button type="button" className={btnSecondary} onClick={() => update(i, 'closed')}>{tx('Close, no action')}</button>}
                                    <button type="button" onClick={() => escalate(i)} title={tx('Open Sanctions & Watchlist with this incident filled in')}
                                      className="h-9 px-3 inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer whitespace-nowrap sm:ml-auto">
                                      <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />{tx('Escalate to Sanctions')}
                                    </button>
                                  </div>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-600 mb-2">{tx('Timeline')}</p>
                                  <ol className="relative border-l border-[color:var(--t-200)] ml-1.5 space-y-3">
                                    {i.events.map((e, k) => (
                                      <li key={k} className="pl-4 relative">
                                        <span aria-hidden="true" className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-[color:var(--t-600)]" />
                                        <p className="text-xs text-slate-600">{when(e.ts)}</p>
                                        <p className="text-sm text-slate-900"><b>{tx(cap(e.action))}</b>{e.actor ? <span className="text-slate-600"> · {e.actor}</span> : null}</p>
                                        {e.note && <p className="text-xs text-slate-700 whitespace-pre-wrap">{e.note}</p>}
                                      </li>
                                    ))}
                                  </ol>
                                </div>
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
      </section>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
