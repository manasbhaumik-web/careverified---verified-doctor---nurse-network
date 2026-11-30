import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, LifeBuoy, Search, X } from 'lucide-react';
import { useTr } from '../../locale';
import type { DashboardTab } from './DashboardHeader';

export interface WorkspaceNavDockProps<T extends string = string> {
  tabs?: DashboardTab<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  tabsLabel?: string;
  onOpenHelp?: () => void;
  helpActive?: boolean;
  helpTitle?: string;
  helpCount?: number;
  helpButtonId?: string;
  heroCollapsed?: boolean;
  onToggleHeroCollapsed?: () => void;
  searchPlaceholder?: string;
  /** When true (Hero collapsed), renders as a full-width edge-to-edge sticky Navigation Bar under the top header. */
  dockedBar?: boolean;
}

/**
 * Sample 1 — Kinetic Sliding Pill Dock + Integrated Quick-Find (⌘K / Ctrl+K)
 * Shared 2-tier navigation deck for all non-Admin User Workspaces.
 */
export default function WorkspaceNavDock<T extends string = string>({
  tabs = [],
  activeTab,
  onTabChange,
  tabsLabel,
  onOpenHelp,
  helpActive = false,
  helpTitle,
  helpCount = 0,
  helpButtonId,
  heroCollapsed = false,
  onToggleHeroCollapsed,
  searchPlaceholder,
  dockedBar = false,
}: WorkspaceNavDockProps<T>) {
  const tx = useTr();
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [slider, setSlider] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const activeGroupTab = useMemo(
    () => (tabs.length > 0 ? (tabs.find((t) => t.id === activeTab) ?? tabs[0]) : undefined),
    [tabs, activeTab]
  );

  // Measure active primary tab for smooth sliding white pill indicator
  const syncSlider = () => {
    if (helpActive || !activeGroupTab || !trackRef.current) {
      setSlider((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const btn = tabRefs.current[String(activeGroupTab.id)];
    if (!btn) return;
    setSlider({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      visible: true,
    });
  };

  useLayoutEffect(() => {
    syncSlider();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, helpActive, tabs.length, dockedBar]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncSlider());
    ro.observe(el);
    window.addEventListener('resize', syncSlider);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSlider);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, helpActive, tabs.length]);

  // Global Cmd+K / Ctrl+K shortcut focuses Quick-Find
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  // Close Quick-Find dropdown on outside click
  useEffect(() => {
    if (!searchOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [searchOpen]);

  // Flatten all workspace destinations for instant Quick-Find jumping
  const searchableItems = useMemo(() => {
    const list: Array<{
      key: string;
      groupId: T;
      groupLabel: string;
      subId?: string;
      label: string;
      description?: string;
      icon: React.ComponentType<{ className?: string }>;
      onSelect: () => void;
    }> = [];

    for (const grp of tabs) {
      if (grp.subItems && grp.subItems.length > 0) {
        for (const sub of grp.subItems) {
          list.push({
            key: `${String(grp.id)}:${sub.id}`,
            groupId: grp.id,
            groupLabel: grp.label,
            subId: sub.id,
            label: sub.label,
            description: sub.description,
            icon: sub.icon || grp.icon,
            onSelect: () => {
              if (grp.onSubTabChange) {
                grp.onSubTabChange(sub.id);
              } else {
                onTabChange?.(grp.id);
              }
            },
          });
        }
      } else {
        list.push({
          key: String(grp.id),
          groupId: grp.id,
          groupLabel: grp.label,
          label: grp.label,
          description: grp.summary,
          icon: grp.icon,
          onSelect: () => onTabChange?.(grp.id),
        });
      }
    }
    return list;
  }, [tabs, onTabChange]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 8);
    return searchableItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.groupLabel.toLowerCase().includes(q) ||
          (item.description && item.description.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [searchableItems, query]);

  const handleSelectSearch = (item: (typeof searchableItems)[number]) => {
    item.onSelect();
    setQuery('');
    setSearchOpen(false);
  };

  return (
    <nav
      aria-label={tabsLabel || tx('Workspace sections')}
      className={
        dockedBar
          ? 'sticky top-16 z-30 w-full bg-white border-b border-slate-300 shadow-sm'
          : 'bg-white border border-slate-300 shadow-md relative'
      }
    >
      {/* Row 1: Recessed Sliding Primary Track + Quick-Find (⌘K) + Utility Controls */}
      <div className="border-b border-slate-200 bg-white">
        <div
          role="tablist"
          aria-label={tabsLabel || tx('Workspace groups')}
          className={
            dockedBar
              ? 'page-w mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5 py-2'
              : 'flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5'
          }
        >
        {/* Sliding Primary Group Track (Pale Brand Tint + Solid Brand Active Slider) */}
        <div
          ref={trackRef}
          className="relative inline-flex flex-wrap items-center gap-0.5 bg-[color:var(--t-50)] border border-[color:var(--t-200)] p-1"
        >
          {slider.visible && (
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-0 bg-[color:var(--t-600)] shadow-2xs transition-[transform,width] duration-200 ease-out pointer-events-none"
              style={{
                width: `${slider.width}px`,
                transform: `translateX(${slider.left}px)`,
              }}
            />
          )}

          {tabs.map((tab) => {
            const isSelected = !helpActive && activeGroupTab?.id === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={String(tab.id)}
                ref={(el) => {
                  tabRefs.current[String(tab.id)] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${String(tab.id)}`}
                aria-selected={isSelected}
                onClick={() => onTabChange?.(tab.id)}
                className={`relative z-10 px-3.5 sm:px-4 min-h-[34px] text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer !border-0 bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
                  isSelected
                    ? 'text-white font-bold'
                    : 'text-slate-800 hover:text-[color:var(--t-700)] font-semibold'
                }`}
              >
                <TabIcon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isSelected ? 'text-white' : 'text-[color:var(--t-600)]'
                  }`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.count !== undefined && Number(tab.count) > 0 && (
                  <span
                    className={`text-2xs font-mono font-bold px-1.5 py-0.5 leading-none tabular-nums ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[color:var(--t-800)] border border-[color:var(--t-200)]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Integrated Quick-Find + Help & Support + Hide Banner */}
        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[220px]">
          {searchableItems.length > 0 && (
            <div ref={searchBoxRef} className="relative flex-1 max-w-[260px] hidden sm:block">
              <Search
                className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                data-compact-input="true"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredItems.length > 0) {
                    e.preventDefault();
                    handleSelectSearch(filteredItems[0]);
                  }
                }}
                placeholder={searchPlaceholder || tx('Quick jump…')}
                aria-label={tx('Quick jump to workspace section')}
                className="w-full !h-[36px] !min-h-[36px] pl-8 pr-11 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 text-xs text-slate-800 placeholder:text-slate-500 transition-colors"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={tx('Clear quick jump')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs font-mono font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 leading-none pointer-events-none"
                >
                  ⌘K
                </span>
              )}

              {/* Quick-Find Popover Results */}
              {searchOpen && (
                <div
                  role="listbox"
                  aria-label={tx('Quick jump destinations')}
                  className="absolute right-0 top-full mt-1.5 w-80 bg-white border border-slate-300 shadow-lg z-50 divide-y divide-slate-100 max-h-72 overflow-y-auto"
                >
                  {filteredItems.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-slate-500">
                      {tx('No matching workspace section.')}
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const ItemIcon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="option"
                          onClick={() => handleSelectSearch(item)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-[color:var(--t-50)] transition-colors flex items-start gap-2.5 cursor-pointer"
                        >
                          <span className="w-7 h-7 shrink-0 bg-slate-100 text-[color:var(--t-700)] flex items-center justify-center mt-0.5">
                            <ItemIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 truncate">{item.label}</span>
                              <span className="text-2xs font-semibold text-slate-500 shrink-0">
                                {item.groupLabel}
                              </span>
                            </span>
                            {item.description && (
                              <span className="block text-xs text-slate-500 truncate mt-0.5">
                                {item.description}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {onOpenHelp && (
            <button
              type="button"
              role="tab"
              id={helpButtonId}
              aria-selected={helpActive}
              onClick={onOpenHelp}
              className={`px-3 min-h-[36px] text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer border ${
                helpActive
                  ? 'bg-[color:var(--t-600)] text-white !border-[color:var(--t-700)] font-bold'
                  : 'bg-slate-50 hover:bg-[color:var(--t-50)] text-slate-700 hover:text-[color:var(--t-800)] !border-slate-300 hover:!border-[color:var(--t-300)] font-semibold'
              }`}
              title={helpTitle || tx('Help & Support')}
            >
              <LifeBuoy
                className={`h-3.5 w-3.5 ${helpActive ? 'text-white' : 'text-[color:var(--t-600)]'}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{tx('Help')}</span>
              {helpCount > 0 && (
                <span
                  className={`text-2xs font-mono font-bold px-1.5 py-0.5 leading-none tabular-nums ${
                    helpActive ? 'bg-white text-[color:var(--t-800)]' : 'bg-[color:var(--t-600)] text-white'
                  }`}
                >
                  {helpCount}
                </span>
              )}
            </button>
          )}

          {onToggleHeroCollapsed && (
            <button
              type="button"
              onClick={onToggleHeroCollapsed}
              aria-expanded={!heroCollapsed}
              aria-label={heroCollapsed ? tx('Show profile banner') : tx('Hide profile banner')}
              title={heroCollapsed ? tx('Show profile banner') : tx('Hide profile banner')}
              className="px-2.5 min-h-[36px] text-xs font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer border bg-slate-50 hover:bg-[color:var(--t-50)] text-slate-700 hover:text-[color:var(--t-800)] !border-slate-300 hover:!border-[color:var(--t-300)]"
            >
              {heroCollapsed ? (
                <ChevronDown className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
              )}
              <span className="hidden lg:inline whitespace-nowrap">
                {heroCollapsed ? tx('Banner') : tx('Hide')}
              </span>
            </button>
          )}
        </div>
        </div>
      </div>

      {/* Row 2: Borderless Crisp Underline Sub-Navigation Rail */}
      {!helpActive && activeGroupTab?.subItems && activeGroupTab.subItems.length > 0 && (
        <div className="bg-slate-50/85">
          <div
            className={
              dockedBar
                ? 'page-w mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center gap-1'
                : 'px-3 sm:px-4 flex flex-wrap items-center gap-1'
            }
          >
          {activeGroupTab.subItems.map((sub) => {
            const SubIcon = sub.icon;
            const isSubActive = activeGroupTab.activeSubTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => activeGroupTab.onSubTabChange?.(sub.id)}
                className={`px-3 min-h-[40px] text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer !border-0 !border-b-2 -mb-px bg-transparent ${
                  isSubActive
                    ? '!border-b-[color:var(--t-600)] text-[color:var(--t-700)] font-extrabold'
                    : '!border-b-transparent text-slate-600 hover:text-slate-900 font-semibold'
                }`}
              >
                {SubIcon && (
                  <SubIcon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isSubActive ? 'text-[color:var(--t-600)]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="whitespace-nowrap">{sub.label}</span>
                {sub.count !== undefined && Number(sub.count) > 0 && (
                  <span
                    className={`text-2xs font-mono font-bold px-1.5 py-0.5 leading-none tabular-nums ${
                      isSubActive
                        ? 'bg-[color:var(--t-100)] text-[color:var(--t-800)]'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {sub.count}
                  </span>
                )}
              </button>
            );
          })}
          </div>
        </div>
      )}
    </nav>
  );
}
