import React from 'react';
import { ShieldCheck, ChevronDown, ChevronUp, ChevronRight } from 'lucide-react';
import { UserAvatar } from '../../avatars';

export interface DashboardSubTab<S extends string = string> {
  id: S;
  label: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
  /** Heading this page is listed under in the second navigation row (e.g. "People", "Documents"). */
  group?: string;
}

export interface DashboardTab<T extends string = string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  group?: string;
  badge?: string;
  subItems?: DashboardSubTab[];
  activeSubTab?: string;
  onSubTabChange?: (subId: string) => void;
  summary?: string;
  cta?: { label: string; onClick: () => void };
}

/** Keeps the pages in their order and gathers them under their `group` heading; pages without one form an unnamed group. */
export function groupSubItems(items: DashboardSubTab[]): { name: string; items: DashboardSubTab[] }[] {
  const out: { name: string; items: DashboardSubTab[] }[] = [];
  for (const it of items) {
    const name = it.group ?? '';
    const last = out[out.length - 1];
    const existing = out.find((g) => g.name === name);
    if (existing && (existing === last || name)) existing.items.push(it);
    else out.push({ name, items: [it] });
  }
  return out;
}

interface DashboardHeaderProps<T extends string> {
  /** Pill shown next to the title. */
  eyebrow?: string;
  /** Icon shown in the round badge beside the title (defaults to a shield). */
  icon?: React.ComponentType<{ className?: string }>;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Right-aligned content next to the title (buttons, KPI strips). */
  actions?: React.ReactNode;
  /** Free-form content between the title row and the tabs (e.g. identity strip). */
  children?: React.ReactNode;
  tabs?: DashboardTab<T>[];
  activeTab?: T;
  onTabChange?: (id: T) => void;
  tabsLabel?: string;
  id?: string;
  /** Optional background image URL for the hero banner (e.g. clinical suite photography). */
  bgImage?: string;
  /** When true, expands the hero banner across 100% full width of the screen. */
  fullWidth?: boolean;
  /** Optional element rendered on the far right of the tab group strip (e.g. Help tab). */
  tabsRight?: React.ReactNode;
  /** Submenu presentation style: compact per-tab dropdown, full-width mega menu, or none (use persistentSubmenu bar). */
  menuStyle?: 'dropdown' | 'mega' | 'none';
  /** Hide the desktop horizontal nav bar on < lg mobile PWA screens where bottom nav handles primary sections. */
  hideNavOnMobile?: boolean;
  /** Render the active group's submenu items in a persistent Row 2 strip (1-click switching on Desktop & Mobile PWA). */
  persistentSubmenu?: boolean;
}

/**
 * Standard dashboard header shared by dashboards: support full-width hero banner background,
 * high-contrast identity, KPI telemetry, and full-width underline tab strip.
 */
export default function DashboardHeader<T extends string>({
  eyebrow,
  icon,
  title,
  description,
  actions,
  children,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel = 'Dashboard sections',
  id,
  fullWidth = true,
  tabsRight,
  menuStyle = 'mega',
  hideNavOnMobile = false,
  persistentSubmenu = false,
}: DashboardHeaderProps<T>) {
  const [isCollapsed, setIsCollapsed] = React.useState(() => {
    try {
      return localStorage.getItem('medicred_banner_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('medicred_banner_collapsed', String(next)); } catch {}
      return next;
    });
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!tabs || !onTabChange || activeTab === undefined) return;
    const ids = tabs.map(t => t.id);
    const current = ids.indexOf(activeTab);
    let next = current;
    if (e.key === 'ArrowRight') next = (current + 1) % ids.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ids.length - 1;
    else return;
    e.preventDefault();
    onTabChange(ids[next]);
    const nextTabEl = document.getElementById(`tab-${ids[next]}`) as HTMLElement | null;
    nextTabEl?.focus();
  };

  const hasTabsBar = Boolean((tabs && tabs.length > 0) || tabsRight);
  const canCollapse = Boolean(title || hasTabsBar);
  const effectiveCollapsed = canCollapse && isCollapsed;

  const [openMenuId, setOpenMenuId] = React.useState<T | null>(null);
  const [megaLeft, setMegaLeft] = React.useState(0);
  // Tallest the open panel may be: the room left below the menu strip (minus the phone's bottom bar), so it scrolls inside instead of running off screen
  const [megaMax, setMegaMax] = React.useState(520);
  const closeMenuTimer = React.useRef<number | null>(null);
  const navRef = React.useRef<HTMLElement | null>(null);
  const tablistRef = React.useRef<HTMLDivElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  const updateMegaAnchor = (menuId: T) => {
    const tabEl = tabRefs.current[String(menuId)];
    const listEl = tablistRef.current;
    if (!tabEl || !listEl) return;
    const maxOffset = Math.max(0, listEl.clientWidth - 520);
    setMegaLeft(Math.max(0, Math.min(tabEl.offsetLeft, maxOffset)));
  };

  const openMenu = (menuId: T) => {
    if (closeMenuTimer.current) window.clearTimeout(closeMenuTimer.current);
    if (menuStyle === 'mega') {
      updateMegaAnchor(menuId);
      const navBottom = navRef.current?.getBoundingClientRect().bottom ?? 0;
      const reserve = window.innerWidth < 1024 ? 84 : 16;
      setMegaMax(Math.max(240, window.innerHeight - navBottom - reserve));
    }
    setOpenMenuId(menuId);
  };
  const scheduleCloseMenu = () => {
    if (closeMenuTimer.current) window.clearTimeout(closeMenuTimer.current);
    closeMenuTimer.current = window.setTimeout(() => setOpenMenuId(null), 140);
  };

  React.useEffect(() => {
    if (!openMenuId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [openMenuId]);

  const megaTab = menuStyle === 'mega' && openMenuId
    ? tabs?.find(t => t.id === openMenuId && t.subItems && t.subItems.length > 0)
    : undefined;

  const activeMainTab = tabs?.find(t => t.id === activeTab);
  const activeSubItems = activeMainTab?.subItems;

  return (
    <>
      <header
        id={id}
        className={`relative z-20 mt-0 bg-[color:var(--t-50)] overflow-visible ${
          effectiveCollapsed
            ? 'border-b-0 shadow-none'
            : 'border-b border-[color:var(--t-200)] shadow-[0_2px_6px_-1px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)]'
        } ${fullWidth ? 'w-full border-x-0 px-4 sm:px-6 lg:px-8' : 'border-x border-t-0'}`}
      >
        {(title || children) && (
          <div 
            className={`dh-brand relative border-t-0 text-[color:var(--ink)] bg-[color:var(--t-50)] transition-all duration-200 ease-in-out ${
              effectiveCollapsed ? 'max-h-0 opacity-0 overflow-hidden py-0 border-b-0' : 'max-h-[600px] opacity-100 overflow-visible'
            }`}
          >
          {title && (
            <div className={`relative z-10 py-3 sm:py-3.5 ${
              fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : 'px-4 sm:px-7'
            }`}>
              <BannerRow
                identity={<BannerIdentity as="h1" icon={icon ?? ShieldCheck} name={title} badges={eyebrow ? <BannerBadge>{eyebrow}</BannerBadge> : undefined} description={description} />}
                aside={
                  <div className="flex items-center gap-2">
                    {actions}
                    {!hasTabsBar && (
                      <button
                        type="button"
                        onClick={toggleCollapse}
                        className="h-9 px-2.5 bg-slate-50 hover:bg-[color:var(--t-50)] text-slate-600 hover:text-[color:var(--t-700)] border border-slate-200 hover:border-[color:var(--t-300)] text-2xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors rounded-none"
                        title="Collapse Banner"
                        aria-expanded={!isCollapsed}
                        aria-label="Collapse banner"
                      >
                        <ChevronUp className="h-3.5 w-3.5 text-slate-500" />
                        <span className="hidden sm:inline">Collapse</span>
                      </button>
                    )}
                  </div>
                }
              />
            </div>
          )}

          {children && (
            <div className={`relative z-10 py-3 sm:py-3.5 ${
              fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : 'px-5 sm:px-7'
            }`}>
              {children}
            </div>
          )}
        </div>
      )}

      {!hasTabsBar && effectiveCollapsed && (
        <div className="w-full bg-[color:var(--t-50)] border-b border-[color:var(--t-200)] shadow-2xs">
          <div className={`flex items-center justify-end py-1.5 ${
            fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : 'px-3 sm:px-5'
          }`}>
            <button
              type="button"
              onClick={toggleCollapse}
              className="px-2.5 py-1 text-2xs font-extrabold uppercase tracking-wider text-slate-600 hover:text-[color:var(--t-800)] hover:bg-[color:var(--t-100)] transition-colors flex items-center gap-1.5 cursor-pointer rounded-none border border-transparent hover:border-[color:var(--t-200)]"
              title="Expand Banner details"
              aria-expanded={false}
              aria-label="Expand banner"
            >
              <ChevronDown className="h-3.5 w-3.5 text-[color:var(--t-600)]" />
              <span className="text-[color:var(--t-700)] font-black">Expand Banner</span>
            </button>
          </div>
        </div>
      )}

      </header>

      {/* Dedicated NavBar under the Header Banner */}
      {hasTabsBar && (
        <nav
          ref={navRef}
          aria-label={tabsLabel}
          onMouseLeave={() => {
            if (menuStyle === 'mega') scheduleCloseMenu();
          }}
          className={`sticky top-16 z-30 w-full bg-white border-b border-[color:var(--t-200)] shadow-[0_2px_6px_-1px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)] ${
            fullWidth ? 'border-x-0' : 'border-x'
          } ${hideNavOnMobile && !persistentSubmenu ? 'hidden lg:block' : ''}`}
        >
          <div
            ref={tablistRef}
            role="tablist"
            aria-label={tabsLabel}
            className={`relative items-center gap-1 overflow-x-auto overflow-y-hidden lg:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              hideNavOnMobile ? 'hidden lg:flex' : 'flex'
            } ${
              fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : 'px-3 sm:px-5'
            }`}
          >
            {tabs?.map((tab, idx) => {
              const selected = activeTab === tab.id;
              const prevTab = idx > 0 ? tabs[idx - 1] : null;
              const isNewGroup = prevTab && tab.group && tab.group !== prevTab.group;
              const hasSub = Boolean(tab.subItems && tab.subItems.length > 0);
              const isDropdownOpen = hasSub && openMenuId === tab.id;
              const activeSubItem = selected && hasSub
                ? (tab.subItems?.find(s => s.id === tab.activeSubTab) || tab.subItems?.[0])
                : undefined;

              return (
                <React.Fragment key={tab.id}>
                  {isNewGroup && (
                    <div className="flex items-center shrink-0 mx-2 self-center h-6 select-none" aria-hidden="true">
                      <span className="w-px h-5 bg-[color:var(--t-200)]" />
                      {tab.group && (
                        <span className="ml-2.5 mr-1 text-2xs font-extrabold uppercase tracking-widest text-[color:var(--t-700)]/80 hidden xl:inline-block">
                          {tab.group}
                        </span>
                      )}
                    </div>
                  )}
                  <div
                    ref={(el) => { tabRefs.current[String(tab.id)] = el; }}
                    className="relative shrink-0"
                    onMouseEnter={() => { if (hasSub && menuStyle !== 'none') openMenu(tab.id); }}
                    onMouseLeave={() => { if (hasSub && menuStyle !== 'none') scheduleCloseMenu(); }}
                  >
                    <button
                      type="button"
                      role="tab"
                      id={`tab-${tab.id}`}
                      aria-selected={selected}
                      aria-haspopup={hasSub && menuStyle !== 'none' ? 'menu' : undefined}
                      aria-expanded={hasSub && menuStyle !== 'none' ? isDropdownOpen : undefined}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => {
                        if (menuStyle === 'mega' && hasSub) {
                          if (selected) {
                            if (openMenuId === tab.id) {
                              setOpenMenuId(null);
                            } else {
                              openMenu(tab.id);
                            }
                          } else {
                            onTabChange?.(tab.id);
                            openMenu(tab.id);
                          }
                          return;
                        }
                        onTabChange?.(tab.id);
                        setOpenMenuId(null);
                      }}
                      onKeyDown={(e) => {
                        if (menuStyle === 'mega' && hasSub && e.key === 'ArrowDown') {
                          e.preventDefault();
                          openMenu(tab.id);
                          return;
                        }
                        handleKeyDown(e);
                      }}
                      className={`shrink-0 min-h-[44px] px-3.5 sm:px-4 text-xs flex items-center gap-2 cursor-pointer transition-colors bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--t-500)]/50 ${
                        selected
                          ? 'font-extrabold text-[color:var(--t-700)] shadow-[inset_0_-3px_0_var(--t-600)]'
                          : 'font-semibold text-slate-700 hover:text-[color:var(--t-700)] hover:bg-[color:var(--t-50)]'
                      }`}
                    >
                      <tab.icon className={`h-4 w-4 transition-colors ${selected ? 'text-[color:var(--t-600)]' : 'text-slate-500'}`} />
                      <span className="whitespace-nowrap">{tab.label}</span>
                      {!persistentSubmenu && activeSubItem && activeSubItem.label !== tab.label ? (
                        <span className="tag-pill px-2 py-0.5 rounded-none font-extrabold bg-[color:var(--t-600)] text-white">
                          {activeSubItem.label}
                        </span>
                      ) : tab.badge ? (
                        <span className={`text-2xs px-1.5 py-0.5 rounded-none font-mono font-extrabold leading-none ${
                          selected
                            ? 'bg-[color:var(--t-600)] text-white'
                            : 'bg-white text-[color:var(--t-700)] border border-[color:var(--t-200)]'
                        }`}>
                          {tab.badge}
                        </span>
                      ) : null}
                      {tab.count !== undefined && tab.count > 0 && (
                        <span
                          className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-2xs font-bold leading-none tabular-nums border rounded-full ${
                            selected
                              ? 'bg-red-50 text-red-900 border-red-300'
                              : 'bg-white text-[color:var(--t-700)] border-[color:var(--t-200)]'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                      {hasSub && menuStyle !== 'none' && (!persistentSubmenu || !selected) && (
                        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isDropdownOpen ? 'rotate-180 text-[color:var(--t-700)]' : 'text-slate-400'}`} />
                      )}
                    </button>

                    {menuStyle === 'dropdown' && isDropdownOpen && tab.subItems && (
                      <div
                        role="menu"
                        aria-label={`${tab.label} submenu`}
                        className="hidden lg:block absolute left-0 top-full mt-0 min-w-[270px] bg-white/95 backdrop-blur-md border border-[color:var(--t-200)] border-t-2 border-t-[color:var(--t-600)] shadow-[0_20px_40px_-12px_rgba(15,23,42,0.22)] z-50 p-2 space-y-1 rounded-none animate-fade-in"
                      >
                        <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[color:var(--t-100)] mb-1">
                          <span className="text-2xs font-bold uppercase tracking-widest text-[color:var(--t-700)]">
                            {tab.label}
                          </span>
                          <span className="text-2xs font-bold text-slate-400 tabular-nums">
                            {tab.subItems.length}
                          </span>
                        </div>
                        {tab.subItems.map((sub) => {
                          const SubIcon = sub.icon;
                          const subActive = selected && tab.activeSubTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                if (!selected) onTabChange?.(tab.id);
                                tab.onSubTabChange?.(sub.id);
                                setOpenMenuId(null);
                              }}
                              className={`group w-full text-left px-2.5 py-2 text-xs flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                                subActive
                                  ? 'bg-[color:var(--t-50)] text-[color:var(--t-900)] font-bold'
                                  : 'text-[color:var(--ink)] font-semibold hover:bg-[color:var(--t-50)]/80 hover:text-[color:var(--t-800)]'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                {SubIcon && (
                                  <span className={`w-7 h-7 flex items-center justify-center shrink-0 border transition-colors ${
                                    subActive
                                      ? 'bg-[color:var(--t-600)] border-[color:var(--t-700)] text-white'
                                      : 'bg-[color:var(--t-50)] border-[color:var(--t-200)] text-[color:var(--t-700)] group-hover:bg-white group-hover:border-[color:var(--t-400)]'
                                  }`}>
                                    <SubIcon className="h-3.5 w-3.5" />
                                  </span>
                                )}
                                <span className="truncate">{sub.label}</span>
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                {sub.count !== undefined && sub.count > 0 && (
                                  <span
                                    className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-2xs font-bold leading-none tabular-nums border ${
                                      subActive
                                        ? 'bg-[color:var(--t-100)] text-[color:var(--t-900)] border-[color:var(--t-300)]'
                                        : 'bg-[color:var(--t-50)] text-[color:var(--t-700)] border-[color:var(--t-200)]'
                                    }`}
                                  >
                                    {sub.count}
                                  </span>
                                )}
                                <span className="text-[color:var(--t-600)] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-xs">→</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
            <div className="ml-auto shrink-0 flex items-center self-stretch pl-2">
              {tabsRight}
              <button
                type="button"
                onClick={toggleCollapse}
                className="px-2.5 py-1 text-2xs font-extrabold uppercase tracking-wider text-slate-600 hover:text-[color:var(--t-800)] hover:bg-[color:var(--t-100)] transition-colors flex items-center gap-1.5 cursor-pointer rounded-none ml-1.5 self-center border border-transparent hover:border-[color:var(--t-200)]"
                title={isCollapsed ? "Expand Banner details" : "Collapse Banner details"}
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? "Expand banner" : "Collapse banner"}
              >
                {isCollapsed ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5 text-[color:var(--t-600)]" />
                    <span className="hidden xl:inline text-[color:var(--t-700)] font-black">Expand</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    <span className="hidden xl:inline">Collapse</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {megaTab && megaTab.subItems && (
            <div className={`absolute left-0 right-0 top-full z-50 pointer-events-none ${fullWidth ? '' : 'px-3 sm:px-5'}`}>
              <div className={fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : ''}>
                <div
                  role="menu"
                  aria-label={`${megaTab.label} mega menu`}
                  onMouseEnter={() => openMenu(megaTab.id)}
                  onMouseLeave={scheduleCloseMenu}
                  style={{ '--mega-left': `${megaLeft}px`, maxHeight: megaMax } as React.CSSProperties}
                  className="pointer-events-auto w-full sm:w-[520px] sm:ml-[var(--mega-left)] overflow-y-auto bg-white border border-[color:var(--t-300)] border-t-[3px] border-t-[color:var(--t-600)] shadow-[0_24px_48px_-12px_rgba(8,51,68,0.28)] animate-fade-in"
                >
                  <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[color:var(--t-50)] border-b border-[color:var(--t-200)]">
                    <span className="text-xs font-extrabold text-[color:var(--t-700)]">{megaTab.label}</span>
                    <span className="hidden sm:inline-block border border-[color:var(--t-200)] bg-white px-1.5 py-0.5 text-xs font-bold text-[color:var(--t-700)]">Esc</span>
                  </div>
                  <ul>
                    {megaTab.subItems.map(sub => {
                      const SubIcon = sub.icon;
                      const subActive = activeTab === megaTab.id && megaTab.activeSubTab === sub.id;
                      return (
                        <li key={sub.id} className="border-b border-[color:var(--t-100)]">
                          <button
                            type="button"
                            role="menuitem"
                            aria-current={subActive ? 'page' : undefined}
                            onClick={() => {
                              if (activeTab !== megaTab.id) onTabChange?.(megaTab.id);
                              megaTab.onSubTabChange?.(sub.id);
                              setOpenMenuId(null);
                            }}
                            className={`group w-full text-left px-4 py-2.5 flex items-start gap-3 cursor-pointer transition-colors rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--t-500)]/40 ${subActive ? 'bg-[color:var(--t-50)]' : 'bg-white hover:bg-[color:var(--t-50)]'}`}
                          >
                            <span className={`shrink-0 h-8 w-8 flex items-center justify-center ${subActive ? 'bg-[color:var(--t-600)] text-white' : 'bg-[color:var(--t-50)] text-[color:var(--t-600)] group-hover:bg-white'}`}>
                              {SubIcon && <SubIcon className="h-4 w-4" />}
                            </span>
                            <span className="min-w-0 flex-1 block">
                              <span className="flex items-center gap-2">
                                <span className="text-xs font-bold leading-snug text-[color:var(--t-900)]">{sub.label}</span>
                                {sub.count !== undefined && sub.count > 0 && (
                                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold leading-none tabular-nums bg-[color:var(--t-100)] text-[color:var(--t-900)] border border-[color:var(--t-300)] shrink-0">{sub.count}</span>
                                )}
                              </span>
                              {sub.description && (
                                <span className="block mt-0.5 text-xs text-slate-600 leading-snug">{sub.description}</span>
                              )}
                            </span>
                            <ChevronRight className="h-4 w-4 shrink-0 mt-2 text-slate-500" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="px-4 py-2.5 bg-[color:var(--t-bg)] flex flex-wrap items-center justify-between gap-3">
                    <span className="min-w-0 text-xs text-slate-700">{megaTab.summary}</span>
                    {(megaTab.cta || megaTab.subItems[0]) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (megaTab.cta) {
                            megaTab.cta.onClick();
                          } else {
                            if (activeTab !== megaTab.id) onTabChange?.(megaTab.id);
                            megaTab.onSubTabChange?.(megaTab.subItems![0].id);
                          }
                          setOpenMenuId(null);
                        }}
                        className="min-h-[40px] px-4 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-2 rounded-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40"
                      >
                        {megaTab.cta ? megaTab.cta.label : megaTab.subItems[0].label} →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* Row 2: every page of the open section, grouped under small headings */}
          {persistentSubmenu && activeMainTab && activeSubItems && activeSubItems.length > 0 && (
            <div className="w-full bg-[color:var(--t-50)] border-t border-[color:var(--t-100)]">
              <div
                role="group"
                aria-label={`${activeMainTab.label} pages`}
                className={`py-2 flex flex-wrap items-center gap-x-4 gap-y-2 ${
                  fullWidth ? 'page-w mx-auto px-4 sm:px-6 lg:px-8' : 'px-3 sm:px-5'
                }`}
              >
                {groupSubItems(activeSubItems).map((grp, gi) => (
                  <React.Fragment key={grp.name || `g${gi}`}>
                    {gi > 0 && <span aria-hidden="true" className="hidden sm:block w-px h-6 bg-[color:var(--t-200)] shrink-0" />}
                    <div role={grp.name ? 'group' : undefined} aria-label={grp.name || undefined} className="flex flex-wrap items-center gap-1.5">
                      {grp.name && (
                        <span className="text-2xs font-extrabold uppercase tracking-widest text-[color:var(--t-700)] mr-1">{grp.name}</span>
                      )}
                      {grp.items.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = activeMainTab.activeSubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            aria-current={subActive ? 'page' : undefined}
                            onClick={() => {
                              activeMainTab.onSubTabChange?.(sub.id);
                              setOpenMenuId(null);
                            }}
                            title={sub.description}
                            className={`px-3.5 min-h-[40px] rounded-full text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer border focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
                              subActive
                                ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold'
                                : 'bg-white border-[color:var(--t-200)] text-slate-900 hover:border-[color:var(--t-400)] hover:text-[color:var(--t-800)] font-semibold'
                            }`}
                          >
                            {SubIcon && (
                              <SubIcon className={`h-3.5 w-3.5 shrink-0 ${subActive ? 'text-white' : 'text-[color:var(--t-600)]'}`} aria-hidden="true" />
                            )}
                            <span className="whitespace-nowrap">{sub.label}</span>
                            {sub.count !== undefined && sub.count > 0 && (
                              <span
                                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-2xs font-bold leading-none tabular-nums ${
                                  sub.id === 'approvals'
                                    ? 'bg-red-50 text-red-900 border border-red-300'
                                    : subActive
                                    ? 'bg-white text-[color:var(--t-800)]'
                                    : 'bg-[color:var(--t-100)] text-[color:var(--t-800)]'
                                }`}
                              >
                                {sub.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </nav>
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Shared building blocks for the identity banner used by the practitioner and patient dashboards.
 * ---------------------------------------------------------------------------------------------- */

export const bannerPrimaryBtn =
  'bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white banner-12 font-black px-3.5 h-9 rounded-none shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none border border-[color:var(--t-700)]';
/** Same two buttons for use on the banner: a solid brand button and a crisp bordered white one. */
export const bannerOnBrandPrimaryBtn =
  'bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white banner-12 font-black px-3.5 h-9 rounded-none shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none border border-[color:var(--t-700)]';
export const bannerOnBrandSecondaryBtn =
  'bg-white hover:bg-[color:var(--t-50)] text-[color:var(--t-700)] border border-[color:var(--t-200)] banner-12 font-bold px-3.5 h-9 rounded-none shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none';
export const bannerSecondaryBtn =
  'bg-white hover:bg-[color:var(--t-50)] text-[color:var(--t-700)] border border-[color:var(--t-200)] banner-12 font-bold px-3.5 h-9 rounded-none shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap flex-1 sm:flex-none';

/** Two-column row: identity on the left, KPIs and actions on the right. */
export function BannerRow({ identity, aside }: { identity: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-col xl:flex-row xl:flex-wrap xl:items-center justify-between gap-3 sm:gap-4">
      {identity}
      {aside && <div className="flex items-center gap-3 flex-wrap xl:justify-end border-t xl:border-t-0 border-[color:var(--t-200)] pt-2.5 xl:pt-0 min-w-0 max-w-full">{aside}</div>}
    </div>
  );
}

interface BannerIdentityProps {
  name: React.ReactNode;
  avatarUrl?: string | null;
  /** Role of the entity for smart failover avatar if avatarUrl fails to load */
  role?: string;
  /** Used instead of a photo or initials for pages that are not about a person. */
  icon?: React.ComponentType<{ className?: string }>;
  /** Heading level; h1 for a page's primary banner. */
  as?: 'h1' | 'h2';
  /** Sentence under the name. */
  description?: React.ReactNode;
  /** Small badge pinned to the avatar corner (e.g. a verified shield). */
  avatarBadge?: React.ReactNode;
  /** Pills next to the name. */
  badges?: React.ReactNode;
  /** Metadata line under the name. */
  meta?: React.ReactNode;
}

export function BannerIdentity({ name, avatarUrl, role, icon: Icon, as: Heading = 'h2', description, avatarBadge, badges, meta }: BannerIdentityProps) {
  const initials = typeof name === 'string' ? name.replace(/^Dr\.?\s+/i, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() : '';
  return (
    <div className="flex items-center gap-3 sm:gap-5 min-w-0 flex-1">
      <div className="relative shrink-0 sm:-my-1.5">
        {Icon ? (
          <div aria-hidden="true" className="h-11 w-11 sm:h-13 sm:w-13 rounded-none border border-[color:var(--t-200)] shadow-2xs bg-white text-[color:var(--t-700)] flex items-center justify-center text-lg sm:text-2xl font-bold">
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
        ) : (
          <UserAvatar 
            src={avatarUrl} 
            role={role} 
            alt={typeof name === 'string' ? name : 'User profile'} 
            className="h-11 w-11 sm:h-18 sm:w-18 rounded-full object-cover border-2 border-white shadow-xs" 
            referrerPolicy="no-referrer" 
          />
        )}
        {avatarBadge}
      </div>
      <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          <Heading className="text-base sm:text-xl font-black text-[color:var(--ink)] tracking-tight leading-tight min-w-0">{name}</Heading>
          {badges && <div className="inline-flex items-center gap-1.5 max-w-full flex-wrap">{badges}</div>}
        </div>
        {description && <p className="text-xs font-medium text-[color:var(--ink-2)] leading-relaxed max-w-3xl line-clamp-3 sm:line-clamp-none">{description}</p>}
        {meta && <div className="flex items-center gap-2.5 text-xs text-[color:var(--ink-2)] font-semibold flex-wrap">{meta}</div>}
      </div>
    </div>
  );
}

/** Pill used beside the name: brand, success, neutral, or warning. */
export function BannerBadge({ tone = 'brand', children }: { tone?: 'brand' | 'success' | 'neutral' | 'warning'; children: React.ReactNode }) {
  if (tone === 'success') {
    return <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 tag-pill font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-none inline-flex items-center gap-1 shadow-2xs whitespace-nowrap shrink-0">{children}</span>;
  }
  if (tone === 'neutral') {
    return <span className="bg-slate-50 text-slate-700 border border-slate-300 tag-pill font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-none inline-flex items-center gap-1 shadow-2xs whitespace-nowrap shrink-0">{children}</span>;
  }
  if (tone === 'warning') {
    return <span className="bg-amber-50 text-amber-800 border border-amber-300 tag-pill font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-none inline-flex items-center gap-1 shadow-2xs whitespace-nowrap shrink-0">{children}</span>;
  }
  return (
    <span className="bg-white text-[color:var(--t-700)] border border-[color:var(--t-200)] tag-pill font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-none inline-flex items-center gap-1 shadow-2xs whitespace-nowrap shrink-0">{children}</span>
  );
}

/** KPI strip: one compact row, same height as the banner buttons (h-11). */
export function BannerKpis({ items }: { items: { value: React.ReactNode; label: string }[] }) {
  return (
    <div className="flex items-stretch w-full sm:w-auto sm:h-9 bg-white border border-[color:var(--t-200)] rounded-none shadow-2xs">
      {items.map((k, i) => (
        <div key={k.label} className={`flex-1 sm:flex-none flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-0 min-w-0 ${i > 0 ? 'border-l border-[color:var(--t-100)]' : ''}`}>
          <span className="banner-12 font-extrabold text-[color:var(--ink)] leading-none tabular-nums">{k.value}</span>
          <span className="banner-12 font-bold text-[color:var(--t-600)] uppercase tracking-wider leading-tight text-center">{k.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Inline h-11 labelled dropdown used in single-row filter bars (library, pharmacies, packages). */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  children,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options?: Array<{ value: string; label: string }>;
  children?: React.ReactNode;
  className?: string;
}) {
  const renderedChildren = options
    ? options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))
    : children;
  const optionNodes = React.Children.toArray(renderedChildren) as React.ReactElement<{ value: string; children: React.ReactNode }>[];
  const selectedOption = optionNodes.find(opt => opt && React.isValidElement(opt) && String(opt.props?.value) === String(value));
  const displayLabel = selectedOption?.props?.children ?? value;

  return (
    <div className={`filter-select-box relative flex items-center bg-white border border-slate-300 pl-3.5 pr-3 h-10 min-w-0 focus-within:border-[color:var(--t-600)] focus-within:bg-white focus-within:ring-1 focus-within:ring-[color:var(--t-600)] transition-colors rounded-none shadow-2xs ${className || 'w-full sm:w-auto sm:min-w-[200px]'}`}>
      <span className="text-2xs font-black uppercase tracking-wider text-slate-500 shrink-0 select-none mr-2 whitespace-nowrap leading-none flex items-center h-full">{label}:</span>
      <span className="flex-1 text-xs font-bold text-[color:var(--ink)] truncate pr-2 select-none leading-none flex items-center h-full">{displayLabel}</span>
      <ChevronDown className="h-3.5 w-3.5 text-slate-500 pointer-events-none shrink-0" aria-hidden="true" />
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        aria-label={label}
      >
        {renderedChildren}
      </select>
    </div>
  );
}
