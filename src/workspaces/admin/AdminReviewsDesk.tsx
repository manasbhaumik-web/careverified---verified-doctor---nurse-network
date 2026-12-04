import React, { useCallback, useEffect, useState } from 'react';
import { Star, Flag, Users, MessageSquareQuote, ChevronDown } from 'lucide-react';
import { useTr } from '../../locale';
import { CustomSelect } from '../../shared/ui/CustomSelect';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const day = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
const cap = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

interface ReviewRow {
  id: string; professionalName?: string; patientName: string; rating: number; comment: string; date: string; status?: string;
  reportedAt?: string; reportReason?: string; moderatedAt?: string; moderationReason?: string;
}
interface Testimonial { id: string; text: string; rating: number | null; name: string; location: string | null; demo: boolean; status: string; createdAt: string }
interface PeerRow {
  id: string; subjectType: string; source: string; status: string; outcome: string | null; score: number | null; comments: string | null;
  author?: string; reviewer?: string; assignedAt: string; completedAt: string | null;
}
type Tab = 'reported' | 'all' | 'testimonials';

const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;
const TONE = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200', amber: 'bg-amber-50 text-amber-900 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200', grey: 'bg-slate-100 text-slate-700 border-slate-300', sky: 'bg-sky-50 text-sky-900 border-sky-200',
};
const btnSecondary = 'h-9 px-3 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-50';
const btnDanger = 'h-9 px-3 inline-flex items-center gap-1.5 bg-white border border-red-300 hover:bg-red-50 text-xs font-semibold text-red-800 cursor-pointer whitespace-nowrap';
const btnPrimary = 'h-10 px-4 inline-flex items-center gap-1.5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:bg-slate-300 disabled:cursor-not-allowed';
const field = 'h-10 border border-[color:var(--t-200)] px-3 text-sm bg-white focus:outline-none focus:border-[color:var(--t-600)]';

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map(i => <Star key={i} aria-hidden="true" className={`h-3.5 w-3.5 ${i <= n ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />)}
    </span>
  );
}
function Empty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="p-10 text-center space-y-2">
      <span aria-hidden="true" className="mx-auto h-10 w-10 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-700)] flex items-center justify-center">{icon}</span>
      <p className="text-sm font-bold text-slate-800">{title}</p>
      <p className="text-xs text-slate-600 max-w-sm mx-auto">{text}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/** Reviews, landing-page testimonials and peer review in one page: moderation on the left, audits on the right. */
export default function AdminReviewsDesk({ say, initialTab = 'reported' }: { say: (t: string) => void; initialTab?: Tab }) {
  const tx = useTr();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);

  // Reviews: one load, both views derived from it
  const [reviews, setReviews] = useState<ReviewRow[] | null>(null);
  const loadR = useCallback(() => jreq('/api/admin/reviews').then(d => d.status === 'success' && setReviews(d.data)), []);
  useEffect(() => { loadR(); }, [loadR]);
  const reported = (reviews ?? []).filter(r => r.reportedAt && !r.moderatedAt);
  const published = (reviews ?? []).filter(r => r.status !== 'hidden').length;
  const hidden = (reviews ?? []).length - published;

  // Testimonials (Growth board)
  const [tests, setTests] = useState<Testimonial[] | null>(null);
  const [testsDenied, setTestsDenied] = useState(false);
  const loadT = useCallback(() => jreq('/api/admin/testimonials')
    .then(d => { if (d.status === 'success') { setTests(d.data); setTestsDenied(false); } else setTestsDenied(true); })
    .catch(() => setTestsDenied(true)), []);
  useEffect(() => { loadT(); }, [loadT]);
  const approved = (tests ?? []).filter(t => t.status === 'approved').length;
  const pendingT = (tests ?? []).filter(t => t.status === 'pending').length;

  // Peer reviews (Registry board)
  const [peer, setPeer] = useState<PeerRow[] | null>(null);
  const [peerDenied, setPeerDenied] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [sample, setSample] = useState({ subjectType: 'prescription', days: 30, count: 5 });
  const [busy, setBusy] = useState(false);
  const loadP = useCallback(() => jreq('/api/admin/peer-reviews')
    .then(d => { if (d.status === 'success') { setPeer(d.data); setPeerDenied(false); } else setPeerDenied(true); })
    .catch(() => setPeerDenied(true)), []);
  useEffect(() => { loadP(); }, [loadP]);
  const openPeer = (peer ?? []).filter(p => p.status !== 'done');
  const donePeer = (peer ?? []).filter(p => p.status === 'done');

  const decide = (r: ReviewRow, action: 'hide' | 'keep' | 'restore') => setModal({
    title: action === 'hide' ? tx('Remove this review?') : action === 'restore' ? tx('Restore this review?') : tx('Keep this review?'),
    description: action === 'hide'
      ? tx('It disappears from {name}’s profile and no longer counts towards their rating.', { name: r.professionalName || tx('the practitioner') })
      : action === 'restore' ? tx('It shows on the profile again and counts towards the rating.') : tx('The review stays on the profile and the report is closed.'),
    tone: action === 'hide' ? 'danger' : 'brand',
    inputLabel: tx('Reason for the decision *'),
    inputPlaceholder: tx('e.g. Breaks the rules: personal attack / Fair patient feedback'),
    inputRequired: true,
    confirmLabel: action === 'hide' ? tx('Remove review') : action === 'restore' ? tx('Restore review') : tx('Keep review'),
    onConfirm: async (reason) => {
      const d = await jreq(`/api/admin/reviews/${r.id}/moderate`, 'POST', { action, reason });
      if (d.status !== 'success') throw new Error(d.message || tx('Could not save the decision.'));
      say(tx('Decision recorded.'));
      loadR();
    },
  });
  const actT = async (t: Testimonial, action: 'approve' | 'reject') => {
    const d = await jreq(`/api/admin/testimonials/${t.id}/${action}`, 'POST');
    say(d.status === 'success' ? (action === 'approve' ? tx('Testimonial approved: it can now show on the home page.') : tx('Testimonial rejected.')) : d.message);
    loadT();
  };
  const runSample = async () => {
    setBusy(true);
    const d = await jreq('/api/admin/audits/sample', 'POST', sample);
    setBusy(false);
    say(d.status === 'success'
      ? tx('Assigned {a} case(s) to peer reviewers ({v} were available, {s} could not be assigned).', { a: d.data.assigned, v: d.data.available, s: d.data.skipped })
      : d.message);
    if (d.status === 'success') setShowSample(false);
    loadP();
  };

  const reviewCard = (r: ReviewRow) => {
    const isHidden = r.status === 'hidden';
    const open = !!r.reportedAt && !r.moderatedAt;
    return (
      <li key={r.id} className={`px-4 py-3 space-y-2 border-l-[3px] ${open ? 'border-l-amber-500' : 'border-l-transparent'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900">{r.professionalName || tx('Unknown practitioner')}</p>
            <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5"><Stars n={r.rating} /> <span>{tx('by {name}', { name: r.patientName })} · {day(r.date)}</span></p>
          </div>
          {isHidden ? pill(TONE.grey, tx('Removed')) : open ? pill(TONE.amber, tx('Reported')) : pill(TONE.green, tx('Published'))}
        </div>
        {r.comment && <p className="text-sm text-slate-800">“{r.comment}”</p>}
        {r.reportedAt && (
          <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 px-2.5 py-1.5">
            <b>{tx('Practitioner’s report')}</b> · {day(r.reportedAt)}: {r.reportReason || tx('no reason given')}
          </p>
        )}
        {r.moderatedAt && <p className="text-xs text-slate-600">{tx('Decided {d}', { d: day(r.moderatedAt) })}: {r.moderationReason}</p>}
        <div className="flex flex-wrap gap-2">
          {open && <button type="button" className={btnSecondary} onClick={() => decide(r, 'keep')}>{tx('Keep')}</button>}
          {!isHidden && <button type="button" className={btnDanger} onClick={() => decide(r, 'hide')}>{tx('Remove')}</button>}
          {isHidden && <button type="button" className={btnSecondary} onClick={() => decide(r, 'restore')}>{tx('Restore')}</button>}
        </div>
      </li>
    );
  };

  const testimonialCard = (t: Testimonial) => (
    <li key={t.id} className="px-4 py-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">{t.name}{t.location ? <span className="font-normal text-slate-600"> · {t.location}</span> : null}</p>
          <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">{t.rating ? <Stars n={t.rating} /> : null}<span>{tx('Sent {d}', { d: day(t.createdAt) })}</span></p>
        </div>
        <span className="flex gap-1.5">
          {t.demo && pill(TONE.sky, tx('Demo'))}
          {pill(t.status === 'approved' ? TONE.green : t.status === 'rejected' ? TONE.grey : TONE.amber, t.status === 'approved' ? tx('On home page') : tx(cap(t.status)))}
        </span>
      </div>
      <p className="text-sm text-slate-800 italic">“{t.text}”</p>
      <div className="flex flex-wrap gap-2">
        {t.status !== 'approved' && <button type="button" className={btnSecondary} onClick={() => actT(t, 'approve')}>{tx('Approve')}</button>}
        {t.status !== 'rejected' && <button type="button" className={btnDanger} onClick={() => actT(t, 'reject')}>{t.status === 'approved' ? tx('Take down') : tx('Reject')}</button>}
      </div>
    </li>
  );

  const startBtn = (
    <button type="button" className={btnSecondary} aria-expanded={showSample} onClick={() => setShowSample(v => !v)}>
      {tx('Start a peer review')}<ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${showSample ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  );
  const peerRow = (p: PeerRow) => (
    <li key={p.id} className="px-4 py-3 space-y-1">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-bold text-slate-900">
          {p.subjectType === 'encounter' ? tx('Consultation note') : tx('Prescription')}
          <span className="font-normal text-slate-600"> · {p.source === 'audit' ? tx('random audit') : p.source === 'manual' ? tx('started by the board') : tx(cap(p.source))}</span>
        </p>
        {p.status === 'done' ? pill(TONE.green, tx('Done')) : pill(TONE.amber, tx('With reviewer'))}
      </div>
      <p className="text-xs text-slate-600">{tx('Written by {a} · reviewed by {r}', { a: p.author || '—', r: p.reviewer || '—' })} · {tx('assigned {d}', { d: day(p.assignedAt) })}</p>
      {p.outcome && <p className="text-xs text-slate-800"><b>{tx(cap(p.outcome))}</b>{p.score != null ? ` · ${p.score}/5` : ''}{p.comments ? <span className="block text-slate-600">{p.comments}</span> : null}</p>}
    </li>
  );

  return (
    <div className="space-y-4">
      {/* Reviews at a glance */}
      <section aria-label={tx('Reviews at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Reported by practitioners'), reviews ? reported.length : '—', tx('Waiting for a decision'), reported.length ? 'text-amber-800' : ''],
          [tx('All reviews'), reviews ? published : '—', hidden ? tx('Published to profiles · {n} removed', { n: hidden }) : tx('Published to profiles'), ''],
          [tx('Landing-page testimonials'), testsDenied ? '—' : tests ? approved : '—', pendingT ? tx('Shown on the home page · {n} to approve', { n: pendingT }) : tx('Shown on the home page'), ''],
          [tx('Peer reviews open'), peerDenied ? '—' : peer ? openPeer.length : '—', tx('Audits in progress'), ''],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, sub, tone]) => (
          <div key={label} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600">{sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[440px_minmax(0,1fr)] gap-4 items-start">
        {/* Left: moderation */}
        <div className="space-y-3 min-w-0">
          <div role="tablist" aria-label={tx('What to moderate')} className="grid grid-cols-3 border border-[color:var(--t-200)] bg-white p-1 gap-1">
            {([
              ['reported', tx('Reported'), reviews ? reported.length : undefined],
              ['all', tx('All reviews'), reviews ? reviews.length : undefined],
              ['testimonials', tx('Testimonials'), tests && !testsDenied ? tests.length : undefined],
            ] as const).map(([id, label, n]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`h-9 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${tab === id ? 'bg-[color:var(--t-700)] text-white font-bold' : 'text-slate-700 font-semibold hover:bg-slate-50'}`}>
                {label}{n !== undefined && <span className="tabular-nums opacity-80">{n}</span>}
              </button>
            ))}
          </div>
          <div className="bg-white border border-[color:var(--t-200)]">
            {tab === 'testimonials' ? (
              testsDenied ? <p className="p-4 text-xs text-slate-600">{tx('Testimonials are handled by the Growth board. Your role cannot open them.')}</p>
                : !tests ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading testimonials…')}</p>
                  : tests.length === 0 ? <Empty icon={<MessageSquareQuote className="h-5 w-5" />} title={tx('No testimonials yet')} text={tx('The home page shows its testimonial section only once at least one is approved.')} />
                    : <ul className="divide-y divide-[color:var(--t-100)] max-h-[640px] overflow-y-auto">{tests.map(testimonialCard)}</ul>
            ) : !reviews ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading reviews…')}</p>
              : (tab === 'reported' ? reported : reviews).length === 0 ? (
                tab === 'reported'
                  ? <Empty icon={<Flag className="h-5 w-5" />} title={tx('Nothing to moderate')} text={tx('When a practitioner reports a review, it appears here with the review, the report reason and Keep or Remove.')} />
                  : <Empty icon={<Star className="h-5 w-5" />} title={tx('No reviews yet')} text={tx('Reviews patients leave after a visit appear here.')} />
              ) : <ul className="divide-y divide-[color:var(--t-100)] max-h-[640px] overflow-y-auto">{(tab === 'reported' ? reported : reviews).map(reviewCard)}</ul>}
          </div>
        </div>

        {/* Right: peer review */}
        <section aria-labelledby="peer-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
          <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
            <h3 id="peer-h" className="text-base font-bold text-slate-900">{tx('Peer review & audits')}</h3>
            {!peerDenied && (peer?.length ?? 0) > 0 && startBtn}
          </div>
          {showSample && !peerDenied && (
            <div className="px-4 py-3 border-b border-[color:var(--t-200)] bg-slate-50/60 space-y-2">
              <p className="text-sm font-bold text-slate-900">{tx('Random case audit')}</p>
              <p className="text-xs text-slate-600">{tx('Picks signed work at random from recent days and gives each case to the verified doctor with the fewest open reviews, never the author. Reviewers see cases without patient or author names.')}</p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs font-semibold text-slate-600">{tx('Type')}
                  <CustomSelect className="form-select text-sm h-10 mt-1 w-48" value={sample.subjectType} onChange={e => setSample({ ...sample, subjectType: e.target.value })}>
                    <option value="prescription">{tx('Prescriptions')}</option><option value="encounter">{tx('Consultation notes')}</option>
                  </CustomSelect>
                </label>
                <label className="text-xs font-semibold text-slate-600 flex flex-col">{tx('From the last (days)')}
                  <input type="number" min={1} max={90} className={`${field} mt-1 w-28`} value={sample.days} onChange={e => setSample({ ...sample, days: Number(e.target.value) })} />
                </label>
                <label className="text-xs font-semibold text-slate-600 flex flex-col">{tx('How many cases')}
                  <input type="number" min={1} max={50} className={`${field} mt-1 w-28`} value={sample.count} onChange={e => setSample({ ...sample, count: Number(e.target.value) })} />
                </label>
                <button type="button" onClick={runSample} disabled={busy} className={btnPrimary}>{busy ? tx('Drawing…') : tx('Draw sample')}</button>
              </div>
            </div>
          )}
          {peerDenied ? <p className="p-4 text-xs text-slate-600">{tx('Peer review is handled by the Registry board. Your role cannot open it.')}</p>
            : !peer ? <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading peer reviews…')}</p>
              : peer.length === 0 ? (
                <Empty icon={<Users className="h-5 w-5" />} title={tx('No peer reviews open')} text={tx('Start a peer review when a complaint or incident needs a clinical second opinion.')} action={showSample ? undefined : startBtn} />
              ) : (
                <>
                  {openPeer.length > 0 && <p className="px-4 pt-3 text-xs font-semibold text-slate-600">{tx('Open · {n}', { n: openPeer.length })}</p>}
                  <ul className="divide-y divide-[color:var(--t-100)]">{openPeer.map(peerRow)}</ul>
                  {donePeer.length > 0 && (
                    <details className="border-t border-[color:var(--t-200)]">
                      <summary className="px-4 py-3 text-xs font-semibold text-slate-700 cursor-pointer">{tx('Finished · {n}', { n: donePeer.length })}</summary>
                      <ul className="divide-y divide-[color:var(--t-100)]">{donePeer.map(peerRow)}</ul>
                    </details>
                  )}
                </>
              )}
        </section>
      </div>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
