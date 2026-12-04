import React, { useCallback, useEffect, useState } from 'react';
import { Search, Award, FileText, CheckCircle2 } from 'lucide-react';
import { useTr } from '../../locale';
import AdminSupportDesk from './AdminSupportDesk';
import AdminReviewsDesk from './AdminReviewsDesk';
import AdminIncidents from './AdminIncidents';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const jreq = (url: string, method = 'POST', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());

export type QualitySubTab = 'support' | 'partners' | 'reviews' | 'incidents' | 'peer' | 'credentials';

export const QUALITY_SUBS: { id: QualitySubTab; label: string }[] = [
  { id: 'support', label: 'Support & Enquiries' },
  { id: 'reviews', label: 'Reviews & Peer' },
  { id: 'incidents', label: 'Incidents' },
  { id: 'credentials', label: 'CPD & Certs' },
];

export interface AdminQualityProps {
  activeSub?: QualitySubTab;
  onSubChange?: (sub: QualitySubTab) => void;
  hideHeaderTabs?: boolean;
}

/** Admin quality and safety: support & partner queue, review/peer moderation, incidents, credentials. */
export default function AdminQuality({
  activeSub,
  onSubChange,
  hideHeaderTabs = false,
}: AdminQualityProps = {}) {
  const tx = useTr();
  const [internalSub, setInternalSub] = useState<QualitySubTab>('support');
  const rawSub = activeSub ?? internalSub;
  const sub: QualitySubTab = rawSub === 'partners' ? 'support' : rawSub === 'peer' ? 'reviews' : rawSub;
  const setSub = (newSub: QualitySubTab) => {
    if (onSubChange) onSubChange(newSub);
    else setInternalSub(newSub);
  };
  const [msg, setMsg] = useState('');

  return (
    <div className="space-y-4 text-slate-800">
      {!hideHeaderTabs && (
        <div role="tablist" className="flex flex-wrap gap-1 border-b border-slate-200">
          {QUALITY_SUBS.map(t => (
            <button
              key={t.id}
              role="tab"
              aria-selected={sub === t.id}
              onClick={() => { setSub(t.id); setMsg(''); }}
              className={`px-3 py-2.5 text-xs font-bold cursor-pointer rounded-none ${
                sub === t.id ? 'border-b-2 border-[color:var(--t-600)] text-[color:var(--t-700)]' : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {msg && <p role="status" className="text-xs font-bold bg-slate-50 border border-slate-200 rounded-none p-2.5">{msg}</p>}
      {sub === 'support' && <AdminSupportDesk say={setMsg} initialStream={rawSub === 'partners' ? 'partners' : 'tickets'} />}
      {sub === 'reviews' && <AdminReviewsDesk say={setMsg} />}
      {sub === 'incidents' && <AdminIncidents say={setMsg} />}
      {sub === 'credentials' && <Credentials say={setMsg} />}
    </div>
  );
}

function Credentials({ say }: { say: (t: string) => void }) {
  const tx = useTr();
  const [data, setData] = useState<any | null>(null);
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const [filter, setFilter] = useState<'behind' | 'on' | 'all'>('behind');
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => fetch('/api/admin/credentials').then(r => r.json()).then(d => d.status === 'success' && setData(d.data)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setShowAll(false), [filter, q]);
  const decide = async (kind: 'cpd' | 'specialty-certs', id: string, decision: 'approved' | 'rejected') => {
    if (decision === 'rejected') {
      setModal({
        title: tx('Reject this submission?'),
        description: tx('Give a clear reason so the doctor can upload corrected evidence.'),
        tone: 'danger',
        inputLabel: tx('Reason *'),
        inputPlaceholder: tx('e.g. Certificate expired or the scan is unreadable'),
        confirmLabel: tx('Reject'),
        onConfirm: async (note) => {
          const d = await jreq(`/api/admin/${kind}/${id}/review`, 'POST', { decision, note });
          say(d.status === 'success' ? 'Recorded.' : d.message);
          load();
        },
      });
      return;
    }
    setBusy(id);
    try {
      const d = await jreq(`/api/admin/${kind}/${id}/review`, 'POST', { decision, note: '' });
      say(d.status === 'success' ? 'Recorded.' : d.message);
      await load();
    } finally { setBusy(null); }
  };
  if (!data) return <p className="text-xs text-slate-500">{tx('Loading…')}</p>;

  const target: number = Number(data.target) || 0;
  const all: any[] = [...data.compliance].sort((a, b) => a.points - b.points || String(a.name).localeCompare(String(b.name)));
  const onTrack = (c: any) => c.points >= target;
  const behindCount = all.filter(c => !onTrack(c)).length;
  const onCount = all.length - behindCount;
  const allZero = behindCount > 0 && all.filter(c => !onTrack(c)).every(c => !c.points);
  const ql = q.trim().toLowerCase();
  const list = all.filter(c => (filter === 'all' || (filter === 'on') === onTrack(c)) && (!ql || String(c.name).toLowerCase().includes(ql)));
  const LIMIT = 10;
  const rows = showAll ? list : list.slice(0, LIMIT);
  const fmtPts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  const chip = (on: boolean) =>
    `min-h-[36px] px-3 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
      on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
    }`;
  const evidence = (id?: string | null) => id
    ? <a className="inline-flex items-center gap-1 font-semibold text-[color:var(--t-700)] underline" href={`/api/documents/${id}/download`}><FileText className="h-3.5 w-3.5" aria-hidden="true" />{tx('Evidence')}</a>
    : <span className="text-amber-800 font-semibold">{tx('No evidence attached')}</span>;
  const decideBtns = (kind: 'cpd' | 'specialty-certs', id: string) => (
    <div className="flex gap-2 pt-1">
      <button type="button" disabled={busy === id} onClick={() => decide(kind, id, 'approved')} className="h-9 px-3 text-xs font-semibold border bg-white border-emerald-300 hover:bg-emerald-50 text-emerald-800 cursor-pointer disabled:opacity-50">{tx('Approve')}</button>
      <button type="button" disabled={busy === id} onClick={() => decide(kind, id, 'rejected')} className="h-9 px-3 text-xs font-semibold border bg-white border-red-300 hover:bg-red-50 text-red-800 cursor-pointer disabled:opacity-50">{tx('Reject')}</button>
    </div>
  );
  const queue = (title: string, count: number, emptyTitle: string, emptyText: string, Icon: any, children: React.ReactNode) => (
    <section aria-label={title} className="bg-white border border-[color:var(--t-200)] shadow-xs">
      <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 normal-case tracking-normal">{title}</h3>
        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold tabular-nums ${count ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>{count}</span>
      </div>
      {count === 0 ? (
        <div className="px-4 py-8 text-center">
          <span className="mx-auto mb-2 h-10 w-10 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-700)] flex items-center justify-center"><Icon className="h-5 w-5" aria-hidden="true" /></span>
          <p className="text-sm font-bold text-slate-800">{emptyTitle}</p>
          <p className="text-xs text-slate-600 mt-1">{emptyText}</p>
        </div>
      ) : <ul className="divide-y divide-[color:var(--t-100)]">{children}</ul>}
    </section>
  );

  return (
    <div className="space-y-4">
      <AdminActionModal config={modal} onClose={() => setModal(null)} />

      <section aria-label={tx('CPD at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {[
          [tx('CPD entries to verify'), data.pendingCpd.length, data.pendingCpd.length ? tx('Waiting for a decision') : tx('Nothing waiting'), data.pendingCpd.length ? 'text-amber-800' : ''],
          [tx('Specialty certificates to verify'), data.pendingCerts.length, data.pendingCerts.length ? tx('Waiting for a decision') : tx('Nothing waiting'), data.pendingCerts.length ? 'text-amber-800' : ''],
          [tx('Doctors behind on CPD'), behindCount, allZero ? tx('All {n} have 0 of {t} points', { n: behindCount, t: target }) : tx('Under {t} points this year', { t: target }), behindCount ? 'text-amber-800' : ''],
          [tx('On track'), onCount, tx('{t} points or more this year', { t: target }), onCount ? 'text-emerald-800' : ''],
        ].map(([label, value, note, tone]) => (
          <div key={String(label)} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-[color:var(--ink)]'}`}>{value}</p>
            <p className="text-xs text-slate-600">{note}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
        <section aria-label={tx('CPD progress this year')} className="bg-white border border-[color:var(--t-200)] shadow-xs min-w-0">
          <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 normal-case tracking-normal">
                {tx('CPD progress this year')} <span className="font-semibold text-slate-600">· {tx('target {t} points', { t: target })}</span>
              </h3>
              <div className="relative sm:w-64">
                <label htmlFor="cpd-search" className="sr-only">{tx('Search doctors')}</label>
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input id="cpd-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Search doctors')}
                  className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-[color:var(--ink)] placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={tx('Filter doctors')}>
              {([['behind', tx('Behind target'), behindCount], ['on', tx('On track'), onCount], ['all', tx('Everyone'), all.length]] as const).map(([id, label, n]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={chip(filter === id)}>
                  {label}<span className="tabular-nums opacity-80">{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[color:var(--t-200)] text-slate-600 font-semibold [&>th]:normal-case [&>th]:tracking-normal">
                  <th scope="col" className="px-4 py-2.5">{tx('Doctor')}</th>
                  <th scope="col" className="px-4 py-2.5 w-[38%]">{tx('Points this year')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Still to earn')}</th>
                  <th scope="col" className="px-4 py-2.5">{tx('Status')}</th>
                  <th scope="col" className="px-4 py-2.5"><span className="sr-only">{tx('Actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--t-100)]">
                {rows.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600 mx-auto mb-2" aria-hidden="true" />
                    <p className="text-sm font-bold text-slate-800">{filter === 'behind' && !ql ? tx('Every doctor is on track.') : tx('Nobody in this list.')}</p>
                  </td></tr>
                ) : rows.map(c => {
                  const pct = target ? Math.min(100, (c.points / target) * 100) : 100;
                  const ok = onTrack(c);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm font-bold text-slate-900">{c.name}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 border border-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={c.points} aria-label={tx('{name}: {p} of {t} points', { name: c.name, p: fmtPts(c.points), t: target })}>
                            <div className={`h-full ${ok ? 'bg-emerald-600' : 'bg-[color:var(--t-700)]'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-16 text-right tabular-nums text-slate-800">{fmtPts(c.points)} / {target}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-bold text-slate-900 whitespace-nowrap">{ok ? '—' : tx('{n} points', { n: fmtPts(target - c.points) })}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${ok ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>{ok ? tx('On track') : tx('Behind')}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('medcred-view-profile', { detail: c.id }))}
                          className="h-9 px-3 text-xs font-semibold bg-white hover:bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-slate-800 cursor-pointer"
                          aria-label={tx('Open the profile of {name}', { name: c.name })}>
                          {tx('Profile')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.length > LIMIT && (
            <div className="px-4 py-3 border-t border-[color:var(--t-200)] text-xs text-slate-600 flex items-center justify-between gap-2">
              <span>{showAll ? tx('Showing all {n}', { n: list.length }) : tx('Showing {m} of {n}, furthest behind first', { m: LIMIT, n: list.length })}</span>
              <button type="button" onClick={() => setShowAll(s => !s)} className="font-bold text-[color:var(--t-700)] underline cursor-pointer">
                {showAll ? tx('Show fewer') : tx('Show all {n}', { n: list.length })}
              </button>
            </div>
          )}
        </section>

        <div className="space-y-4">
          {queue(tx('CPD entries to verify'), data.pendingCpd.length, tx('Nothing to verify'), tx('Entries doctors log appear here with the certificate to check.'), Award,
            data.pendingCpd.map((e: any) => (
              <li key={e.id} className="px-4 py-3 space-y-1 text-xs">
                <p className="text-sm font-bold text-slate-900">{e.professionalName || tx('Unknown doctor')}</p>
                <p className="text-slate-800">{e.title}</p>
                <p className="text-slate-600">{tx('{p} points · {date}', { p: e.points, date: e.activity_date })}{e.provider ? ` · ${e.provider}` : ''}</p>
                {evidence(e.document_id)}
                {decideBtns('cpd', e.id)}
              </li>
            )))}
          {queue(tx('Specialty certificates to verify'), data.pendingCerts.length, tx('Nothing to verify'), tx('Uploaded specialist certificates wait here for a check against the register.'), FileText,
            data.pendingCerts.map((c: any) => (
              <li key={c.id} className="px-4 py-3 space-y-1 text-xs">
                <p className="text-sm font-bold text-slate-900">{c.professionalName || tx('Unknown doctor')}</p>
                <p className="text-slate-800">{c.name}</p>
                <p className="text-slate-600">{c.issuer}{c.expiry_date ? ` · ${tx('expires {date}', { date: c.expiry_date })}` : ` · ${tx('no expiry')}`}</p>
                {evidence(c.document_id)}
                {decideBtns('specialty-certs', c.id)}
              </li>
            )))}
        </div>
      </div>
    </div>
  );
}
