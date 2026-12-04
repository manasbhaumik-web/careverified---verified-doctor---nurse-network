import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Inbox, Eye, Mail, Phone, CheckCircle2, Trash2 } from 'lucide-react';
import { useTr } from '../../locale';
import { CustomSelect } from '../../shared/ui/CustomSelect';
import { MACROS, MACRO_LANGS, fillMacro, type MacroLang, type SupportHours } from '../../supportMy';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const when = (iso?: string | null) =>
  (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
/** "in 3 h" / "5 h ago" */
const rel = (iso: string) => {
  const m = Math.round((Date.parse(iso) - Date.now()) / 60000);
  const a = Math.abs(m);
  const s = a < 60 ? `${a} min` : a < 48 * 60 ? `${Math.round(a / 60)} h` : `${Math.round(a / 1440)} days`;
  return m >= 0 ? `in ${s}` : `${s} ago`;
};
const cap = (s: string) => s.replace(/^\w/, c => c.toUpperCase());
const minutes = (n: number) => (n < 60 ? `${n} min` : n < 48 * 60 ? `${Math.round(n / 6) / 10} h` : `${Math.round(n / 144) / 10} days`);

interface Ticket {
  id: string; category: string; subject: string; priority: string; status: string; createdAt: string; firstResponseDue: string;
  firstResponseAt: string | null; resolvedAt: string | null; updatedAt: string; target: string | null; overdue: boolean; requester?: string;
}
interface TicketData { tickets: Ticket[]; stats: { open: number; overdue: number; medianFirstResponseMinutes: number | null; targetMetPct: number | null } }
const P_STATUSES = ['new', 'contacted', 'onboarded', 'declined'] as const;
type PStatus = typeof P_STATUSES[number];
interface Enquiry {
  id: string; kind: 'clinic' | 'pharmacy'; org_name: string; contact_name: string; email: string; phone: string; city: string; state: string;
  licence_no: string | null; message: string | null; status: PStatus; note: string | null; consent_at: string; created_at: string;
}

const PRIORITY_TONE: Record<string, string> = {
  urgent: 'bg-red-50 text-red-800 border-red-200', high: 'bg-amber-50 text-amber-900 border-amber-200',
  normal: 'bg-slate-100 text-slate-700 border-slate-300', low: 'bg-white text-slate-600 border-slate-200',
};
const P_TONE: Record<PStatus, string> = {
  new: 'bg-sky-50 text-sky-900 border-sky-200', contacted: 'bg-amber-50 text-amber-900 border-amber-200',
  onboarded: 'bg-emerald-50 text-emerald-800 border-emerald-200', declined: 'bg-slate-100 text-slate-700 border-slate-300',
};
const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;
const chipCls = (on: boolean) =>
  `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
    on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
  }`;
const btnSecondary = 'h-10 px-3.5 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed';
const btnPrimary = 'h-10 px-4 inline-flex items-center gap-1.5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:bg-slate-300 disabled:cursor-not-allowed';

function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="p-10 text-center space-y-2">
      <span aria-hidden="true" className="mx-auto h-10 w-10 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-700)] flex items-center justify-center">{icon}</span>
      <p className="text-sm font-bold text-slate-800">{title}</p>
      <p className="text-xs text-slate-600 max-w-sm mx-auto">{text}</p>
    </div>
  );
}

/** Support desk and partner enquiries in one place: a list on the left, the chosen item on the right. */
export default function AdminSupportDesk({ say, initialStream = 'tickets' }: { say: (t: string) => void; initialStream?: 'tickets' | 'partners' }) {
  const tx = useTr();
  const [stream, setStream] = useState<'tickets' | 'partners'>(initialStream);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);

  // ---------- tickets ----------
  const [tView, setTView] = useState<'active' | 'resolved'>('active');
  const [tData, setTData] = useState<TicketData | null>(null);
  const [resolvedCount, setResolvedCount] = useState<number | null>(null);
  const [open, setOpen] = useState<(Ticket & { messages: { id: number; fromStaff: number; body: string; ts: string }[] }) | null>(null);
  const [reply, setReply] = useState('');
  const [macroLang, setMacroLang] = useState<MacroLang>('en');
  const [hoursCfg, setHoursCfg] = useState<SupportHours | undefined>(undefined);
  useEffect(() => { fetch('/api/support/hours').then(r => r.json()).then(d => d.status === 'success' && setHoursCfg(d.data.hours)).catch(() => {}); }, []);
  const loadT = useCallback(() => {
    jreq(`/api/admin/support/tickets?status=${tView}`).then(d => d.status === 'success' && setTData(d.data));
    jreq(`/api/admin/support/tickets?status=${tView === 'active' ? 'resolved' : 'active'}`).then(d => {
      if (d.status === 'success' && tView === 'active') setResolvedCount(d.data.tickets.length);
      if (d.status === 'success' && tView === 'resolved') setResolvedCount(null);
    });
  }, [tView]);
  useEffect(() => { loadT(); const t = setInterval(loadT, 20000); return () => clearInterval(t); }, [loadT]);
  const openT = async (id: string) => { const d = await jreq(`/api/support/tickets/${id}`); if (d.status === 'success') { setOpen(d.data); setReply(''); } };
  const send = async () => {
    if (!open) return;
    const d = await jreq(`/api/support/tickets/${open.id}/reply`, 'POST', { body: reply });
    if (d.status === 'success') { setReply(''); openT(open.id); loadT(); } else say(d.message);
  };
  const resolve = async () => {
    if (!open) return;
    const d = await jreq(`/api/support/tickets/${open.id}/resolve`, 'POST');
    if (d.status === 'success') { openT(open.id); loadT(); } else say(d.message);
  };
  const setPriority = async (p: string) => {
    if (!open) return;
    const d = await jreq(`/api/admin/support/tickets/${open.id}/priority`, 'POST', { priority: p });
    if (d.status === 'success') { openT(open.id); loadT(); } else say(d.message);
  };

  // ---------- partner enquiries ----------
  const [pView, setPView] = useState<PStatus | 'all'>('new');
  const [pData, setPData] = useState<{ counts: Record<PStatus, number>; rows: Enquiry[] } | null>(null);
  const [pDenied, setPDenied] = useState(false);
  const [pOpen, setPOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const loadP = useCallback(() => jreq(`/api/admin/partner-enquiries${pView === 'all' ? '' : `?status=${pView}`}`)
    .then(d => { if (d.status === 'success') { setPData(d.data); setPDenied(false); } else setPDenied(true); })
    .catch(() => setPDenied(true)), [pView]);
  useEffect(() => { loadP(); }, [loadP]);
  const enquiry = pData?.rows.find(r => r.id === pOpen) ?? null;
  const move = async (r: Enquiry, status: PStatus) => {
    const d = await jreq(`/api/admin/partner-enquiries/${r.id}/status`, 'POST', { status, note: note.trim() || undefined });
    if (d.status === 'success') { say(tx('{org}: marked {status}', { org: r.org_name, status })); loadP(); } else say(d.message || tx('Could not update.'));
  };
  const askDelete = (r: Enquiry) => setModal({
    title: tx('Delete this enquiry?'),
    description: tx('The enquiry from {org}, with its contact details, is removed for good.', { org: r.org_name }),
    tone: 'danger',
    confirmLabel: tx('Delete enquiry'),
    onConfirm: async () => {
      const d = await jreq(`/api/admin/partner-enquiries/${r.id}`, 'DELETE');
      if (d.status === 'success') { setPOpen(null); loadP(); } else throw new Error(d.message || tx('Could not delete.'));
    },
  });

  // ---------- filtering ----------
  const needle = q.trim().toLowerCase();
  const tickets = useMemo(() => (tData?.tickets ?? []).filter(t => !needle
    || [t.subject, t.requester ?? '', t.category, t.target ?? ''].some(v => v.toLowerCase().includes(needle))), [tData, needle]);
  const enquiries = useMemo(() => (pData?.rows ?? []).filter(r => !needle
    || [r.org_name, r.contact_name, r.email, r.city, r.state].some(v => (v || '').toLowerCase().includes(needle))), [pData, needle]);

  const s = tData?.stats;
  const newEnq = pData?.counts.new;
  const activeCount = tView === 'active' ? tData?.tickets.length : undefined;

  return (
    <div className="space-y-4">
      {/* Support at a glance */}
      <section aria-label={tx('Support at a glance')} className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Open tickets'), s ? s.open : '—', tx('Support desk'), ''],
          [tx('Overdue'), s ? s.overdue : '—', tx('Past the reply target'), s && s.overdue > 0 ? 'text-red-800' : ''],
          [tx('Median first reply'), s?.medianFirstResponseMinutes == null ? '—' : minutes(s.medianFirstResponseMinutes), s?.medianFirstResponseMinutes == null ? tx('No replies yet') : tx('From opening to first reply'), ''],
          [tx('Replied within target'), s?.targetMetPct == null ? '—' : `${s.targetMetPct}%`, s?.targetMetPct == null ? tx('No replies yet') : tx('Of tickets with a reply'), s?.targetMetPct != null && s.targetMetPct < 80 ? 'text-amber-800' : ''],
          [tx('New partner enquiries'), pDenied ? '—' : newEnq ?? '—', tx('Clinics, hospitals, pharmacies'), newEnq ? 'text-sky-900' : ''],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, sub, tone]) => (
          <div key={label} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600">{sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-4 items-start">
        {/* Left: the list */}
        <div className="space-y-3 min-w-0">
          <div role="tablist" aria-label={tx('Support streams')} className="grid grid-cols-2 border border-[color:var(--t-200)] bg-white p-1 gap-1">
            {([['tickets', tx('Support tickets'), s?.open], ['partners', tx('Partner enquiries'), pDenied ? undefined : newEnq]] as const).map(([id, label, n]) => (
              <button key={id} type="button" role="tab" aria-selected={stream === id} onClick={() => { setStream(id); setQ(''); }}
                className={`h-9 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${stream === id ? 'bg-[color:var(--t-700)] text-white font-bold' : 'text-slate-700 font-semibold hover:bg-slate-50'}`}>
                {label}{n !== undefined && <span className="tabular-nums opacity-80">{n}</span>}
              </button>
            ))}
          </div>
          <div className="relative">
            <label htmlFor="desk-search" className="sr-only">{stream === 'tickets' ? tx('Search tickets') : tx('Search enquiries')}</label>
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input id="desk-search" type="search" value={q} onChange={e => setQ(e.target.value)}
              placeholder={stream === 'tickets' ? tx('Search tickets') : tx('Search organisation, contact or city')}
              className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
          </div>

          {stream === 'tickets' ? (
            <>
              <div role="group" aria-label={tx('Ticket status')} className="flex flex-wrap gap-2">
                {([['active', tx('Active')], ['resolved', tx('Resolved')]] as const).map(([id, label]) => {
                  const n = id === 'active' ? (activeCount ?? s?.open) : (tView === 'resolved' ? tData?.tickets.length : resolvedCount);
                  return (
                    <button key={id} type="button" aria-pressed={tView === id} onClick={() => { setTView(id); setOpen(null); }} className={chipCls(tView === id)}>
                      {label}{n != null && <span className="tabular-nums opacity-80">{n}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="bg-white border border-[color:var(--t-200)]">
                {!tData ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading tickets…')}</p>
                  : tickets.length === 0 ? (
                    needle ? <Empty icon={<Search className="h-5 w-5" />} title={tx('No tickets match')} text={tx('Try a name, subject or category.')} />
                      : <Empty icon={<Inbox className="h-5 w-5" />} title={tView === 'active' ? tx('No tickets') : tx('No resolved tickets')} text={tx('New tickets from patients and clinicians appear here, oldest first.')} />
                  ) : (
                    <ul className="divide-y divide-[color:var(--t-100)] max-h-[560px] overflow-y-auto">
                      {tickets.map(t => (
                        <li key={t.id}>
                          <button type="button" onClick={() => openT(t.id)} aria-current={open?.id === t.id ? 'true' : undefined}
                            className={`w-full text-left px-4 py-3 cursor-pointer border-l-[3px] ${open?.id === t.id ? 'bg-[color:var(--t-50)] border-l-[color:var(--t-600)]' : t.overdue ? 'border-l-red-500 hover:bg-slate-50' : 'border-l-transparent hover:bg-slate-50'}`}>
                            <span className="flex items-start justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900 line-clamp-2">{t.subject}</span>
                              {pill(PRIORITY_TONE[t.priority] ?? PRIORITY_TONE.normal, tx(cap(t.priority)))}
                            </span>
                            <span className="block text-xs text-slate-600 mt-0.5">{t.requester || tx('Unknown')} · {t.category}</span>
                            <span className={`block text-xs mt-0.5 ${t.overdue ? 'text-red-800 font-bold' : 'text-slate-600'}`}>
                              {t.status === 'resolved' ? tx('Resolved {t}', { t: rel(t.resolvedAt ?? t.updatedAt) })
                                : t.firstResponseAt ? tx('Replied · waiting on them')
                                  : t.overdue ? tx('Overdue: reply was due {t}', { t: rel(t.firstResponseDue) })
                                    : tx('Reply due {t}', { t: rel(t.firstResponseDue) })}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            </>
          ) : (
            <>
              <div role="group" aria-label={tx('Enquiry status')} className="flex flex-wrap gap-2">
                {([...P_STATUSES, 'all'] as const).map(v => (
                  <button key={v} type="button" aria-pressed={pView === v} onClick={() => { setPView(v); setPOpen(null); }} className={chipCls(pView === v)}>
                    {tx(cap(v))}
                    {pData && <span className="tabular-nums opacity-80">{v === 'all' ? P_STATUSES.reduce((a, k) => a + (pData.counts[k] ?? 0), 0) : pData.counts[v]}</span>}
                  </button>
                ))}
              </div>
              <div className="bg-white border border-[color:var(--t-200)]">
                {pDenied ? <p className="p-4 text-xs text-slate-600">{tx('Partner enquiries are handled by the Growth board. Your role cannot open them.')}</p>
                  : !pData ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading enquiries…')}</p>
                    : enquiries.length === 0 ? (
                      needle ? <Empty icon={<Search className="h-5 w-5" />} title={tx('No enquiries match')} text={tx('Try an organisation, contact or city.')} />
                        : <Empty icon={<Inbox className="h-5 w-5" />} title={tx('No enquiries here')} text={tx('Clinics, hospitals and pharmacies that ask to join from the public pages appear here.')} />
                    ) : (
                      <ul className="divide-y divide-[color:var(--t-100)] max-h-[560px] overflow-y-auto">
                        {enquiries.map(r => (
                          <li key={r.id}>
                            <button type="button" onClick={() => { setPOpen(r.id); setNote(r.note ?? ''); }} aria-current={pOpen === r.id ? 'true' : undefined}
                              className={`w-full text-left px-4 py-3 cursor-pointer border-l-[3px] ${pOpen === r.id ? 'bg-[color:var(--t-50)] border-l-[color:var(--t-600)]' : 'border-l-transparent hover:bg-slate-50'}`}>
                              <span className="flex items-start justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900">{r.org_name}</span>
                                {pill(P_TONE[r.status], tx(cap(r.status)))}
                              </span>
                              <span className="block text-xs text-slate-600 mt-0.5">{tx(cap(r.kind))} · {r.city}, {r.state}</span>
                              <span className="block text-xs text-slate-600 mt-0.5">{tx('Asked {t}', { t: rel(r.created_at) })}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
              </div>
            </>
          )}
        </div>

        {/* Right: the chosen item */}
        <section aria-label={stream === 'tickets' ? tx('Ticket') : tx('Enquiry')} className="bg-white border border-[color:var(--t-200)] min-h-[460px] min-w-0">
          {stream === 'tickets' ? (
            !open ? (
              <div className="min-h-[460px] flex items-center justify-center">
                <Empty icon={<Eye className="h-5 w-5" />} title={tx('Choose a ticket')} text={tx('The conversation, the person’s account and the reply box open here, so you can answer without leaving the list.')} />
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">{open.subject}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {open.requester || tx('Unknown')} · {open.category}{open.target ? <> · {tx('about')}: {open.target}</> : null} · {tx('opened {t}', { t: when(open.createdAt) })}
                    </p>
                    <p className={`text-xs mt-0.5 ${open.overdue ? 'text-red-800 font-bold' : 'text-slate-600'}`}>
                      {open.status === 'resolved' ? tx('Resolved {t}', { t: when(open.resolvedAt) })
                        : open.firstResponseAt ? tx('First reply {t}', { t: when(open.firstResponseAt) })
                          : tx('First reply due {t}', { t: when(open.firstResponseDue) })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="t-priority" className="text-xs font-semibold text-slate-600">{tx('Priority')}</label>
                    <CustomSelect id="t-priority" aria-label={tx('Priority')} className="form-select text-xs h-9 w-auto" value={open.priority} onChange={e => setPriority(e.target.value)}>
                      {['urgent', 'high', 'normal', 'low'].map(p => <option key={p} value={p}>{tx(cap(p))}</option>)}
                    </CustomSelect>
                  </div>
                </div>

                <ol className="px-4 py-4 space-y-3 max-h-[380px] overflow-y-auto bg-slate-50/50">
                  {open.messages.map(m => (
                    <li key={m.id} className={`flex ${m.fromStaff ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] border px-3 py-2 text-sm ${m.fromStaff ? 'bg-[color:var(--t-50)] border-[color:var(--t-200)]' : 'bg-white border-slate-200'}`}>
                        <p className="text-xs font-semibold text-slate-600 mb-0.5">{m.fromStaff ? tx('Support team') : (open.requester || tx('User'))} · {when(m.ts)}</p>
                        <p className="whitespace-pre-wrap text-slate-900">{m.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="px-4 py-3 border-t border-[color:var(--t-200)] space-y-2">
                  <div className="flex flex-wrap gap-2 items-center text-xs">
                    <label className="font-semibold text-slate-600" htmlFor="macro-lang">{tx('Template')}</label>
                    <CustomSelect id="macro-lang" aria-label={tx('Template language')} className="form-select text-xs h-9 w-auto" value={macroLang} onChange={e => setMacroLang(e.target.value as MacroLang)}>
                      {MACRO_LANGS.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                    </CustomSelect>
                    <CustomSelect aria-label={tx('Reply template')} className="form-select text-xs h-9 min-w-0 flex-1" value="" onChange={e => { const m = MACROS.find(x => x.id === e.target.value); if (m) setReply(fillMacro(m, macroLang, { name: open.requester, hours: hoursCfg })); }}>
                      <option value="">{tx('Insert a template…')}</option>
                      {MACROS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </CustomSelect>
                  </div>
                  <label htmlFor="t-reply" className="sr-only">{tx('Reply')}</label>
                  <textarea id="t-reply" rows={4} value={reply} onChange={e => setReply(e.target.value)} maxLength={3000}
                    placeholder={open.status === 'resolved' ? tx('Replying reopens this ticket') : tx('Write a reply')}
                    className="w-full border border-[color:var(--t-200)] px-3 py-2 text-sm focus:outline-none focus:border-[color:var(--t-600)]" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {open.status !== 'resolved'
                      ? <button type="button" onClick={resolve} className={btnSecondary}><CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />{tx('Mark resolved')}</button>
                      : <span className="text-xs text-slate-600">{tx('Resolved. The person can reopen it by replying within 7 days.')}</span>}
                    <button type="button" onClick={send} disabled={!reply.trim()} className={btnPrimary}>{tx('Send reply')}</button>
                  </div>
                </div>
              </div>
            )
          ) : !enquiry ? (
            <div className="min-h-[460px] flex items-center justify-center">
              <Empty icon={<Eye className="h-5 w-5" />} title={tx('Choose an enquiry')} text={tx('The organisation, the contact person and the status buttons open here.')} />
            </div>
          ) : (
            <div>
              <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{enquiry.org_name}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{tx(cap(enquiry.kind))} · {enquiry.city}, {enquiry.state} · {tx('asked {t}', { t: when(enquiry.created_at) })}</p>
                </div>
                {pill(P_TONE[enquiry.status], tx(cap(enquiry.status)))}
              </div>
              <div className="p-4 space-y-4">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div><dt className="text-xs font-semibold text-slate-600">{tx('Contact')}</dt><dd className="text-slate-900">{enquiry.contact_name}</dd></div>
                  <div><dt className="text-xs font-semibold text-slate-600">{tx('Licence number given')}</dt><dd className="text-slate-900">{enquiry.licence_no ?? tx('None')}</dd></div>
                  <div><dt className="text-xs font-semibold text-slate-600">{tx('Email')}</dt><dd><a className="inline-flex items-center gap-1 underline text-[color:var(--t-700)] break-all" href={`mailto:${enquiry.email}`}><Mail className="h-3.5 w-3.5" aria-hidden="true" />{enquiry.email}</a></dd></div>
                  <div><dt className="text-xs font-semibold text-slate-600">{tx('Phone')}</dt><dd><a className="inline-flex items-center gap-1 underline text-[color:var(--t-700)]" href={`tel:${enquiry.phone}`}><Phone className="h-3.5 w-3.5" aria-hidden="true" />{enquiry.phone}</a></dd></div>
                  <div className="sm:col-span-2"><dt className="text-xs font-semibold text-slate-600">{tx('Message')}</dt><dd className="whitespace-pre-wrap text-slate-900">{enquiry.message ?? tx('None')}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-xs font-semibold text-slate-600">{tx('Agreed to be contacted')}</dt><dd className="text-slate-900">{when(enquiry.consent_at)}</dd></div>
                </dl>
                <p className="text-xs text-slate-600">{tx('You create their account yourself, under Pharmacies or Medical tourism > Facilities.')}</p>
                <div>
                  <label htmlFor="p-note" className="block text-xs font-semibold text-slate-600 mb-1">{tx('Note for the team')}</label>
                  <textarea id="p-note" value={note} onChange={e => setNote(e.target.value)} maxLength={500} rows={2}
                    className="w-full border border-[color:var(--t-200)] px-3 py-2 text-sm focus:outline-none focus:border-[color:var(--t-600)]" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {P_STATUSES.filter(st => st !== enquiry.status).map(st => (
                    <button key={st} type="button" onClick={() => move(enquiry, st)} className={btnSecondary}>{tx('Mark {s}', { s: st })}</button>
                  ))}
                  <button type="button" onClick={() => askDelete(enquiry)} className="h-10 px-3.5 ml-auto inline-flex items-center gap-1.5 bg-white border border-red-300 text-red-800 text-xs font-semibold hover:bg-red-50 cursor-pointer">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />{tx('Delete')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <p className="text-xs text-slate-600">{tx('Partner enquiries hold a business contact’s personal details: delete declined ones rather than keeping them.')}</p>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
