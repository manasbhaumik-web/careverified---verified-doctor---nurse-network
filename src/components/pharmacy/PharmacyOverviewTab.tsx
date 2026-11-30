import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Inbox,
  Lock,
  Pill,
  ShieldCheck,
  Snowflake,
  Store,
  Truck,
} from 'lucide-react';
import { useTr } from '../../locale';
import { fmtTime, jfetch } from './shared';

interface PharmacyCounts {
  new: number;
  in_progress: number;
  ready: number;
  cannot_fill: number;
  dispensed: number;
  closed: number;
  waitingOver24h: number;
}

interface PharmacyMe {
  pharmacy: {
    id: string;
    name: string;
    address: string;
    city: string | null;
    phone: string | null;
    hours: string | null;
    services: string[];
    deliveryMethods?: string[];
    coldChain?: boolean;
    panelInsurers?: string[];
  };
  account: {
    name: string;
    email: string;
    mustChangePassword: boolean;
    isOwner: boolean;
    twoFactor: { enabled: boolean; required: boolean };
  };
  counts: PharmacyCounts;
}

interface QueuePreviewRx {
  id: string;
  code: string;
  patientName: string;
  items: { name: string }[];
  bucket: string;
  issuedAt: string;
  coldChainItems?: string[];
  prescriber?: { name: string; licenseNumber: string; stillVerified: boolean } | null;
}

interface AuditEvent {
  id: number;
  ts: string;
  type: string;
  code: string | null;
  actorName: string | null;
}

interface PharmacyOverviewTabProps {
  me: PharmacyMe | null;
  counts?: PharmacyCounts;
  onOpenInbox: () => void;
  onOpenActivity: () => void;
  onOpenReports: () => void;
  onOpenProfile: () => void;
}

const card = 'bg-white border border-slate-200/90 rounded-none shadow-sm flex flex-col justify-between overflow-hidden hover:border-[color:var(--t-300)] transition-colors';
const cardHead = 'flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/85 border-b border-slate-200/80';
const iconTile = 'h-9 w-9 shrink-0 rounded-none bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center';

const waitAgo = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

export default function PharmacyOverviewTab({
  me,
  counts,
  onOpenInbox,
  onOpenActivity,
  onOpenReports,
  onOpenProfile,
}: PharmacyOverviewTabProps) {
  const tx = useTr();
  const [queue, setQueue] = useState<QueuePreviewRx[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoadingQueue(true);
    Promise.all([
      jfetch('/api/pharmacy/prescriptions?bucket=all&limit=5').catch(() => null),
      jfetch('/api/pharmacy/events?limit=5').catch(() => null),
    ]).then(([rxRes, evRes]) => {
      if (!alive) return;
      if (rxRes?.status === 'success' && Array.isArray(rxRes.data?.prescriptions)) {
        setQueue(rxRes.data.prescriptions.slice(0, 5));
      } else if (rxRes?.status === 'success' && Array.isArray(rxRes.data)) {
        setQueue(rxRes.data.slice(0, 5));
      }
      if (evRes?.status === 'success' && Array.isArray(evRes.data?.events)) {
        setEvents(evRes.data.events.slice(0, 5));
      } else if (evRes?.status === 'success' && Array.isArray(evRes.data)) {
        setEvents(evRes.data.slice(0, 5));
      }
      setLoadingQueue(false);
    });
    return () => { alive = false; };
  }, []);

  const dateText = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const totalPipeline = counts
    ? Math.max(1, counts.new + counts.in_progress + counts.ready + counts.dispensed + counts.cannot_fill)
    : 1;

  const pipelineRows = [
    { label: tx('New e-Prescriptions'), value: counts?.new ?? 0, bar: 'bg-[color:var(--t-600)]' },
    { label: tx('In Progress / Labelling'), value: counts?.in_progress ?? 0, bar: 'bg-amber-500' },
    { label: tx('Ready for Pickup / Courier'), value: counts?.ready ?? 0, bar: 'bg-emerald-600' },
    { label: tx('Dispensed & Logged'), value: counts?.dispensed ?? 0, bar: 'bg-slate-600' },
    { label: tx("Can't Fill / Clarify"), value: counts?.cannot_fill ?? 0, bar: 'bg-red-600' },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Compact Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-slate-600">{dateText}</span>
          <span className="app-badge badge-success rounded-full">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
            {tx('Poisons Act 1952 Compliant')}
          </span>
          {me?.pharmacy.coldChain && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-800)] px-2.5 py-0.5 text-xs font-bold">
              <Snowflake className="h-3 w-3" aria-hidden="true" />
              {tx('Cold-Chain Active')}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenInbox}
          className="btn btn-sm btn-primary inline-flex items-center gap-1.5"
        >
          <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tx('Open Rx Inbox ({n})', { n: counts?.new ?? 0 })}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* SLA Alert Strip (only if prescriptions waiting > 24h) */}
      {counts && counts.waitingOver24h > 0 && (
        <section
          role="alert"
          className="bg-red-50 border border-red-300 rounded-none px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 shrink-0 bg-white border border-red-200 text-red-700 flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-red-900">
                {counts.waitingOver24h} {counts.waitingOver24h === 1 ? tx('prescription waiting over 24 hours') : tx('prescriptions waiting over 24 hours')}
              </p>
              <p className="text-xs text-red-800 mt-0.5">
                {tx('Prioritize pharmacist verification to stay within MOH dispensing SLA.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInbox}
            className="btn btn-sm bg-red-700 hover:bg-red-800 text-white border-red-800 shrink-0 inline-flex items-center gap-1.5"
          >
            <span>{tx('Prioritize Queue')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* ROW 1: Priority e-Rx Queue (7) + Dispensary Pipeline Breakdown (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Pill className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{tx('Priority e-Prescription Queue')}</h2>
                <p className="text-xs text-slate-600 truncate">{tx('Latest verified doctor scripts routed to your dispensary')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenInbox} className="btn btn-sm btn-secondary shrink-0">
              {tx('Process All')}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            {loadingQueue ? (
              <p className="text-xs text-slate-500 py-6 text-center">{tx('Loading dispensary queue…')}</p>
            ) : queue.length === 0 ? (
              <div className="py-8 text-center space-y-2 border border-slate-200 bg-slate-50/60">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-slate-800">{tx('Queue is all caught up')}</p>
                <p className="text-xs text-slate-500">{tx('New QR e-prescriptions from verified doctors will appear here automatically.')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200">
                {queue.map(rx => (
                  <div key={rx.id} className="px-4 py-3 bg-white hover:bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[color:var(--t-800)]">{rx.code}</span>
                        <span className="text-sm font-bold text-slate-900 truncate">{rx.patientName}</span>
                        {rx.coldChainItems && rx.coldChainItems.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-700)] px-2 py-0.5 text-xs font-bold">
                            <Snowflake className="h-3 w-3" aria-hidden="true" />
                            {tx('Cold-Chain')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {rx.items?.length || 0} {tx('items')}
                        {rx.prescriber ? ` · ${rx.prescriber.name} (${rx.prescriber.licenseNumber})` : ''}
                        {rx.issuedAt ? ` · ${waitAgo(rx.issuedAt)} ${tx('ago')}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenInbox}
                      className="btn btn-sm btn-secondary shrink-0"
                    >
                      {tx('Open')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{tx('Dispensary Pipeline')}</h2>
                <p className="text-xs text-slate-600 truncate">{tx('Live fulfillment status across all active scripts')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenReports} className="btn btn-sm btn-secondary shrink-0">
              {tx('Reports')}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              {pipelineRows.map(row => {
                const pct = Math.min(100, Math.round((row.value / totalPipeline) * 100));
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{row.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">{row.value}</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 border border-slate-200/80 overflow-hidden">
                      <div className={`h-full ${row.bar}`} style={{ width: `${row.value > 0 ? Math.max(6, pct) : 0}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2">
              <button type="button" onClick={onOpenInbox} className="btn btn-sm btn-primary flex-1">
                {tx('Verify & Fill')}
              </button>
              <button type="button" onClick={onOpenActivity} className="btn btn-sm btn-secondary flex-1">
                {tx('Audit Log')}
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* ROW 2: Recent Audit Activity (7) + Store Readiness & Compliance (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{tx('Recent Dispensing Activity')}</h3>
                <p className="text-xs text-slate-600 truncate">{tx('Latest pharmacist sign-offs & Poisons Register entries')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenActivity} className="btn btn-sm btn-secondary shrink-0">
              {tx('View Full Log')}
            </button>
          </div>

          <div className="p-5 flex-1">
            {events.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">{tx('No dispensing audit events logged yet today.')}</p>
            ) : (
              <ul className="divide-y divide-slate-200 border border-slate-200">
                {events.map(ev => (
                  <li key={ev.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 capitalize">{ev.type.replace(/_/g, ' ')}</span>
                      {ev.code && <span className="font-mono text-[color:var(--t-700)] font-bold ml-2">{ev.code}</span>}
                      {ev.actorName && <span className="text-slate-500 ml-2">· {ev.actorName}</span>}
                    </div>
                    <span className="text-slate-500 shrink-0 tabular-nums">{fmtTime(ev.ts)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Store className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{tx('Dispensary Readiness')}</h3>
                <p className="text-xs text-slate-600 truncate">{tx('Store hours, delivery channels & security')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenProfile} className="btn btn-sm btn-secondary shrink-0">
              {tx('Configure')}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                  {tx('Hours')}
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1 truncate">{me?.pharmacy.hours || tx('Standard hours')}</p>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                  {tx('Services')}
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {me?.pharmacy.services?.length || 0} {tx('active')}
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                {tx('Two-Factor Security (2FA)')}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold border ${
                me?.account.twoFactor.enabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}>
                {me?.account.twoFactor.enabled ? tx('Enabled') : tx('Recommended')}
              </span>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                {tx('Panel Insurers')}
              </span>
              <span className="font-bold text-slate-900">{me?.pharmacy.panelInsurers?.length ?? 0} {tx('linked')}</span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
