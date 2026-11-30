import React from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Pill,
  Radio,
  ShieldCheck,
  Star,
  Stethoscope,
  Video,
  Zap,
} from 'lucide-react';
import { useTr } from '../../locale';
import { DoctorProfile, NurseProfile, Booking } from '../../types';

interface PractitionerOverviewTabProps {
  matchedProfile: DoctorProfile | NurseProfile;
  isDoc?: boolean;
  isVerified: boolean;
  isPending: boolean;
  nextUpcomingBooking?: Booking;
  pendingDispatchesCount: number;
  patientsAttendedCount: number;
  upcomingBookingsCount: number;
  completedDispatchesCount: number;
  avgOverall: string | null;
  onViewBookings: () => void;
  onViewAnalytics?: () => void;
  onViewOnCall?: () => void;
}

const card = 'bg-white border border-slate-200/90 rounded-none shadow-sm flex flex-col justify-between overflow-hidden hover:border-[color:var(--t-300)] transition-colors';
const cardHead = 'flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/85 border-b border-slate-200/80';
const iconTile = 'h-9 w-9 shrink-0 rounded-none bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center';

export default function PractitionerOverviewTab({
  matchedProfile,
  isDoc = true,
  isVerified,
  isPending,
  nextUpcomingBooking,
  pendingDispatchesCount,
  patientsAttendedCount,
  upcomingBookingsCount,
  completedDispatchesCount,
  avgOverall,
  onViewBookings,
  onViewAnalytics,
  onViewOnCall,
}: PractitionerOverviewTabProps) {
  const tx = useTr();

  const totalCompleted = Math.max(patientsAttendedCount, completedDispatchesCount);
  const nextIsVideo = String(nextUpcomingBooking?.mode || '').toLowerCase().includes('video')
    || String(nextUpcomingBooking?.mode || '').toLowerCase().includes('tele');

  return (
    <div className="space-y-5 animate-fade-in font-sans">
      {/* ROW 1: Next Scheduled Consultation (7) + On-Call & Urgent Queue (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {nextUpcomingBooking ? tx('Next Scheduled Consultation') : tx('Today’s Clinical Schedule')}
                </h3>
                <p className="text-xs text-slate-600 truncate">
                  {upcomingBookingsCount === 1
                    ? tx('1 upcoming patient visit on your roster')
                    : tx('{n} upcoming patient visits on your roster', { n: upcomingBookingsCount })}
                </p>
              </div>
            </div>
            <button type="button" onClick={onViewBookings} className="btn btn-sm btn-secondary shrink-0 inline-flex items-center gap-1">
              <span>{tx('Schedule')} ({upcomingBookingsCount})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {nextUpcomingBooking ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900 truncate">{nextUpcomingBooking.patientName}</span>
                      <span className="rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-800)] px-2.5 py-0.5 text-xs font-bold">
                        {tx(String(nextUpcomingBooking.mode || 'Consultation'))}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {nextUpcomingBooking.date} · {nextUpcomingBooking.timeSlot}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onViewBookings}
                    className="btn btn-sm btn-primary shrink-0 inline-flex items-center gap-1.5"
                  >
                    {nextIsVideo ? <Video className="h-3.5 w-3.5" aria-hidden="true" /> : <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{nextIsVideo ? tx('Open Video Consult') : tx('Open Visit Details')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 border border-[color:var(--t-200)] bg-[color:var(--t-50)]/50 divide-y sm:divide-y-0 sm:divide-x divide-[color:var(--t-200)] text-xs">
                  <div className="px-3.5 py-2.5">
                    <span className="text-2xs font-bold uppercase tracking-wider text-[color:var(--t-700)] block">{tx('Date')}</span>
                    <span className="font-bold text-slate-900 tabular-nums mt-0.5 block">{nextUpcomingBooking.date}</span>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <span className="text-2xs font-bold uppercase tracking-wider text-[color:var(--t-700)] block">{tx('Time Slot')}</span>
                    <span className="font-bold text-slate-900 tabular-nums mt-0.5 block">{nextUpcomingBooking.timeSlot}</span>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <span className="text-2xs font-bold uppercase tracking-wider text-[color:var(--t-700)] block">{tx('Status')}</span>
                    <span className="font-bold text-emerald-700 mt-0.5 block">{tx(nextUpcomingBooking.status)}</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-6 px-4 bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-800">{tx('No upcoming patient consultations')}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{tx('Go online on On-Call Dispatch or review past appointments.')}</p>
                </div>
                <button type="button" onClick={onViewOnCall || onViewBookings} className="btn btn-sm btn-primary">
                  {tx('Open On-Call Dispatch')}
                </button>
              </div>
            )}
          </div>
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Radio className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{tx('On-Call & Clinical Queue')}</h3>
                <p className="text-xs text-slate-600 truncate">{tx('Live urgent dispatches & completed encounters')}</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold border shrink-0 ${
                pendingDispatchesCount > 0
                  ? 'bg-red-50 text-red-900 border-red-300'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {pendingDispatchesCount > 0 ? tx('{n} Pending', { n: pendingDispatchesCount }) : tx('Queue Clear')}
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                  {tx('Pending Dispatches')}
                </span>
                <p className={`text-xl font-bold tabular-nums mt-1 ${pendingDispatchesCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
                  {pendingDispatchesCount}
                </p>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  {tx('Completed Visits')}
                </span>
                <p className="text-xl font-bold tabular-nums text-slate-900 mt-1">{totalCompleted}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onViewOnCall || onViewBookings}
                className="btn btn-sm btn-primary flex-1 inline-flex items-center justify-center gap-1.5"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tx('On-Call Dispatch')}</span>
              </button>
              <button
                type="button"
                onClick={onViewAnalytics || onViewBookings}
                className="btn btn-sm btn-secondary flex-1"
              >
                {tx('Analytics')}
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* ROW 2: Clinical Operations Shortcuts (7) + Standing & Accreditation Summary (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Zap className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h4 className="text-base font-bold text-slate-900 truncate">
                  {isDoc ? tx('Doctor Clinical Operations Shortcuts') : tx('Nursing Operations & Care Shortcuts')}
                </h4>
                <p className="text-xs text-slate-600 truncate">{tx('Quick access to prescribing, patient records, and urgent dispatch')}</p>
              </div>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={onViewBookings}
              className="p-3.5 bg-white hover:bg-[color:var(--t-50)] border border-slate-200 hover:border-[color:var(--t-300)] text-slate-900 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 rounded-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="h-8 w-8 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center shrink-0">
                  <Pill className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </div>
              <div>
                <span className="font-bold text-sm block">
                  {isDoc ? tx('Issue E-Prescription') : tx('Nursing Care Log')}
                </span>
                <span className="text-xs text-slate-600 leading-snug mt-0.5 block">
                  {isDoc
                    ? tx('Draft & sign digital scripts for active consultations.')
                    : tx('Log wound care, vitals telemetry & visit notes.')}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onViewBookings}
              className="p-3.5 bg-white hover:bg-[color:var(--t-50)] border border-slate-200 hover:border-[color:var(--t-300)] text-slate-900 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 rounded-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="h-8 w-8 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </div>
              <div>
                <span className="font-bold text-sm block">
                  {isDoc ? tx('Patient Records') : tx('Vitals & History')}
                </span>
                <span className="text-xs text-slate-600 leading-snug mt-0.5 block">
                  {isDoc
                    ? tx('Review verified lab reports, imaging & allergies.')
                    : tx('Check baseline BP, glucose & recovery trends.')}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onViewOnCall || onViewBookings}
              className="p-3.5 bg-white hover:bg-[color:var(--t-50)] border border-slate-200 hover:border-[color:var(--t-300)] text-slate-900 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2.5 rounded-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="h-8 w-8 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center shrink-0">
                  <Radio className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </div>
              <div>
                <span className="font-bold text-sm block">
                  {isDoc ? tx('Emergency Dispatch') : tx('Home Transit Radar')}
                </span>
                <span className="text-xs text-slate-600 leading-snug mt-0.5 block">
                  {pendingDispatchesCount > 0
                    ? tx('{n} active dispatches awaiting response.', { n: pendingDispatchesCount })
                    : tx('All emergency dispatches up-to-date.')}
                </span>
              </div>
            </button>
          </div>
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h4 className="text-base font-bold text-slate-900 truncate">{tx('Board Standing & Rating')}</h4>
                <p className="text-xs text-slate-600 truncate">{tx('Statutory council verification & patient feedback')}</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold border shrink-0 ${
                isVerified
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : isPending
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-red-50 text-red-900 border-red-300'
              }`}
            >
              {isVerified ? tx('Verified Active') : isPending ? tx('Pending Review') : tx('Action Required')}
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">{tx('Council Licence')}</span>
              <span className="font-mono font-bold text-slate-900">{matchedProfile.licenseNumber}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">{tx('Practice Location')}</span>
              <span className="font-bold text-slate-900">{tx(matchedProfile.city)}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Star className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                {tx('Patient Rating')}
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {avgOverall ? `${avgOverall} / 5.0` : tx('No ratings yet')}
              </span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
