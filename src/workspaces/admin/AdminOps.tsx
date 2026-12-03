import React, { useEffect, useState } from 'react';
import AdminPayouts from './AdminPayouts';
import AdminEmail from './AdminEmail';
import AdminFeeSchedule from './AdminFeeSchedule';
import { Siren, CheckCircle2, CreditCard, MoreHorizontal } from 'lucide-react';
import { formatMoney, useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const post = (url: string, body?: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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
    <div className="space-y-6 text-slate-800">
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
        const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
        const NOBODY = '!border-[1.5px] !border-solid !border-red-400 bg-[repeating-linear-gradient(45deg,#FEE2E2_0_3px,#FFFFFF_3px_6px)]';
        return (
          <div className="space-y-5">
            {/* Open alerts come first, with how long they have waited */}
            {openSos.length > 0 ? (
              <section aria-labelledby="sos-h" className="space-y-2">
                <h3 id="sos-h" className="sr-only">{tx('Open emergency alerts')}</h3>
                {openSos.map((e) => (
                  <div key={e.id} role="alert" className="flex flex-wrap items-center gap-3 p-4 bg-red-50 border border-red-300 text-red-900">
                    <Siren className="h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
                    <div className="flex-1 min-w-[240px] space-y-0.5">
                      <p className="text-sm font-bold">{tx('Emergency alert open for {t}', { t: ago(e.ts) })}</p>
                      <p className="text-sm text-slate-900">
                        {tx('{name} raised an SOS on {when}.', { name: e.userName || tx('A patient'), when: at(e.ts) })}{' '}
                        {e.userEmail && <span className="text-slate-700">{e.userEmail}</span>}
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
                    <button
                      type="button"
                      onClick={() => setModal({
                        title: tx('Mark this alert handled?'),
                        description: tx('Only do this once someone has reached {name} or emergency services have taken over.', { name: e.userName || tx('the patient') }),
                        tone: 'warning',
                        confirmLabel: tx('Mark handled'),
                        onConfirm: async () => { await handle(e.id); },
                      })}
                      className="h-10 px-4 inline-flex items-center gap-1.5 bg-white border border-red-300 text-red-900 text-sm font-bold hover:bg-red-100 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {tx('Mark handled')}
                    </button>
                  </div>
                ))}
              </section>
            ) : (
              <p role="status" className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {tx('No open emergency alerts.')}
              </p>
            )}

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
              <section aria-labelledby="cover-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-2">
                  <h3 id="cover-h" className="text-base font-bold text-slate-900">{tx('Who is on call this week')}</h3>
                  {coverage && (
                    <p className="text-xs text-slate-700">
                      {tx('Online now')} <b className="text-slate-900">{coverage.onlineNow}</b> · {tx('waiting')} <b className="text-slate-900">{coverage.queued}</b> · {tx('in a consultation')} <b className="text-slate-900">{coverage.active}</b>
                    </p>
                  )}
                </div>
                {!coverage ? (
                  <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading the roster…')}</p>
                ) : (
                  <div className="p-4 space-y-3">
                    <p className="text-sm text-slate-900">
                      {gaps > 0
                        ? <><b>{tx('{n} {hours} a week have nobody on call.', { n: gaps, hours: plural(gaps, tx('hour'), tx('hours')) })}</b> {single > 0 && tx('{n} more have only one doctor.', { n: single })}</>
                        : <b>{tx('Every hour of the week has someone on call.')}</b>}
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] border-separate border-spacing-[3px] text-xs">
                        <caption className="sr-only">{tx('Doctors on call for each hour of the week')}</caption>
                        <thead>
                          <tr>
                            <th scope="col"><span className="sr-only">{tx('Day')}</span></th>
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
        const takenSen = sum(paid, (r) => r.amount_sen);
        const feeSen = sum(paid, (r) => (r.platform_fee_sen || 0) + (r.patient_fee_sen || 0));
        const taxSen = sum(paid, (r) => (r.tax_sen || 0) + (r.patient_fee_tax_sen || 0));
        const lastPaid = all.find((r) => r.status === 'paid');
        const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        const periodChip = (id: '30d' | 'all', label: string) => (
          <button
            key={id}
            type="button"
            aria-pressed={moneyPeriod === id}
            onClick={() => setMoneyPeriod(id)}
            className={`min-h-[36px] px-3.5 rounded-full border text-xs cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
              moneyPeriod === id ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
            }`}
          >
            {label}
          </button>
        );
        const card = 'bg-white border border-[color:var(--t-200)] px-4 py-3 space-y-0.5';
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span className="text-xs font-semibold text-slate-600">{tx('Show')}</span>
              <div role="group" aria-label={tx('Period')} className="flex gap-2">
                {periodChip('30d', tx('Last 30 days'))}
                {periodChip('all', tx('All time'))}
              </div>
            </div>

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

            <section aria-label={tx('Money at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
              <div className={card}>
                <p className="text-xs font-semibold text-slate-600">{tx('Taken from patients')}</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{payments ? formatMoney(takenSen, { fromMinor: true }) : '—'}</p>
                <p className="text-xs text-slate-600">
                  {paid.length
                    ? tx('{n} payments · last on {date}', { n: paid.length, date: day(paid[0].created_at) })
                    : lastPaid ? tx('None in this period · last on {date}', { date: day(lastPaid.created_at) }) : tx('No payments yet')}
                </p>
              </div>
              <div className={card}>
                <p className="text-xs font-semibold text-slate-600">{tx('Platform fees')}</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{payments ? formatMoney(feeSen, { fromMinor: true }) : '—'}</p>
                <p className="text-xs text-slate-600">{tx('Service tax collected: {amount}', { amount: formatMoney(taxSen, { fromMinor: true }) })}</p>
              </div>
              <div className={card}>
                <p className="text-xs font-semibold text-slate-600">{tx('Owed to practitioners now')}</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{owed ? formatMoney(owed.totalSen, { fromMinor: true }) : '—'}</p>
                <p className="text-xs text-slate-600">{owed ? tx('{amount} ready to pay', { amount: formatMoney(owed.readySen, { fromMinor: true }) }) : tx('Loading…')}</p>
              </div>
              <div className={card}>
                <p className="text-xs font-semibold text-slate-600">{tx('Refunded')}</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{payments ? formatMoney(sum(refunded, (r) => r.amount_sen), { fromMinor: true }) : '—'}</p>
                <p className="text-xs text-slate-600">{refunded.length ? tx('{n} refunds', { n: refunded.length }) : tx('No refunds')}</p>
              </div>
            </section>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] items-start">
              <section aria-labelledby="payments-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
                <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
                  <h3 id="payments-h" className="text-base font-bold text-slate-900">{tx('Payments')}</h3>
                  <span className="text-xs text-slate-600">{tx('{n} in this period', { n: inPeriod.length })}</span>
                </div>
                {!payments ? (
                  <p role="status" className="p-4 text-xs text-slate-600">{tx('Loading payments…')}</p>
                ) : inPeriod.length === 0 ? (
                  <div className="p-8 text-center space-y-1">
                    <p className="text-sm font-bold text-slate-800">{tx('No payments in this period')}</p>
                    {lastPaid && <p className="text-xs text-slate-600">{tx('The last payment was on {date}.', { date: day(lastPaid.created_at) })}</p>}
                    {moneyPeriod !== 'all' && (
                      <button type="button" onClick={() => setMoneyPeriod('all')} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all time')}</button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                          <th scope="col" className="px-4 py-2">{tx('When')}</th>
                          <th scope="col" className="px-4 py-2">{tx('Patient')}</th>
                          <th scope="col" className="px-4 py-2">{tx('For')}</th>
                          <th scope="col" className="px-4 py-2 text-right">{tx('Amount')}</th>
                          <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                          <th scope="col" className="px-2 py-2"><span className="sr-only">{tx('Actions')}</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color:var(--t-100)]">
                        {inPeriod.slice(0, 50).map((r: any) => {
                          const test = r.provider === 'sandbox';
                          const tone = r.status === 'paid'
                            ? (test ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200')
                            : r.status === 'refunded' ? 'bg-slate-100 text-slate-700 border-slate-300' : 'bg-amber-50 text-amber-900 border-amber-200';
                          const label = r.status === 'paid' ? (test ? tx('Paid (test)') : tx('Paid')) : r.status === 'refunded' ? tx('Refunded') : String(r.status || '').replace(/^\w/, (c: string) => c.toUpperCase());
                          return (
                            <tr key={r.id}>
                              <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">{new Date(r.created_at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-900">{r.patientName || tx('Unknown patient')}</td>
                              <td className="px-4 py-2.5 text-xs text-slate-700 min-w-[220px]">{r.description}</td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">{formatMoney(r.amount_sen, { fromMinor: true })}</td>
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
