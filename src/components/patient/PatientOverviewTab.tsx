import React, { useState } from 'react';
import {
  Video,
  Pill,
  Store,
  HeartPulse,
  ShieldCheck,
  Calendar,
  Clock,
  Stethoscope,
  ArrowRight,
  CheckCircle2,
  Radio,
} from 'lucide-react';
import { Booking, DoctorProfile, NurseProfile } from '../../types';
import { useTr, formatDate } from '../../locale';
import { UserAvatar } from '../../avatars';
import SponsoredAdSlot from './SponsoredAdSlot';

interface PatientOverviewTabProps {
  userName: string;
  greeting: string;
  upcoming: Booking[];
  activeConsult: any | null;
  summary: { activeRx: number; bp: any | null; pulse: any | null; glucose: any | null; spo2: any | null; temp: any | null } | null;
  recordsData: any | null;
  activePrescriptions: any[];
  careTeam: (DoctorProfile | NurseProfile)[];
  /** All professionals, used to find the photo of the doctor for the next visit. */
  professionals?: (DoctorProfile | NurseProfile)[];
  patientAllergies: string[];
  patientConditions: string[];
  onCallStatus: { onlineDoctors: number; consultFee: number } | null;
  onOpenAppointments: () => void;
  onOpenLiveRoom: () => void;
  onFindDoctor: () => void;
  onOpenRecords: () => void;
  onConsultNow: () => void;
  onOpenTriage: () => void;
  onOpenMessages: () => void;
  onOpenPrescriptions: () => void;
  onOpenVitals: () => void;
  onOpenCareTeam: () => void;
  onFindPharmacy: () => void;
  onSelectProfessional: (id: string) => void;
  onNavigateTab?: (tab: string) => void;
}

const card = 'bg-white border border-slate-200/90 rounded-none shadow-sm flex flex-col justify-between overflow-hidden hover:border-[color:var(--t-300)] transition-colors';
const cardHeadBar = 'flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/85 border-b border-slate-200/80';
const iconTile = 'h-9 w-9 shrink-0 rounded-none bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center';
const btnP = 'btn btn-sm btn-primary';
const btnS = 'btn btn-sm btn-secondary';

/** Bookings store YYYY-MM-DD; show it the way people say it, e.g. "Sun 12 Jul". */
const visitDay = (d: string, withYear = false) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
  if (!m) return d;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return formatDate(dt, withYear ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
};

const formatMedName = (raw: string) => {
  const s = (raw || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
};

export default function PatientOverviewTab(props: PatientOverviewTabProps) {
  const tx = useTr();
  const {
    upcoming, activeConsult, summary, recordsData, activePrescriptions,
    careTeam, patientAllergies, patientConditions, onCallStatus,
  } = props;

  const todayKey = `medicred_meds_taken_${new Date().toISOString().slice(0, 10)}`;
  const [taken, setTaken] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(todayKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleTaken = (key: string, checked: boolean) => {
    setTaken((prev) => {
      const next = { ...prev, [key]: checked };
      try {
        localStorage.setItem(todayKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const next = upcoming[0];
  const nextProf = next ? (props.professionals || careTeam).find(p => p.id === next.professionalId) : undefined;
  const nextMode = String(next?.mode || '').toLowerCase();
  const nextIsVideo = nextMode.includes('video') || nextMode.includes('tele') || nextMode.includes('online');

  const meds: { key: string; name: string; note: string; rxCode?: string }[] = activePrescriptions.flatMap((rx: any) =>
    (Array.isArray(rx.items) && rx.items.length
      ? rx.items.map((it: any, i: number) => ({
          key: `${rx.id}-${i}`,
          name: formatMedName(it.name),
          note: it.instructions || rx.diagnosis || '',
          rxCode: rx.code || undefined,
        }))
      : [{
          key: String(rx.id),
          name: formatMedName(rx.diagnosis || tx('Prescribed Medicine')),
          note: rx.diagnosis || '',
          rxCode: rx.code || undefined,
        }])
  ).filter((m: any) => m.name);

  const takenCount = meds.filter(m => taken[m.key]).length;
  const dosePct = meds.length ? Math.round((takenCount / meds.length) * 100) : 0;

  const bpSeries: number[] = (recordsData?.vitals || [])
    .filter((v: any) => v.kind === 'bp' && v.value1 != null)
    .slice(0, 7)
    .map((v: any) => Number(v.value1))
    .reverse();
  const bpMin = bpSeries.length >= 2 ? Math.min(...bpSeries) : null;
  const bpMax = bpSeries.length >= 2 ? Math.max(...bpSeries) : null;
  const sparkCoords = (() => {
    if (bpSeries.length < 2) return [];
    const min = Math.min(...bpSeries), max = Math.max(...bpSeries);
    const span = Math.max(max - min, 1);
    return bpSeries.map((v, i) => ({
      x: 16 + (i * 508) / (bpSeries.length - 1),
      y: 56 - ((v - min) / span) * 38,
      v,
    }));
  })();
  const spark = sparkCoords.map(p => `${p.x},${p.y}`).join(' ');
  const sparkArea = sparkCoords.length >= 2
    ? `${sparkCoords[0].x},68 ${spark} ${sparkCoords[sparkCoords.length - 1].x},68`
    : '';

  const bpText = summary?.bp ? `${summary.bp.value1}/${summary.bp.value2}` : '—';
  const dateText = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" tabIndex={0} className="space-y-5 animate-fade-in">
      {/* ZONE 1: URGENCY — CLICKABLE LIVE CONSULTATION LIFELINE (Highest Priority when active) */}
      {activeConsult && (
        <section
          aria-label={tx('Active live consultation')}
          className="bg-emerald-50 border border-emerald-300 rounded-none px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 shrink-0 rounded-none bg-white border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <Radio className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="app-badge badge-success rounded-full">{tx('Live Consult Active')}</span>
                <span className="text-sm font-extrabold text-emerald-950 truncate">
                  {activeConsult.status === 'active'
                    ? tx('Your doctor is in the Video Consultation Room')
                    : tx('Your instant consultation request is in progress')}
                </span>
              </div>
              {activeConsult.symptoms && (
                <p className="text-xs text-emerald-900 truncate mt-0.5">{activeConsult.symptoms}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={props.onOpenLiveRoom}
            className="btn btn-sm rounded-none bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-800 shrink-0 inline-flex items-center gap-1.5"
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tx('Rejoin Live Consultation')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* COMPACT OVERVIEW UTILITY BAR (Replaces redundant Hero-duplicating title block, saving ~65-100px above the fold) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-slate-600">{dateText}</span>
          {onCallStatus && onCallStatus.onlineDoctors > 0 && (
            <span className="app-badge badge-success rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" aria-hidden="true" />
              {tx('{n} doctors online', { n: onCallStatus.onlineDoctors })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={props.onOpenAppointments}
          className={`${btnS} inline-flex items-center gap-1.5 shadow-2xs`}
        >
          <span>{tx('View All Appointments ({n})', { n: upcoming.length })}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
        </button>
      </div>

      {/* ZONE 2: TODAY'S IMMEDIATE CARE — NEXT VISIT (7) + MERGED MEDICINES & PRESCRIPTIONS (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7 justify-between`}>
          <div className={cardHeadBar}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[color:var(--ink)] truncate">
                  {next ? tx('Your next visit') : tx('No upcoming visits')}
                </h2>
                <p className="text-xs text-[color:var(--ink-2)] truncate">
                  {next ? visitDay(next.date, true) : tx('Start a video consult or book a visit with an MMC-verified doctor.')}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 text-xs font-bold shrink-0">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              {tx('Verified doctor')}
            </span>
          </div>

          {next ? (
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-14 w-14 shrink-0 rounded-full bg-[color:var(--t-50)] border-2 border-[color:var(--t-200)] overflow-hidden shadow-2xs">
                  <UserAvatar src={nextProf?.avatar} role={nextProf?.role || 'doctor'} alt="" className="h-full w-full rounded-full object-cover" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[color:var(--ink)] leading-tight truncate">
                    {next.professionalName}
                  </h3>
                  <p className="text-xs text-[color:var(--ink-2)] font-medium mt-0.5 truncate">
                    {(nextProf as any)?.specialization || (nextProf as any)?.specialty || tx('Verified practitioner')}
                    {nextProf?.licenseNumber ? ` · ${nextProf.licenseNumber}` : ''}
                    {nextProf?.city ? ` · ${nextProf.city}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 border border-[color:var(--t-200)] bg-[color:var(--t-50)]/50 divide-y sm:divide-y-0 sm:divide-x divide-[color:var(--t-200)]">
                {[
                  { icon: Video, label: tx('Format'), value: tx(String(next.mode)) },
                  { icon: Calendar, label: tx('Date'), value: visitDay(next.date, true) },
                  { icon: Clock, label: tx('Time'), value: next.timeSlot },
                ].map(x => (
                  <div key={x.label} className="px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-[color:var(--t-700)]">
                      <x.icon className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                      {x.label}
                    </span>
                    <span className="text-sm font-bold text-[color:var(--ink)] truncate tabular-nums">{x.value}</span>
                  </div>
                ))}
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-2">
                {nextIsVideo ? (
                  <button
                    type="button"
                    onClick={props.onOpenLiveRoom}
                    className={`${btnP} inline-flex items-center gap-1.5`}
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tx('Join video call')}</span>
                  </button>
                ) : (
                  <button type="button" onClick={props.onOpenAppointments} className={btnP}>
                    {tx('View visit details')}
                  </button>
                )}
                {nextIsVideo && (
                  <button type="button" onClick={props.onOpenAppointments} className={btnS}>
                    {tx('View visit details')}
                  </button>
                )}
                <button type="button" onClick={() => props.onSelectProfessional(next.professionalId)} className={btnS}>
                  {tx('Doctor profile')}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="bg-[color:var(--t-50)]/60 border border-[color:var(--t-200)] p-4 space-y-1.5">
                <h3 className="text-lg font-bold text-[color:var(--ink)]">{tx('See a verified doctor today')}</h3>
                <p className="text-xs text-[color:var(--ink-2)] leading-relaxed">
                  {tx('Start a video consult or book a visit with an MMC-verified doctor.')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={props.onConsultNow}
                  className={`${btnP} inline-flex items-center gap-1.5`}
                >
                  <Video className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tx('Start Instant Consult')}</span>
                </button>
                <button type="button" onClick={props.onFindDoctor} className={btnS}>
                  {tx('Book a doctor')}
                </button>
              </div>
            </div>
          )}
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHeadBar}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Pill className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[color:var(--ink)] truncate">{tx("Today's medicines")}</h2>
                <p className="text-xs text-[color:var(--ink-2)] truncate">
                  {tx('{a} of {b} doses logged today', { a: takenCount, b: meds.length })}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center justify-center min-w-[40px] h-6 px-2 bg-white border border-slate-200 text-[color:var(--t-800)] text-xs font-mono font-bold tabular-nums">
              {dosePct}%
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              {meds.length > 0 && (
                <div
                  className="flex items-center gap-1.5"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={dosePct}
                  aria-label={tx('Medicines taken today')}
                >
                  {meds.slice(0, 6).map((m, idx) => (
                    <span
                      key={m.key}
                      className={`h-1.5 flex-1 transition-colors ${
                        idx < takenCount ? 'bg-emerald-500' : 'bg-slate-200/90'
                      }`}
                    />
                  ))}
                </div>
              )}

              {meds.length === 0 ? (
                <p className="text-xs text-[color:var(--ink-2)] bg-slate-50 border border-slate-200 p-3.5">
                  {tx('No active medicines on your prescriptions.')}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {meds.slice(0, 5).map(m => {
                    const isTaken = !!taken[m.key];
                    return (
                      <label
                        key={m.key}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer border transition-colors rounded-none ${
                          isTaken
                            ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                            : 'bg-slate-50/50 hover:bg-[color:var(--t-50)]/60 border-slate-200 text-[color:var(--ink)]'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold truncate">{m.name}</span>
                            {m.rxCode && (
                              <span className="font-mono text-2xs font-bold text-[color:var(--t-700)] bg-white border border-slate-200 px-1.5 py-0.5 leading-none">
                                {m.rxCode}
                              </span>
                            )}
                          </span>
                          {m.note && <span className="block text-2xs text-[color:var(--ink-2)] truncate mt-0.5">{m.note}</span>}
                        </span>
                        <input
                          type="checkbox"
                          checked={isTaken}
                          onChange={e => toggleTaken(m.key, e.target.checked)}
                          className="h-4 w-4 accent-[color:var(--t-600)] cursor-pointer shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={props.onOpenPrescriptions} className={btnS}>
                {tx('All Prescriptions ({n})', { n: activePrescriptions.length })}
              </button>
              <button type="button" onClick={props.onFindPharmacy} className={`${btnS} inline-flex items-center gap-1.5`}>
                <Store className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                <span>{tx('Find Pharmacy')}</span>
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* ZONE 3: HEALTH TELEMETRY, SAFETY & CARE CONTINUITY (5 / 4 / 3) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Blood Pressure & Vitals (5 cols) */}
        <article className={`${card} lg:col-span-5`}>
          <div className={cardHeadBar}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[color:var(--ink)] truncate">{tx('Vitals & BP trend')}</h3>
                {bpMin !== null && bpMax !== null && (
                  <p className="text-2xs font-mono text-slate-500 tabular-nums">
                    {tx('Systolic range: {min}–{max} mmHg', { min: bpMin, max: bpMax })}
                  </p>
                )}
              </div>
            </div>
            <button type="button" onClick={props.onOpenVitals} className={btnS}>{tx('+ Log')}</button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {spark ? (
              <svg
                viewBox="0 0 540 72"
                className="w-full h-[84px] bg-[color:var(--t-50)]/60 border border-slate-200"
                role="img"
                aria-label={tx('Blood pressure trend')}
              >
                <line x1="0" y1="24" x2="540" y2="24" stroke="var(--t-200)" strokeDasharray="3 3" strokeWidth="1" />
                <line x1="0" y1="48" x2="540" y2="48" stroke="var(--t-200)" strokeDasharray="3 3" strokeWidth="1" />
                {sparkArea && <polygon fill="var(--t-100)" fillOpacity="0.55" points={sparkArea} />}
                <polyline fill="none" stroke="var(--t-600)" strokeWidth="2.5" points={spark} />
                {sparkCoords.map((p, idx) => (
                  <circle key={idx} cx={p.x} cy={p.y} r="3" fill="white" stroke="var(--t-700)" strokeWidth="2" />
                ))}
              </svg>
            ) : (
              <div className="bg-slate-50 border border-slate-200 px-3.5 py-3 flex items-center">
                <p className="text-xs text-[color:var(--ink-2)]">
                  {tx('Log at least two blood pressure readings to see a trend.')}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 bg-slate-50/50 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-center">
              {[
                { l: tx('BP'), v: bpText },
                { l: tx('HR (bpm)'), v: summary?.pulse?.value1 != null ? `${summary.pulse.value1}` : '—' },
                { l: tx('Glucose'), v: summary?.glucose?.value1 != null ? `${summary.glucose.value1}` : '—' },
                { l: tx('SpO₂'), v: summary?.spo2?.value1 != null ? `${summary.spo2.value1}%` : '—' },
              ].map(x => (
                <div key={x.l} className="py-2.5 px-2">
                  <div className="text-2xs font-bold uppercase tracking-wider text-slate-500">{x.l}</div>
                  <div className="text-sm font-mono font-bold text-[color:var(--ink)] tabular-nums mt-0.5">{x.v}</div>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* My Care Team (4 cols) */}
        <article className={`${card} lg:col-span-4`}>
          <div className={cardHeadBar}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-[color:var(--ink)] truncate">{tx('My Care Team')}</h3>
            </div>
            <button type="button" onClick={props.onOpenCareTeam} className={btnS}>{tx('View all')}</button>
          </div>

          <div className="p-5 flex-1">
            {careTeam.length === 0 ? (
              <p className="text-xs text-[color:var(--ink-2)] bg-slate-50 border border-slate-200 p-3.5">
                {tx('Your care team appears here after your first paid visit.')}
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {careTeam.slice(0, 3).map(p => (
                  <div
                    key={p.id}
                    className="bg-slate-50/50 hover:bg-[color:var(--t-50)]/60 border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 shrink-0 rounded-full bg-white border border-slate-200 overflow-hidden">
                        <UserAvatar src={p.avatar} role={p.role} alt="" className="h-full w-full rounded-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-[color:var(--ink)] truncate">{p.name}</span>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                        </div>
                        <div className="text-2xs text-slate-600 truncate">
                          {(p as any).specialty || (p as any).specialization || tx('Verified practitioner')}
                        </div>
                      </div>
                    </div>
                    <button type="button" onClick={() => props.onSelectProfessional(p.id)} className={btnS}>{tx('Profile')}</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>

        {/* Allergies & Chronic Conditions Safety Card (3 cols) */}
        <article className={`${card} lg:col-span-3`}>
          <div className={cardHeadBar}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={iconTile}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-[color:var(--ink)] truncate">{tx('Safety Profile')}</h3>
            </div>
            <button type="button" onClick={props.onOpenVitals} className={btnS}>{tx('Edit')}</button>
          </div>

          <div className="p-5 flex-1 flex flex-col gap-3">
            <div className="p-3 rounded-none bg-slate-50/60 border border-slate-200">
              <div className="text-2xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{tx('Allergies')}</div>
              {patientAllergies.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {patientAllergies.map(a => (
                    <span key={a} className="bg-red-50 border border-red-300 text-red-900 text-xs font-bold px-2.5 py-0.5 rounded-full">
                      {a}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[color:var(--ink-2)]">{tx('None recorded')}</span>
              )}
            </div>

            <div className="p-3 rounded-none bg-slate-50/60 border border-slate-200 flex-1">
              <div className="text-2xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">{tx('Conditions')}</div>
              {patientConditions.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {patientConditions.map(c => (
                    <span key={c} className="bg-white border border-slate-200 text-[color:var(--t-800)] text-xs font-bold px-2.5 py-0.5 rounded-full">
                      {c}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[color:var(--ink-2)]">{tx('None recorded')}</span>
              )}
            </div>
          </div>
        </article>
      </section>

      {/* ZONE 4: COMMERCIAL HEALTHCARE PARTNER OFFERS (Non-intrusive, below clinical care) */}
      <SponsoredAdSlot tab="overview" variant="cards" maxCards={2} onNavigateTab={props.onNavigateTab} />
    </div>
  );
}
