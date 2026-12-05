import React, { useState } from 'react';
import { useTr } from '../locale';
import {
  CheckCircle2, ChevronDown, ChevronUp, LifeBuoy, Video, Stethoscope, FolderHeart,
  Heart, Calendar, MessageSquare, Pill, FlaskConical, FileText,
  Search, UserCheck, Store, BookOpen, PackagePlus, HeartHandshake, Plane, LayoutDashboard,
  HeartPulse, ShieldCheck, ArrowRight,
} from 'lucide-react';
import type { DashboardTab } from '../shared/ui/DashboardHeader';
import WorkspaceNavDock from '../shared/ui/WorkspaceNavDock';
import { UserAvatar } from '../avatars';

export interface PatientHeroBannerProps<T extends string = string> {
  userName?: string;
  userAvatar?: string;
  greeting?: string;
  groupName?: string;
  upcomingCount?: number;
  nextVisitText?: string;
  activeRxCount?: number | string;
  careTeamCount?: number;
  bpSummary?: { value1?: number | string; value2?: number | string; flag?: { level?: string } } | null;
  tabs?: DashboardTab<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  tabsLabel?: string;
  onOpenHelp?: () => void;
  isHelpActive?: boolean;
  openTicketsCount?: number;
  onConsultNow?: () => void;
  onOpenTriage?: () => void;
  onOpenRecords?: () => void;
  /** Show the 4-cell Clinical Telemetry Ribbon (default true; pass false on inner sub-pages). */
  showTelemetry?: boolean;
  /** Retained for backward-compatibility; banner renders the compact overview sample layout across all patient pages. */
  compact?: boolean;
}

/**
 * Unified Compact Photographic Hero + Floating Quick-Explore Pill Bar + 4-Cell Clinical Telemetry Band
 * Matches the approved Patient Overview Sample Page across every Patient Workspace page.
 */
export default function PatientHeroBanner<T extends string = string>({
  userName = 'Verified Patient',
  userAvatar,
  greeting = 'Welcome back',
  groupName = 'Patient Workspace',
  upcomingCount = 0,
  nextVisitText = 'No upcoming consultations',
  activeRxCount = '–',
  careTeamCount = 0,
  bpSummary,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel,
  onOpenHelp,
  isHelpActive,
  openTicketsCount = 0,
  onConsultNow,
  onOpenTriage,
  onOpenRecords,
  showTelemetry = true,
}: PatientHeroBannerProps<T>) {
  const tx = useTr();
  const [heroCollapsed, setHeroCollapsed] = useState(() => {
    try {
      return localStorage.getItem('medicred_hero_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleHeroCollapsed = () => {
    setHeroCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('medicred_hero_collapsed_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const helpActive = isHelpActive ?? (groupName === 'Help & Support');

  const handleHelpClick = () => {
    if (helpActive) return;
    if (onOpenHelp) {
      onOpenHelp();
    }
    window.dispatchEvent(new CustomEvent('medcred-navigate', { detail: 'help' }));
  };

  const navigatePatientGroup = (groupKey: string, subId?: string) => {
    const viewMap: Record<string, string> = {
      care: 'patient_care',
      records: 'patient_records',
      discovery: 'patient_discovery',
      services: 'patient_services',
    };
    try {
      if (subId) sessionStorage.setItem('medcred_patient_subtab', subId);
    } catch { /* ignore */ }
    if (onTabChange && !subId) {
      onTabChange(groupKey as T);
      return;
    }
    const targetView = viewMap[groupKey] || 'patient_care';
    window.dispatchEvent(new CustomEvent('medcred-navigate', { detail: targetView }));
  };

  const defaultPatientTabs: DashboardTab<any>[] = [
    {
      id: 'care',
      label: tx('My Care'),
      icon: Heart,
      count: upcomingCount || undefined,
      summary: tx('Upcoming visits, live consults, and your saved clinicians.'),
      cta: { label: tx('Start Instant Consult'), onClick: () => navigatePatientGroup('care', 'consult') },
      onSubTabChange: (subId) => navigatePatientGroup('care', subId),
      subItems: [
        { id: 'overview', label: tx('Overview'), description: tx('Today at a glance: visits, medicines, vitals & care team'), icon: LayoutDashboard },
        { id: 'appointments', label: tx('Appointments'), description: tx('Manage upcoming visits, reschedules & history'), icon: Calendar, count: upcomingCount || undefined },
        { id: 'consult', label: tx('Instant Consult'), description: tx('24/7 video consults & symptom triage'), icon: Video },
        { id: 'messages', label: tx('Messages'), description: tx('Encrypted chat with your doctors & clinics'), icon: MessageSquare },
        { id: 'saved', label: tx('My Care Team'), description: tx('Bookmarked specialists, nurses & clinics'), icon: Heart, count: careTeamCount || undefined },
      ],
    },
    {
      id: 'records',
      label: tx('Health Records'),
      icon: FolderHeart,
      summary: tx('Verified EHR vitals, prescriptions, labs, and digital MCs.'),
      cta: { label: tx('View Prescriptions'), onClick: () => navigatePatientGroup('records', 'prescriptions') },
      onSubTabChange: (subId) => navigatePatientGroup('records', subId),
      subItems: [
        { id: 'records', label: tx('Vitals & Profile'), description: tx('Blood pressure, allergies, chronic conditions & EHR'), icon: FolderHeart },
        { id: 'prescriptions', label: tx('Prescriptions'), description: tx('Active e-prescriptions, refills & pharmacy pickup'), icon: Pill },
        { id: 'labs', label: tx('Lab Results'), description: tx('Diagnostic panels, imaging & pathology reports'), icon: FlaskConical },
        { id: 'certs', label: tx('MC & Referrals'), description: tx('Digital medical certificates & specialist letters'), icon: FileText },
      ],
    },
    {
      id: 'discovery',
      label: tx('Find Care'),
      icon: Search,
      summary: tx('Search MMC doctors, LJM nurses, and verified pharmacies.'),
      cta: { label: tx('Find a Doctor'), onClick: () => navigatePatientGroup('discovery', 'registry') },
      onSubTabChange: (subId) => navigatePatientGroup('discovery', subId),
      subItems: [
        { id: 'registry', label: tx('Doctors & Specialists'), description: tx('Search MMC-verified physicians by specialty'), icon: Search },
        { id: 'nurses', label: tx('Nurses & Home Care'), description: tx('LJM-verified nurses for home recovery & care'), icon: UserCheck },
        { id: 'pharmacies', label: tx('Pharmacies'), description: tx('Nearby verified dispensaries & cold-chain delivery'), icon: Store },
        { id: 'articles', label: tx('Health Library'), description: tx('Clinician-reviewed guides & medication advice'), icon: BookOpen },
      ],
    },
    {
      id: 'services',
      label: tx('Packages & Quotes'),
      icon: PackagePlus,
      summary: tx('Bundled screening plans, cost estimates, and medical travel.'),
      cta: { label: tx('Browse Health Packages'), onClick: () => navigatePatientGroup('services', 'packages') },
      onSubTabChange: (subId) => navigatePatientGroup('services', subId),
      subItems: [
        { id: 'packages', label: tx('Health Packages'), description: tx('Bundled screening, maternity & checkup plans'), icon: PackagePlus },
        { id: 'assistance', label: tx('Cost Quotes & Aid'), description: tx('Treatment estimates & financial assistance requests'), icon: HeartHandshake },
        { id: 'tourism', label: tx('Medical Travel'), description: tx('Cross-border hospital coordination & concierge'), icon: Plane },
      ],
    },
  ];

  const resolvedTabs = tabs ?? (defaultPatientTabs as DashboardTab<T>[]);
  const activeGroupTab = resolvedTabs.find((t) => t.id === activeTab) ?? resolvedTabs[0];

  const handleGroupClick = (grp: T) => {
    if (onTabChange) {
      onTabChange(grp);
      return;
    }
    navigatePatientGroup(String(grp));
  };

  const bpDisplay =
    bpSummary?.value1 != null && bpSummary?.value2 != null
      ? `BP ${bpSummary.value1}/${bpSummary.value2} mmHg`
      : tx('Log Vitals & Readings');

  return (
    <div className="w-full">
      {/* 1. SMOOTH COLLAPSIBLE COMPACT PHOTOGRAPHIC HERO BANNER */}
      <div
        aria-hidden={heroCollapsed}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          heroCollapsed
            ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
            : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
      <section className="relative overflow-hidden bg-white border-b border-[color:var(--t-200)] min-h-[164px] flex items-center">
        <img
          src="/assets/hero_patient_bg.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
        />

        <div className="relative z-10 page-w mx-auto px-4 sm:px-6 lg:px-8 w-full pt-4 pb-10 flex flex-wrap items-center justify-between gap-4">
          {/* Left Identity */}
          <div className="max-w-2xl flex flex-col gap-1.5 min-w-0">
            <span className="self-start inline-flex items-center gap-1.5 text-2xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 bg-white text-[color:var(--t-700)] border border-[color:var(--t-200)] shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>{tx('Verified health record')}</span>
            </span>

            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                src={userAvatar}
                role="patient"
                alt={userName}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[color:var(--t-600)] ring-1 ring-white/90 shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <h1 className="font-display font-black text-xl sm:text-2xl tracking-tight leading-tight text-slate-900 truncate">
                  <span>{greeting}, </span>
                  <span className="text-[color:var(--t-600)]">{userName}</span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-700 font-medium truncate mt-0.5">
                  {nextVisitText}
                </p>
              </div>
            </div>
          </div>

          {/* Right Compact Actions */}
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full [&>button]:shadow-sm">
            {onConsultNow && (
              <button
                type="button"
                onClick={onConsultNow}
                className="btn btn-sm btn-primary whitespace-nowrap"
              >
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tx('On-Call Doctor')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {onOpenTriage && (
              <button
                type="button"
                onClick={onOpenTriage}
                className="btn btn-sm btn-secondary whitespace-nowrap"
              >
                <Stethoscope className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                <span>{tx('Symptom Triage')}</span>
              </button>
            )}
            {onOpenRecords && (
              <button
                type="button"
                onClick={onOpenRecords}
                className="btn btn-sm btn-secondary whitespace-nowrap"
              >
                <FolderHeart className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                <span>{tx('Health Records')}</span>
              </button>
            )}
          </div>
        </div>
      </section>
        </div>
      </div>

      {/* 2. DOCKED FULL-WIDTH STICKY NAV BAR (when Hero Banner is collapsed) */}
      {heroCollapsed && (
        <WorkspaceNavDock<T>
          tabs={resolvedTabs}
          activeTab={activeTab}
          onTabChange={handleGroupClick}
          tabsLabel={tabsLabel || tx('{name} sections', { name: tx(groupName) })}
          onOpenHelp={handleHelpClick}
          helpActive={helpActive}
          helpTitle={tx('Patient Care Concierge & Support Desk')}
          helpCount={openTicketsCount}
          helpButtonId="tab-patient-help"
          heroCollapsed={heroCollapsed}
          onToggleHeroCollapsed={toggleHeroCollapsed}
          searchPlaceholder={tx('Jump to visits, doctors, Rx…')}
          dockedBar={true}
        />
      )}

      {/* 3. FLOATING NAV CARD (when Hero Banner is expanded) + TELEMETRY BAND (Overview only when showTelemetry=true) */}
      {(!heroCollapsed || showTelemetry) && (
      <div
        className={`page-w mx-auto px-4 sm:px-6 lg:px-8 relative z-20 space-y-3 transition-[margin,padding] duration-300 ease-in-out ${
          heroCollapsed ? 'mt-0 pt-4' : '-mt-7 pt-0'
        }`}
      >
        {!heroCollapsed && (
          <WorkspaceNavDock<T>
            tabs={resolvedTabs}
            activeTab={activeTab}
            onTabChange={handleGroupClick}
            tabsLabel={tabsLabel || tx('{name} sections', { name: tx(groupName) })}
            onOpenHelp={handleHelpClick}
            helpActive={helpActive}
            helpTitle={tx('Patient Care Concierge & Support Desk')}
            helpCount={openTicketsCount}
            helpButtonId="tab-patient-help"
            heroCollapsed={heroCollapsed}
            onToggleHeroCollapsed={toggleHeroCollapsed}
            searchPlaceholder={tx('Jump to visits, doctors, Rx…')}
          />
        )}

        {/* 4. 4-CELL CLINICAL TELEMETRY RIBBON */}
        {showTelemetry && (
        <ul
          aria-label={tx('Clinical overview summary')}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[color:var(--t-200)] divide-y sm:divide-y-0 lg:divide-x divide-[color:var(--t-100)] shadow-xs"
        >
          <li>
            <button
              type="button"
              onClick={() => navigatePatientGroup('care', 'appointments')}
              className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0 hover:bg-[color:var(--t-50)]/60 transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 shrink-0 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center">
                <Calendar className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 truncate">
                  {tx('{n} Upcoming Visits', { n: upcomingCount })}
                </span>
                <span className="block text-xs text-slate-600 truncate">{nextVisitText}</span>
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() => navigatePatientGroup('records', 'prescriptions')}
              className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0 hover:bg-[color:var(--t-50)]/60 transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 shrink-0 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center">
                <Pill className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 truncate">
                  {tx('{n} Active e-Prescriptions', { n: activeRxCount })}
                </span>
                <span className="block text-xs text-slate-600 truncate">{tx('Digitally signed · Ready to route')}</span>
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() => navigatePatientGroup('records', 'records')}
              className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0 hover:bg-[color:var(--t-50)]/60 transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 shrink-0 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center">
                <HeartPulse className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 truncate">{bpDisplay}</span>
                <span className="block text-xs text-slate-600 truncate">{tx('Patient-owned personal health record')}</span>
              </span>
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() => navigatePatientGroup('care', 'saved')}
              className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0 hover:bg-[color:var(--t-50)]/60 transition-colors cursor-pointer"
            >
              <span className="w-9 h-9 shrink-0 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center">
                <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 truncate">
                  {tx('{n} Care Team Clinicians', { n: careTeamCount })}
                </span>
                <span className="block text-xs text-slate-600 truncate">{tx('100% MMC & LJM council-verified')}</span>
              </span>
            </button>
          </li>
        </ul>
        )}
      </div>
      )}
    </div>
  );
}
