import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Heart, Trash2, Stethoscope, MapPin, Star, ShieldCheck, MessageSquare, CalendarRange, CheckCircle2, AlertTriangle, Search, X, ArrowRight
} from 'lucide-react';
import { DoctorProfile, NurseProfile, UserRole, VerificationStatus } from '../../types';
import { formatMoney, useTr } from '../../locale';
import { requestConversationWith } from '../../domains/telemedicine/SecureMessenger';
import { FilterSelect } from '../../shared/ui/DashboardHeader';
import { UserAvatar } from '../../avatars';
import { ViewToggle, useDirectoryView } from '../../shared/ui/ViewToggle';

type Pro = DoctorProfile | NurseProfile;

interface SavedTabProps {
  /** Practitioners the patient has already booked and paid for: their care team. */
  careTeam?: Pro[];
  /** Practitioners the patient bookmarked to book later. */
  savedProfessionals: Pro[];
  /** Optional full list of verified practitioners for quick-adding to Care Team. */
  allProfessionals?: Pro[];
  onRemoveSaved: (id: string) => void;
  /** Puts a practitioner into saved list (Bookmark / Undo). */
  onRestoreSaved?: (id: string) => void;
  onNavigateToMessages: () => void;
  onSelectProfessional: (id: string) => void;
  onVerifyCredentials: (p: Pro) => void;
  /** Opens the practitioner directory. */
  onFindProviders?: () => void;
  hideHeader?: boolean;
}

/** From the practitioner's record, never assumed: only a currently verified practitioner is called verified. */
function Standing({ p }: { p: Pro }) {
  const tx = useTr();
  const isDoc = p.role === UserRole.DOCTOR;
  const verified = p.verificationStatus === VerificationStatus.VERIFIED;
  return verified ? (
    <span className={`app-badge ${isDoc ? 'badge-brand' : 'badge-success'}`}>
      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
      {isDoc ? tx('MMC Registered Specialist') : tx('LJM Certified Nurse')}
    </span>
  ) : (
    <span className="app-badge badge-warning">
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      {tx('Pending Verification')}
    </span>
  );
}

/** One practitioner as a list row; on phones the actions wrap under the details. */
function PersonRow({ p, actions, onOpen }: { p: Pro; actions: React.ReactNode; onOpen: () => void; key?: React.Key }) {
  const tx = useTr();
  return (
    <li className="p-3 sm:px-5 sm:py-3.5 grid grid-cols-[44px_minmax(0,1fr)] lg:grid-cols-[48px_minmax(0,1.6fr)_minmax(0,1.6fr)_auto] gap-x-3 lg:gap-x-4 gap-y-2 items-center">
      <span className="h-11 w-11 lg:h-12 lg:w-12 rounded-full overflow-hidden bg-[color:var(--t-100)] border-2 border-[color:var(--t-200)] self-start lg:self-center">
        <UserAvatar src={p.avatar} role={p.role === UserRole.DOCTOR ? 'doctor' : 'nurse'} alt="" className="w-full h-full object-cover" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button type="button" onClick={onOpen} className="text-left text-sm font-bold text-slate-900 hover:text-[color:var(--t-700)] hover:underline cursor-pointer leading-snug">{p.name}</button>
          <Standing p={p} />
        </div>
        <p className="text-xs font-semibold text-[color:var(--t-700)]">{tx(p.specialization)}</p>
      </div>
      <div className="col-span-2 lg:col-span-1 min-w-0 text-xs text-slate-700 space-y-0.5">
        <p className="flex items-center gap-1.5 min-w-0"><MapPin className="h-3.5 w-3.5 text-[color:var(--t-600)] shrink-0" aria-hidden="true" /><span className="truncate">{p.practiceAddress || tx(p.city)}</span></p>
        <p>
          {tx('{n} yrs exp', { n: p.experienceYears })}
          {p.rating > 0 ? <> · ★ {p.rating.toFixed(1)}</> : null}
          {' · '}<span className="font-semibold text-slate-900">RM {p.fee}{p.role === UserRole.NURSE ? ' / hr' : ''}</span>
          {p.licenseNumber ? <> · <span className="font-mono">{p.licenseNumber}</span></> : null}
        </p>
      </div>
      <div className="col-span-2 lg:col-span-1 flex flex-wrap items-center justify-end gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-[color:var(--t-100)]">
        {actions}
      </div>
    </li>
  );
}

export default function SavedTab({
  careTeam = [],
  savedProfessionals,
  allProfessionals = [],
  onRemoveSaved,
  onRestoreSaved,
  onNavigateToMessages,
  onSelectProfessional,
  onVerifyCredentials,
  onFindProviders,
  hideHeader = false,
}: SavedTabProps) {
  const tx = useTr();
  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('all');
  const [city, setCity] = useState('all');
  const [sort, setSort] = useState<'rating' | 'experience' | 'fee_asc' | 'fee_desc'>('rating');
  const [view, setView] = useDirectoryView('care_team_view');
  const listBox = 'bg-white border border-[color:var(--t-200)] divide-y divide-[color:var(--t-100)]';

  // The server only lets you message practitioners you have booked or consulted: ask it, so a button never promises more
  const [messageable, setMessageable] = useState<Set<string> | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/chats/threads').then(r => r.json()).then(d => {
      if (live && d?.status === 'success') setMessageable(new Set((d.data as { id: string }[]).map(t => t.id)));
    }).catch(() => { /* leave the buttons conservative */ });
    return () => { live = false; };
  }, []);

  const message = (id: string) => { requestConversationWith(id); onNavigateToMessages(); };

  // Removing is instant but not final: for a few seconds the patient can put the person back
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);
  const remove = (p: Pro) => { onRemoveSaved(p.id); if (onRestoreSaved) setUndo({ id: p.id, name: p.name }); };

  const teamIds = useMemo(() => new Set(careTeam.map(p => p.id)), [careTeam]);
  const savedOnly = useMemo(() => savedProfessionals.filter(p => !teamIds.has(p.id)), [savedProfessionals, teamIds]);
  const combinedPool = useMemo(() => {
    const base = [...careTeam, ...savedOnly];
    return base.length > 0 ? base : allProfessionals;
  }, [careTeam, savedOnly, allProfessionals]);

  const specialties = useMemo(
    () => Array.from(new Set(combinedPool.map(p => p.specialization).filter(Boolean))).sort(),
    [combinedPool]
  );
  const cities = useMemo(
    () => Array.from(new Set(combinedPool.map(p => p.city).filter(Boolean))).sort(),
    [combinedPool]
  );

  const filterAndSort = (list: Pro[]) =>
    list
      .filter(p => {
        if (specialty !== 'all' && p.specialization !== specialty) return false;
        if (city !== 'all' && p.city !== city) return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          const hay = `${p.name} ${p.specialization || ''} ${p.city || ''} ${p.practiceAddress || ''} ${p.licenseNumber || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === 'fee_asc') return (a.fee || 0) - (b.fee || 0);
        if (sort === 'fee_desc') return (b.fee || 0) - (a.fee || 0);
        if (sort === 'experience') return (b.experienceYears || 0) - (a.experienceYears || 0);
        return (b.rating || 0) - (a.rating || 0);
      });

  const filteredCareTeam = filterAndSort(careTeam);
  const filteredSaved = filterAndSort(savedOnly);
  const savedIdSet = useMemo(() => new Set(savedProfessionals.map(p => p.id)), [savedProfessionals]);
  const suggestedProviders = useMemo(
    () => filterAndSort(allProfessionals.filter(p => !teamIds.has(p.id) && !savedIdSet.has(p.id))).slice(0, 6),
    [allProfessionals, teamIds, savedIdSet, query, specialty, city, sort]
  );

  const hasFilters = Boolean(query.trim() || specialty !== 'all' || city !== 'all');
  const totalCareCount = careTeam.length + savedOnly.length;
  const shownCareCount = filteredCareTeam.length + filteredSaved.length;

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const itemVariants = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } } };

  return (
    <div className="space-y-5" id="patient-saved-tab-root">
      {!hideHeader && (
        <div className="border-b border-[color:var(--t-200)] pb-4">
          <h3 className="font-display font-black text-xl text-[color:var(--ink)] tracking-tight flex items-center gap-2">
            <Heart className="h-5 w-5 text-rose-500 fill-rose-500" aria-hidden="true" />
            {tx('Your care team')}
          </h3>
          <p className="text-xs text-slate-600 font-medium mt-1">{tx('The doctors and nurses you have seen, and others you saved to book later.')}</p>
        </div>
      )}

      {/* Unified Single-Row h-11 Filter Control Bar */}
      <section aria-label={tx('Filter care team')} className="bg-white border border-slate-200/90 rounded-none p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-[999_1_300px] min-w-[min(100%,300px)]">
            <label htmlFor="care-team-search" className="sr-only">{tx('Search care team')}</label>
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="care-team-search"
              type="text"
              placeholder={tx('Search your care team or recommended specialists by name, specialty, or city…')}
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="w-full pl-10 pr-9 h-11 bg-[color:var(--t-bg)] border border-[color:var(--t-200)] rounded-none text-xs font-medium text-[color:var(--ink)] placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] focus:bg-white transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={tx('Clear search query')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Inline Dropdown Controls */}
          <div className="flex flex-wrap items-center gap-2.5 flex-auto max-w-full">
            <FilterSelect label={tx('Specialty')} value={specialty} onChange={setSpecialty}>
              <option value="all">{tx('All Specialties ({n})', { n: specialties.length })}</option>
              {specialties.map(s => <option key={s} value={s}>{tx(s)}</option>)}
            </FilterSelect>

            <FilterSelect label={tx('City')} value={city} onChange={setCity}>
              <option value="all">{tx('All Cities ({n})', { n: cities.length })}</option>
              {cities.map(c => <option key={c} value={c}>{tx(c)}</option>)}
            </FilterSelect>

            <FilterSelect label={tx('Sort by')} value={sort} onChange={v => setSort(v as any)}>
              <option value="rating">{tx('Highest Rated')}</option>
              <option value="experience">{tx('Most Experienced')}</option>
              <option value="fee_asc">{tx('Fee: Low to High')}</option>
              <option value="fee_desc">{tx('Fee: High to Low')}</option>
            </FilterSelect>

            {/* Grid / List view switch */}
            <ViewToggle value={view} onChange={setView} className="ml-auto" />
          </div>
        </div>

        {/* Active Filter Summary & Result Counter Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[color:var(--t-100)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 tabular-nums" aria-live="polite">
              {totalCareCount > 0 ? (
                <>{tx('Showing')} <strong className="font-black text-[color:var(--ink)]">{shownCareCount}</strong> {tx(totalCareCount === 1 ? 'of {n} care team provider' : 'of {n} care team providers', { n: totalCareCount })}</>
              ) : (
                <>{tx('0 saved providers · Showing')} <strong className="font-black text-[color:var(--ink)]">{suggestedProviders.length}</strong> {tx(suggestedProviders.length === 1 ? 'recommended practitioner' : 'recommended practitioners')}</>
              )}
            </span>
            {specialty !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-700)] tag-pill font-black uppercase tracking-wider">
                {tx('Specialty: ')}{tx(specialty)}
                <button type="button" onClick={() => setSpecialty('all')} className="hover:text-slate-900 cursor-pointer" aria-label={tx('Remove specialty filter')}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {city !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-700)] tag-pill font-black uppercase tracking-wider">
                {tx('City: ')}{tx(city)}
                <button type="button" onClick={() => setCity('all')} className="hover:text-slate-900 cursor-pointer" aria-label={tx('Remove city filter')}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => { setQuery(''); setSpecialty('all'); setCity('all'); }}
              className="text-xs font-bold text-[color:var(--t-700)] hover:text-[color:var(--dark)] underline underline-offset-2 cursor-pointer"
            >
              {tx('Reset Filters')}
            </button>
          )}
        </div>
      </section>

      {/* 1. Doctors and nurses the patient has already seen */}
      {filteredCareTeam.length > 0 && (
        <section aria-labelledby="care-team-seen" className="space-y-4">
          <div className="section-header">
            <div>
              <h3 id="care-team-seen" className="section-header-title">
                <Stethoscope className="h-5 w-5 text-[color:var(--t-600)]" aria-hidden="true" />
                {tx('Doctors & Nurses You Have Seen')}
              </h3>
              <p className="section-header-subtitle">{tx('Book a follow-up consultation or send a direct clinical message.')}</p>
            </div>
            <span className="app-badge badge-brand">
              {tx('{n} Seen', { n: filteredCareTeam.length })}
            </span>
          </div>
          {view === 'list' ? (
            <ul aria-label={tx('Doctors & Nurses You Have Seen')} className={listBox}>
              {filteredCareTeam.map(p => (
                <PersonRow key={p.id} p={p} onOpen={() => onSelectProfessional(p.id)} actions={<>
                  <button type="button" onClick={() => message(p.id)} className="btn btn-sm btn-secondary whitespace-nowrap">
                    <MessageSquare className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" /><span>{tx('Message')}</span>
                  </button>
                  <button type="button" onClick={() => onSelectProfessional(p.id)} className="btn btn-sm btn-primary whitespace-nowrap">
                    <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" /><span>{tx('Book Again')}</span>
                  </button>
                </>} />
              ))}
            </ul>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCareTeam.map(p => (
              <article key={p.id} className="app-card-interactive app-card-equal p-5">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-full overflow-hidden bg-[color:var(--t-100)] border-2 border-[color:var(--t-200)] shrink-0">
                      <UserAvatar src={p.avatar} role={p.role === UserRole.DOCTOR ? 'doctor' : 'nurse'} alt={p.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <Standing p={p} />
                      <h4 className="font-display font-bold text-sm text-slate-900 leading-tight mt-1 truncate" title={p.name}>{p.name}</h4>
                      <p className="text-xs font-semibold text-[color:var(--t-700)] mt-0.5 truncate">{tx(p.specialization)}</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed min-h-[2rem]">
                    {p.bio || tx('Verified clinical practitioner providing continuity of care and follow-up consultations.')}
                  </p>

                  <div className="app-info-box space-y-1.5">
                    <div className="flex justify-between text-slate-600">
                      <span>{tx('Experience:')}</span>
                      <span className="font-semibold text-slate-900">{tx('{n} Years', { n: p.experienceYears })}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{tx('Registration:')}</span>
                      <span className="font-mono text-slate-900">{p.licenseNumber}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 gap-2">
                      <span className="shrink-0">{tx('Practice:')}</span>
                      <span className="font-semibold text-slate-900 truncate text-right">{p.practiceAddress || tx(p.city)}</span>
                    </div>
                  </div>
                </div>
                <div className="app-card-footer mt-4">
                  <button
                    type="button"
                    onClick={() => message(p.id)}
                    className="btn btn-sm btn-secondary whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                    <span>{tx('Message')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectProfessional(p.id)}
                    className="btn btn-sm btn-primary whitespace-nowrap shrink-0"
                  >
                    <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tx('Book Again')}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
          )}
        </section>
      )}

      {undo && (
        <div role="status" className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white text-xs font-semibold pl-4 pr-1 min-h-[48px] flex items-center gap-3 shadow-lg max-w-[calc(100vw-2rem)]">
          <span className="truncate">{tx('Removed {name} from saved.', { name: undo.name })}</span>
          <button
            type="button"
            onClick={() => { onRestoreSaved?.(undo.id); setUndo(null); }}
            className="min-h-[44px] px-4 font-extrabold underline cursor-pointer shrink-0"
          >
            {tx('Undo')}
          </button>
        </div>
      )}

      {/* 2. Bookmarked / Saved for later */}
      <section aria-labelledby="care-team-saved" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 id="care-team-saved" className="font-display font-black text-base text-[color:var(--ink)]">Saved for Later</h3>
            <p className="text-xs text-slate-600">Practitioners you bookmarked for future consultations or home care.</p>
          </div>
          <span className="tag-pill font-bold uppercase px-2 py-0.5 bg-[color:var(--t-50)] text-[color:var(--t-700)] border border-[color:var(--t-200)]">
            {tx('{n} Saved', { n: filteredSaved.length })}
          </span>
        </div>

        {filteredSaved.length === 0 ? (
          <div className="w-full bg-white border border-[color:var(--t-200)] p-8 text-center space-y-3 shadow-2xs">
            <div className="w-10 h-10 mx-auto bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-600)] flex items-center justify-center">
              <Heart className="h-5 w-5" />
            </div>
            <div className="space-y-1 max-w-lg mx-auto">
              <p className="text-sm text-[color:var(--ink)] font-black uppercase tracking-wider">
                {careTeam.length === 0 ? tx('Your saved care team list is currently empty') : tx('No saved practitioners match your filter')}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {careTeam.length === 0
                  ? tx('Doctors and nurses you book appear here automatically, or you can save recommended practitioners below to build your personal care team.')
                  : tx('Save a doctor or nurse from the directory below and they will appear here for one-click booking.')}
              </p>
            </div>
            {onFindProviders && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onFindProviders}
                  className="inline-flex items-center gap-2 h-10 px-5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-extrabold border border-[color:var(--t-700)] shadow-2xs transition-colors cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Browse Full Practitioner Directory</span>
                </button>
              </div>
            )}
          </div>
        ) : view === 'list' ? (
          <ul aria-label={tx('Saved for Later')} className={listBox}>
            {filteredSaved.map(p => (
              <PersonRow key={p.id} p={p} onOpen={() => onSelectProfessional(p.id)} actions={<>
                {!!messageable && messageable.has(p.id) ? (
                  <button type="button" onClick={() => message(p.id)} className="btn btn-sm btn-secondary whitespace-nowrap">
                    <MessageSquare className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" /><span>{tx('Message')}</span>
                  </button>
                ) : (
                  <button type="button" onClick={() => onVerifyCredentials(p)} className="btn btn-sm btn-secondary whitespace-nowrap">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /><span>{tx('Credentials')}</span>
                  </button>
                )}
                <button type="button" onClick={() => onSelectProfessional(p.id)} className="btn btn-sm btn-primary whitespace-nowrap">
                  <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" /><span>{tx('Book Visit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => remove(p)}
                  className="h-9 w-9 flex items-center justify-center hover:bg-rose-50 text-slate-500 hover:text-rose-700 border border-[color:var(--t-200)] hover:border-rose-200 transition-colors cursor-pointer bg-white"
                  title={tx('Remove from saved')}
                  aria-label={tx('Remove {name} from saved', { name: p.name })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </>} />
            ))}
          </ul>
        ) : (
          <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredSaved.map(p => {
              const canMessage = !!messageable && messageable.has(p.id);
              return (
                <motion.article
                  variants={itemVariants}
                  key={p.id}
                  className="group relative app-card-interactive app-card-equal p-5 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex gap-3 items-start justify-between">
                      <div className="flex gap-3 items-start min-w-0">
                        <UserAvatar src={p.avatar} role={p.role === UserRole.DOCTOR ? 'doctor' : 'nurse'} alt={p.name} className="h-12 w-12 rounded-full object-cover border border-[color:var(--t-200)] shrink-0" />
                        <div className="min-w-0">
                          <Standing p={p} />
                          <h4 className="font-display font-extrabold text-sm text-[color:var(--ink)] leading-snug truncate mt-1">{p.name}</h4>
                          <p className="text-xs text-[color:var(--t-700)] font-bold truncate">{tx(p.specialization)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(p)}
                        className="h-8 w-8 flex items-center justify-center hover:bg-rose-50 text-slate-500 hover:text-rose-700 border border-transparent hover:border-rose-200 transition-colors cursor-pointer bg-white shrink-0"
                        title={tx('Remove from saved')}
                        aria-label={tx('Remove {name} from saved', { name: p.name })}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[color:var(--t-100)] text-xs text-slate-600 space-y-1">
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 text-[color:var(--t-600)] shrink-0" aria-hidden="true" />
                        <span className="truncate">{tx(p.city)}{p.practiceAddress ? ` • ${p.practiceAddress.split(',')[0]}` : ''}</span>
                      </p>
                      <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
                        <span className="tag-pill font-bold uppercase tracking-wider text-slate-600 bg-[color:var(--t-bg)] border border-[color:var(--t-200)] px-2 py-0.5">
                          {tx('{n} yrs exp', { n: p.experienceYears })}
                        </span>
                        <span className="text-2xs font-mono font-bold text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2 py-0.5">
                          {formatMoney(p.fee)}/consult
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[color:var(--t-100)] pt-2.5 space-y-2 mt-auto">
                    <div className="grid grid-cols-2 gap-2">
                      {canMessage ? (
                        <button
                          type="button"
                          onClick={() => message(p.id)}
                          className="h-9 bg-white border border-[color:var(--t-200)] hover:bg-[color:var(--t-50)] text-[color:var(--ink)] text-xs font-bold px-2.5 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                          <span>{tx('Message')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onVerifyCredentials(p)}
                          className="btn btn-sm btn-secondary whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tx('Credentials')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectProfessional(p.id)}
                        className="h-9 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-extrabold px-2.5 transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-[color:var(--t-700)]"
                      >
                        <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{tx('Book Visit')}</span>
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </section>

      {/* 3. Suggested Verified Practitioners to Quick-Save */}
      {suggestedProviders.length > 0 && (
        <section aria-labelledby="care-team-suggested" className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="care-team-suggested" className="font-display font-black text-base text-[color:var(--ink)]">
                {tx('Recommended Verified Practitioners')}
              </h3>
              <p className="text-xs text-slate-600">
                {tx('Save specialists or staff nurses to your personal care team for instant access and follow-up booking.')}
              </p>
            </div>
            <span className="tag-pill font-bold uppercase px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200">
              {tx('MMC & LJM Verified')}
            </span>
          </div>

          {view === 'list' ? (
            <ul aria-label={tx('Recommended Verified Practitioners')} className={listBox}>
              {suggestedProviders.map(prof => (
                <PersonRow key={prof.id} p={prof} onOpen={() => onSelectProfessional(prof.id)} actions={<>
                  {onRestoreSaved && (
                    <button type="button" onClick={() => onRestoreSaved(prof.id)} className="btn btn-sm btn-secondary whitespace-nowrap">
                      <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" /><span>{tx('Save to Team')}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => onSelectProfessional(prof.id)} className="btn btn-sm btn-primary whitespace-nowrap">
                    <span>{tx('Book Visit')}</span><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>} />
              ))}
            </ul>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {suggestedProviders.map(prof => (
              <article key={prof.id} className="app-card-interactive app-card-equal p-5 group">
                <div className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <UserAvatar src={prof.avatar} role={prof.role === UserRole.DOCTOR ? 'doctor' : 'nurse'} alt={prof.name} className="w-12 h-12 rounded-full object-cover border border-[color:var(--t-200)] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => onSelectProfessional(prof.id)} className="font-display font-extrabold text-xs text-[color:var(--ink)] hover:text-[color:var(--t-600)] text-left truncate block cursor-pointer">
                          {prof.name}
                        </button>
                        {prof.rating > 0 && (
                          <span className="shrink-0 inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5">
                            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" /> {prof.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[color:var(--t-700)] font-bold mt-0.5">{tx(prof.specialization)}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <Standing p={prof} />
                        {prof.licenseNumber && (
                          <span className="text-2xs font-mono font-semibold text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5">
                            {prof.licenseNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[color:var(--t-100)] text-xs text-slate-600 space-y-1">
                    {(prof.practiceAddress || prof.city) && (
                      <p className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 text-[color:var(--t-600)] shrink-0" />
                        <span className="truncate">{prof.practiceAddress ? `${prof.practiceAddress}${prof.city && !prof.practiceAddress.includes(prof.city) ? `, ${tx(prof.city)}` : ''}` : tx(prof.city)}</span>
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="tag-pill font-bold uppercase tracking-wider text-slate-600 bg-[color:var(--t-bg)] border border-[color:var(--t-200)] px-2 py-0.5">
                        {tx('{n} yrs exp', { n: prof.experienceYears })}
                      </span>
                      <span className="text-2xs font-mono font-bold text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2 py-0.5">
                        RM {prof.fee}{prof.role === UserRole.NURSE ? ' / hr' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[color:var(--t-100)] grid grid-cols-2 gap-2 mt-auto">
                  {onRestoreSaved && (
                    <button
                      type="button"
                      onClick={() => onRestoreSaved(prof.id)}
                      className="btn btn-sm btn-secondary whitespace-nowrap shrink-0"
                    >
                      <Heart className="h-3.5 w-3.5 text-rose-500" />
                      <span>Save to Team</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectProfessional(prof.id)}
                    className="btn btn-sm btn-primary whitespace-nowrap shrink-0"
                  >
                    <span>{tx('Book Visit')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
          )}
        </section>
      )}
    </div>
  );
}
