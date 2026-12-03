import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Puzzle,
  Download,
  Search,
  Trash2,
  X,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';
import { useTr } from '../../locale';
import WorkspaceHeader from '../../shared/ui/WorkspaceHeader';
import { BannerBadge } from '../../shared/ui/DashboardHeader';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

export interface AdminPackagesTabProps {
  packageSearch: string;
  setPackageSearch: React.Dispatch<React.SetStateAction<string>>;
  packageCategoryFilter: string;
  setPackageCategoryFilter: React.Dispatch<React.SetStateAction<string>>;
  packageSubTab: 'all' | 'installed' | 'available';
  adminPackages: any[];
  getPkgName: (pkg: any) => string;
  getPkgDesc: (pkg: any) => string;
  getPkgAuthor: (pkg: any) => string;
  getPkgVersion: (pkg: any) => string;
  getPkgEnabled: (pkg: any) => boolean;
  getPkgCategory: (pkg: any) => string;
  getPkgIcon: (pkg: any) => any;
  handleTogglePackage: (pkg: any) => void;
  handleUninstallPackage: (pkg: any) => void;
  renderIcon: (icon: any, className?: string) => React.ReactNode;
}

export const AdminPackagesTab: React.FC<AdminPackagesTabProps> = ({
  packageSearch,
  setPackageSearch,
  packageCategoryFilter,
  setPackageCategoryFilter,
  packageSubTab,
  adminPackages,
  getPkgName,
  getPkgDesc,
  getPkgAuthor,
  getPkgVersion,
  getPkgEnabled,
  getPkgCategory,
  getPkgIcon,
  handleTogglePackage,
  handleUninstallPackage,
  renderIcon,
}) => {
  const tx = useTr();
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const [statusFilter, setStatusFilter] = useState<'any' | 'published' | 'draft'>('any');
  const [openId, setOpenId] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // The ⋯ menus are <details>: close them on a click elsewhere or on Escape.
  useEffect(() => {
    const closeAll = (except?: EventTarget | null) =>
      panelRef.current?.querySelectorAll('details[open]').forEach((d) => {
        if (!except || !d.contains(except as Node)) d.removeAttribute('open');
      });
    const onDown = (e: PointerEvent) => closeAll(e.target);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAll(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  const q = packageSearch.toLowerCase().trim();
  const matchesSearch = (p: any) =>
    !q || [getPkgName(p), getPkgDesc(p), getPkgAuthor(p), getPkgVersion(p)].some((v) => String(v || '').toLowerCase().includes(q));
  const matchesStatus = (p: any, s = statusFilter) => s === 'any' || (s === 'published') === getPkgEnabled(p);
  const matchesCategory = (p: any, c = packageCategoryFilter) => c === 'All' || getPkgCategory(p) === c;

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(adminPackages.map((p) => getPkgCategory(p)).filter(Boolean))).sort()],
    [adminPackages],
  );
  // Each chip counts what it would show with the other filters kept.
  const categoryCount = (c: string) => adminPackages.filter((p) => matchesSearch(p) && matchesStatus(p) && matchesCategory(p, c)).length;
  const statusCount = (s: 'any' | 'published' | 'draft') => adminPackages.filter((p) => matchesSearch(p) && matchesCategory(p) && matchesStatus(p, s)).length;
  const shown = adminPackages.filter((p) => matchesSearch(p) && matchesCategory(p) && matchesStatus(p));

  const published = adminPackages.filter((p) => getPkgEnabled(p)).length;
  const drafts = adminPackages.length - published;

  // Codes are stored as e.g. "PKG-EXEC-01"; only a bare number reads as a version.
  const codeOf = (p: any) => {
    const v = String(getPkgVersion(p) || '');
    return /^\d/.test(v) ? `v${v}` : v;
  };
  const priceOf = (p: any) => {
    const n = Number((p as any).priceMyr);
    return Number.isFinite(n) && (p as any).priceMyr !== null && (p as any).priceMyr !== undefined ? `RM ${n.toLocaleString('en-MY')}` : null;
  };

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Package', 'Code', 'Hospital', 'Category', 'Price (MYR)', 'Status'];
    const rows = shown.map((p) => [getPkgName(p), codeOf(p), getPkgAuthor(p), getPkgCategory(p), (p as any).priceMyr ?? '', getPkgEnabled(p) ? 'Published' : 'Draft'].map(esc).join(','));
    const blob = new Blob([[head.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `medical_packages_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  };

  const chip = (on: boolean) =>
    `min-h-[36px] px-3 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
      on
        ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold'
        : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
    }`;

  return (
        <div ref={panelRef} id="panel-packages" role="tabpanel" aria-labelledby="tab-packages" tabIndex={0} className="space-y-5 animate-fade-in text-slate-800">
          <WorkspaceHeader
            icon={Puzzle}
            eyebrow={tx('Partner hospitals · Patient catalogue')}
            title={tx('Medical packages')}
            description={tx('Health-screening and treatment packages from partner hospitals. Publishing a package lists it for patients under Services, Medical Packages. It does not add anything to the menu.')}
            badges={<BannerBadge tone="brand">{tx('Board control')}</BannerBadge>}
          />

          {packageSubTab === 'installed' && (
            <div className="space-y-4">
              <section aria-label={tx('Packages at a glance')} className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
                <div className="bg-white px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">{tx('Packages')}</p>
                  <p className="text-2xl font-bold tracking-tight text-[color:var(--ink)] tabular-nums">{adminPackages.length}</p>
                  <p className="text-xs text-slate-600">{tx('Across all partner hospitals')}</p>
                </div>
                <div className="bg-white px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">{tx('Published')}</p>
                  <p className="text-2xl font-bold tracking-tight text-emerald-800 tabular-nums">{published}</p>
                  <p className="text-xs text-slate-600">{tx('Visible to patients')}</p>
                </div>
                <div className="bg-white px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">{tx('Drafts')}</p>
                  <p className="text-2xl font-bold tracking-tight text-[color:var(--ink)] tabular-nums">{drafts}</p>
                  <p className="text-xs text-slate-600">{tx('Hidden until published')}</p>
                </div>
              </section>

              <section aria-label={tx('Packages')} className="bg-white border border-[color:var(--t-200)] shadow-xs">
                <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <label htmlFor="package-search" className="sr-only">{tx('Search packages')}</label>
                      <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                      <input
                        id="package-search"
                        type="search"
                        value={packageSearch}
                        onChange={(e) => setPackageSearch(e.target.value)}
                        placeholder={tx('Search packages, codes or hospitals')}
                        className="w-full pl-10 pr-9 h-11 bg-white border border-[color:var(--t-200)] text-sm text-[color:var(--ink)] placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)] transition-colors"
                      />
                      {packageSearch && (
                        <button type="button" onClick={() => setPackageSearch('')} aria-label={tx('Clear search')} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={exportCsv}
                      disabled={shown.length === 0}
                      className="h-11 inline-flex items-center justify-center gap-2 px-4 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-slate-800 font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title={tx('Download the packages in this list as a CSV file')}
                    >
                      <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      {tx('Export CSV')}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Filter by category')}>
                    <span className="text-xs font-semibold text-slate-600 w-16">{tx('Category')}</span>
                    {categories.map((c) => (
                      <button key={c} type="button" aria-pressed={packageCategoryFilter === c} onClick={() => setPackageCategoryFilter(c)} className={chip(packageCategoryFilter === c)}>
                        {c === 'All' ? tx('All') : c}
                        <span className="tabular-nums opacity-80">{categoryCount(c)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Filter by status')}>
                    <span className="text-xs font-semibold text-slate-600 w-16">{tx('Status')}</span>
                    {([['any', tx('Any')], ['published', tx('Published')], ['draft', tx('Draft')]] as const).map(([id, label]) => (
                      <button key={id} type="button" aria-pressed={statusFilter === id} onClick={() => setStatusFilter(id)} className={chip(statusFilter === id)}>
                        {label}
                        <span className="tabular-nums opacity-80">{statusCount(id)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-[color:var(--t-200)] text-slate-600 font-semibold [&>th]:normal-case [&>th]:tracking-normal">
                        <th scope="col" className="px-4 py-2.5">{tx('Package')}</th>
                        <th scope="col" className="px-4 py-2.5">{tx('Hospital')}</th>
                        <th scope="col" className="px-4 py-2.5">{tx('Category')}</th>
                        <th scope="col" className="px-4 py-2.5 text-right">{tx('Price')}</th>
                        <th scope="col" className="px-4 py-2.5">{tx('Status')}</th>
                        <th scope="col" className="px-4 py-2.5">{tx('For patients')}</th>
                        <th scope="col" className="px-4 py-2.5"><span className="sr-only">{tx('Actions')}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {shown.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-10 text-center">
                            <Search className="h-6 w-6 text-slate-400 mx-auto mb-2" aria-hidden="true" />
                            <p className="text-sm font-bold text-slate-800">
                              {adminPackages.length === 0 ? tx('No packages yet.') : tx('No packages match these filters.')}
                            </p>
                            {adminPackages.length > 0 && (
                              <button type="button" onClick={() => { setPackageSearch(''); setPackageCategoryFilter('All'); setStatusFilter('any'); }} className="mt-2 text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">
                                {tx('Show all packages')}
                              </button>
                            )}
                          </td>
                        </tr>
                      ) : (
                        shown.map((pkg) => {
                          const isEnabled = getPkgEnabled(pkg);
                          const pkgName = getPkgName(pkg);
                          const price = priceOf(pkg);
                          const open = openId === pkg.id;
                          return (
                            <React.Fragment key={pkg.id}>
                              <tr className={`transition-colors ${open ? 'bg-[color:var(--t-50)]' : 'hover:bg-slate-50'} ${isEnabled ? '' : 'text-slate-600'}`}>
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    onClick={() => setOpenId(open ? null : pkg.id)}
                                    aria-expanded={open}
                                    aria-controls={`pkg-detail-${pkg.id}`}
                                    className="group flex items-start gap-2 text-left cursor-pointer"
                                  >
                                    <ChevronDown className={`h-4 w-4 mt-0.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                                    <span className="min-w-0">
                                      <span className="block text-sm font-bold text-slate-900 group-hover:text-[color:var(--t-700)]">{pkgName}</span>
                                      <span className="block text-xs font-mono text-slate-600">{codeOf(pkg)}</span>
                                    </span>
                                  </button>
                                </td>
                                <td className="px-4 py-3 text-slate-800">{getPkgAuthor(pkg)}</td>
                                <td className="px-4 py-3 text-slate-800 whitespace-nowrap">{getPkgCategory(pkg)}</td>
                                <td className="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap text-slate-900">{price ?? <span className="font-normal text-slate-500">{tx('No price')}</span>}</td>
                                <td className="px-4 py-3">
                                  <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${isEnabled ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>
                                    {isEnabled ? tx('Published') : tx('Draft')}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => handleTogglePackage(pkg.id)}
                                      role="switch"
                                      aria-checked={isEnabled}
                                      aria-label={`${isEnabled ? tx('Unpublish') : tx('Publish')} ${pkgName}`}
                                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-600)] ${
                                        isEnabled ? 'bg-[color:var(--t-600)] border-[color:var(--t-600)]' : 'bg-slate-200 border-slate-300'
                                      }`}
                                    >
                                      <span className={`pointer-events-none absolute top-0.5 left-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-xs transition-transform duration-150 ${isEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                                    </button>
                                    <span className="text-xs font-semibold text-slate-700">{isEnabled ? tx('Listed') : tx('Hidden')}</span>
                                  </label>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {pkg.isRemovable ? (
                                    <details className="relative inline-block text-left">
                                      <summary aria-label={tx('More actions for {name}', { name: pkgName })} className="list-none [&::-webkit-details-marker]:hidden h-9 w-9 inline-flex items-center justify-center border border-[color:var(--t-200)] bg-white hover:border-[color:var(--t-400)] cursor-pointer">
                                        <MoreHorizontal className="h-4 w-4 text-slate-600" aria-hidden="true" />
                                      </summary>
                                      <div className="absolute right-0 mt-1 z-20 w-48 bg-white border border-[color:var(--t-200)] shadow-lg py-1">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            (e.currentTarget as HTMLElement).closest('details')?.removeAttribute('open');
                                            setModal({
                                              title: tx('Remove {name}?', { name: pkgName }),
                                              description: tx('Patients will no longer see this package, and this cannot be undone. To hide it for now, switch it to Hidden instead.'),
                                              tone: 'danger',
                                              confirmLabel: tx('Remove package'),
                                              onConfirm: () => handleUninstallPackage(pkg.id),
                                            });
                                          }}
                                          className="w-full text-left px-3 py-2 hover:bg-red-50 cursor-pointer text-xs font-semibold text-red-800 inline-flex items-center gap-1.5"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                          {tx('Remove package')}
                                        </button>
                                      </div>
                                    </details>
                                  ) : (
                                    <span className="text-xs text-slate-500 whitespace-nowrap">{tx('Core module')}</span>
                                  )}
                                </td>
                              </tr>
                              {open && (
                                <tr id={`pkg-detail-${pkg.id}`} className="bg-[color:var(--t-50)]">
                                  <td colSpan={7} className="px-4 pb-4 pt-0">
                                    <p className="pl-6 text-xs text-slate-700 leading-relaxed max-w-3xl">{getPkgDesc(pkg) || tx('No description given.')}</p>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <p className="text-xs text-slate-600">{tx('Open a package to read its description. Remove is under ⋯, so a package is never deleted from the list in one click.')}</p>
            </div>
          )}
          <AdminActionModal config={modal} onClose={() => setModal(null)} />
        </div>
  );
};

export default AdminPackagesTab;
