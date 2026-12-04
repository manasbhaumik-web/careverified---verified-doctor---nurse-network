import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  PackagePlus,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import LocaleSwitcher from '../../components/LocaleSwitcher';
import ThemeSwitcher from '../../components/ThemeSwitcher';
import { loginUrl, navigate, useLocation } from '../../nav';

export interface PublicHeaderProps {
  /** Optional contextual pill shown next to the brand mark on sm+ viewports */
  badge?: string;
  /** Optional subtitle under BrandLogo */
  subtitle?: React.ReactNode;
  /** Primary action button label (defaults to "Sign In") */
  ctaLabel?: string;
  /** Primary action click handler (defaults to navigating to /login) */
  onCtaClick?: () => void;
  /** Optional secondary outline action button */
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
}

const CARE_LINKS = [
  {
    href: '/verify',
    label: 'Verify a Doctor or Nurse',
    desc: 'Check MMC & LJM registration status',
    Icon: ShieldCheck,
  },
  {
    href: '/packages',
    label: 'Packages & Directory',
    desc: 'Browse verified clinicians, clinics & packages',
    Icon: PackagePlus,
  },
  {
    href: '/for-patients',
    label: 'For Patients (Malaysia)',
    desc: 'Teleconsults, home nursing & e-prescriptions',
    Icon: Heart,
  },
  {
    href: '/medical-tourism',
    label: 'Medical Tourism',
    desc: 'International patient concierge & packages',
    Icon: Globe,
  },
] as const;

const PROVIDER_LINKS = [
  {
    href: '/for-doctors',
    label: 'Doctors (MMC)',
    desc: 'Telehealth, referrals & 100% fee clarity',
    Icon: Stethoscope,
  },
  {
    href: '/for-nurses',
    label: 'Nurses (LJM)',
    desc: 'In-home nursing care & verified shifts',
    Icon: UserCheck,
  },
  {
    href: '/for-clinics',
    label: 'Clinics & Hospitals',
    desc: 'Packages, locum staffing & referrals',
    Icon: Building2,
  },
  {
    href: '/for-pharmacies',
    label: 'Community Pharmacies',
    desc: 'Digital e-prescription dispensing & pickup',
    Icon: Pill,
  },
] as const;

export default function PublicHeader({
  badge,
  subtitle,
  ctaLabel = 'Sign In',
  onCtaClick,
  secondaryLabel,
  onSecondaryClick,
}: PublicHeaderProps) {
  const { path } = useLocation();
  const [openMenu, setOpenMenu] = useState<'care' | 'providers' | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Quick-links row: show fades only where links are cut off, and bring the current page's link into view
  const linksRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const updateEdges = useCallback(() => {
    const el = linksRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges(e => (e.left === left && e.right === right ? e : { left, right }));
  }, []);
  useEffect(() => {
    const el = linksRef.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>('[aria-current="page"]');
    // Keep it clear of the 44–72px fade on the right edge too
    if (active && (active.offsetLeft < el.scrollLeft || active.offsetLeft + active.offsetWidth > el.scrollLeft + el.clientWidth - 72)) {
      el.scrollLeft = Math.max(0, active.offsetLeft - 28);
    }
    updateEdges();
    const ro = new ResizeObserver(updateEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [path, updateEdges]);

  const go = (href: string) => {
    setOpenMenu(null);
    navigate(href);
  };

  const ESSENTIAL_LINKS = [
    { href: '/verify', label: 'Verify Licence' },
    { href: '/packages', label: 'Packages & Directory' },
    { href: '/for-patients', label: 'For Patients' },
    { href: '/medical-tourism', label: 'Medical Tourism' },
    { href: '/for-practitioners', label: 'Doctors & Nurses' },
    { href: '/for-clinics', label: 'Clinics & Hospitals' },
    { href: '/for-pharmacies', label: 'Pharmacies' },
  ] as const;

  const isActiveLink = (href: string) =>
    path === href ||
    (href === '/for-practitioners' && (path === '/for-doctors' || path === '/for-nurses')) ||
    (href === '/for-clinics' && path === '/for-hospitals') ||
    (href === '/verify' && path === '/verify-practitioners') ||
    (href === '/packages' && ['/doctors', '/nurses', '/clinics', '/hospitals', '/pharmacies-directory'].includes(path));

  return (
    <>
      {path !== '/' && (
        <div className="bg-[color:var(--t-900)] text-white">
          {/* One 48px row at every width: on narrow screens the links scroll sideways instead of wrapping */}
          <nav aria-label="Quick essential links" className="page-w mx-auto pl-0 sm:pl-6 lg:px-12 h-12 flex items-stretch justify-center">
            <a
              href="/"
              onClick={e => {
                e.preventDefault();
                go('/');
              }}
              className="shrink-0 inline-flex items-center justify-center gap-1 w-[84px] sm:w-auto sm:pr-4 sm:mr-1 lg:mr-2 border-r border-white/20 text-[13px] sm:text-sm font-semibold hover:bg-white/10 cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span className="lg:hidden">Home</span>
              <span className="hidden lg:inline">Back to Home</span>
            </a>
            {/* Sized to its links, so the row sits centred when everything fits and scrolls when it doesn't */}
            <div className="relative flex-initial min-w-0">
              <div
                ref={linksRef}
                onScroll={updateEdges}
                className="h-full flex items-stretch gap-0.5 lg:gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {ESSENTIAL_LINKS.map(link => {
                  const isActive = isActiveLink(link.href);
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={e => {
                        e.preventDefault();
                        go(link.href);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative shrink-0 inline-flex items-center px-[11px] sm:px-3 text-[13px] sm:text-sm whitespace-nowrap cursor-pointer transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${
                        isActive
                          ? 'font-extrabold text-white after:absolute after:inset-x-[11px] sm:after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-white'
                          : 'font-semibold text-white/[.82]'
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}
              </div>
              {edges.left && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-[linear-gradient(270deg,transparent,var(--t-900))]" />
              )}
              {edges.right && (
                <span className="absolute inset-y-0 right-0 w-11 sm:w-[72px] flex items-center justify-end sm:pr-2 bg-[linear-gradient(90deg,transparent,var(--t-900)_70%)] pointer-events-none">
                  <button
                    type="button"
                    onClick={() => linksRef.current?.scrollBy({ left: linksRef.current.clientWidth * 0.6, behavior: 'smooth' })}
                    aria-label="Scroll to more links"
                    className="hidden sm:inline-flex pointer-events-auto h-8 w-8 items-center justify-center bg-white/[.12] hover:bg-white/20 text-white cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
          </nav>
        </div>
      )}
      <header
        ref={navRef}
        className="sticky top-0 z-50 bg-[color:var(--t-50)]/95 backdrop-blur-md border-b border-[color:var(--t-200)] shadow-2xs"
      >
      <div className="page-w mx-auto px-4 sm:px-6 lg:px-12 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              go('/');
            }}
            className="group min-w-0 cursor-pointer"
            aria-label="MediCred home"
          >
            <BrandLogo tone="light" size="md" subtitle={subtitle} />
          </a>
          {badge && (
            <span className="hidden xl:inline-block tag-pill font-extrabold uppercase px-2 py-0.5 bg-[color:var(--t-100)] text-[color:var(--t-700)] border border-[color:var(--t-300)] whitespace-nowrap">
              {badge}
            </span>
          )}
        </div>

        <nav aria-label="Public navigation" className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2.5">
          {/* Explore Care Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(m => (m === 'care' ? null : 'care'))}
              aria-haspopup="true"
              aria-expanded={openMenu === 'care'}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                openMenu === 'care'
                  ? 'bg-white text-[color:var(--t-700)] border-[color:var(--t-600)] shadow-xs'
                  : 'text-[color:var(--ink)] bg-white/80 hover:bg-white border-[color:var(--t-200)]'
              }`}
            >
              <Activity className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
              <span>Explore Care</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 transition-transform ${
                  openMenu === 'care' ? 'rotate-180 text-[color:var(--t-600)]' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openMenu === 'care' && (
              <div className="absolute right-0 sm:left-0 top-full mt-1.5 w-72 sm:w-80 z-50 bg-white border border-[color:var(--t-200)] shadow-xl p-2 space-y-1">
                {CARE_LINKS.map(({ href, label, desc, Icon }) => {
                  const active = path === href;
                  return (
                    <a
                      key={href}
                      href={href}
                      onClick={e => {
                        e.preventDefault();
                        go(href);
                      }}
                      className={`flex items-start gap-3 p-2.5 transition-colors group ${
                        active ? 'bg-[color:var(--t-50)] border-l-2 border-[color:var(--t-600)]' : 'hover:bg-[color:var(--t-50)]'
                      }`}
                    >
                      <span className="w-8 h-8 shrink-0 bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-600)] group-hover:bg-[color:var(--t-600)] group-hover:text-white transition-colors flex items-center justify-center">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[color:var(--ink)] group-hover:text-[color:var(--t-700)] flex items-center justify-between">
                          <span>{label}</span>
                          <ArrowRight className="h-3 w-3 text-slate-400 group-hover:text-[color:var(--t-600)]" aria-hidden="true" />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 leading-snug">{desc}</p>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* For Providers Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(m => (m === 'providers' ? null : 'providers'))}
              aria-haspopup="true"
              aria-expanded={openMenu === 'providers'}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                openMenu === 'providers'
                  ? 'bg-white text-[color:var(--t-700)] border-[color:var(--t-600)] shadow-xs'
                  : 'text-[color:var(--ink)] bg-white/80 hover:bg-white border-[color:var(--t-200)]'
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
              <span className="hidden min-[440px]:inline">For Providers</span>
              <span className="min-[440px]:hidden">Providers</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 transition-transform ${
                  openMenu === 'providers' ? 'rotate-180 text-[color:var(--t-600)]' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {openMenu === 'providers' && (
              <div className="absolute right-0 top-full mt-1.5 w-72 sm:w-80 z-50 bg-white border border-[color:var(--t-200)] shadow-xl p-2 space-y-1">
                {PROVIDER_LINKS.map(({ href, label, desc, Icon }) => {
                  const active = path === href;
                  return (
                    <a
                      key={href}
                      href={href}
                      onClick={e => {
                        e.preventDefault();
                        go(href);
                      }}
                      className={`flex items-start gap-3 p-2.5 transition-colors group ${
                        active ? 'bg-[color:var(--t-50)] border-l-2 border-[color:var(--t-600)]' : 'hover:bg-[color:var(--t-50)]'
                      }`}
                    >
                      <span className="w-8 h-8 shrink-0 bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-600)] group-hover:bg-[color:var(--t-600)] group-hover:text-white transition-colors flex items-center justify-center">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[color:var(--ink)] group-hover:text-[color:var(--t-700)] flex items-center justify-between">
                          <span>{label}</span>
                          <ArrowRight className="h-3 w-3 text-slate-400 group-hover:text-[color:var(--t-600)]" aria-hidden="true" />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 leading-snug">{desc}</p>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <a
            href="/packages"
            onClick={e => {
              e.preventDefault();
              go('/packages');
            }}
            className={`hidden md:inline-flex items-center min-h-[40px] px-3 text-xs sm:text-sm font-bold border transition-colors ${
              path === '/packages'
                ? 'bg-[color:var(--t-100)] text-[color:var(--t-800)] border-[color:var(--t-300)]'
                : 'text-[color:var(--ink)] bg-white/80 hover:bg-white border-[color:var(--t-200)]'
            }`}
          >
            Packages
          </a>

          {secondaryLabel && onSecondaryClick && (
            <button
              type="button"
              onClick={onSecondaryClick}
              className="hidden sm:inline-flex items-center min-h-[40px] px-3 text-xs sm:text-sm font-bold text-[color:var(--t-700)] bg-white hover:bg-[color:var(--t-50)] border border-[color:var(--t-300)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onCtaClick ?? (() => go(loginUrl('patient', false)))}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-white bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] border border-[color:var(--t-700)] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <LocaleSwitcher />
          <span className="hidden sm:inline-flex">
            <ThemeSwitcher />
          </span>
        </nav>
      </div>
    </header>
    </>
  );
}
