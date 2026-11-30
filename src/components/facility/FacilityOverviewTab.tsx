import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Calendar,
  CreditCard,
  ExternalLink,
  FileText,
  HeartPulse,
  PackagePlus,
  Plus,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import { useTr } from '../../locale';
import type {
  FacilityJob,
  FacilityProfile,
  FacilityStats,
  MedicalPackage,
  PackageOrder,
  PatientCase,
} from './types';

interface FacilityOverviewTabProps {
  facility: FacilityProfile | null;
  stats: FacilityStats;
  jobs: FacilityJob[];
  cases: PatientCase[];
  packages: MedicalPackage[];
  packageOrders: PackageOrder[];
  onPostJob: () => void;
  onOpenShifts: () => void;
  onOpenLocums: () => void;
  onOpenCases: () => void;
  onOpenPackages: () => void;
  onOpenProfile: () => void;
  onPreviewPublic: () => void;
}

const card = 'bg-white border border-slate-200/90 rounded-none shadow-sm flex flex-col justify-between overflow-hidden hover:border-[color:var(--t-300)] transition-colors';
const cardHead = 'flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-50/85 border-b border-slate-200/80';
const iconTile = 'h-9 w-9 shrink-0 rounded-none bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center';

export default function FacilityOverviewTab({
  facility,
  stats,
  jobs,
  cases,
  packages,
  packageOrders,
  onPostJob,
  onOpenShifts,
  onOpenLocums,
  onOpenCases,
  onOpenPackages,
  onOpenProfile,
  onPreviewPublic,
}: FacilityOverviewTabProps) {
  const tx = useTr();
  const dateText = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const activeJobs = jobs.filter(j => j.status === 'Active').slice(0, 4);
  const recentCases = cases.slice(0, 4);
  const publishedPackages = packages.filter(p => p.status === 'published');
  const recentOrders = packageOrders.slice(0, 4);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Compact Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-slate-600">{dateText}</span>
          {facility && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                facility.isLicenceValid
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-900 border-red-300'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {facility.isLicenceValid ? tx('Act 586 Licence Valid') : tx('Licence Attention Required')}
            </span>
          )}
          {facility?.mhtcMember && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-800)] px-2.5 py-0.5 text-xs font-bold">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {tx('MHTC Member')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onPreviewPublic} className="btn btn-sm btn-secondary inline-flex items-center gap-1.5">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tx('Public Profile')}</span>
          </button>
          <button type="button" onClick={onPostJob} className="btn btn-sm btn-primary inline-flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tx('Post Shift Vacancy')}</span>
          </button>
        </div>
      </div>

      {/* Licence Alert Banner if invalid */}
      {facility && !facility.isLicenceValid && (
        <section
          role="alert"
          className="bg-red-50 border border-red-300 rounded-none px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 shrink-0 bg-white border border-red-200 text-red-700 flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-red-900">{tx('Act 586 facility licence requires renewal')}</p>
              <p className="text-xs text-red-800 mt-0.5">
                {tx('Update your Private Healthcare Facilities and Services Act licence details to keep public listings active.')}
              </p>
            </div>
          </div>
          <button type="button" onClick={onOpenProfile} className="btn btn-sm bg-red-700 hover:bg-red-800 text-white border-red-800 shrink-0">
            {tx('Update Licence')}
          </button>
        </section>
      )}

      {/* ROW 1: Active Shift Vacancies (7) + Incoming Patient Referrals (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{tx('Active Shift Vacancies & Applicants')}</h2>
                <p className="text-xs text-slate-600 truncate">
                  {tx('{v} open postings · {p} applicants pending review', { v: stats.activeVacancies, p: stats.pendingApplicants })}
                </p>
              </div>
            </div>
            <button type="button" onClick={onOpenShifts} className="btn btn-sm btn-secondary shrink-0 inline-flex items-center gap-1">
              <span>{tx('Manage Shifts')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            {activeJobs.length === 0 ? (
              <div className="py-8 text-center space-y-2 border border-slate-200 bg-slate-50/60">
                <p className="text-sm font-bold text-slate-800">{tx('No active shift postings')}</p>
                <p className="text-xs text-slate-500">{tx('Post a locum doctor or nurse shift to receive verified MMC/LJM bids.')}</p>
                <button type="button" onClick={onPostJob} className="btn btn-sm btn-primary mt-2">
                  {tx('Post First Shift')}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200">
                {activeJobs.map(job => (
                  <div key={job.id} className="px-4 py-3 bg-white hover:bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">{job.title}</span>
                        {job.pendingCount > 0 && (
                          <span className="rounded-full bg-amber-50 border border-amber-300 text-amber-900 px-2 py-0.5 text-xs font-bold">
                            {job.pendingCount} {tx('pending')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {job.specialtyRequired} · {job.salaryRange} · {job.city}
                      </p>
                    </div>
                    <button type="button" onClick={onOpenShifts} className="btn btn-sm btn-secondary shrink-0">
                      {tx('Review')} ({job.applicantsCount})
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>{tx('{n} verified locums currently accepted', { n: stats.acceptedLocums })}</span>
              <button type="button" onClick={onOpenLocums} className="text-[color:var(--t-700)] font-bold hover:underline cursor-pointer bg-transparent border-0 p-0 inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {tx('Browse Locum Directory')}
              </button>
            </div>
          </div>
        </article>

        <article className={`${card} lg:col-span-5`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{tx('Incoming Patient Referrals')}</h2>
                <p className="text-xs text-slate-600 truncate">{tx('Specialist triage & treatment quotations')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenCases} className="btn btn-sm btn-secondary shrink-0">
              {tx('All Cases')}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3">
            {recentCases.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 border border-slate-200 bg-slate-50/60">
                <FileText className="h-5 w-5 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-slate-800">{tx('No active referrals')}</p>
                <p className="text-xs text-slate-500">{tx('Local and international patient care requests appear here.')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200">
                {recentCases.map(c => (
                  <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">{c.patient}</span>
                        {c.urgency === 'urgent' && (
                          <span className="rounded-full bg-red-50 border border-red-300 text-red-900 px-2 py-0.5 text-xs font-bold">
                            {tx('Urgent')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {c.specialty || tx('General')} · {c.country}
                        {c.latestQuote ? ` · RM ${c.latestQuote.total.toLocaleString()}` : ''}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 capitalize shrink-0">
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <button type="button" onClick={onOpenCases} className="btn btn-sm btn-primary w-full inline-flex items-center justify-center gap-1.5">
              <span>{tx('Open Referrals & Quotes ({n})', { n: cases.length })}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* ROW 2: Health Packages & Orders (7) + Accreditation & Billing Readiness (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className={`${card} lg:col-span-7`}>
          <div className={cardHead}>
            <div className="flex items-center gap-3 min-w-0">
              <span className={iconTile}>
                <PackagePlus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{tx('Health Packages & Recent Bookings')}</h3>
                <p className="text-xs text-slate-600 truncate">
                  {tx('{pub} published packages · {ord} total orders', { pub: publishedPackages.length, ord: packageOrders.length })}
                </p>
              </div>
            </div>
            <button type="button" onClick={onOpenPackages} className="btn btn-sm btn-secondary shrink-0">
              {tx('Manage Packages')}
            </button>
          </div>

          <div className="p-5 flex-1">
            {recentOrders.length === 0 ? (
              <div className="py-5 px-4 bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-800">{tx('Promote screening & specialist packages')}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {tx('Published packages appear across the MediCred Patient Workspace and Medical Tourism directory.')}
                  </p>
                </div>
                <button type="button" onClick={onOpenPackages} className="btn btn-sm btn-primary inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tx('Open Packages')}</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200">
                {recentOrders.map(ord => (
                  <div key={ord.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900">{ord.patient_name}</span>
                      <span className="text-slate-600 ml-2 truncate">· {ord.package_title}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-[color:var(--t-800)] tabular-nums">RM {ord.package_price_myr.toLocaleString()}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-bold text-slate-700 capitalize">
                        {ord.status}
                      </span>
                    </div>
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
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">{tx('Facility Compliance & Billing')}</h3>
                <p className="text-xs text-slate-600 truncate">{tx('Act 586 licence, accreditations & settlement')}</p>
              </div>
            </div>
            <button type="button" onClick={onOpenProfile} className="btn btn-sm btn-secondary shrink-0">
              {tx('Edit Profile')}
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">{tx('Act 586 Licence')}</span>
              <span className="font-mono font-bold text-slate-900">{facility?.licenceNo || '—'}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">{tx('Accreditations')}</span>
              <span className="font-bold text-slate-900">{facility?.accreditations?.length ?? 0} {tx('verified')}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <CreditCard className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                {tx('Billing Mode')}
              </span>
              <span className="font-bold text-slate-900 capitalize">
                {facility?.billingPreference === 'invoice' ? tx('Corporate Invoice') : tx('Escrow Protected')}
              </span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
