import { CustomSelect } from '../shared/ui/CustomSelect';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocale, useTr } from '../locale';
import { ArrowRight, BadgeCheck, Bookmark, BookOpen, ExternalLink, Flag, Printer, Search, Send, ShieldCheck, X } from 'lucide-react';
import { Article, DoctorProfile, NurseProfile, Review, Booking } from '../types';
import DashboardHeader, { BannerBadge, BannerKpis, FilterSelect } from '../shared/ui/DashboardHeader';
import PractitionerHeroBanner from './PractitionerHeroBanner';
import WorkspaceHeader from '../shared/ui/WorkspaceHeader';
import { UserAvatar } from '../avatars';
import { ViewToggle, useDirectoryView } from '../shared/ui/ViewToggle';

interface MedicalLibraryProps {
  articles: Article[];
  professionals?: (DoctorProfile | NurseProfile)[];
  /** True for signed-in practitioners: shows "Recommend to a patient". */
  canRecommend?: boolean;
  /** Sends the reader to Help with a draft ticket about this article. */
  onReportProblem?: (article: Article) => void;
  /** Opens the directory, optionally filtered to a specialty. */
  onFindDoctor: (specialty?: string) => void;
  currentUser?: any;
  reviews?: Review[];
  bookings?: Booking[];
  onOpenHelp?: () => void;
  embedded?: boolean;
}

const ALL = 'All articles';

type SourceFilter = 'all' | 'practitioner' | 'research';
type SortKey = 'newest' | 'oldest' | 'evidence';

/** Topic keywords mapped to the directory's specialty names. A match is only used if such a practitioner exists. */
const SPECIALTY_KEYWORDS: [RegExp, string][] = [
  [/heart|cardi|hypertens|blood pressure|atrial|coronary/i, 'Cardiolog'],
  [/skin|derma|eczema|psoria|acne/i, 'Dermatolog'],
  [/stroke|migraine|epilep|neuro|parkinson|dementia|alzheimer/i, 'Neurolog'],
  [/child|paediatr|pediatr|infant|neonat/i, 'Pediatric'],
  [/elder|geriatr|older adult|ageing|aging/i, 'Geriatric'],
  [/sepsis|critical|intensive|icu|ventilat/i, 'ICU'],
  [/./, 'General'],
];

const specialtyFor = (a: Article, pros: (DoctorProfile | NurseProfile)[] = []): string | null => {
  const text = `${a.category} ${a.title}`;
  for (const [re, term] of SPECIALTY_KEYWORDS) {
    if (!re.test(text)) continue;
    const hit = pros.find(p => p.specialization.toLowerCase().includes(term.toLowerCase()));
    if (hit) return hit.specialization;
  }
  return null;
};

const LEVEL_RANK = { high: 3, moderate: 2, info: 1 } as const;
const evidenceRank = (a: Article) => (a.evidence ? LEVEL_RANK[a.evidence.level] : 0);
const dateValue = (a: Article) => { const t = Date.parse(a.date); return Number.isNaN(t) ? 0 : t; };

const readingMinutes = (a: Article) => Math.max(1, Math.round(`${a.excerpt} ${a.content}`.split(/\s+/).length / 200));

/** Everyday words people search with, mapped to the terms articles use. */
const SYNONYMS: Record<string, string[]> = {
  sugar: ['diabetes', 'glycaemic', 'glucose'],
  'high blood pressure': ['hypertension'],
  bp: ['hypertension', 'blood pressure'],
  'heart attack': ['myocardial', 'cardiac', 'coronary'],
  flu: ['influenza'],
  cholesterol: ['lipid', 'statin'],
  kidney: ['renal', 'nephro'],
  stomach: ['gastric', 'gastro'],
  'skin rash': ['dermat', 'eczema'],
  stroke: ['cerebrovascular'],
  cancer: ['oncolog', 'tumour', 'tumor', 'carcinoma'],
  asthma: ['bronch', 'respiratory'],
  depression: ['depressive', 'mental health'],
  pregnancy: ['pregnan', 'obstetric', 'maternal'],
};
const expandQuery = (q: string): string[] => {
  const base = q.trim().toLowerCase();
  if (!base) return [];
  const out = new Set([base]);
  for (const [word, alts] of Object.entries(SYNONYMS)) {
    if (base.includes(word) || alts.some(a => base.includes(a))) { out.add(word); alts.forEach(a => out.add(a)); }
  }
  return [...out];
};

const readSaved = (): string[] => {
  try { return JSON.parse(localStorage.getItem('saved_articles') || '[]'); } catch { return []; }
};

/** Minimal rendering for article bodies: ### headings, "- " bullets, numbered lists, **bold** and *italic*. No HTML is ever inserted. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean).map((part, i) =>
    part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith('*') ? <em key={i}>{part.slice(1, -1)}</em> : <React.Fragment key={i}>{part}</React.Fragment>);
}
function ArticleBody({ text, lang }: { text: string; lang: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  let ordered = false;
  const flush = () => {
    if (!list.length) return;
    const items = list.map((l, i) => <li key={i}>{inline(l)}</li>);
    blocks.push(ordered ? <ol key={blocks.length} className="list-decimal ml-5 space-y-1">{items}</ol> : <ul key={blocks.length} className="list-disc ml-5 space-y-1">{items}</ul>);
    list = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const head = line.match(/^#{2,4}\s+(.*)$/);
    const bullet = line.match(/^\s*-\s+(.*)$/);
    const num = line.match(/^\s*\d+\.\s+(.*)$/);
    if (head) { flush(); blocks.push(<h3 key={blocks.length} className="text-sm font-bold text-[color:var(--ink)] mt-1">{head[1]}</h3>); }
    else if (bullet) { if (ordered) flush(); ordered = false; list.push(bullet[1]); }
    else if (num) { if (!ordered) flush(); ordered = true; list.push(num[1]); }
    else if (!line.trim()) flush();
    else { flush(); blocks.push(<p key={blocks.length}>{inline(line)}</p>); }
  }
  flush();
  return <div lang={lang} className="text-xs leading-relaxed text-[color:var(--ink-2)] space-y-3">{blocks}</div>;
}

function EvidenceBadge({ article }: { article: Article }) {
  const tx = useTr();
  if (!article.evidence) {
    return <span className="text-2xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-0.5">{article.draft ? tx('Editorial draft') : tx('Practitioner article')}</span>;
  }
  const tone = article.evidence.level === 'high'
    ? 'text-[color:var(--e-800)] bg-[color:var(--e-50)] border-[color:var(--e-200)]'
    : article.evidence.level === 'moderate'
      ? 'text-[color:var(--t-700)] bg-[color:var(--t-50)] border-[color:var(--t-200)]'
      : 'text-slate-700 bg-slate-50 border-slate-200';
  return <span className={`text-2xs font-bold border px-2.5 py-0.5 ${tone}`} title={tx("Strength of evidence, from the paper's publication type")}>{tx(article.evidence.label)}</span>;
}

function Takeaway({ text, ms, className = '' }: { text?: string | null; ms?: string | null; className?: string }) {
  const tx = useTr();
  const [lang, setLang] = useState<'en' | 'ms'>('en');
  if (!text) return null;
  const shown = lang === 'ms' && ms ? ms : text;
  return (
    <div className={`bg-[color:var(--t-50)] border-l-4 border-[color:var(--t-600)] px-3 py-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--t-700)]">{lang === 'ms' ? 'Intipati utama' : tx('Key takeaway')}</p>
        {ms && (
          <span role="group" aria-label={tx('Language')} className="inline-flex text-xs font-bold">
            {([['en', 'EN'], ['ms', 'BM']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={lang === id} onClick={() => setLang(id)}
                className={`px-1.5 py-0.5 border border-[color:var(--t-200)] cursor-pointer ${lang === id ? 'bg-[color:var(--t-600)] text-white' : 'bg-white text-[color:var(--ink)]'}`}>{label}</button>
            ))}
          </span>
        )}
      </div>
      <p lang={lang === 'ms' ? 'ms' : 'en'} className="text-xs text-[color:var(--ink)] leading-snug mt-0.5">{shown}</p>
    </div>
  );
}

const initialsOf = (name: string) =>
  name.replace('Dr. ', '').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

function AuthorBadge({ article, large = false }: { article: Article; large?: boolean }) {
  const tx = useTr();
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {article.authorAvatar ? (
        <UserAvatar
          src={article.authorAvatar}
          role="doctor"
          alt={article.authorName}
          className={`${large ? 'h-10 w-10' : 'h-9 w-9'} rounded-full object-cover border border-[color:var(--t-200)] shrink-0`}
        />
      ) : (
        <div className="h-9 w-9 rounded-full bg-[color:var(--e-50)] text-[color:var(--e-800)] flex items-center justify-center text-xs font-bold shrink-0">
          {initialsOf(article.authorName)}
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[color:var(--ink)] truncate">{tx(article.authorName)}</p>
        <p className="text-xs text-[color:var(--ink-2)] truncate">
          {tx(article.authorTitle)}
          {article.authorCredentialsVerified !== false && <span className="text-[color:var(--e-700)] font-semibold"> · {tx('Verified')}</span>}
        </p>
      </div>
    </div>
  );
}

export default function MedicalLibrary({
  articles,
  professionals = [],
  onFindDoctor,
  onReportProblem,
  canRecommend = false,
  currentUser,
  reviews = [],
  bookings = [],
  onOpenHelp,
  embedded = false,
}: MedicalLibraryProps) {
  const tx = useTr();
  const isPractitioner = canRecommend || currentUser?.role === 'practitioner' || currentUser?.role === 'nurse';
  const isPatientWorkspace = !isPractitioner && (!currentUser || currentUser?.role === 'patient');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);
  const [source, setSource] = useState<SourceFilter>('all');
  const [evidence, setEvidence] = useState<string>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [openArticle, setOpenArticle] = useState<Article | null>(null);
  // Reading language: follows the interface language, and can be switched per article when a Malay version exists.
  const { lang: uiLang } = useLocale();
  const [readLang, setReadLang] = useState<'en' | 'ms'>('en');
  useEffect(() => { setReadLang(uiLang === 'ms' ? 'ms' : 'en'); }, [openArticle?.id, uiLang]);
  const ms = readLang === 'ms' && !!openArticle?.contentMs;
  const [savedIds, setSavedIds] = useState<string[]>(readSaved);
  const [onlySaved, setOnlySaved] = useState(false);
  const [libraryView, setLibraryView] = useDirectoryView('library_view');
  const [factSheets, setFactSheets] = useState<{ topic: string; title: string; summary: string; url: string }[]>([]);
  useEffect(() => {
    fetch('/api/fact-sheets').then(r => r.json()).then(d => d.status === 'success' && setFactSheets(d.data)).catch(() => {});
  }, []);

  // Practitioners can recommend the open article to a patient they have treated.
  const [recOpen, setRecOpen] = useState(false);
  const [patients, setPatients] = useState<{ id: string; name: string }[]>([]);
  const [recPatient, setRecPatient] = useState('');
  const [recNote, setRecNote] = useState('');
  const [recMsg, setRecMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!recOpen || patients.length) return;
    fetch('/api/practitioner/my-patients').then(r => r.json()).then(d => d.status === 'success' && setPatients(d.data)).catch(() => {});
  }, [recOpen, patients.length]);
  useEffect(() => { setRecOpen(false); setRecMsg(null); setRecNote(''); }, [openArticle?.id]);
  const sendRecommendation = async () => {
    if (!openArticle || !recPatient) return;
    const d = await fetch(`/api/articles/${encodeURIComponent(openArticle.id)}/recommend`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ patientUserId: recPatient, note: recNote }),
    }).then(r => r.json()).catch(() => null);
    setRecMsg({ ok: d?.status === 'success', text: d?.status === 'success' ? tx('Sent. The patient will see it on their dashboard.') : d?.message || tx('Could not send.') });
    if (d?.status === 'success') { setRecNote(''); setRecPatient(''); }
  };

  // Open an article handed over by another page (e.g. the patient dashboard's recommended reading).
  useEffect(() => {
    let id: string | null = null;
    try { id = sessionStorage.getItem('open_article'); if (id) sessionStorage.removeItem('open_article'); } catch { /* ignore */ }
    const hit = id ? articles.find(a => a.id === id) : null;
    if (hit) setOpenArticle(hit);
  }, [articles]);

  const toggleSaved = (id: string) => {
    const next = savedIds.includes(id) ? savedIds.filter(x => x !== id) : [...savedIds, id];
    setSavedIds(next);
    try { localStorage.setItem('saved_articles', JSON.stringify(next)); } catch { /* ignore */ }
  };

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    articles.forEach(a => counts.set(a.category, (counts.get(a.category) || 0) + 1));
    return Array.from(counts.entries());
  }, [articles]);

  const evidenceLabels = useMemo(() => Array.from(new Set(articles.map(a => a.evidence?.label).filter(Boolean) as string[])), [articles]);
  const hasResearch = evidenceLabels.length > 0;

  const filtered = articles.filter(a => {
    const terms = expandQuery(query);
    const hay = `${a.title} ${a.excerpt} ${a.takeaway ?? ''} ${a.authorName} ${a.category}`.toLowerCase();
    const matchesQuery = terms.length === 0 || terms.some(t => hay.includes(t));
    const matchesSource = source === 'all' || (source === 'research' ? !!a.source : !a.source);
    const matchesEvidence = evidence === 'all' || a.evidence?.label === evidence;
    return matchesQuery && matchesSource && matchesEvidence && (!onlySaved || savedIds.includes(a.id)) && (category === ALL || a.category === category);
  }).sort((a, b) => {
    if (sort === 'evidence') return evidenceRank(b) - evidenceRank(a) || dateValue(b) - dateValue(a);
    return sort === 'oldest' ? dateValue(a) - dateValue(b) : dateValue(b) - dateValue(a);
  });

  const related = openArticle
    ? articles.filter(a => a.id !== openArticle.id && a.category === openArticle.category).slice(0, 3)
    : [];

  // Topic page: shown when a category is chosen.
  const hubSheet = category === ALL ? null : factSheets.find(f => { const c = category.toLowerCase(); return c.includes(f.topic) || f.topic.includes(c); }) ?? null;
  const hubSpecialty = category === ALL ? null : specialtyFor({ category, title: '' } as Article, professionals);
  const hubSpecialists = hubSpecialty ? professionals.filter(p => p.specialization === hubSpecialty).slice(0, 3) : [];
  const hubArticles = category === ALL ? [] : articles.filter(a => a.category === category);

  const featured = filtered[0];
  const rest = filtered.slice(1);

  type LibraryTabId = 'all' | 'practitioner' | 'research' | 'saved';
  const activeLibraryTab: LibraryTabId = onlySaved ? 'saved' : source;
  const handleLibraryTabChange = (t: LibraryTabId) => {
    if (t === 'saved') {
      setOnlySaved(true);
    } else {
      setOnlySaved(false);
      setSource(t as SourceFilter);
      if (t === 'practitioner') setEvidence('all');
    }
  };

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('medcred_library_subtab') as LibraryTabId | null;
      if (pending) {
        sessionStorage.removeItem('medcred_library_subtab');
        handleLibraryTabChange(pending);
      }
    } catch { /* ignore */ }
  }, []);

  const libraryTabMeta: Record<LibraryTabId, {
    icon: any;
    eyebrow: string;
    title: string;
    description: string;
    badges: React.ReactNode;
  }> = {
    all: {
      icon: BookOpen,
      eyebrow: tx('Evidence-Based Medicine · Clinical Knowledge Base'),
      title: tx('Medical Library & Published Clinical Research'),
      description: tx('Access peer-reviewed PubMed clinical studies, physician-authored medical articles, and statutory clinical practice guidelines.'),
      badges: (
        <>
          <BannerBadge tone="brand">{tx('MMC / LJM Accredited')}</BannerBadge>
          <BannerBadge tone="success">{tx('PubMed Indexed')}</BannerBadge>
        </>
      ),
    },
    practitioner: {
      icon: ShieldCheck,
      eyebrow: tx('Practitioner Contributions · Peer-Reviewed Guidance'),
      title: tx('Physician & Clinical Nurse Authored Articles'),
      description: tx('Clinical treatment protocols, local disease management advice, and practice case summaries by registered healthcare professionals.'),
      badges: <BannerBadge tone="brand">{tx('Doctor Verified')}</BannerBadge>,
    },
    research: {
      icon: BadgeCheck,
      eyebrow: tx('PubMed Repository · Medical Board Oversight'),
      title: tx('Peer-Reviewed Clinical Trials & Research Papers'),
      description: tx('National Library of Medicine systematic reviews, randomized clinical trials, and meta-analyses vetted by our medical board.'),
      badges: (
        <>
          <BannerBadge tone="brand">{tx('PubMed Central')}</BannerBadge>
          <BannerBadge tone="success">{tx('Retraction Screened')}</BannerBadge>
        </>
      ),
    },
    saved: {
      icon: Bookmark,
      eyebrow: tx('Clinical Reference · Personal Archive'),
      title: tx('Saved Clinical Articles & Bookmarked Research'),
      description: tx('Quick access to your bookmarked patient guides, clinical studies, and medical references for rapid bedside consultation.'),
      badges: <BannerBadge tone="brand">{tx('Personal Reading List')}</BannerBadge>,
    },
  };

  return (
    <div className={embedded ? "w-full space-y-4" : "w-full space-y-0"} id="medical-library-section">
      {!embedded && (
        isPractitioner ? (
          <PractitionerHeroBanner
            currentUser={currentUser}
            professionals={professionals as any}
            reviews={reviews}
            bookings={bookings}
            groupName={tx('Medical Library')}
            activeTab="articles"
            activeSubTab={activeLibraryTab}
            onSubTabChange={(subId) => handleLibraryTabChange(subId as LibraryTabId)}
            tabsLabel={tx('Medical Library sections')}
            onOpenHelp={onOpenHelp}
          />
        ) : (
          <DashboardHeader
            icon={BookOpen}
            eyebrow={tx('Verified Medical Library')}
            title={tx('Clinical Articles & Published Research')}
            description={tx('Articles by credential-checked practitioners, plus peer-reviewed papers from PubMed that our medical board has approved. Every item lists its sources.')}
            actions={
              <BannerKpis items={[
                { value: articles.length, label: tx('Articles') },
                { value: articles.filter(a => a.source).length, label: tx('Research papers') },
                { value: categories.length, label: tx('Topics') },
              ]} />
            }
          />
        )
      )}

      <div className={embedded ? "space-y-6" : "page-w mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"}>
        {!embedded && (
          <WorkspaceHeader
            icon={libraryTabMeta[activeLibraryTab].icon}
            eyebrow={libraryTabMeta[activeLibraryTab].eyebrow}
            title={libraryTabMeta[activeLibraryTab].title}
            description={libraryTabMeta[activeLibraryTab].description}
            badges={libraryTabMeta[activeLibraryTab].badges}
          />
        )}
        {/* Unified Single-Row Filter Control Bar */}
        <section aria-label={tx('Find articles')} className="bg-white border border-[color:var(--t-200)] rounded-none p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-[999_1_320px] min-w-[min(100%,320px)]">
              <label htmlFor="library-search" className="sr-only">{tx('Search articles')}</label>
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="library-search"
                type="text"
                placeholder={tx('Search medical topics, symptoms, or clinical terms (e.g. hypertension, diabetes, pediatrics)…')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-10 pr-4 h-10 bg-white border border-slate-300 text-xs font-medium text-[color:var(--ink)] outline-none focus:border-[color:var(--t-600)] focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 placeholder-slate-400 transition-colors"
              />
            </div>

            {/* Inline Dropdowns & Saved Toggle */}
            <div className="flex flex-wrap items-center gap-2.5 flex-auto max-w-full">
              <FilterSelect label={tx('Topic')} value={category} onChange={setCategory}>
                <option value={ALL}>{tx('All Topics ({n})', { n: articles.length })}</option>
                {categories.map(([c, n]) => <option key={c} value={c}>{tx(c)} ({n})</option>)}
              </FilterSelect>
              {hasResearch && (
                <>
                  <FilterSelect label={tx('Source')} value={source} onChange={(v) => { setSource(v as SourceFilter); if (v === 'practitioner') setEvidence('all'); }}>
                    <option value="all">{tx('All Sources')}</option>
                    <option value="practitioner">{tx('Practitioner Articles')}</option>
                    <option value="research">{tx('Research Papers')}</option>
                  </FilterSelect>
                  <FilterSelect label={tx('Evidence')} value={evidence} onChange={(v) => { setEvidence(v); if (v !== 'all') setSource('research'); }}>
                    <option value="all">{tx('Any Evidence')}</option>
                    {evidenceLabels.map(l => <option key={l} value={l}>{tx(l)}</option>)}
                  </FilterSelect>
                  <FilterSelect label={tx('Sort by')} value={sort} onChange={(v) => setSort(v as SortKey)}>
                    <option value="newest">{tx('Newest First')}</option>
                    <option value="oldest">{tx('Oldest First')}</option>
                    <option value="evidence">{tx('Strongest Evidence')}</option>
                  </FilterSelect>
                </>
              )}
              <button type="button" aria-pressed={onlySaved} onClick={() => setOnlySaved(v => !v)}
                className={`h-10 px-4 text-xs font-bold border inline-flex items-center gap-2 shrink-0 ml-auto cursor-pointer transition-colors ${onlySaved ? 'bg-[color:var(--t-600)] border-[color:var(--t-600)] text-white' : 'bg-white border-slate-300 text-[color:var(--ink)] hover:bg-[color:var(--t-50)]'}`}>
                <Bookmark className="h-3.5 w-3.5" /> {tx('Saved ({n})', { n: savedIds.length })}
              </button>

              {/* Grid / List view switch */}
              <ViewToggle value={libraryView} onChange={setLibraryView} />
            </div>
          </div>

          {/* Active Filter Summary & Result Counter Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[color:var(--t-100)]">
            <span className="text-xs font-bold text-slate-600 tabular-nums" aria-live="polite">
              {tx('Showing')} <strong className="font-black text-[color:var(--ink)]">{filtered.length}</strong> {tx(articles.length === 1 ? 'of {n} article' : 'of {n} articles', { n: articles.length })}
            </span>
            {(category !== ALL || source !== 'all' || evidence !== 'all' || onlySaved || query) && (
              <button type="button" onClick={() => { setCategory(ALL); setSource('all'); setEvidence('all'); setOnlySaved(false); setQuery(''); }}
                className="text-xs font-bold text-[color:var(--t-700)] hover:text-[color:var(--dark)] underline underline-offset-2 cursor-pointer">
                {tx('Reset Filters')}
              </button>
            )}
          </div>
        </section>

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex-[999_1_640px] min-w-0 space-y-6">
          {category !== ALL && (
            <section aria-label={tx('{name} topic page', { name: tx(category) })} className="bg-white border border-[color:var(--t-200)] border-t-[3px] border-t-[color:var(--t-600)] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--t-700)]">{tx('Topic')}</p>
                  <h2 className="text-xl font-bold text-[color:var(--ink)] leading-tight">{tx(category)}</h2>
                  <p className="text-xs text-slate-600 mt-1">{tx(hubArticles.length === 1 ? '{n} article in this topic' : '{n} articles in this topic', { n: hubArticles.length })}{hubArticles.some(a => a.source) ? `, ${tx(hubArticles.filter(a => a.source).length === 1 ? '{n} research paper' : '{n} research papers', { n: hubArticles.filter(a => a.source).length })}` : ''}</p>
                </div>
                <button type="button" onClick={() => setCategory(ALL)} className="text-xs font-bold text-[color:var(--t-700)] cursor-pointer">{tx('← All topics')}</button>
              </div>
              {hubSheet && (
                <div className="bg-[color:var(--t-bg)] border border-[color:var(--t-200)] p-4 space-y-2">
                  <h3 className="text-sm font-bold">{tx('About this condition')}</h3>
                  <p className="text-xs leading-relaxed text-[color:var(--ink-2)]">{hubSheet.summary}</p>
                  <a href={hubSheet.url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[color:var(--t-700)] inline-flex items-center gap-1 hover:underline">
                    {tx('Read more on MedlinePlus (U.S. National Library of Medicine)')} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {isPatientWorkspace && hubSpecialty && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-600">{tx('Specialists: ')}{hubSpecialists.length ? hubSpecialists.map(p => p.name).join(', ') : tx(hubSpecialty)}</span>
                  <button type="button" onClick={() => onFindDoctor(hubSpecialty)} className="min-h-[36px] px-4 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer">{tx('Find a {name}', { name: tx(hubSpecialty) })}</button>
                </div>
              )}
            </section>
          )}
          {!featured ? (
            <div className="bg-white border border-[color:var(--t-200)] p-12 text-center space-y-3">
              <BookOpen className="h-12 w-12 text-[color:var(--t-200)] mx-auto" />
              <h3 className="text-sm font-bold text-[color:var(--ink)]">{onlySaved ? tx('No saved articles match') : tx('No articles match your search')}</h3>
              <p className="text-xs text-slate-600">{onlySaved ? tx('Open an article and tap Save to keep it here.') : tx('Try a different keyword or category.')}</p>
            </div>
          ) : (
            <>
              {/* Featured article */}
              <article className="bg-white border border-[color:var(--t-200)] shadow-xs hover:shadow-md hover:border-[color:var(--t-300)] transition-colors flex flex-wrap">
                <div className="flex-[1_1_240px] min-w-0 min-h-[200px] bg-[color:var(--t-50)] border-b md:border-b-0 md:border-r border-[color:var(--t-200)] flex items-center justify-center">
                  <div className="h-[72px] w-[72px] bg-[color:var(--t-600)] text-white flex items-center justify-center">
                    <BookOpen className="h-8 w-8" />
                  </div>
                </div>
                <div className="flex-[2_1_380px] min-w-0 p-6 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tag-pill font-bold uppercase tracking-wider text-white bg-[color:var(--t-600)] px-2.5 py-1">{tx('Featured')}</span>
                    <span className="text-2xs font-bold text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2.5 py-0.5">{tx(featured.category)}</span>
                    <EvidenceBadge article={featured} />
                    <span className="text-xs text-slate-600">{featured.date} · {tx('{n} min read', { n: readingMinutes(featured) })}</span>
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-[color:var(--ink)] leading-snug [overflow-wrap:anywhere]">{featured.title}</h2>
                  <Takeaway text={featured.takeaway} ms={featured.takeawayMs} />
                  <p className="text-xs text-[color:var(--ink-2)] leading-relaxed line-clamp-4">{featured.excerpt}</p>
                  <div className="mt-auto pt-4 border-t border-[color:var(--t-100)] flex flex-wrap items-center justify-between gap-3">
                    <AuthorBadge article={featured} large />
                    <button
                      type="button"
                      onClick={() => setOpenArticle(featured)}
                      className="min-h-[44px] px-5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {tx('Read article')} <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[color:var(--ink)]">{tx('Latest articles')}</h2>
                <span className="text-xs text-slate-600">{tx(filtered.length === 1 ? 'Showing {n} article' : 'Showing {n} articles', { n: filtered.length })}</span>
              </div>

              {libraryView === 'list' ? (
              /* LIST VIEW: one row per article; on phones each row stacks */
              <ul aria-label={tx('Articles')} className="bg-white border border-[color:var(--t-200)] divide-y divide-[color:var(--t-100)]">
                {rest.map(art => (
                  <li key={art.id} className="p-4 sm:px-5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,210px)_auto] gap-x-5 gap-y-2.5 md:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-2xs font-bold text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2.5 py-0.5">{tx(art.category)}</span>
                        <EvidenceBadge article={art} />
                      </div>
                      <h3 className="text-base font-bold leading-snug [overflow-wrap:anywhere]">
                        <button type="button" onClick={() => setOpenArticle(art)} className="text-left text-[color:var(--ink)] hover:text-[color:var(--t-700)] hover:underline cursor-pointer">{art.title}</button>
                      </h3>
                      <p className="hidden md:block text-xs text-[color:var(--ink-2)] leading-relaxed truncate">{art.excerpt}</p>
                    </div>
                    <AuthorBadge article={art} />
                    <div className="flex items-center md:flex-col md:items-end justify-between gap-2">
                      <span className="text-xs text-slate-600 whitespace-nowrap">{art.date} · {tx('{n} min read', { n: readingMinutes(art) })}{art.citations?.length > 0 ? ` · ${tx(art.citations.length === 1 ? '{n} citation' : '{n} citations', { n: art.citations.length })}` : ''}</span>
                      <button
                        type="button"
                        onClick={() => setOpenArticle(art)}
                        className="hidden md:inline-flex items-center min-h-[40px] px-4 bg-white border border-[color:var(--t-200)] hover:bg-[color:var(--t-100)] text-[color:var(--ink)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {tx('Read article')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              ) : (
              <section aria-label={tx('Articles')} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {rest.map(art => (
                  <article key={art.id} className="bg-white border border-[color:var(--t-200)] shadow-xs hover:shadow-md hover:border-[color:var(--t-300)] transition-colors p-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-2xs font-bold text-[color:var(--t-700)] bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2.5 py-0.5">{tx(art.category)}</span>
                      <span className="text-xs text-slate-600">{art.date}</span>
                    </div>
                    <div><EvidenceBadge article={art} /></div>
                    <h3 className="text-lg font-bold text-[color:var(--ink)] leading-snug [overflow-wrap:anywhere]">{art.title}</h3>
                    <Takeaway text={art.takeaway} ms={art.takeawayMs} />
                    <p className={`text-xs text-[color:var(--ink-2)] leading-relaxed ${art.takeaway ? 'line-clamp-2' : 'line-clamp-3'}`}>{art.excerpt}</p>
                    <div className="mt-auto pt-3.5 border-t border-[color:var(--t-100)] flex flex-wrap items-center justify-between gap-2">
                      <AuthorBadge article={art} />
                      <span className="text-xs text-slate-600">{tx('{n} min read', { n: readingMinutes(art) })}{art.citations?.length > 0 ? ` · ${tx(art.citations.length === 1 ? '{n} citation' : '{n} citations', { n: art.citations.length })}` : ''}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenArticle(art)}
                      className="min-h-[44px] bg-white border border-[color:var(--t-200)] hover:bg-[color:var(--t-100)] text-[color:var(--ink)] text-xs font-semibold cursor-pointer"
                    >
                      {tx('Read article')}
                    </button>
                  </article>
                ))}
              </section>
              )}
            </>
          )}
        </div>

        {/* Side rail */}
        <aside aria-label={tx('Library information')} className="flex-[1_1_300px] max-w-full xl:max-w-[380px] min-w-0 space-y-6">
          <section className="bg-white border border-[color:var(--t-200)] shadow-xs p-5">
            <h2 className="text-base font-bold text-[color:var(--ink)] mb-3">{tx('Browse by category')}</h2>
            <ul>
              {categories.map(([c, n]) => (
                <li key={c} className="border-b border-[color:var(--t-100)] last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setCategory(c)}
                    className="w-full min-h-[44px] flex items-center justify-between text-xs font-medium text-[color:var(--ink)] hover:text-[color:var(--t-600)] cursor-pointer"
                  >
                    <span>{tx(c)}</span>
                    <span className="text-2xs font-semibold text-slate-600 bg-[color:var(--t-50)] border border-[color:var(--t-200)] px-2 py-0.5 tabular-nums">{n}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-[color:var(--e-50)] border border-[color:var(--e-200)] p-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[color:var(--e-600)]" />
              <h2 className="text-base font-bold text-[color:var(--e-800)]">{tx('How articles are verified')}</h2>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[color:var(--e-800)]">
              {tx('Practitioner articles are written by authors checked against MMC and LJM registries. Research papers come from PubMed, are limited to reviews, trials and guidelines, are screened for retraction, and only appear after our medical board approves them. Each item links to its source so you can confirm the evidence yourself.')}
            </p>
          </section>

          {isPatientWorkspace && (
            <section className="bg-white border border-[color:var(--t-200)] p-5 space-y-3">
              <h2 className="text-base font-bold text-[color:var(--ink)]">{tx('Need to speak to a clinician?')}</h2>
              <p className="text-xs leading-relaxed text-[color:var(--ink-2)]">{tx('Articles are for education. For personal medical advice, book a consultation.')}</p>
              <button
                type="button"
                onClick={() => onFindDoctor()}
                className="w-full min-h-[44px] bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {tx('Find a doctor')}
              </button>
            </section>
          )}
        </aside>
      </div>

      {/* Article reader */}
      {openArticle && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setOpenArticle(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ms && openArticle.titleMs ? openArticle.titleMs : openArticle.title}
            className="print-article bg-white border border-[color:var(--t-200)] w-full max-w-3xl max-h-[90dvh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[color:var(--t-50)] border-b border-[color:var(--t-200)] p-5 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-2xs font-bold text-[color:var(--t-700)] bg-white border border-[color:var(--t-200)] px-2.5 py-0.5">{tx(openArticle.category)}</span>
                  <EvidenceBadge article={openArticle} />
                  <span className="text-xs text-slate-600">{openArticle.date}</span>
                </div>
                <h2 lang={ms ? 'ms' : 'en'} className="text-xl font-bold text-[color:var(--ink)] leading-snug [overflow-wrap:anywhere]">{ms && openArticle.titleMs ? openArticle.titleMs : openArticle.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenArticle(null)}
                aria-label={tx('Close article')}
                className="h-11 w-11 shrink-0 flex items-center justify-center text-slate-600 hover:text-[color:var(--t-600)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-[color:var(--ink)]">
              <div className="flex items-center gap-3 bg-[color:var(--t-bg)] border border-[color:var(--t-200)] p-3.5">
                <AuthorBadge article={openArticle} large />
                <span className="ml-auto hidden sm:inline-flex items-center gap-1 text-2xs font-bold text-[color:var(--e-800)] bg-[color:var(--e-50)] border border-[color:var(--e-200)] px-2 py-1">
                  <BadgeCheck className="h-3.5 w-3.5 text-[color:var(--e-600)]" /> {openArticle.source ? tx('PubMed paper · board-approved') : openArticle.draft ? tx('Draft · not yet doctor-reviewed') : tx('Verified & accredited')}
                </span>
              </div>

              {openArticle.draft && (
                <p role="note" className="text-xs bg-amber-50 border border-amber-200 text-amber-900 p-3 font-semibold">
                  {ms
                    ? tx('Draft: written by the MediCred editorial team and not yet reviewed by a registered doctor.')
                    : tx('Draft: written by the MediCred editorial team and not yet reviewed by a registered doctor.') + (openArticle.contentMs ? ' ' + tx('The Malay version is a draft translation, not yet checked by a clinician and a native speaker.') : '')}
                </p>
              )}
              {openArticle.contentMs && (
                <div role="group" aria-label={tx('Reading language')} className="flex gap-1 text-xs font-bold">
                  {([['en', 'English'], ['ms', 'Bahasa Malaysia']] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={readLang === id} onClick={() => setReadLang(id)}
                      className={`px-2.5 py-1 border cursor-pointer ${readLang === id ? 'bg-[color:var(--t-600)] text-white border-[color:var(--t-600)]' : 'bg-white text-[color:var(--ink)] border-[color:var(--t-200)]'}`}>{label}</button>
                  ))}
                </div>
              )}
              <Takeaway text={openArticle.takeaway} ms={openArticle.takeawayMs} />
              <ArticleBody lang={ms ? 'ms' : 'en'} text={(ms ? openArticle.contentMs : openArticle.content) ?? ''} />

              {openArticle.localBurden && openArticle.localBurden.facts.length > 0 && (
                <section className="border border-sky-200 bg-sky-50/60 p-4 space-y-2" aria-label={ms ? 'Angka di Malaysia' : tx('Malaysia in numbers')}>
                  <h3 className="text-sm font-bold text-[color:var(--ink)]">{ms ? 'Angka di Malaysia' : tx('Malaysia in numbers')}</h3>
                  <ul className="space-y-2 text-xs text-[color:var(--ink-2)] leading-relaxed">
                    {openArticle.localBurden.facts.map((f, i) => (
                      <li key={i}>
                        {ms && f.textMs ? f.textMs : f.text}{' '}
                        <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[color:var(--t-700)] hover:underline inline-flex items-center gap-1">{f.source} ({f.asOf}) <ExternalLink className="h-3 w-3" /></a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {openArticle.source?.approvedAt && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-[color:var(--e-600)]" /> {tx('Approved for this library by the medical board on {date}.', { date: new Date(openArticle.source.approvedAt).toLocaleDateString() })}</p>
              )}
              {openArticle.source && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                  <a href={openArticle.source.url} target="_blank" rel="noopener noreferrer" className="font-bold text-[color:var(--t-700)] inline-flex items-center gap-1 hover:underline">{tx('Read the full paper on PubMed')} <ExternalLink className="h-3 w-3" /></a>
                  {openArticle.source.doi && <a href={`https://doi.org/${openArticle.source.doi}`} target="_blank" rel="noopener noreferrer" className="font-bold text-[color:var(--t-700)] inline-flex items-center gap-1 hover:underline">{tx('Publisher (DOI)')} <ExternalLink className="h-3 w-3" /></a>}
                  {openArticle.source.retractionCheckedAt && <span className="text-slate-500">{tx('Checked for retraction {date}', { date: new Date(openArticle.source.retractionCheckedAt).toLocaleDateString() })}</span>}
                </div>
              )}

              {openArticle.citations?.length > 0 && (
                <section className="bg-[color:var(--t-bg)] border border-[color:var(--t-200)] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[color:var(--ink)]">{openArticle.source ? tx('Source') : tx('Peer-reviewed citations')}</h3>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[color:var(--ink-2)] leading-relaxed">
                    {openArticle.citations.map((cit, idx) => <li key={idx}>{cit}</li>)}
                  </ol>
                </section>
              )}

              {openArticle.faq?.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold text-[color:var(--ink)]">{tx('Common questions')}</h3>
                  {openArticle.faq.map((f, idx) => (
                    <details key={idx} className="group border border-[color:var(--t-200)] bg-white">
                      <summary className="min-h-[44px] px-4 py-3 text-xs font-semibold text-[color:var(--ink)] flex justify-between items-center cursor-pointer list-none">
                        {f.question}
                        <span className="text-[color:var(--t-600)] font-bold ml-3 group-open:rotate-45 transition-transform">+</span>
                      </summary>
                      <p className="px-4 pb-4 text-xs leading-relaxed text-[color:var(--ink-2)] border-t border-[color:var(--t-100)] pt-3">{f.answer}</p>
                    </details>
                  ))}
                </section>
              )}
            </div>

            {isPractitioner && recOpen && (
              <div className="no-print border-t border-[color:var(--t-200)] px-6 py-4 shrink-0 bg-white space-y-2">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-600">{tx('Recommend to a patient')}</h3>
                {patients.length === 0 ? (
                  <p className="text-xs text-slate-500">{tx('You have no patients yet. You can recommend articles to people you have treated.')}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[220px_1fr_auto] items-start">
                    <CustomSelect value={recPatient} onChange={e => setRecPatient(e.target.value)} aria-label={tx('Patient')} className="form-select h-11 border border-slate-200 bg-white px-3 text-xs">
                      <option value="">{tx('Choose a patient…')}</option>
                      {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </CustomSelect>
                    <input value={recNote} onChange={e => setRecNote(e.target.value)} maxLength={300} placeholder={tx('Optional note, e.g. “Read this before our follow-up”')} aria-label={tx('Note')} className="border border-slate-200 px-3 py-2 text-xs" />
                    <button type="button" onClick={sendRecommendation} disabled={!recPatient} className="bg-[color:var(--t-600)] disabled:bg-slate-300 text-white text-xs font-extrabold px-4 py-2.5 cursor-pointer">{tx('Send')}</button>
                  </div>
                )}
                {recMsg && <p role="status" className={`text-xs font-bold ${recMsg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{recMsg.text}</p>}
              </div>
            )}

            {related.length > 0 && (
              <div className="no-print border-t border-[color:var(--t-200)] px-6 py-4 shrink-0 bg-[color:var(--t-bg)]">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-600 mb-2">{tx('Related articles')}</h3>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {related.map(r => (
                    <li key={r.id}>
                      <button type="button" onClick={() => setOpenArticle(r)} className="w-full text-left bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-600)] p-2.5 cursor-pointer">
                        <span className="block text-xs text-slate-500">{tx(r.category)}</span>
                        <span className="text-xs font-semibold leading-snug line-clamp-2 [overflow-wrap:anywhere]">{r.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="no-print border-t border-[color:var(--t-200)] p-4 flex flex-wrap gap-2.5 items-center shrink-0 bg-white">
              <button type="button" onClick={() => toggleSaved(openArticle.id)} aria-pressed={savedIds.includes(openArticle.id)}
                className="min-h-[44px] px-4 border border-[color:var(--t-200)] bg-white hover:bg-[color:var(--t-100)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                <Bookmark className={`h-4 w-4 ${savedIds.includes(openArticle.id) ? 'fill-current text-[color:var(--t-600)]' : ''}`} /> {savedIds.includes(openArticle.id) ? tx('Saved') : tx('Save')}
              </button>
              <button type="button" onClick={() => window.print()} className="min-h-[44px] px-4 border border-[color:var(--t-200)] bg-white hover:bg-[color:var(--t-100)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                <Printer className="h-4 w-4" /> {tx('Print')}
              </button>
              {isPractitioner && (
                <button type="button" onClick={() => setRecOpen(v => !v)} aria-expanded={recOpen} className="min-h-[44px] px-4 border border-[color:var(--t-200)] bg-white hover:bg-[color:var(--t-100)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Send className="h-4 w-4" /> {tx('Recommend to a patient')}
                </button>
              )}
              {onReportProblem && (
                <button type="button" onClick={() => { const a = openArticle; setOpenArticle(null); onReportProblem(a); }} className="min-h-[44px] px-4 text-xs font-semibold text-slate-600 hover:text-rose-700 inline-flex items-center gap-2 cursor-pointer">
                  <Flag className="h-4 w-4" /> {tx('Report a problem')}
                </button>
              )}
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => setOpenArticle(null)}
                className="min-h-[44px] px-5 border border-[color:var(--t-200)] bg-white hover:bg-[color:var(--t-100)] text-[color:var(--ink)] text-xs font-semibold cursor-pointer"
              >
                {tx('Close')}
              </button>
              {isPatientWorkspace && (
                <button
                  type="button"
                  onClick={() => { const sp = specialtyFor(openArticle, professionals); setOpenArticle(null); onFindDoctor(sp ?? undefined); }}
                  className="min-h-[44px] px-5 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold cursor-pointer"
                >
                  {(() => { const sp = specialtyFor(openArticle, professionals); return sp ? tx('Find a {name}', { name: tx(sp) }) : tx('Find a doctor'); })()}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
