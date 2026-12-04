import React, { useEffect, useRef, useState } from 'react';
import AdminPayouts from './AdminPayouts';
import AdminEmail from './AdminEmail';
import AdminFeeSchedule from './AdminFeeSchedule';
import { Siren, CheckCircle2, CreditCard, MoreHorizontal, Mail, Search, Download } from 'lucide-react';
import { formatMoney, useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const post = (url: string, body?: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Turns the 7×24 on-call grid into plain-language gaps, e.g. "Mon–Fri, 00:00–08:00 and 20:00–24:00 · Nobody".
 * Days with the same hours are grouped when they are next to each other.
 */
export function rosterGaps(grid: number[][]): { days: string; hours: string; who: 'nobody' | 'one' }[] {
  const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
  const out: { days: string; hours: string; who: 'nobody' | 'one' }[] = [];
  for (const who of ['nobody', 'one'] as const) {
    const want = who === 'nobody' ? 0 : 1;
    const ranges = grid.map((row) => {
      const r: [number, number][] = [];
      row.forEach((n, h) => {
        if (n !== want) return;
        const last = r[r.length - 1];
        if (last && last[1] === h) last[1] = h + 1; else r.push([h, h + 1]);
      });
      return r;
    });
    let d = 0;
    while (d < ranges.length) {
      const key = JSON.stringify(ranges[d]);
      let e = d;
      while (e + 1 < ranges.length && JSON.stringify(ranges[e + 1]) === key) e++;
      if (ranges[d].length) {
        const hours = ranges[d].length === 1 && ranges[d][0][0] === 0 && ranges[d][0][1] === 24
          ? 'all day'
          : ranges[d].map(([a, b]) => `${hh(a)}–${hh(b)}`).join(' and ');
        out.push({ days: d === e ? DAYS[d] : `${DAYS[d]}–${DAYS[e]}`, hours, who });
      }
      d = e + 1;
    }
  }
  return out;
}

interface AdminTelemetry {
  shifts: {
    totalJobs: number;
    filledJobs: number;
    fillRatePct: number;
    totalApplications: number;
    acceptedApplications: number;
    daily: Array<{ day: number; date: string; applications: number; accepted: number }>;
  };
  settlements: {
    grossSen: number;
    platformFeeSen: number;
    taxSen: number;
    paidCount: number;
    refundedCount: number;
    daily: Array<{ day: number; date: string; grossSen: number; feeSen: number; count: number }>;
  };
}

export type OpsSubTab = 'roster' | 'settlements' | 'fees' | 'email';

export const OPS_SUBS: { id: OpsSubTab; label: string }[] = [
  { id: 'roster', label: 'Emergencies & roster' },
  { id: 'settlements', label: 'Payments & payouts' },
  { id: 'fees', label: 'Platform fees' },
  { id: 'email', label: 'System Email Health' },
];

/** One plain line under the page heading for each Operations page. */
export const OPS_DESCRIPTIONS: Record<OpsSubTab, string> = {
  roster: 'Open SOS alerts, who is on call this week, and how locum shifts are filling.',
  settlements: 'What patients paid, what the platform kept, and what is owed to practitioners.',
  fees: 'The platform fee charged to patients for each kind of visit.',
  email: 'Whether the emails the platform sends are being delivered.',
};

export interface AdminOpsProps {
  activeSub?: OpsSubTab;
  onSubChange?: (sub: OpsSubTab) => void;
  hideHeaderTabs?: boolean;
}

/** Admin operations: 24/7 roster coverage, SOS alerts, payments and refunds. */

export default function AdminOps({
  activeSub,
  onSubChange,
  hideHeaderTabs = false,
}: AdminOpsProps = {}) {
  const tx = useTr();
  const [internalSub, setInternalSub] = useState<OpsSubTab>('roster');
  const sub = activeSub ?? internalSub;
  const setSub = (newSub: OpsSubTab) => {
    if (onSubChange) onSubChange(newSub);
    else setInternalSub(newSub);
  };
  const [coverage, setCoverage] = useState<any | null>(null);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [payments, setPayments] = useState<any | null>(null);
  const [msg, setMsg] = useState('');
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const [telemetry, setTelemetry] = useState<AdminTelemetry | null>(null);
  const [owed, setOwed] = useState<{ totalSen: number; readySen: number } | null>(null);
  const [moneyPeriod, setMoneyPeriod] = useState<'30d' | 'all'>('all');
  const [paySearch, setPaySearch] = useState('');
  const [payStatus, setPayStatus] = useState<'all' | 'paid' | 'refunded'>('all');
  const rootRef = useRef<HTMLDivElement>(null);

  // The ⋯ menus are <details>: close them on a click elsewhere or on Escape.
  useEffect(() => {
    const closeAll = (except?: EventTarget | null) =>
      rootRef.current?.querySelectorAll('details[open]').forEach((d) => {
        if (d.querySelector(':scope > summary[aria-label]') && (!except || !d.contains(except as Node))) d.removeAttribute('open');
      });
    const onDown = (e: PointerEvent) => closeAll(e.target);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAll(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  const load = async () => {
    const [c, e, p, tel] = await Promise.all([
      fetch('/api/admin/coverage').then(r => r.json()),
      fetch('/api/admin/emergencies').then(r => r.json()),
      fetch('/api/admin/payments').then(r => r.json()),
      fetch('/api/admin/telemetry').then(r => r.json()).catch(() => null),
    ]);
    if (c.status === 'success') setCoverage(c.data);
    if (e.status === 'success') setEmergencies(e.data);
    if (p.status === 'success') setPayments(p.data);
    if (tel?.status === 'success' && tel.data) setTelemetry(tel.data);
    const po = await fetch('/api/admin/payouts/overview').then(r => r.json()).catch(() => null);
    if (po?.status === 'success') {
      const rows: { netSen: number; waitingSen: number }[] = po.data.preview || [];
      setOwed({ totalSen: rows.reduce((a, r) => a + Math.max(0, r.netSen) + r.waitingSen, 0), readySen: rows.reduce((a, r) => a + Math.max(0, r.netSen), 0) });
    }
  };
  useEffect(() => { load().catch(() => setMsg(tx('Could not load data.'))); const t = setInterval(() => load().catch(() => {}), 15000); return () => clearInterval(t); }, []);

  const handle = async (id: string) => { await post(`/api/admin/emergencies/${id}/handle`); load(); };
  const refund = (id: string) => {
    setModal({
      title: tx('Issue Patient Refund'),
      description: tx('Record the statutory reason for refunding this consultation payment.'),
      tone: 'danger',
      inputLabel: tx('Refund Reason *'),
      inputPlaceholder: tx('e.g. Practitioner unavailable within 10-minute SLA'),
      confirmLabel: tx('Confirm Refund'),
      onConfirm: async (reason) => {
        const d = await post(`/api/payments/${id}/refund`, { reason });
        setMsg(d.status === 'success' ? 'Refunded.' : d.message || tx('Refund failed.'));
        load();
      },
    });
  };


  const gaps = coverage ? coverage.grid.flat().filter((n: number) => n === 0).length : 0;
  const openSos = emergencies.filter(e => e.status === 'open');

  return (
    <div ref={rootRef} className="space-y-6 text-slate-800">
      {!hideHeaderTabs && (
        <div role="tablist" className="flex flex-wrap gap-1 border-b border-slate-200">
          {OPS_SUBS.map(t => (
            <button
              key={t.id}
              role="tab"
              aria-selected={sub === t.id}
              onClick={() => { setSub(t.id); setMsg(''); }}
              className={`px-3 py-2.5 text-xs font-bold cursor-pointer rounded-none ${
                sub === t.id ? 'border-b-2 border-[color:var(--t-600)] text-[color:var(--t-700)]' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.label}
              {t.id === 'roster' && openSos.length > 0 && (
                <span className="count-badge ml-1.5 bg-red-100 text-red-700">{openSos.length}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {msg && <p className="text-xs font-bold bg-slate-50 border border-slate-200 p-3 rounded-none">{msg}</p>}

      {sub === 'roster' && (() => {
        const ago = (iso: string) => {
          const h = (Date.now() - Date.parse(iso)) / 3_600_000;
          if (!Number.isFinite(h) || h < 1) return tx('under an hour');
          if (h < 48) return tx('{n} h', { n: Math.round(h) });
          return tx('{n} days', { n: Math.round(h / 24) });
        };
        const at = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        const handled = emergencies.filter((e) => e.status !== 'open');
        const cells: number[] = coverage ? coverage.grid.flat() : [];
        const single = cells.filter((n) => n === 1).length;
        const gapList = coverage ? rosterGaps(coverage.grid) : [];
        const NOBODY = '!border-[1.5px] !border-solid !border-red-400 bg-[repeating-linear-gradient(45deg,#FEE2E2_0_3px,#FFFFFF_3px_6px)]';
        return (
          <div className="space-y-5">
            <section aria-label={tx('Right now')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
              {([
                [tx('Open emergency alerts'), openSos.length, openSos.length ? tx('Oldest open for {t}', { t: ago(openSos.reduce((a, e) => (Date.parse(e.ts) < Date.parse(a.ts) ? e : a)).ts) }) : tx('None open'), openSos.length ? 'text-red-800' : 'text-emerald-800'],
                [tx('Doctors online now'), coverage ? coverage.onlineNow : '—', coverage ? tx('{n} in a consultation', { n: coverage.active }) : '', ''],
                [tx('Patients waiting'), coverage ? coverage.queued : '—', tx('Instant consultation queue'), coverage && coverage.queued > 0 ? 'text-amber-800' : ''],
                [tx('Hours a week with nobody on call'), coverage ? gaps : '—', coverage ? (single > 0 ? tx('{n} more have only one doctor', { n: single }) : tx('No hours with only one doctor')) : '', gaps > 0 ? 'text-amber-800' : ''],
              ] as [string, React.ReactNode, string, string][]).map(([label, value, note, tone]) => (
                <div key={label} className="bg-white px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">{label}</p>
                  <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
                  <p className="text-xs text-slate-600">{note}</p>
                </div>
              ))}
            </section>

            {/* Open alerts come first, with how long they have waited */}
            {openSos.length > 0 ? (
              <section aria-labelledby="sos-h" className="space-y-2">
                <h3 id="sos-h" className="sr-only">{tx('Open emergency alerts')}</h3>
                {openSos.map((e) => (
                  <div key={e.id} role="alert" className="flex flex-wrap items-stretch bg-white border border-red-300">
                    <span aria-hidden="true" className="w-1.5 bg-red-700 shrink-0" />
                    <div className="flex-1 min-w-[240px] px-4 py-3 space-y-1">
                      <p className="flex items-center gap-2 text-sm font-bold text-red-800">
                        <Siren className="h-5 w-5 shrink-0" aria-hidden="true" />
                        {tx('SOS from {name} · open for {t}', { name: e.userName || tx('a patient'), t: ago(e.ts) })}
                      </p>
                      <p className="text-sm text-slate-900">
                        {tx('Raised {when}', { when: at(e.ts) })}
                        {e.userEmail && <> · <span className="text-slate-700">{e.userEmail}</span></>}
                        {' · '}{tx('nobody has marked it handled')}
                      </p>
                      {(e.note || e.lat != null) && (
                        <p className="text-xs text-slate-700">
                          {e.note && <>“{e.note}”</>}
                          {e.note && e.lat != null && ' · '}
                          {e.lat != null && (
                            <a className="underline font-semibold text-red-900" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=15/${e.lat}/${e.lng}`}>
                              {tx('Open their location on a map')}
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 px-4 py-3">
                      {e.userEmail && (
                        <a
                          href={`mailto:${e.userEmail}`}
                          className="h-10 px-4 inline-flex items-center gap-1.5 bg-white border border-slate-300 text-slate-900 text-sm font-semibold hover:bg-slate-50"
                        >
                          <Mail className="h-4 w-4" aria-hidden="true" />
                          {tx('Email patient')}
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setModal({
                          title: tx('Mark this alert handled?'),
                          description: tx('Only do this once someone has reached {name} or emergency services have taken over.', { name: e.userName || tx('the patient') }),
                          tone: 'warning',
                          confirmLabel: tx('Mark handled'),
                          onConfirm: async () => { await handle(e.id); },
                        })}
                        className="h-10 px-4 inline-flex items-center gap-1.5 bg-red-700 border border-red-800 text-white text-sm font-bold hover:bg-red-800 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {tx('Mark handled')}
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            ) : (
              <p role="status" className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {tx('No open emergency alerts.')}
              </p>
            )}

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] items-start">
              <section aria-labelledby="cover-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-2">
                  <h3 id="cover-h" className="text-base font-bold text-slate-900">{tx('Who is on call this week')}</h3>
                  <p className="text-xs text-slate-600">{tx('Doctors on call for each hour of the week')}</p>
                </div>
                {!coverage ? (
                  <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading the roster…')}</p>
                ) : (
                  <div className="p-4 space-y-3">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-[3px] text-xs">
                        <caption className="sr-only">{tx('Doctors on call for each hour of the week')}</caption>
                        <thead>
                          <tr>
                            <th scope="col" className="w-10"><span className="sr-only">{tx('Day')}</span></th>
                            {Array.from({ length: 24 }, (_, h) => (
                              <th key={h} scope="col" className="font-semibold text-slate-600 normal-case tracking-normal">{h % 3 === 0 ? `${String(h).padStart(2, '0')}` : <span className="sr-only">{h}</span>}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {coverage.grid.map((row: number[], d: number) => (
                            <tr key={d}>
                              <th scope="row" className="pr-2 text-left font-bold text-slate-800 normal-case tracking-normal">{tx(DAYS[d])}</th>
                              {row.map((n, h) => (
                                <td
                                  key={h}
                                  title={`${tx(DAYS[d])} ${String(h).padStart(2, '0')}:00 · ${n === 0 ? tx('nobody') : tx('{n} on call', { n })}`}
                                  className={`h-7 rounded-[3px] ${n === 0 ? NOBODY : n === 1 ? 'bg-amber-200' : 'bg-[color:var(--t-700)]'}`}
                                >
                                  <span className="sr-only">{n}</span>
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-2"><span aria-hidden="true" className={`w-[18px] h-3.5 rounded-[3px] ${NOBODY}`} />{tx('Nobody on call')}</span>
                      <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="w-[18px] h-3.5 rounded-[3px] bg-amber-200" />{tx('One doctor')}</span>
                      <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="w-[18px] h-3.5 rounded-[3px] bg-[color:var(--t-700)]" />{tx('Two or more')}</span>
                    </div>
                  </div>
                )}
              </section>

              <div className="space-y-5">
              <section aria-labelledby="gaps-h" className="bg-white border border-[color:var(--t-200)]">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)]">
                  <h3 id="gaps-h" className="text-base font-bold text-slate-900">{tx('Gaps to fill')}</h3>
                </div>
                {!coverage ? (
                  <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading the roster…')}</p>
                ) : gapList.length === 0 ? (
                  <p className="p-4 text-sm text-emerald-900 flex items-center gap-2"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{tx('Every hour has two or more doctors on call.')}</p>
                ) : (
                  <ul className="divide-y divide-[color:var(--t-100)]">
                    {gapList.slice(0, 8).map((g, i) => (
                      <li key={i} className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <span className="text-sm text-slate-900">
                          <b className="font-semibold">{g.days}</b>
                          <span className="text-slate-700">, {g.hours === 'all day' ? tx('all day') : g.hours}</span>
                        </span>
                        <span className={`shrink-0 inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold ${g.who === 'nobody' ? 'bg-red-50 text-red-800 border-red-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>
                          {g.who === 'nobody' ? tx('Nobody') : tx('One doctor')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="px-4 py-2.5 border-t border-[color:var(--t-200)] text-xs text-slate-600">{tx('Doctors set their own on-call hours in their workspace.')}</p>
              </section>

              <section aria-labelledby="shifts-h" className="bg-white border border-[color:var(--t-200)]">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)]">
                  <h3 id="shifts-h" className="text-base font-bold text-slate-900">{tx('Locum shifts, last 30 days')}</h3>
                </div>
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
                    <div className="bg-white px-3 py-2.5">
                      <p className="text-xs font-semibold text-slate-600">{tx('Shifts posted')}</p>
                      <p className="text-2xl font-bold text-slate-900 tabular-nums">{telemetry ? telemetry.shifts.totalJobs : '—'}</p>
                      <p className={`text-xs ${telemetry && telemetry.shifts.totalJobs > 0 && telemetry.shifts.filledJobs === 0 ? 'text-red-800 font-semibold' : 'text-slate-600'}`}>
                        {telemetry ? (telemetry.shifts.filledJobs ? tx('{n} filled', { n: telemetry.shifts.filledJobs }) : tx('None filled yet')) : ''}
                      </p>
                    </div>
                    <div className="bg-white px-3 py-2.5">
                      <p className="text-xs font-semibold text-slate-600">{tx('Applications')}</p>
                      <p className="text-2xl font-bold text-slate-900 tabular-nums">{telemetry ? telemetry.shifts.totalApplications : '—'}</p>
                      <p className="text-xs text-slate-600">
                        {telemetry ? (telemetry.shifts.acceptedApplications ? tx('{n} accepted', { n: telemetry.shifts.acceptedApplications }) : tx('None accepted yet')) : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700">{tx('The shifts and their applicants are in the Locum Marketplace, under Facilities & Staffing.')}</p>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('medcred-admin-nav', { detail: { group: 'facilities', tab: 'shifts' } }))}
                    className="h-10 px-4 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-sm font-semibold text-slate-900 cursor-pointer"
                  >
                    {tx('Open the Locum Marketplace')} <span aria-hidden="true">→</span>
                  </button>
                </div>
              </section>
              </div>
            </div>

            {handled.length > 0 && (
              <details className="bg-white border border-[color:var(--t-200)]">
                <summary className="px-4 py-3 cursor-pointer text-sm font-semibold text-slate-900">{tx('Handled alerts ({n})', { n: handled.length })}</summary>
                <ul className="divide-y divide-[color:var(--t-100)] border-t border-[color:var(--t-200)] text-xs">
                  {handled.slice(0, 20).map((e) => (
                    <li key={e.id} className="px-4 py-2.5 flex flex-wrap justify-between gap-2">
                      <span><b>{e.userName}</b> · {at(e.ts)}{e.note && <> · “{e.note}”</>}</span>
                      <span className="text-slate-600">{tx('Handled')}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        );
      })()}

      {sub === 'fees' && <AdminFeeSchedule />}

      {sub === 'settlements' && (() => {
        const all: any[] = payments?.rows || [];
        const since = Date.now() - 30 * 86_400_000;
        const inPeriod = moneyPeriod === 'all' ? all : all.filter((r) => Date.parse(r.created_at) >= since);
        const paid = inPeriod.filter((r) => r.status === 'paid');
        const refunded = inPeriod.filter((r) => r.status === 'refunded');
        const sum = (rows: any[], f: (r: any) => number) => rows.reduce((acc, r) => acc + (Number(f(r)) || 0), 0);
        const money = (s: number) => formatMoney(s, { fromMinor: true });
        const takenSen = sum(paid, (r) => r.amount_sen);
        const feeSen = sum(paid, (r) => (r.platform_fee_sen || 0) + (r.patient_fee_sen || 0));
        const taxSen = sum(paid, (r) => (r.tax_sen || 0) + (r.patient_fee_tax_sen || 0));
        const shareSen = Math.max(0, takenSen - feeSen);
        const lastPaid = all.find((r) => r.status === 'paid');
        const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        // Over all time, the practitioners' share is exactly what is owed (nothing paid out yet), so it can be split.
        const split = moneyPeriod === 'all' && owed != null && Math.abs(owed.totalSen - shareSen) < 1;
        const segments = [
          { label: tx('Platform fees'), sen: feeSen, cls: 'bg-[color:var(--t-50)] text-[color:var(--t-700)]' },
          ...(split
            ? [
                { label: tx('Ready to pay out'), sen: owed!.readySen, cls: 'bg-emerald-50 text-emerald-800' },
                { label: tx('Owed, not yet payable'), sen: owed!.totalSen - owed!.readySen, cls: 'bg-slate-50 text-slate-900' },
              ]
            : [{ label: tx('Practitioners’ share'), sen: shareSen, cls: 'bg-slate-50 text-slate-900' }]),
        ].filter((s) => s.sen > 0);

        const ql = paySearch.trim().toLowerCase();
        const searched = inPeriod.filter((r) => !ql || [r.patientName, r.description].some((v) => String(v || '').toLowerCase().includes(ql)));
        const statusCount = (f: 'all' | 'paid' | 'refunded') => searched.filter((r) => f === 'all' || r.status === f).length;
        const rows = searched.filter((r) => payStatus === 'all' || r.status === payStatus);
        const appt = (d: string) => {
          const m = /^Appointment with (.+?) on (.+)$/.exec(String(d || ''));
          return m ? { who: m[1], when: m[2] } : null;
        };
        const initials = (n: string) => String(n || '?').split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('') || '?';
        const exportCsv = () => {
          const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
          const head = ['When', 'Patient', 'For', 'Amount (MYR)', 'Platform fee (MYR)', 'Status', 'Test payment'];
          const lines = rows.map((r) => [r.created_at, r.patientName, r.description, (r.amount_sen / 100).toFixed(2), (((r.platform_fee_sen || 0) + (r.patient_fee_sen || 0)) / 100).toFixed(2), r.status, r.provider === 'sandbox' ? 'yes' : 'no'].map(esc).join(','));
          const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `payments_${new Date().toISOString().slice(0, 10)}.csv`;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
        };
        const chip = (on: boolean) =>
          `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
            on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
          }`;
        return (
          <div className="space-y-5">
            {payments?.mode === 'sandbox' && (
              <div role="status" className="flex items-start gap-3 p-3.5 bg-sky-50 border border-sky-200 text-sky-950">
                <CreditCard className="h-5 w-5 shrink-0 mt-0.5 text-sky-800" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-bold">{tx('Test mode: no real money has moved')}</p>
                  <p className="text-slate-800">{tx('These are test payments. Real payments start once the live payment account is connected; the setup steps are in the operator guide.')}</p>
                </div>
              </div>
            )}
            {msg && <p role="status" className="text-xs font-bold p-2 border bg-slate-50 border-slate-200">{msg}</p>}

            <section aria-labelledby="money-h" className="bg-white border border-[color:var(--t-200)]">
              <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-3">
                <h3 id="money-h" className="text-base font-bold text-slate-900">
                  {payments && takenSen > 0 ? tx('Where the {amount} went', { amount: money(takenSen) }) : tx('Money taken')}
                </h3>
                <div role="group" aria-label={tx('Period')} className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">{tx('Show')}</span>
                  {([['30d', tx('Last 30 days')], ['all', tx('All time')]] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={moneyPeriod === id} onClick={() => setMoneyPeriod(id)} className={chip(moneyPeriod === id)}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="p-4 space-y-3">
                {!payments ? (
                  <p role="status" className="text-xs text-slate-600">{tx('Loading payments…')}</p>
                ) : takenSen === 0 ? (
                  <p className="text-sm text-slate-700">{tx('Nothing was taken from patients in this period.')}</p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-0.5 border border-[color:var(--t-200)]">
                    {segments.map((s) => (
                      <div key={s.label} className={`px-4 py-2.5 min-w-0 sm:min-w-[150px] ${s.cls}`} style={{ flexGrow: s.sen, flexBasis: 0 }}>
                        <p className="text-xs font-semibold">{s.label}</p>
                        <p className="text-lg font-bold tabular-nums">{money(s.sen)}</p>
                      </div>
                    ))}
                  </div>
                )}
                {payments && (
                  <p className="text-xs text-slate-600">
                    {paid.length
                      ? tx('{n} payments, last on {date}', { n: paid.length, date: day(paid[0].created_at) })
                      : lastPaid ? tx('No payments in this period · last on {date}', { date: day(lastPaid.created_at) }) : tx('No payments yet')}
                    {' · '}{tx('Refunded {amount}', { amount: money(sum(refunded, (r) => r.amount_sen)) })}
                    {' · '}{tx('Service tax collected {amount}', { amount: money(taxSen) })}
                    {owed && !split && <> · {tx('Owed to practitioners now {amount} ({ready} ready to pay)', { amount: money(owed.totalSen), ready: money(owed.readySen) })}</>}
                  </p>
                )}
              </div>
            </section>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] items-start">
              <section aria-labelledby="payments-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
                <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 id="payments-h" className="text-base font-bold text-slate-900">
                      {tx('Payments')} <span className="font-semibold text-slate-600">· {tx('{n} in this period', { n: inPeriod.length })}</span>
                    </h3>
                    <div className="flex gap-2">
                      <div className="relative sm:w-64">
                        <label htmlFor="pay-search" className="sr-only">{tx('Search payments')}</label>
                        <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input id="pay-search" type="search" value={paySearch} onChange={(e) => setPaySearch(e.target.value)} placeholder={tx('Search patient or practitioner')}
                          className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
                      </div>
                      <button type="button" onClick={exportCsv} disabled={rows.length === 0}
                        className="h-10 px-3 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                        title={tx('Download the payments in this list as a CSV file')}>
                        <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />{tx('Export CSV')}
                      </button>
                    </div>
                  </div>
                  <div role="group" aria-label={tx('Filter payments')} className="flex flex-wrap gap-2">
                    {([['all', tx('All')], ['paid', tx('Paid')], ['refunded', tx('Refunded')]] as const).map(([id, label]) => (
                      <button key={id} type="button" aria-pressed={payStatus === id} onClick={() => setPayStatus(id)} className={chip(payStatus === id)}>
                        {label}<span className="tabular-nums opacity-80">{statusCount(id)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {!payments ? (
                  <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading payments…')}</p>
                ) : rows.length === 0 ? (
                  <div className="p-8 text-center space-y-1">
                    <p className="text-sm font-bold text-slate-800">{inPeriod.length ? tx('No payments match these filters') : tx('No payments in this period')}</p>
                    {!inPeriod.length && lastPaid && <p className="text-xs text-slate-600">{tx('The last payment was on {date}.', { date: day(lastPaid.created_at) })}</p>}
                    {moneyPeriod !== 'all' && !inPeriod.length && (
                      <button type="button" onClick={() => setMoneyPeriod('all')} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all time')}</button>
                    )}
                    {inPeriod.length > 0 && (
                      <button type="button" onClick={() => { setPaySearch(''); setPayStatus('all'); }} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all payments')}</button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                          <th scope="col" className="px-4 py-2">{tx('When')}</th>
                          <th scope="col" className="px-4 py-2">{tx('Patient')}</th>
                          <th scope="col" className="px-4 py-2">{tx('Appointment with')}</th>
                          <th scope="col" className="px-4 py-2 text-right">{tx('Amount')}</th>
                          <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                          <th scope="col" className="px-2 py-2"><span className="sr-only">{tx('Actions')}</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color:var(--t-100)]">
                        {rows.slice(0, 50).map((r: any) => {
                          const test = r.provider === 'sandbox';
                          const tone = r.status === 'paid'
                            ? (test ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200')
                            : r.status === 'refunded' ? 'bg-slate-100 text-slate-700 border-slate-300' : 'bg-amber-50 text-amber-900 border-amber-200';
                          const label = r.status === 'paid' ? (test ? tx('Paid (test)') : tx('Paid')) : r.status === 'refunded' ? tx('Refunded') : String(r.status || '').replace(/^\w/, (c: string) => c.toUpperCase());
                          const a = appt(r.description);
                          return (
                            <tr key={r.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">{new Date(r.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                              <td className="px-4 py-2.5">
                                <span className="flex items-center gap-2.5">
                                  <span aria-hidden="true" className="h-8 w-8 rounded-full bg-[color:var(--t-100)] text-[color:var(--t-700)] text-xs font-bold flex items-center justify-center shrink-0">{initials(r.patientName)}</span>
                                  <span className="font-semibold text-slate-900">{r.patientName || tx('Unknown patient')}</span>
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-xs min-w-[200px]">
                                {a ? <><span className="block text-sm text-slate-900">{a.who}</span><span className="block text-slate-600">{a.when}</span></> : <span className="text-slate-700">{r.description}</span>}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">{money(r.amount_sen)}</td>
                              <td className="px-4 py-2.5"><span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${tone}`}>{label}</span></td>
                              <td className="px-2 py-2.5 text-right">
                                {r.status === 'paid' && (
                                  <details className="relative inline-block text-left">
                                    <summary
                                      aria-label={tx('More actions for this payment')}
                                      className="list-none h-9 w-9 inline-flex items-center justify-center border border-transparent hover:border-[color:var(--t-200)] hover:bg-slate-50 cursor-pointer [&::-webkit-details-marker]:hidden"
                                    >
                                      <MoreHorizontal className="h-4 w-4 text-slate-600" aria-hidden="true" />
                                    </summary>
                                    <div className="absolute right-0 z-20 mt-1 w-44 bg-white border border-[color:var(--t-200)] shadow-md py-1">
                                      <button
                                        type="button"
                                        onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement | null)?.removeAttribute('open'); refund(r.id); }}
                                        className="w-full text-left px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-50 cursor-pointer"
                                      >
                                        {tx('Refund this payment…')}
                                      </button>
                                    </div>
                                  </details>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="px-4 py-2.5 border-t border-[color:var(--t-200)] text-xs text-slate-600">
                  {rows.length > 50 ? tx('Showing the latest 50 of {n}. ', { n: rows.length }) : ''}
                  {tx('Refund is under ⋯ on each payment, so it is never one click from the list.')}
                </p>
              </section>

              <AdminPayouts compact />
            </div>
          </div>
        );
      })()}

      {sub === 'email' && (
        <AdminEmail />
      )}

      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </div>
  );
}
