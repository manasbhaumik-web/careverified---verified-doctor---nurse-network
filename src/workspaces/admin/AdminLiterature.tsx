import { CustomSelect } from '../../shared/ui/CustomSelect';
import React, { useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, ExternalLink, RefreshCw, Search, FileText, CheckCircle2 } from 'lucide-react';
import { useTr } from '../../locale';

const jreq = (url: string, method = 'POST', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const field = 'form-input text-xs';
const lab = 'text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1';
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString() : '—');

// ───────── Same summary strip, chips, list and side panel as the Credential Queue ─────────
const qStrip = 'ws-strip';
const qTwoCol = 'ws-two-col';
const qCard = 'ws-list-card';
const qPanel = 'ws-panel';
const qHead = 'ws-thead';
function QStat({ label, value, note }: { label: string; value: React.ReactNode; note: React.ReactNode }) {
  return (
    <div className="ws-stat">
      <p className="text-xs font-semibold text-slate-600">{label}</p>
      <p className="text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      <p className="text-xs text-slate-600">{note}</p>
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
      <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="ws-search-input" />
    </div>
  );
}

export type LitSubTab = 'queue' | 'factsheets' | 'discovery';

export const LIT_SUBS: { id: LitSubTab; label: string }[] = [
  { id: 'queue', label: 'Research Papers Queue' },
  { id: 'factsheets', label: 'MedlinePlus Fact Sheets' },
  { id: 'discovery', label: 'PubMed Discovery & Topic Sync' },
];

export interface AdminLiteratureProps {
  activeSub?: LitSubTab;
  onSubChange?: (sub: LitSubTab) => void;
  hideHeaderTabs?: boolean;
}

type Status = 'candidate' | 'approved' | 'rejected' | 'withdrawn';
const SHEET_LABEL: Record<string, string> = { candidate: 'To review', approved: 'Published', rejected: 'Rejected', withdrawn: 'Withdrawn' };
const qLab = 'block text-xs font-semibold text-slate-700 mt-3';
const qGhost = 'w-full min-h-[40px] bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-[color:var(--t-700)] text-xs font-bold cursor-pointer';
const TABS: [Status, string][] = [['candidate', 'To review'], ['approved', 'Published'], ['rejected', 'Rejected'], ['withdrawn', 'Withdrawn']];

/** Admin review queue for medical literature pulled from PubMed. Nothing is public until approved here. */
export default function AdminLiterature({
  activeSub,
  onSubChange,
  hideHeaderTabs = false,
}: AdminLiteratureProps = {}) {
  const tx = useTr();
  const [internalSub, setInternalSub] = useState<LitSubTab>('queue');
  const sub = activeSub ?? internalSub;
  const setSub = (newSub: LitSubTab) => {
    if (onSubChange) onSubChange(newSub);
    else setInternalSub(newSub);
  };

  const [tab, setTab] = useState<Status>('candidate');
  const [items, setItems] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [condition, setCondition] = useState('');
  const [years, setYears] = useState(5);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [category, setCategory] = useState<Record<string, string>>({});
  const [takeaway, setTakeaway] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [topics, setTopics] = useState<{ condition: string; years: number; lastRunAt: string | null; lastAdded: number | null }[]>([]);
  const [newTopic, setNewTopic] = useState('');
  const [sheets, setSheets] = useState<any[]>([]);
  const [sheetTopic, setSheetTopic] = useState('');
  const [takeawayMs, setTakeawayMs] = useState<Record<string, string>>({});
  const [paperQuery, setPaperQuery] = useState('');
  const [sheetQuery, setSheetQuery] = useState('');
  const [sheetFilter, setSheetFilter] = useState<Status | 'all'>('candidate');
  const [sheetPick, setSheetPick] = useState<string | null>(null);

  const load = useCallback(async () => {
    const d = await fetch(`/api/admin/literature?status=${tab}`).then(r => r.json());
    if (d.status === 'success') { setItems(d.data.items); setCounts(d.data.counts); }
  }, [tab]);
  useEffect(() => { load().catch(() => {}); }, [load]);

  const loadTopics = useCallback(async () => {
    const d = await fetch('/api/admin/literature/topics').then(r => r.json());
    if (d.status === 'success') setTopics(d.data);
  }, []);
  useEffect(() => { loadTopics().catch(() => {}); }, [loadTopics]);

  const loadSheets = useCallback(async () => {
    const d = await fetch('/api/admin/literature/factsheets').then(r => r.json());
    if (d.status === 'success') setSheets(d.data);
  }, []);
  useEffect(() => { loadSheets().catch(() => {}); }, [loadSheets]);

  const fetchSheet = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const d = await jreq('/api/admin/literature/factsheets/fetch', 'POST', { topic: sheetTopic });
    if (d.status === 'success') { setSheetTopic(''); setMsg({ ok: true, text: tx('Fetched from MedlinePlus. Review it below before publishing.') }); loadSheets(); } else setMsg({ ok: false, text: d.message });
    setBusy(false);
  };
  const sheetAct = async (id: string, action: 'approve' | 'reject' | 'unpublish') => {
    const d = await jreq(`/api/admin/literature/factsheets/${id}/${action}`);
    setMsg({ ok: d.status === 'success', text: d.status === 'success' ? 'Updated.' : d.message });
    loadSheets();
  };

  const addTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = await jreq('/api/admin/literature/topics', 'POST', { condition: newTopic });
    if (d.status === 'success') { setNewTopic(''); loadTopics(); } else setMsg({ ok: false, text: d.message });
  };
  const removeTopic = async (c: string) => { await jreq(`/api/admin/literature/topics/${encodeURIComponent(c)}`, 'DELETE'); loadTopics(); };
  const runTopics = async () => {
    setBusy(true); setMsg(null);
    const d = await jreq('/api/admin/literature/topics/run');
    setMsg({ ok: d.status === 'success', text: d.status === 'success' ? `Checked ${d.data.topics} topic${d.data.topics === 1 ? '' : 's'}: ${d.data.added} new paper${d.data.added === 1 ? '' : 's'} added to the queue.` : d.message });
    setBusy(false); loadTopics(); load();
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const d = await jreq('/api/admin/literature/search', 'POST', { condition, years, max: 15 });
      if (d.status === 'success') {
        setMsg({ ok: true, text: `PubMed returned ${d.data.found} papers: ${d.data.added} added to the queue, ${d.data.alreadyKnown} already known.` });
        setTab('candidate');
        setSub('queue');
        await load();
      } else setMsg({ ok: false, text: d.message });
    } catch { setMsg({ ok: false, text: tx('Server connection error.') }); }
    setBusy(false);
  };

  const act = async (id: string, action: 'approve' | 'reject' | 'unpublish', body?: unknown) => {
    setMsg(null);
    const d = await jreq(`/api/admin/literature/${id}/${action}`, 'POST', body);
    setMsg({ ok: d.status === 'success', text: d.status === 'success' ? (action === 'approve' ? tx('Published to the Medical Library.') : tx('Updated.')) : d.message });
    load();
  };

  const recheck = async () => {
    setBusy(true); setMsg(null);
    const d = await jreq('/api/admin/literature/recheck');
    setMsg({ ok: d.status === 'success', text: d.status === 'success' ? `Checked ${d.data.checked} published papers; ${d.data.withdrawn} withdrawn for retraction.` : d.message });
    setBusy(false); load();
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Standalone subtab fallback bar when not embedded */}
      {!hideHeaderTabs && (
        <div className="flex border-b border-slate-200 bg-white">
          {LIT_SUBS.map(s => (
            <button
              key={s.id}
              onClick={() => setSub(s.id)}
              className={`px-4 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                sub === s.id
                  ? 'border-[color:var(--t-600)] text-[color:var(--t-700)] bg-[color:var(--t-50)]/40'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Global alert feedback banner */}
      {msg && (
        <p role="status" className={`text-xs font-bold p-3 border rounded-none flex items-center justify-between ${
          msg.ok ? 'text-emerald-800 bg-emerald-50 border-emerald-200' : 'text-red-700 bg-red-50 border-red-200'
        }`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-xs uppercase font-mono font-bold text-slate-500 hover:text-slate-800 cursor-pointer ml-4">{tx('Dismiss')}</button>
        </p>
      )}

      {/* SUBTAB 1: RESEARCH PAPERS MODERATION QUEUE, laid out like the Credential Queue */}
      {sub === 'queue' && (() => {
        const q = paperQuery.trim().toLowerCase();
        const shown = items.filter(p => !q || `${p.title} ${p.journal} ${p.condition}`.toLowerCase().includes(q));
        const p = items.find(x => x.id === openId) || null;
        return (
        <div className="space-y-5">
          <section aria-label={tx('Papers at a glance')} className={qStrip}>
            <QStat label={tx('To review')} value={counts.candidate ?? 0} note={counts.candidate ? tx('Waiting for a decision') : tx('No papers waiting')} />
            <QStat label={tx('Published')} value={counts.approved ?? 0} note={tx('Shown on condition guides')} />
            <QStat label={tx('Rejected')} value={counts.rejected ?? 0} note={tx('Not published')} />
            <QStat label={tx('Withdrawn')} value={counts.withdrawn ?? 0} note={tx('Taken down after publishing')} />
          </section>

          <div className={qTwoCol}>
            <section aria-labelledby="papers-h" className={qCard}>
              <h3 id="papers-h" className="sr-only">{tx('PubMed Clinical Studies Queue')}</h3>
              <div className="p-4 space-y-3">
                <QSearch id="paper-search" value={paperQuery} onChange={setPaperQuery} placeholder={tx('Search by title, journal or condition')} />
                <div role="group" aria-label={tx('Paper status')} className="flex flex-wrap gap-2">
                  {TABS.map(([id, text]) => <QChip key={id} on={tab === id} onClick={() => { setTab(id); setOpenId(null); }} label={tx(text)} count={counts[id] ?? 0} />)}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className={qHead}>
                      <th scope="col" className="px-4 py-2">{tx('Paper')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Condition')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Published')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--t-100)]">
                    {shown.length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-10 text-center">
                        <p className="text-sm font-bold text-slate-800">{items.length > 0 ? tx('No papers match') : tab === 'candidate' ? tx('No research papers waiting for review.') : `No ${tab} papers found.`}</p>
                        <p className="text-xs text-slate-600 mt-1">{items.length > 0 ? tx('Try another search.') : tab === 'candidate' ? tx('Query PubMed on the right to bring new studies into this queue.') : tx('Papers will appear here once processed by moderators.')}</p>
                      </td></tr>
                    )}
                    {shown.map(x => {
                      const on = openId === x.id;
                      return (
                        <tr key={x.id} onClick={() => setOpenId(x.id)} className={`cursor-pointer transition-colors ${on ? 'ws-row-on' : 'hover:bg-slate-50'}`}>
                          <td className="px-4 py-3 max-w-[380px]">
                            <button type="button" onClick={() => setOpenId(x.id)} className="text-left cursor-pointer w-full">
                              <span className="block text-sm font-bold text-slate-900 line-clamp-2 [overflow-wrap:anywhere]">{x.title}</span>
                              <span className="block text-xs text-slate-600 truncate"><i>{x.journal}</i> · PMID {x.pmid}</span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-800">{x.condition}</td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{x.pubDate}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {items.length} · {tx('oldest first')}</p>
            </section>

            {p ? (
                <article key={p.id} aria-label={p.title} className="ws-panel space-y-3 min-w-0 rounded-none">
                  <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                    <span className="bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2 py-0.5 text-[color:var(--t-700)]">{p.condition}</span>
                    {p.pubTypes.filter((t: string) => ['Systematic Review', 'Meta-Analysis', 'Randomized Controlled Trial', 'Practice Guideline', 'Guideline', 'Review'].includes(t)).map((t: string) => (
                      <span key={t} className="bg-slate-50 border border-slate-200 px-2 py-0.5">{t}</span>
                    ))}
                  </div>
                  <h3 className="text-sm font-extrabold leading-snug [overflow-wrap:anywhere] text-slate-900">{p.title}</h3>
                  <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">{p.authors} · <i>{p.journal}</i> · {p.pubDate} · PMID {p.pmid}{p.doi ? ` · doi:${p.doi}` : ''}</p>
                  <p className={`text-xs text-slate-700 leading-relaxed whitespace-pre-line ${openId === p.id ? '' : 'line-clamp-4'}`}>{p.abstract}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <button onClick={() => setOpenId(openId === p.id ? null : p.id)} className="font-bold text-[color:var(--t-700)] cursor-pointer hover:underline">{tx('Close')}</button>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[color:var(--t-700)] inline-flex items-center gap-1 hover:underline">{tx('Open on PubMed')} <ExternalLink className="h-3 w-3" /></a>
                    <span className="text-slate-400">Retraction check {when(p.retractionCheckedAt)}</span>
                  </div>

                  {p.status === 'candidate' && (
                    <div className="flex flex-wrap items-end gap-2 pt-3 border-t border-slate-100">
                      <div className="basis-full">
                        <label className={lab} htmlFor={`tk-${p.id}`}>{tx('Key takeaway for patients (required, plain language)')}</label>
                        <textarea id={`tk-${p.id}`} className={field} rows={2} maxLength={400} value={takeaway[p.id] ?? ''} onChange={e => setTakeaway({ ...takeaway, [p.id]: e.target.value })}
                          placeholder={tx('e.g. Higher long-term blood sugar was linked to a greater chance of heart failure in people with type 2 diabetes.')} />
                        <p className="text-xs text-slate-500 mt-0.5">Say what the paper found, not what patients should do. Shown above the abstract. {(takeaway[p.id] ?? '').length}/400</p>
                        <label className={`${lab} mt-2`} htmlFor={`tkms-${p.id}`}>{tx('Bahasa Malaysia version (optional, written or checked by a Malay speaker)')}</label>
                        <textarea id={`tkms-${p.id}`} className={field} rows={2} maxLength={400} value={takeawayMs[p.id] ?? ''} onChange={e => setTakeawayMs({ ...takeawayMs, [p.id]: e.target.value })} />
                      </div>
                      <div className="flex-1 min-w-[160px]">
                        <label className={lab} htmlFor={`cat-${p.id}`}>{tx('Library category')}</label>
                        <input id={`cat-${p.id}`} className={field} value={category[p.id] ?? p.condition} onChange={e => setCategory({ ...category, [p.id]: e.target.value })} maxLength={60} />
                      </div>
                      <button onClick={() => act(p.id, 'approve', { category: category[p.id] ?? p.condition, takeaway: takeaway[p.id] ?? '', takeawayMs: takeawayMs[p.id] ?? '' })} className="bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-extrabold px-5 py-2.5 cursor-pointer">{tx('Approve & publish')}</button>
                      <button onClick={() => act(p.id, 'reject', { note: window.prompt('Reason (optional)') ?? undefined })} className="border border-slate-200 text-xs font-bold px-4 py-2.5 cursor-pointer hover:bg-slate-50">{tx('Reject')}</button>
                    </div>
                  )}
                  {p.status === 'approved' && (
                    <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                      <div className="bg-[color:var(--t-50)] border border-[color:var(--t-200)] p-3">
                        <span className={lab}>{tx('Key takeaway')}</span>
                        {editing === p.id ? (
                          <div className="space-y-2">
                            <textarea className={field} rows={2} maxLength={400} value={takeaway[p.id] ?? p.takeaway ?? ''} onChange={e => setTakeaway({ ...takeaway, [p.id]: e.target.value })} aria-label={tx('Key takeaway')} />
                            <textarea className={field} rows={2} maxLength={400} placeholder={tx('Bahasa Malaysia version (optional)')} value={takeawayMs[p.id] ?? p.takeawayMs ?? ''} onChange={e => setTakeawayMs({ ...takeawayMs, [p.id]: e.target.value })} aria-label={tx('Bahasa Malaysia takeaway')} />
                            <div className="flex gap-2">
                              <button onClick={async () => { const d = await jreq(`/api/admin/literature/${p.id}/takeaway`, 'POST', { takeaway: takeaway[p.id] ?? p.takeaway ?? '', takeawayMs: takeawayMs[p.id] ?? p.takeawayMs ?? '' }); setMsg({ ok: d.status === 'success', text: d.status === 'success' ? 'Takeaway updated.' : d.message }); if (d.status === 'success') { setEditing(null); load(); } }} className="bg-[color:var(--t-600)] text-white font-extrabold px-3 py-1.5 cursor-pointer">{tx('Save')}</button>
                              <button onClick={() => setEditing(null)} className="border border-slate-200 font-bold px-3 py-1.5 cursor-pointer">{tx('Cancel')}</button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-slate-700">{p.takeaway || tx('None yet.')} <button onClick={() => setEditing(p.id)} className="font-bold text-[color:var(--t-700)] cursor-pointer ml-1">{tx('Edit')}</button></p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-emerald-700 font-bold">Published in “{p.category}” · {when(p.reviewedAt)}</span>
                        <button onClick={() => act(p.id, 'unpublish', { note: window.prompt('Reason (optional)') ?? undefined })} className="border border-slate-200 font-bold px-3 py-1.5 cursor-pointer hover:bg-slate-50">{tx('Unpublish')}</button>
                      </div>
                    </div>
                  )}
                  {(p.status === 'rejected' || p.status === 'withdrawn') && p.adminNote && <p className="text-xs text-red-700 pt-2 border-t border-slate-100">Note: {p.adminNote}</p>}
                </article>
            ) : (
              <div className="space-y-5">
                <form onSubmit={search} className={`${qPanel} space-y-3`} aria-labelledby="find-papers-h">
                  <h3 id="find-papers-h" className="text-sm font-bold text-slate-900">{tx('Find new papers')}</h3>
                  <p className="text-xs text-slate-600">{tx('Systematic reviews, meta-analyses, randomised trials and practice guidelines with abstracts.')}</p>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1" htmlFor="q-condition">{tx('Medical condition or research topic')}</label>
                    <input id="q-condition" className={field} value={condition} onChange={e => setCondition(e.target.value)} placeholder={tx('e.g. Type 2 Diabetes, Paediatric Asthma, Hypertension')} required minLength={3} maxLength={80} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1" htmlFor="q-years">{tx('Publication window')}</label>
                    <CustomSelect id="q-years" className="form-select text-xs" value={years} onChange={e => setYears(Number(e.target.value))}>
                      {[1, 3, 5, 10].map(y => <option key={y} value={y}>{y} year{y === 1 ? '' : 's'}</option>)}
                    </CustomSelect>
                  </div>
                  <button disabled={busy} className="w-full min-h-[40px] bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2">
                    <Search className="h-4 w-4" aria-hidden="true" /> {busy ? tx('Searching…') : tx('Query PubMed')}
                  </button>
                </form>
                <div className={`${qPanel} space-y-2`}>
                  <h3 className="text-sm font-bold text-slate-900">{tx('Topic watchlist')}</h3>
                  <p className="text-xs text-slate-600">{topics.length ? `${topics.length} ${topics.length === 1 ? tx('condition is') : tx('conditions are')} ${tx('checked on PubMed every week.')}` : tx('PubMed is checked weekly for tracked conditions. No conditions on the watchlist yet.')}</p>
                  <button type="button" onClick={() => setSub('discovery')} className="w-full min-h-[40px] bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-[color:var(--t-700)] text-xs font-bold cursor-pointer">{tx('Manage the watchlist')}</button>
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* SUBTAB 2: MEDLINEPLUS FACT SHEETS, laid out like the Credential Queue */}
      {sub === 'factsheets' && (() => {
        const n = (k: string) => sheets.filter(s => s.status === k).length;
        const q = sheetQuery.trim().toLowerCase();
        const shown = sheets
          .filter(s => sheetFilter === 'all' || s.status === sheetFilter)
          .filter(s => !q || `${s.title} ${s.topic}`.toLowerCase().includes(q));
        const s = sheets.find(x => x.id === sheetPick) || null;
        const covered = new Set(sheets.filter(x => x.status === 'approved').map(x => x.topic)).size;
        const statusPill = (st: string) => (
          <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${st === 'candidate' || st === 'approved' ? 'bg-[color:var(--t-50)] text-[color:var(--t-800)]' : 'bg-slate-100 text-slate-700'}`}>{tx(SHEET_LABEL[st] ?? st)}</span>
        );
        return (
        <div className="space-y-5">
          <section aria-label={tx('Fact sheets at a glance')} className={qStrip}>
            <QStat label={tx('To review')} value={n('candidate')} note={tx('Fetched, not yet published')} />
            <QStat label={tx('Published')} value={n('approved')} note={tx('Shown on condition guides')} />
            <QStat label={tx('Rejected')} value={n('rejected')} note={n('withdrawn') ? `${n('withdrawn')} ${tx('more taken down after publishing')}` : tx('Not published')} />
            <QStat label={tx('Conditions covered')} value={covered} note={tx('Topics with a published sheet')} />
          </section>

          <div className={qTwoCol}>
            <section aria-labelledby="sheets-h" className={qCard}>
              <h3 id="sheets-h" className="sr-only">{tx('MedlinePlus fact sheets')}</h3>
              <div className="p-4 space-y-3">
                <QSearch id="sheet-search" value={sheetQuery} onChange={setSheetQuery} placeholder={tx('Search by condition or title')} />
                <div role="group" aria-label={tx('Fact sheet status')} className="flex flex-wrap gap-2">
                  {(['candidate', 'approved', 'rejected', 'withdrawn'] as const).map(k => <QChip key={k} on={sheetFilter === k} onClick={() => { setSheetFilter(k); setSheetPick(null); }} label={tx(SHEET_LABEL[k])} count={n(k)} />)}
                  <QChip on={sheetFilter === 'all'} onClick={() => { setSheetFilter('all'); setSheetPick(null); }} label={tx('All')} count={sheets.length} />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className={qHead}>
                      <th scope="col" className="px-4 py-2">{tx('Fact sheet')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Condition')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Fetched')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--t-100)]">
                    {shown.length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-12 text-center">
                        <FileText className="h-7 w-7 text-[color:var(--t-700)] mx-auto" aria-hidden="true" />
                        <p className="text-sm font-bold text-slate-900 mt-2">{sheets.length === 0 || sheetFilter === 'candidate' ? tx('No fact sheets to review') : tx('No fact sheets here')}</p>
                        <p className="text-xs text-slate-600 mt-1 max-w-[48ch] mx-auto">{sheets.length === 0 ? tx('Fetch a condition from MedlinePlus on the right. It comes here first, and patients only see it after you publish it.') : tx('Try another status or search.')}</p>
                      </td></tr>
                    )}
                    {shown.map(x => {
                      const on = sheetPick === x.id;
                      return (
                        <tr key={x.id} onClick={() => setSheetPick(x.id)} className={`cursor-pointer transition-colors ${on ? 'ws-row-on' : 'hover:bg-slate-50'}`}>
                          <td className="px-4 py-3 max-w-[380px]">
                            <button type="button" onClick={() => setSheetPick(x.id)} aria-pressed={on} className="text-left cursor-pointer w-full">
                              <span className="block text-sm font-bold text-slate-900 [overflow-wrap:anywhere]">{x.title}</span>
                              <span className="block text-xs text-slate-600 truncate">{x.summary}</span>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-slate-800 capitalize">{x.topic}</td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{when(x.createdAt)}</td>
                          <td className="px-4 py-3">{statusPill(x.status)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {sheets.length} · {tx('newest first')}</p>
            </section>

            {s ? (
              <aside key={s.id} aria-labelledby="sheet-pick-h" className={`${qPanel} space-y-4 text-xs min-w-0`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 id="sheet-pick-h" className="text-base font-bold text-slate-900 [overflow-wrap:anywhere]">{s.title}</h3>
                    <p className="text-slate-600 mt-0.5">MedlinePlus · {tx(SHEET_LABEL[s.status] ?? s.status)}</p>
                  </div>
                  <button type="button" onClick={() => setSheetPick(null)} aria-label={tx('Close')} className="h-9 w-9 shrink-0 inline-flex items-center justify-center bg-white border border-[color:var(--t-200)] text-[color:var(--t-700)] text-base font-bold cursor-pointer">×</button>
                </div>
                <dl className="grid grid-cols-2 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
                  <div className="bg-white px-3 py-2.5"><dt className="font-semibold text-slate-600">{tx('Condition')}</dt><dd className="font-bold text-slate-900 mt-0.5 capitalize">{s.topic}</dd></div>
                  <div className="bg-white px-3 py-2.5"><dt className="font-semibold text-slate-600">{s.reviewedAt ? tx('Reviewed') : tx('Fetched')}</dt><dd className="font-bold text-slate-900 mt-0.5">{when(s.reviewedAt ?? s.createdAt)}</dd></div>
                </dl>
                <p className="text-[13px] text-slate-800 leading-relaxed whitespace-pre-line max-h-[360px] overflow-auto">{s.summary}</p>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[color:var(--t-700)] inline-flex items-center gap-1 hover:underline">{tx('Open on MedlinePlus')} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
                <div className="space-y-2 pt-4 border-t border-[color:var(--t-100)]">
                  {s.status !== 'approved' && <button type="button" onClick={() => sheetAct(s.id, 'approve')} className="w-full min-h-[40px] bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer">{tx('Publish to the condition guide')}</button>}
                  {s.status === 'candidate' && <button type="button" onClick={() => sheetAct(s.id, 'reject')} className={qGhost}>{tx('Reject')}</button>}
                  {s.status === 'approved' && <button type="button" onClick={() => sheetAct(s.id, 'unpublish')} className={qGhost}>{tx('Unpublish')}</button>}
                </div>
              </aside>
            ) : (
              <div className="space-y-5">
                <form onSubmit={fetchSheet} className={qPanel} aria-labelledby="fetch-sheet-h">
                  <h3 id="fetch-sheet-h" className="text-sm font-bold text-slate-900">{tx('Fetch a fact sheet')}</h3>
                  <p className="text-xs text-slate-600 mt-1">{tx('Plain-language condition overviews from the U.S. National Library of Medicine.')}</p>
                  <label className={qLab} htmlFor="sheet-topic">{tx('Medical condition')}</label>
                  <input id="sheet-topic" className={`${field} mt-1.5`} value={sheetTopic} onChange={e => setSheetTopic(e.target.value)} placeholder={tx('Asthma, Hypertension, Diabetes')} minLength={3} maxLength={80} required />
                  <button disabled={busy} className="w-full min-h-[40px] mt-4 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] disabled:opacity-60 text-white text-xs font-bold cursor-pointer">{busy ? tx('Fetching…') : tx('Fetch from MedlinePlus')}</button>
                </form>
                <div className={qPanel}>
                  <h3 className="text-sm font-bold text-slate-900">{tx('How a fact sheet goes live')}</h3>
                  <ol className="mt-3 space-y-2">
                    {[tx('Fetch it here. It waits in To review.'), tx('Choose it in the list and read the summary against MedlinePlus.'), tx("Publish it to the condition's guide page, or reject it.")].map((t, i) => (
                      <li key={i} className="grid grid-cols-[22px_1fr] gap-2 text-xs text-slate-700 leading-relaxed">
                        <span className="h-[22px] w-[22px] rounded-full bg-[color:var(--t-50)] text-[color:var(--t-800)] font-mono text-2xs font-bold inline-flex items-center justify-center">{i + 1}</span>{t}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* SUBTAB 3: PUBMED DISCOVERY & TOPIC SYNC, laid out like the Credential Queue */}
      {sub === 'discovery' && (() => {
        const lastRun = topics.reduce<string | null>((m, t) => (t.lastRunAt && (!m || t.lastRunAt > m) ? t.lastRunAt : m), null);
        const addedLast = topics.reduce((sum, t) => sum + (t.lastAdded ?? 0), 0);
        const published = counts.approved ?? 0;
        return (
        <div className="space-y-5">
          <section aria-label={tx('Discovery at a glance')} className={qStrip}>
            <QStat label={tx('Conditions watched')} value={topics.length} note={tx('Checked on PubMed weekly')} />
            <QStat label={tx('Last watchlist sync')} value={lastRun ? when(lastRun) : tx('Never')} note={lastRun ? tx('Most recent check') : tx('No conditions synced yet')} />
            <QStat label={tx('Added by the last sync')} value={addedLast} note={tx('Papers sent to the queue')} />
            <QStat label={tx('Published papers monitored')} value={published} note={tx('Checked for retractions')} />
          </section>

          <div className={qTwoCol}>
            <section aria-labelledby="watch-h" className={qCard}>
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 id="watch-h" className="text-sm font-bold text-slate-900">{tx('Topic watchlist')}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{tx('New papers for these conditions go to the Research Papers Queue for review.')}</p>
                  </div>
                  <button type="button" onClick={runTopics} disabled={busy || topics.length === 0} className="h-9 px-3 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-[color:var(--t-700)] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shrink-0">
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> {tx('Sync watchlist now')}
                  </button>
                </div>
                <form onSubmit={addTopic} className="grid grid-cols-[1fr_auto] gap-2">
                  <label htmlFor="new-topic" className="sr-only">{tx('Condition to track')}</label>
                  <input id="new-topic" className="h-10 px-3.5 bg-white border border-slate-300 rounded-none text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" value={newTopic} onChange={e => setNewTopic(e.target.value)} placeholder={tx('Add a condition to track, e.g. Asthma, Glaucoma')} minLength={3} maxLength={80} required />
                  <button className="h-10 px-4 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer">{tx('Track condition')}</button>
                </form>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className={qHead}>
                      <th scope="col" className="px-4 py-2">{tx('Condition')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Window')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Last synced')}</th>
                      <th scope="col" className="px-4 py-2">{tx('Added last run')}</th>
                      <th scope="col" className="px-4 py-2"><span className="sr-only">{tx('Actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--t-100)]">
                    {topics.length === 0 && (
                      <tr><td colSpan={5} className="px-4 py-12 text-center">
                        <Search className="h-7 w-7 text-[color:var(--t-700)] mx-auto" aria-hidden="true" />
                        <p className="text-sm font-bold text-slate-900 mt-2">{tx('No conditions on the watchlist')}</p>
                        <p className="text-xs text-slate-600 mt-1 max-w-[50ch] mx-auto">{tx('Track a condition above and PubMed is checked for it every week. You can also search once with Query PubMed on the right.')}</p>
                      </td></tr>
                    )}
                    {topics.map(t => (
                      <tr key={t.condition} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm font-bold text-slate-900 capitalize">{t.condition}</td>
                        <td className="px-4 py-3 text-slate-800">{t.years} {t.years === 1 ? tx('year') : tx('years')}</td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{t.lastRunAt ? when(t.lastRunAt) : tx('Waiting for first sync')}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-800">{t.lastRunAt ? (t.lastAdded ?? 0) : '—'}</td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => removeTopic(t.condition)} aria-label={`${tx('Stop tracking')} ${t.condition}`} className="h-8 px-2.5 bg-white border border-slate-300 text-slate-700 font-semibold cursor-pointer hover:border-red-400 hover:text-red-800">{tx('Stop')}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Watching')} {topics.length} {topics.length === 1 ? tx('condition') : tx('conditions')} · {tx('A to Z')}</p>
            </section>

            <div className="space-y-5">
              <form onSubmit={search} className={qPanel} aria-labelledby="query-pubmed-h">
                <h3 id="query-pubmed-h" className="text-sm font-bold text-slate-900">{tx('Query PubMed')}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tx('One search now. Systematic reviews, meta-analyses, randomised trials and practice guidelines with abstracts go to the Research Papers Queue.')}</p>
                <label className={qLab} htmlFor="lit-condition">{tx('Medical condition or research topic')}</label>
                <input id="lit-condition" className={`${field} mt-1.5`} value={condition} onChange={e => setCondition(e.target.value)} placeholder={tx('Type 2 Diabetes, Paediatric Asthma')} required minLength={3} maxLength={80} />
                <label className={qLab} htmlFor="lit-years">{tx('Publication window')}</label>
                <CustomSelect id="lit-years" className="form-select text-xs mt-1.5" value={years} onChange={e => setYears(Number(e.target.value))}>
                  {[1, 3, 5, 10].map(y => <option key={y} value={y}>{y} year{y === 1 ? '' : 's'}</option>)}
                </CustomSelect>
                <button disabled={busy} className="w-full min-h-[40px] mt-4 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2">
                  <Search className="h-4 w-4" aria-hidden="true" /> {busy ? tx('Searching…') : tx('Query PubMed')}
                </button>
              </form>
              <div className={qPanel}>
                <h3 className="text-sm font-bold text-slate-900">{tx('Retraction monitor')}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tx('Checks every published paper against PubMed and withdraws any that has been retracted.')}</p>
                <button type="button" onClick={recheck} disabled={busy || published === 0} className={`${qGhost} mt-4 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed`}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" /> {tx('Check published papers')}
                </button>
                {published === 0 && <p className="text-xs text-slate-600 mt-2.5">{tx('Nothing is published yet, so there is nothing to check.')}</p>}
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
