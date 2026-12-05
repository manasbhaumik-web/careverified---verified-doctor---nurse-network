import React, { useState } from 'react';
import { useTr } from '../../locale';
import type { DashboardTab } from './DashboardHeader';
import { UserAvatar, type UserRoleType } from '../../avatars';
import WorkspaceNavDock from './WorkspaceNavDock';

export interface TelemetryMetric {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  onClick?: () => void;
}

export interface WorkspaceOverviewHeroProps<T extends string = string> {
  /** Small top status badge (e.g. "Verified Licensed Practitioner") */
  badgeText?: string;
  /** Tailwind dot color class inside status badge */
  badgeDotClass?: string;
  /** Optional extra compact badges rendered inline beside status badge */
  extraBadges?: React.ReactNode;
  /** Main display title (rendered with TwoTone split unless titlePrefix is provided) */
  title: string;
  /** Optional plain prefix before highlighted title (e.g. "Welcome back, ") */
  titlePrefix?: string;
  /** Compact metadata / subtitle line under title */
  subtitle?: React.ReactNode;
  /** Circular avatar image URL */
  avatarUrl?: string;
  /** Fallback role for UserAvatar */
  avatarRole?: UserRoleType;
  /** Optional fallback icon container if no avatar should be shown */
  avatarIcon?: React.ComponentType<{ className?: string }>;
  /** Optional small badge overlaid at bottom-right of avatar */
  avatarBadge?: React.ReactNode;
  /** Background photographic hero image */
  heroImage?: string;
  /** Right-side inline compact CTA buttons */
  actions?: React.ReactNode;
  /** Primary workspace group tabs (floating -mt-7 card row 1 + Quick Explore row 2) */
  tabs?: DashboardTab<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  tabsLabel?: string;
  /** Help & Support tab button on the right of row 1 */
  onOpenHelp?: () => void;
  helpActive?: boolean;
  helpTitle?: string;
  helpCount?: number;
  /** 4-cell (or 3-cell) interactive telemetry band matching Packages & Directory TrustBand */
  telemetry?: TelemetryMetric[];
  telemetryLabel?: string;
}

const ROLE_HERO_IMAGES: Partial<Record<UserRoleType, string>> = {
  patient: '/assets/hero_patient_bg.jpg',
  doctor: '/assets/hero_doctor_bg.jpg',
  practitioner: '/assets/hero_doctor_bg.jpg',
  nurse: '/assets/hero_nurse_bg.jpg',
  facility: '/assets/hero_facility_bg.jpg',
  pharmacy: '/assets/hero_pharmacy_bg.jpg',
};

function TwoToneTitle({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const splitIdx = Math.max(1, Math.ceil(words.length / 2));
  return (
    <>
      <span className="text-slate-900">{words.slice(0, splitIdx).join(' ')}</span>
      {words.length > splitIdx && (
        <>
          {' '}
          <span className="text-[color:var(--t-600)]">{words.slice(splitIdx).join(' ')}</span>
        </>
      )}
    </>
  );
}

/**
 * Shared Compact Photographic Hero + Floating Group/Quick-Explore Pill Bar + Telemetry Band.
 * Matches the approved Overview Sample design system across Patient, Doctor, Nurse,
 * Caregiver, Clinic/Hospital Facility, and Pharmacy workspaces.
 */
export default function WorkspaceOverviewHero<T extends string = string>({
  badgeText,
  badgeDotClass = 'bg-emerald-500',
  extraBadges,
  title,
  titlePrefix,
  subtitle,
  avatarUrl,
  avatarRole = 'doctor',
  avatarIcon: AvatarIcon,
  avatarBadge,
  heroImage,
  actions,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel,
  onOpenHelp,
  helpActive = false,
  helpTitle,
  helpCount = 0,
  telemetry,
  telemetryLabel,
}: WorkspaceOverviewHeroProps<T>) {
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

  const activeGroupTab = tabs && tabs.length > 0
    ? (tabs.find((t) => t.id === activeTab) ?? tabs[0])
    : undefined;

  const hasFloatingNav = Boolean((tabs && tabs.length > 0) || onOpenHelp);
  const hasTelemetry = Boolean(telemetry && telemetry.length > 0);
  const telemetryGridCols =
    telemetry && telemetry.length === 3
      ? 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const resolvedHeroImage = heroImage || ROLE_HERO_IMAGES[avatarRole] || '/assets/hero_facility_bg.jpg';

  return (
    <div className="w-full">
      {/* 1. SMOOTH COLLAPSIBLE COMPACT PHOTOGRAPHIC HERO BANNER */}
      <div
        aria-hidden={heroCollapsed && hasFloatingNav}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          heroCollapsed && hasFloatingNav
            ? 'grid-rows-[0fr] opacity-0 pointer-events-none'
            : 'grid-rows-[1fr] opacity-100'
        }`}
      >
        <div className="overflow-hidden">
      <section className="relative overflow-hidden bg-white border-b border-[color:var(--t-200)] min-h-[164px] flex items-center">
        <img
          src={resolvedHeroImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
        />

        <div
          className={`relative z-10 page-w mx-auto px-4 sm:px-6 lg:px-8 w-full pt-4 ${
            hasFloatingNav || hasTelemetry ? 'pb-10' : 'pb-5'
          } flex flex-wrap items-center justify-between gap-4`}
        >
          {/* Left Identity */}
          <div className="max-w-3xl flex flex-col gap-1.5 min-w-0">
            {(badgeText || extraBadges) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {badgeText && (
                  <span className="inline-flex items-center gap-1.5 text-2xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 bg-white text-[color:var(--t-700)] border border-[color:var(--t-200)] shadow-2xs">
                    <span className={`w-1.5 h-1.5 rounded-full ${badgeDotClass}`} aria-hidden="true" />
                    <span>{badgeText}</span>
                  </span>
                )}
                {extraBadges}
              </div>
            )}

            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative shrink-0">
                {AvatarIcon && !avatarUrl ? (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[color:var(--t-50)] border-2 border-[color:var(--t-600)] ring-1 ring-white/90 text-[color:var(--t-600)] flex items-center justify-center shadow-sm">
                    <AvatarIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                ) : (
                  <UserAvatar
                    src={avatarUrl}
                    role={avatarRole}
                    alt={title}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[color:var(--t-600)] ring-1 ring-white/90 shadow-sm"
                  />
                )}
                {avatarBadge}
              </div>

              <div className="min-w-0">
                <h1 className="font-display font-black text-xl sm:text-2xl tracking-tight leading-tight text-slate-900 truncate">
                  {titlePrefix ? (
                    <>
                      <span>{titlePrefix}</span>
                      <span className="text-[color:var(--t-600)]">{title}</span>
                    </>
                  ) : (
                    <TwoToneTitle text={title} />
                  )}
                </h1>
                {subtitle && (
                  <div className="text-xs sm:text-sm text-slate-700 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    {subtitle}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Compact Actions */}
          {actions && (
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full [&>button]:shadow-sm">
              {actions}
            </div>
          )}
        </div>
      </section>
        </div>
      </div>

      {/* 2. DOCKED FULL-WIDTH STICKY NAV BAR (when Hero Banner is collapsed) */}
      {hasFloatingNav && heroCollapsed && (
        <WorkspaceNavDock<T>
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={onTabChange}
          tabsLabel={tabsLabel}
          onOpenHelp={onOpenHelp}
          helpActive={helpActive}
          helpTitle={helpTitle}
          helpCount={helpCount}
          heroCollapsed={heroCollapsed}
          onToggleHeroCollapsed={toggleHeroCollapsed}
          dockedBar={true}
        />
      )}

      {/* 3. FLOATING NAV CARD (when Hero Banner is expanded) + TELEMETRY BAND */}
      {((hasFloatingNav && !heroCollapsed) || hasTelemetry) && (
        <div
          className={`page-w mx-auto px-4 sm:px-6 lg:px-8 relative z-20 space-y-3 transition-[margin,padding] duration-300 ease-in-out ${
            heroCollapsed && hasFloatingNav ? 'mt-0 pt-4' : '-mt-7 pt-0'
          }`}
        >
          {hasFloatingNav && !heroCollapsed && (
            <WorkspaceNavDock<T>
              tabs={tabs}
              activeTab={activeTab}
              onTabChange={onTabChange}
              tabsLabel={tabsLabel}
              onOpenHelp={onOpenHelp}
              helpActive={helpActive}
              helpTitle={helpTitle}
              helpCount={helpCount}
              heroCollapsed={heroCollapsed}
              onToggleHeroCollapsed={toggleHeroCollapsed}
            />
          )}

          {/* 3. INTERACTIVE TELEMETRY RIBBON */}
          {hasTelemetry && telemetry && (
            <ul
              aria-label={telemetryLabel || tx('Workspace overview summary')}
              className={`grid ${telemetryGridCols} bg-white border border-[color:var(--t-200)] divide-y sm:divide-y-0 lg:divide-x divide-[color:var(--t-100)] shadow-xs`}
            >
              {telemetry.map((item, idx) => {
                const MetricIcon = item.icon;
                const inner = (
                  <>
                    <span className="w-9 h-9 shrink-0 bg-[color:var(--t-100)] text-[color:var(--t-700)] flex items-center justify-center">
                      <MetricIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900 truncate">
                        {item.title}
                      </span>
                      <span className="block text-xs text-slate-600 truncate">
                        {item.subtitle}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={idx}>
                    {item.onClick ? (
                      <button
                        type="button"
                        onClick={item.onClick}
                        className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0 hover:bg-[color:var(--t-50)]/60 transition-colors cursor-pointer"
                      >
                        {inner}
                      </button>
                    ) : (
                      <div className="w-full text-left flex items-center gap-3 px-4 py-3 min-w-0">
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
