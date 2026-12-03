import React, { useEffect, useMemo, useState } from 'react';
import { UserCheck, Search, Download, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTr } from '../../locale';
import WorkspaceHeader from '../../shared/ui/WorkspaceHeader';
import { BannerBadge } from '../../shared/ui/DashboardHeader';
import { UserAvatar } from '../../avatars';
import { Professional, VerificationStatus } from '../../types';

export type RegistryRoleFilter = 'all' | 'doctor' | 'nurse' | 'caregiver';
type StatusFilter = 'all' | 'verified' | 'pending' | 'suspended' | 'expired' | 'rejected';

export interface AdminRegistryTabProps {
  professionals: Professional[];
  registryRoleFilter: RegistryRoleFilter;
  setRegistryRoleFilter: React.Dispatch<React.SetStateAction<RegistryRoleFilter>>;
  registrySearch: string;
  setRegistrySearch: React.Dispatch<React.SetStateAction<string>>;
  exportRegistryCsv: () => void;
}

const PAGE_SIZE = 20;

/** Doctor, nurse or caregiver, from the stored role. */
const roleOf = (p: Professional): Exclude<RegistryRoleFilter, 'all'> => {
  const r = String(p.role || '').toLowerCase();
  return r === 'caregiver' ? 'caregiver' : r === 'nurse' ? 'nurse' : 'doctor';
};

/** The stored status value carries an emoji ("Verified ✅"); the page shows a plain word. */
export const statusOf = (p: Professional): Exclude<StatusFilter, 'all'> => {
  switch (p.verificationStatus) {
    case VerificationStatus.VERIFIED: return 'verified';
    case VerificationStatus.SUSPENDED: return 'suspended';
    case VerificationStatus.EXPIRED: return 'expired';
    case VerificationStatus.REJECTED: return 'rejected';
    default: return 'pending';
  }
};

const ROLE_LABEL = { doctor: 'Doctor', nurse: 'Nurse', caregiver: 'Caregiver' } as const;
const STATUS_LABEL = { verified: 'Verified', pending: 'Pending', suspended: 'Suspended', expired: 'Expired', rejected: 'Rejected' } as const;
const STATUS_TONE: Record<Exclude<StatusFilter, 'all'>, string> = {
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-sky-50 text-sky-800 border-sky-200',
  suspended: 'bg-red-50 text-red-800 border-red-200',
  expired: 'bg-amber-50 text-amber-900 border-amber-200',
  rejected: 'bg-slate-100 text-slate-700 border-slate-300',
};

export const AdminRegistryTab: React.FC<AdminRegistryTabProps> = ({
  professionals,
  registryRoleFilter,
  setRegistryRoleFilter,
  registrySearch,
  setRegistrySearch,
  exportRegistryCsv,
}) => {
  const tx = useTr();
  // The page is called Verified Clinicians, so it opens on the verified list; the other states are one click away.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('verified');
  const [page, setPage] = useState(0);

  const q = registrySearch.trim().toLowerCase();
  const matchesSearch = (p: Professional) =>
    !q ||
    [p.name, p.licenseNumber, p.specialization, (p as any).medicalCouncil, (p as any).nursingCouncil]
      .some((v) => typeof v === 'string' && v.toLowerCase().includes(q));

  // Each chip row counts within the other row's choice, so the numbers always add up to what is listed.
  const searched = useMemo(() => professionals.filter(matchesSearch), [professionals, q]);
  const roleCount = (r: RegistryRoleFilter) =>
    searched.filter((p) => (statusFilter === 'all' || statusOf(p) === statusFilter) && (r === 'all' || roleOf(p) === r)).length;
  const statusCount = (s: StatusFilter) =>
    searched.filter((p) => (registryRoleFilter === 'all' || roleOf(p) === registryRoleFilter) && (s === 'all' || statusOf(p) === s)).length;

  const shown = searched
    .filter((p) => (registryRoleFilter === 'all' || roleOf(p) === registryRoleFilter) && (statusFilter === 'all' || statusOf(p) === statusFilter))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  useEffect(() => setPage(0), [registryRoleFilter, statusFilter, q]);
  const pageRows = shown.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const today = new Date().toISOString().slice(0, 10);
  const expiryCell = (p: Professional) => {
    const d = p.licenseExpiry;
    if (!d) return <span className="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold bg-amber-50 text-amber-900 border-amber-200">{tx('Not on file')}</span>;
    const days = Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000);
    if (Number.isFinite(days) && days < 0) return <span className="text-xs font-semibold text-red-800">{tx('Ended {date}', { date: d })}</span>;
    if (Number.isFinite(days) && days <= 30) return <span className="text-xs font-semibold text-amber-900">{tx('{date} · in {n} days', { date: d, n: days })}</span>;
    return <span className="text-xs text-slate-700 tabular-nums">{d}</span>;
  };

  const chip = (on: boolean) =>
    `min-h-[36px] px-3 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
      on
        ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold'
        : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
    }`;

  const roleChips: { id: RegistryRoleFilter; label: string }[] = [
    { id: 'all', label: tx('Everyone') },
    { id: 'doctor', label: tx('Doctors') },
    { id: 'nurse', label: tx('Nurses') },
    { id: 'caregiver', label: tx('Caregivers') },
  ];
  const statusChips: { id: StatusFilter; label: string }[] = [
    { id: 'verified', label: tx('Verified') },
    { id: 'pending', label: tx('Pending') },
    { id: 'suspended', label: tx('Suspended') },
    { id: 'expired', label: tx('Expired') },
    { id: 'rejected', label: tx('Rejected') },
    { id: 'all', label: tx('Any status') },
  ];
  const missingExpiry = shown.filter((p) => !p.licenseExpiry).length;

  return (
    <div id="panel-registry" role="tabpanel" tabIndex={0} className="space-y-5">
      <WorkspaceHeader
        icon={UserCheck}
        eyebrow={tx('Medical Council of Malaysia · Official Registry')}
        title={tx('MMC, LJM & MDC Registered Practitioner Directory')}
        description={tx('Official registry of doctors, registered nurses, and clinical specialists credentialed under statutory healthcare councils.')}
        badges={<BannerBadge tone="success">{tx('Active Council Register')}</BannerBadge>}
      />

      <section aria-label={tx('Clinicians')} className="bg-white border border-[color:var(--t-200)] shadow-xs">
        <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <label htmlFor="registry-search" className="sr-only">{tx('Search clinicians')}</label>
              <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="registry-search"
                type="search"
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder={tx('Search by name, licence number, council or specialty')}
                className="w-full pl-10 pr-9 h-11 bg-white border border-[color:var(--t-200)] text-sm text-[color:var(--ink)] placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)] transition-colors"
              />
              {registrySearch && (
                <button
                  type="button"
                  onClick={() => setRegistrySearch('')}
                  aria-label={tx('Clear search')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={exportRegistryCsv}
              className="h-11 inline-flex items-center justify-center gap-2 px-4 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-slate-800 font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
              title={tx('Download the whole register as a CSV file')}
            >
              <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {tx('Export CSV')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Filter by role')}>
            <span className="text-xs font-semibold text-slate-600 w-14">{tx('Role')}</span>
            {roleChips.map((c) => (
              <button key={c.id} type="button" aria-pressed={registryRoleFilter === c.id} onClick={() => setRegistryRoleFilter(c.id)} className={chip(registryRoleFilter === c.id)}>
                {c.label}
                <span className="tabular-nums opacity-80">{roleCount(c.id)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Filter by status')}>
            <span className="text-xs font-semibold text-slate-600 w-14">{tx('Status')}</span>
            {statusChips.map((c) => (
              <button key={c.id} type="button" aria-pressed={statusFilter === c.id} onClick={() => setStatusFilter(c.id)} className={chip(statusFilter === c.id)}>
                {c.label}
                <span className="tabular-nums opacity-80">{statusCount(c.id)}</span>
              </button>
            ))}
          </div>
        </div>

        {missingExpiry > 0 && (
          <p role="note" className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-950">
            {tx('{n} of the {m} listed have no licence expiry date on file. Add one from their profile so renewals can be tracked.', { n: missingExpiry, m: shown.length })}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-[color:var(--t-200)] text-slate-600 font-semibold [&>th]:normal-case [&>th]:tracking-normal">
                <th scope="col" className="px-4 py-2.5">{tx('Clinician')}</th>
                <th scope="col" className="px-4 py-2.5">{tx('Council and licence')}</th>
                <th scope="col" className="px-4 py-2.5">{tx('Status')}</th>
                <th scope="col" className="px-4 py-2.5">{tx('Licence expiry')}</th>
                <th scope="col" className="px-4 py-2.5"><span className="sr-only">{tx('Actions')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--t-100)]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center">
                    <p className="text-sm font-bold text-slate-800">{tx('Nobody matches these filters.')}</p>
                    <button
                      type="button"
                      onClick={() => { setRegistrySearch(''); setRegistryRoleFilter('all'); setStatusFilter('all'); }}
                      className="mt-2 text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer"
                    >
                      {tx('Show everyone')}
                    </button>
                  </td>
                </tr>
              ) : (
                pageRows.map((prof) => {
                  const role = roleOf(prof);
                  const status = statusOf(prof);
                  // "Malaysian Medical Council (MMC)" reads as MMC; the full name stays in the tooltip.
                  const councilFull: string = role === 'caregiver' ? tx('Caregiver tier') : (prof as any).medicalCouncil || (prof as any).nursingCouncil || '';
                  const council = councilFull.match(/\(([^)]+)\)\s*$/)?.[1] || councilFull;
                  return (
                    <tr key={prof.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <UserAvatar src={prof.avatar} role={role === 'doctor' ? 'doctor' : 'nurse'} alt="" className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{prof.name}</p>
                            <p className="text-xs text-slate-600">{[tx(ROLE_LABEL[role]), prof.specialization].filter(Boolean).join(' · ')}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-800" title={councilFull || undefined}>{council || tx('No council on file')}</p>
                        <p className="text-xs font-mono text-slate-600 whitespace-nowrap">{prof.licenseNumber || tx('No licence number')}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold ${STATUS_TONE[status]}`}>
                          {tx(STATUS_LABEL[status])}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{expiryCell(prof)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => window.dispatchEvent(new CustomEvent('medcred-view-profile', { detail: prof.id }))}
                          className="h-9 px-3 text-xs font-semibold bg-white hover:bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-slate-800 transition-colors cursor-pointer"
                          aria-label={tx('Open the profile of {name}', { name: prof.name })}
                        >
                          {tx('Profile')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            {shown.length === 0
              ? tx('Nobody listed')
              : tx('Showing {a}–{b} of {n}', { a: page * PAGE_SIZE + 1, b: page * PAGE_SIZE + pageRows.length, n: shown.length })}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
                aria-label={tx('Previous page')}
                className="h-9 w-9 inline-flex items-center justify-center border border-[color:var(--t-200)] bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 tabular-nums">{tx('Page {p} of {n}', { p: page + 1, n: pages })}</span>
              <button
                type="button"
                disabled={page >= pages - 1}
                onClick={() => setPage(page + 1)}
                aria-label={tx('Next page')}
                className="h-9 w-9 inline-flex items-center justify-center border border-[color:var(--t-200)] bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AdminRegistryTab;
