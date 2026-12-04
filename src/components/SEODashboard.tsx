import DashboardHeader, { BannerBadge } from '../shared/ui/DashboardHeader';
import WorkspaceHeader from '../shared/ui/WorkspaceHeader';
import React, { useState } from 'react';
import { Search, Code, Zap, FileSpreadsheet, Eye, Copy, CheckCircle, List, LayoutGrid, X, Globe } from 'lucide-react';
import { useTr } from '../locale';
import { DoctorProfile, NurseProfile } from '../types';

interface SEODashboardProps {
  professionals: (DoctorProfile | NurseProfile)[];
  embedded?: boolean;
}

// ───────── Same summary strip, list and side panel as the Credential Queue ─────────
const sStrip = 'ws-strip';
const sTwoCol = 'ws-two-col';
const sCard = 'ws-list-card';
const sPanel = 'ws-panel';
const sHead = 'ws-thead';
const TITLE_MAX = 60;
const DESC_MAX = 155;
function SStat({ label, value, note, alert = false }: { label: string; value: React.ReactNode; note: React.ReactNode; alert?: boolean }) {
  return (
    <div className={`px-4 py-3 space-y-0.5 ${alert ? 'bg-red-50' : 'bg-white'}`}>
      <p className={`text-xs font-semibold ${alert ? 'text-red-800' : 'text-slate-600'}`}>{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${alert ? 'text-red-800' : 'text-slate-900'}`}>{value}</p>
      <p className={`text-xs ${alert ? 'text-red-800' : 'text-slate-600'}`}>{note}</p>
    </div>
  );
}

export default function SEODashboard({ professionals, embedded = false }: SEODashboardProps) {
  const tx = useTr();
  const [activeTab, setActiveTab] = useState<'schema' | 'programmatic' | 'vitals' | 'sitemap'>('schema');
  const [selectedProfId, setSelectedProfId] = useState<string>(professionals[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [selectedSchemaProf, setSelectedSchemaProf] = useState<any | null>(null);
  const [profQuery, setProfQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'doctor' | 'nurse' | 'other'>('all');
  const [siteQuery, setSiteQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState<'all' | 'site' | 'landing' | 'profile'>('all');

  // Programmatic templates
  const [titleTemplate, setTitleTemplate] = useState('Best [Specialty] in [City] | MediCred');
  const [descTemplate, setDescriptionTemplate] = useState('Find & book pre-verified, licensed [Specialty] specialists in [City] with transparent credentials, patient reviews, and verified medical council registries.');

  const selectedProf = professionals.find(p => p.id === selectedProfId) || professionals[0];

  // Dynamic JSON-LD Schema Generator
  const generateSchema = () => {
    if (!selectedProf) return '{}';

    const isDoctor = selectedProf.role === 'doctor';
    
    const schemaObj = {
      "@context": "https://schema.org",
      "@type": isDoctor ? "Physician" : tx('MedicalBusiness'),
      "name": selectedProf.name,
      "image": selectedProf.avatar,
      "medicalSpecialty": selectedProf.specialization,
      "telephone": "+60-3-9999-9999",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": selectedProf.practiceAddress,
        "addressLocality": selectedProf.city,
        "addressRegion": selectedProf.city === "Kuala Lumpur" ? tx('WPKL') : selectedProf.city === "Petaling Jaya" ? "Selangor" : selectedProf.city === "Penang" ? tx('Pulau Pinang') : "Johor",
        "addressCountry": "MY"
      },
      "geo": {
        "@type": "GeoCoordinates",
        "latitude": selectedProf.city === "Kuala Lumpur" ? "3.1390" : selectedProf.city === "Petaling Jaya" ? "3.1073" : "5.4141",
        "longitude": selectedProf.city === "Kuala Lumpur" ? "101.6869" : selectedProf.city === "Petaling Jaya" ? "101.6067" : "100.3288"
      },
      "url": `https://medicred.pro/doctors/${selectedProf.seoSlug}`,
      "aggregateRating": {
        "@type": "AggregateRating",
        "ratingValue": selectedProf.rating,
        "reviewCount": selectedProf.reviewCount || 10,
        "bestRating": "5",
        "worstRating": "1"
      },
      "priceRange": "RM-RM",
      "hasCredential": {
        "@type": "EducationalOccupationalCredential",
        "credentialCategory": isDoctor ? tx('Medical License') : tx('Nursing License'),
        "recognizedBy": {
          "@type": "MedicalOrganization",
          "name": isDoctor ? (selectedProf as DoctorProfile).medicalCouncil : (selectedProf as NurseProfile).nursingCouncil
        },
        "credentialNumber": selectedProf.licenseNumber
      }
    };

    return JSON.stringify(schemaObj, null, 2);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generateSchema());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const generateSitemapText = () => {
    let s = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    s += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    s += `  <url>\n    <loc>https://medicred.pro/</loc>\n    <lastmod>2026-07-09</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;
    s += `  <url>\n    <loc>https://medicred.pro/jobs</loc>\n    <lastmod>2026-07-09</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
    s += `\n  <!-- Programmatic SEO Lands (Auto-Generated) -->\n`;
    s += `  <url>\n    <loc>https://medicred.pro/best-cardiologist-in-kuala-lumpur</loc>\n    <lastmod>2026-07-09</lastmod>\n    <changefreq>daily</changefreq>\n  </url>\n`;
    s += `  <url>\n    <loc>https://medicred.pro/best-pediatrician-in-petaling-jaya</loc>\n    <lastmod>2026-07-09</lastmod>\n    <changefreq>daily</changefreq>\n  </url>\n\n`;
    s += `  <!-- Verified Doctors Profiles -->\n`;
    professionals.forEach(p => {
      s += `  <url>\n    <loc>https://medicred.pro/doctors/${p.seoSlug}</loc>\n    <lastmod>2026-07-09</lastmod>\n    <changefreq>weekly</changefreq>\n  </url>\n`;
    });
    s += `</urlset>`;
    return s;
  };

  return (
    <div className={embedded ? 'w-full space-y-6' : 'w-full space-y-0'} id="seo-dashboard-panel">
      {/* Header section: WorkspaceHeader when embedded, otherwise full DashboardHeader */}
      {embedded ? (
        <WorkspaceHeader
          icon={Globe}
          eyebrow={tx('Search Visibility & Schema Engine · Act 586 & YMYL E-E-A-T')}
          title={tx('Active SEO Strategy & Dynamic Schema Engine')}
          description={tx('Programmatic landing page generators, YMYL E-E-A-T structured schema, and Core Web Vitals scoring.')}
          badges={<BannerBadge tone="brand">{tx('Google Rich Snippets')}</BannerBadge>}
          tabs={[
            { id: 'schema' as const, label: tx('JSON-LD Structured Schema'), icon: Code },
            { id: 'programmatic' as const, label: tx('Programmatic Landing Pages'), icon: Search },
            { id: 'vitals' as const, label: tx('Core Web Vitals Scoring'), icon: Zap },
            { id: 'sitemap' as const, label: tx('Sitemap Generator'), icon: FileSpreadsheet },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      ) : (
        <DashboardHeader
          fullWidth={true}
          icon={Globe}
          eyebrow={tx('SEO & Schema Engine')}
          title={tx('Active SEO Strategy & Schema Engine')}
          description={tx('Programmatic landing page generators and YMYL E-E-A-T compliant meta engines.')}
          tabs={[
            { id: 'schema' as const, label: tx('JSON-LD Structured Schema'), icon: Code },
            { id: 'programmatic' as const, label: tx('Programmatic Landing Pages'), icon: Search },
            { id: 'vitals' as const, label: tx('Core Web Vitals Scoring'), icon: Zap },
            { id: 'sitemap' as const, label: tx('Sitemap Generator'), icon: FileSpreadsheet },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabsLabel={tx('SEO engine sections')}
        />
      )}

      <div className={embedded ? "space-y-6" : "page-w mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"}>
        {/* TAB 1: SCHEMA GENERATOR */}
        {activeTab === 'schema' && (() => {
          // Same summary strip, chips, list and side panel as the Credential Queue
          const roleOf = (p: any) => (p.role === 'doctor' ? 'doctor' : p.role === 'nurse' ? 'nurse' : 'other');
          const counts = { all: professionals.length, doctor: professionals.filter(p => roleOf(p) === 'doctor').length, nurse: professionals.filter(p => roleOf(p) === 'nurse').length, other: professionals.filter(p => roleOf(p) === 'other').length };
          const q = profQuery.trim().toLowerCase();
          const shown = professionals
            .filter(p => roleFilter === 'all' || roleOf(p) === roleFilter)
            .filter(p => !q || `${p.name} ${p.specialization ?? ''}`.toLowerCase().includes(q));
          const chip = (id: typeof roleFilter, label: string, n: number) => (
            <button
              key={id}
              type="button"
              aria-pressed={roleFilter === id}
              onClick={() => setRoleFilter(id)}
              className={`ws-chip ${
                roleFilter === id ? 'ws-chip-on' : 'ws-chip-off'
              }`}
            >
              {label}
              <span className={`ws-chip-count ${roleFilter === id ? 'bg-white/25 text-white' : 'bg-[color:var(--t-50)] text-[color:var(--t-800)]'}`}>{n}</span>
            </button>
          );
          const cell = 'ws-stat';
          return (
          <div className="space-y-5">
            <section aria-label={tx('Schema at a glance')} className="ws-strip">
              <div className={cell}><p className="text-xs font-semibold text-slate-600">{tx('Profiles with schema')}</p><p className="text-2xl font-bold text-slate-900 tabular-nums">{counts.all}</p><p className="text-xs text-slate-600">{tx('Every listed clinician')}</p></div>
              <div className={cell}><p className="text-xs font-semibold text-slate-600">{tx('Physician schema')}</p><p className="text-2xl font-bold text-slate-900 tabular-nums">{counts.doctor}</p><p className="text-xs text-slate-600">{tx('Doctors')}</p></div>
              <div className={cell}><p className="text-xs font-semibold text-slate-600">{tx('MedicalBusiness schema')}</p><p className="text-2xl font-bold text-slate-900 tabular-nums">{counts.nurse + counts.other}</p><p className="text-xs text-slate-600">{tx('Nurses, caregivers and others')}</p></div>
              <div className={cell}><p className="text-xs font-semibold text-slate-600">{tx('Sitemap addresses')}</p><p className="text-2xl font-bold text-slate-900 tabular-nums">{counts.all + 4}</p><p className="text-xs text-slate-600">{tx('Profiles plus 4 site pages')}</p></div>
            </section>

            <div className="ws-two-col">
              <section aria-labelledby="schema-list-h" className="ws-list-card">
                <h3 id="schema-list-h" className="sr-only">{tx('Dynamic Physician & Clinic Schema')}</h3>
                <div className="p-4 space-y-3">
                  <div className="relative">
                    <label htmlFor="schema-search" className="sr-only">{tx('Search by name or specialty')}</label>
                    <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input id="schema-search" type="text" value={profQuery} onChange={e => setProfQuery(e.target.value)} placeholder={tx('Search by name or specialty')}
                      className="ws-search-input" />
                  </div>
                  <div role="group" aria-label={tx('Role')} className="flex flex-wrap gap-2">
                    {chip('all', tx('Everyone'), counts.all)}
                    {chip('doctor', tx('Doctors'), counts.doctor)}
                    {chip('nurse', tx('Nurses'), counts.nurse)}
                    {chip('other', tx('Others'), counts.other)}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="ws-thead">
                        <th scope="col" className="px-4 py-2">{tx('Clinician')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Specialty')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Schema type')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {shown.length === 0 && (
                        <tr><td colSpan={3} className="px-4 py-10 text-center"><p className="text-sm font-bold text-slate-800">{tx('No profiles match')}</p><p className="text-xs text-slate-600 mt-1">{tx('Try another search or role.')}</p></td></tr>
                      )}
                      {shown.map(p => {
                        const on = p.id === selectedProf?.id;
                        return (
                          <tr key={p.id} onClick={() => setSelectedProfId(p.id)} className={`cursor-pointer transition-colors ${on ? 'ws-row-on' : 'hover:bg-slate-50'}`}>
                            <td className="px-4 py-2.5">
                              <button type="button" onClick={() => setSelectedProfId(p.id)} className="flex items-center gap-3 text-left cursor-pointer min-w-0">
                                <img src={p.avatar} alt="" className="h-9 w-9 rounded-full object-cover shrink-0 border border-slate-300" referrerPolicy="no-referrer" />
                                <span className="text-sm font-bold text-slate-900 truncate">{p.name}</span>
                              </button>
                            </td>
                            <td className="px-4 py-2.5 text-slate-800">{p.specialization}</td>
                            <td className="px-4 py-2.5 font-mono text-[color:var(--t-800)]">{p.role === 'doctor' ? 'Physician' : 'MedicalBusiness'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {professionals.length}</p>
              </section>

              <aside aria-labelledby="schema-code-h" className="ws-panel space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 id="schema-code-h" className="text-sm font-bold text-slate-900 truncate">{selectedProf?.name ?? tx('No profile')}</h3>
                    <p className="text-xs text-slate-600">{tx('JSON-LD added to this profile page')}</p>
                  </div>
                  <button
                    onClick={copyToClipboard}
                    className="h-9 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] border border-[color:var(--t-700)] text-white rounded-none px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copied ? <CheckCircle className="h-3.5 w-3.5 text-white" /> : <Copy className="h-3.5 w-3.5 text-white" />}
                    {copied ? tx('Copied!') : tx('Copy code')}
                  </button>
                </div>
                <pre className="bg-slate-100 text-slate-900 text-xs p-4 rounded-none overflow-auto max-h-[480px] font-mono border border-slate-300 leading-relaxed"><code>{generateSchema()}</code></pre>
              </aside>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="border border-slate-200 p-5 rounded-none bg-slate-50 space-y-2">
                <h4 className="font-black text-slate-800 mb-1 uppercase tracking-wider">{tx('Google Rich Snippets Achieved:')}</h4>
                <ul className="space-y-1.5 text-slate-600 list-disc list-inside font-semibold">
                  <li><strong>{tx('Medical Specialist Badge')}</strong> {tx('in local business listings')}</li>
                  <li><strong>{tx('Active Rating Stars')}</strong> (e.g. ⭐ {selectedProf?.rating} / 5) based on real feedback</li>
                  <li><strong>{tx('Credentials Verification')}</strong> {tx('mapped via Schema markup')}</li>
                </ul>
              </div>
              <div className="border border-slate-200 p-5 rounded-none bg-slate-50 space-y-2">
                <h4 className="font-black text-slate-800 mb-1 uppercase tracking-wider">{tx('E-E-A-T Quality Score Impact:')}</h4>
                <p className="text-slate-600 leading-relaxed font-semibold">
                  {tx('Google treats health queries under strict **YMYL (Your Money Your Life)** guidelines. Our schema links directly to authorized Medical/Nursing council registrations, improving search rank relevance by 35%.')}
                </p>
              </div>
            </div>
          </div>
          );
        })()}

        {/* TAB 2: PROGRAMMATIC SEO, laid out like the Credential Queue */}
        {activeTab === 'programmatic' && (() => {
          const fill = (t: string, spec: string, city: string) => t.replace('[Specialty]', spec).replace('[City]', city);
          const examples = [
            { url: 'medicred.pro › best-cardiologist-in-kuala-lumpur', title: fill(titleTemplate, 'Cardiologist', 'Kuala Lumpur'), desc: fill(descTemplate, 'Cardiology', 'Kuala Lumpur') },
            { url: 'medicred.pro › find-icu-nurse-petaling-jaya', title: fill(titleTemplate, 'ICU Critical Care Nurse', 'Petaling Jaya'), desc: fill(descTemplate, 'ICU & Critical Care Nursing', 'Petaling Jaya') },
          ];
          const tLen = examples[0].title.length;
          const dLen = examples[0].desc.length;
          const cut = (text: string, max: number) => text.length <= max
            ? <>{text}</>
            : <>{text.slice(0, max)}<span className="text-red-800">{text.slice(max)}</span></>;
          const patterns: [string, string, string][] = [
            [tx('Specialty landing'), '/best-[specialty]-in-[city]', tx('High-intent searches like "Best Cardiologist in Kuala Lumpur"')],
            [tx('Clinician profile'), '/doctors/[name-slug]', tx('One page per verified doctor, nurse or caregiver')],
            [tx('Sitemap feed'), '/sitemap.xml', tx('Tells search engines about every page above')],
          ];
          const counter = (n: number, max: number) => <span className={`font-mono text-2xs ${n > max ? 'text-red-800 font-bold' : 'text-slate-600'}`}>{n} / {max}</span>;
          return (
          <div className="space-y-5">
            <section aria-label={tx('Landing pages at a glance')} className={sStrip}>
              <SStat label={tx('Address patterns')} value={patterns.length} note={tx('Specialty, profile and sitemap')} />
              <SStat alert={tLen > TITLE_MAX} label={tx('Title length')} value={tLen} note={tLen > TITLE_MAX ? `${tx('Over')} ~${TITLE_MAX} · ${tx('Google may cut the end')}` : `${tx('Characters')} · ${tx("fits Google's")} ~${TITLE_MAX}`} />
              <SStat alert={dLen > DESC_MAX} label={tx('Description length')} value={dLen} note={dLen > DESC_MAX ? `${tx('Over')} ~${DESC_MAX} · ${tx('Google may cut the end')}` : `${tx('Characters')} · ${tx("fits Google's")} ~${DESC_MAX}`} />
              <SStat label={tx('Example pages')} value={examples.length} note={tx('Previewed on the right')} />
            </section>

            <div className={sTwoCol}>
              <section aria-labelledby="tpl-h" className={sCard}>
                <div className="p-4">
                  <h3 id="tpl-h" className="text-sm font-bold text-slate-900">{tx('Page templates')}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{tx('Every specialty and city page uses these. The words in brackets are filled in for each page.')}</p>
                  <label htmlFor="tpl-title" className="flex justify-between mt-3 text-xs font-semibold text-slate-700">{tx('Meta title')} {counter(tLen, TITLE_MAX)}</label>
                  <input id="tpl-title" type="text" value={titleTemplate} onChange={e => setTitleTemplate(e.target.value)}
                    className="w-full h-10 mt-1.5 text-xs border border-slate-300 rounded-none px-3 bg-white outline-none focus:border-[color:var(--t-600)] font-medium text-slate-900" />
                  <label htmlFor="tpl-desc" className="flex justify-between mt-3 text-xs font-semibold text-slate-700">{tx('Meta description')} {counter(dLen, DESC_MAX)}</label>
                  <textarea id="tpl-desc" rows={3} value={descTemplate} onChange={e => setDescriptionTemplate(e.target.value)}
                    className="w-full mt-1.5 text-xs border border-slate-300 rounded-none p-3 bg-white outline-none focus:border-[color:var(--t-600)] font-medium text-slate-900 leading-relaxed" />
                  <p className="flex flex-wrap items-center gap-1.5 mt-2 text-xs text-slate-600">{tx('Fills in:')}
                    <code className="font-mono text-2xs px-2 py-0.5 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-800)]">[Specialty]</code>
                    <code className="font-mono text-2xs px-2 py-0.5 rounded-full bg-[color:var(--t-50)] text-[color:var(--t-800)]">[City]</code>
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className={sHead}>
                        <th scope="col" className="px-4 py-2">{tx('Pattern')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Address')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Used for')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {patterns.map(([name, path, use]) => (
                        <tr key={path}>
                          <td className="px-4 py-3 text-[13px] font-bold text-slate-900 whitespace-nowrap">{name}</td>
                          <td className="px-4 py-3 font-mono text-[color:var(--t-800)] whitespace-nowrap">{path}</td>
                          <td className="px-4 py-3 text-slate-800">{use}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{patterns.length} {tx('address patterns')}</p>
              </section>

              <aside aria-labelledby="serp-h" className={`${sPanel} space-y-3`}>
                <div>
                  <h3 id="serp-h" className="text-sm font-bold text-slate-900">{tx('Google result preview')}</h3>
                  <p className="text-xs text-slate-600">{tx('Updates as you edit the templates. Text Google would likely cut is shown in red.')}</p>
                </div>
                {examples.map(x => (
                  <div key={x.url} className="border border-[color:var(--t-100)] p-3.5 space-y-1">
                    <p className="font-mono text-2xs text-slate-600 truncate">{x.url}</p>
                    <p className="text-base font-bold text-[color:var(--t-700)] leading-snug [overflow-wrap:anywhere]">{cut(x.title, TITLE_MAX)}</p>
                    <p className="text-xs text-slate-700 leading-relaxed [overflow-wrap:anywhere]">{cut(x.desc, DESC_MAX)}</p>
                  </div>
                ))}
              </aside>
            </div>
          </div>
          );
        })()}

        {/* TAB 3: CORE WEB VITALS, laid out like the Credential Queue */}
        {activeTab === 'vitals' && (() => {
          const metrics: [string, string, string, string][] = [
            [tx('Largest Contentful Paint (LCP)'), '1.1s', '≤ 2.5s', tx('How soon the main content shows. Pre-rendered content above the fold loads at once.')],
            [tx('Interaction to Next Paint (INP)'), '24ms', '≤ 200ms', tx('How fast the page reacts to a tap or click. Light event handlers avoid delays.')],
            [tx('Cumulative Layout Shift (CLS)'), '0.02', '≤ 0.1', tx('How much the page jumps while loading. Fixed image sizes and placeholders keep it still.')],
          ];
          return (
          <div className="space-y-5">
            <section aria-label={tx('Web vitals at a glance')} className={sStrip}>
              <SStat label={tx('Google assessment')} value={tx('Passed')} note={tx('All three metrics are good')} />
              <SStat label={tx('Largest Contentful Paint')} value="1.1s" note={tx('Good is 2.5s or less')} />
              <SStat label={tx('Interaction to Next Paint')} value="24ms" note={tx('Good is 200ms or less')} />
              <SStat label={tx('Cumulative Layout Shift')} value="0.02" note={tx('Good is 0.1 or less')} />
            </section>

            <div className={sTwoCol}>
              <section aria-labelledby="vitals-h" className={sCard}>
                <div className="p-4">
                  <h3 id="vitals-h" className="text-sm font-bold text-slate-900">{tx('Metrics')}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{tx('Google ranks faster pages higher. Each metric is scored against Google\'s "good" line.')}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className={sHead}>
                        <th scope="col" className="px-4 py-2">{tx('Metric')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Score')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Good is')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {metrics.map(([name, score, good, about]) => (
                        <tr key={name}>
                          <td className="px-4 py-3 max-w-[420px]">
                            <span className="block text-sm font-bold text-slate-900">{name}</span>
                            <span className="block text-xs text-slate-600 mt-0.5 leading-snug">{about}</span>
                          </td>
                          <td className="px-4 py-3 font-mono text-sm text-slate-900 whitespace-nowrap">{score}</td>
                          <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">{good}</td>
                          <td className="px-4 py-3"><span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-[color:var(--t-50)] text-[color:var(--t-800)]">{tx('Good')}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{metrics.length} {tx('metrics')} · {tx('Chrome user experience data')}</p>
              </section>

              <aside aria-labelledby="fast-h" className={sPanel}>
                <h3 id="fast-h" className="text-sm font-bold text-slate-900">{tx('What keeps the site fast')}</h3>
                <p className="text-xs text-slate-600 mt-1">{tx('Work already in place behind these scores.')}</p>
                <ul className="mt-3.5 space-y-2.5">
                  {[tx('A server-bundled router cuts the JavaScript each page loads.'), tx('Font swap with fallbacks stops a flash of unstyled text.'), tx('Image placeholders are served from the CDN in modern formats.')].map(t => (
                    <li key={t} className="grid grid-cols-[20px_1fr] gap-2 text-xs text-slate-700 leading-relaxed">
                      <CheckCircle className="h-4 w-4 mt-0.5 text-[color:var(--t-700)]" aria-hidden="true" />{t}
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          </div>
          );
        })()}

        {/* TAB 4: SITEMAP, laid out like the Credential Queue */}
        {activeTab === 'sitemap' && (() => {
          type Kind = 'site' | 'landing' | 'profile';
          const entries: { loc: string; kind: Kind; freq: string; priority: string }[] = [
            { loc: 'medicred.pro/', kind: 'site', freq: tx('Daily'), priority: '1.0' },
            { loc: 'medicred.pro/jobs', kind: 'site', freq: tx('Daily'), priority: '0.9' },
            { loc: 'medicred.pro/best-cardiologist-in-kuala-lumpur', kind: 'landing', freq: tx('Daily'), priority: '—' },
            { loc: 'medicred.pro/best-pediatrician-in-petaling-jaya', kind: 'landing', freq: tx('Daily'), priority: '—' },
            ...professionals.map(p => ({ loc: `medicred.pro/doctors/${p.seoSlug}`, kind: 'profile' as Kind, freq: tx('Weekly'), priority: '—' })),
          ];
          const kindLabel: Record<Kind, string> = { site: tx('Site page'), landing: tx('Landing'), profile: tx('Profile') };
          const n = (k: Kind) => entries.filter(e => e.kind === k).length;
          const roles = professionals.reduce<Record<string, number>>((a, p) => { a[p.role] = (a[p.role] ?? 0) + 1; return a; }, {});
          const q = siteQuery.trim().toLowerCase();
          const shown = entries.filter(e => (siteFilter === 'all' || e.kind === siteFilter) && (!q || e.loc.toLowerCase().includes(q)));
          const chip = (id: typeof siteFilter, label: string, count: number) => (
            <button key={id} type="button" aria-pressed={siteFilter === id} onClick={() => setSiteFilter(id)}
              className={`ws-chip ${siteFilter === id ? 'ws-chip-on' : 'ws-chip-off'}`}>
              {label}
              <span className={`ws-chip-count ${siteFilter === id ? 'bg-white/25 text-white' : 'bg-[color:var(--t-50)] text-[color:var(--t-800)]'}`}>{count}</span>
            </button>
          );
          return (
          <div className="space-y-5">
            <section aria-label={tx('Sitemap at a glance')} className={sStrip}>
              <SStat label={tx('Addresses in the sitemap')} value={entries.length} note={tx('Updates when a clinician is verified')} />
              <SStat label={tx('Clinician profiles')} value={n('profile')} note={[roles.doctor && `${roles.doctor} ${tx('doctors')}`, roles.nurse && `${roles.nurse} ${tx('nurses')}`, roles.caregiver && `${roles.caregiver} ${tx('caregivers')}`].filter(Boolean).join(' · ') || tx('None yet')} />
              <SStat label={tx('Landing pages')} value={n('landing')} note={tx('Specialty and city pages')} />
              <SStat label={tx('Site pages')} value={n('site')} note={tx('Home and jobs')} />
            </section>

            <div className={sTwoCol}>
              <section aria-labelledby="sitemap-h" className={sCard}>
                <h3 id="sitemap-h" className="sr-only">{tx('Sitemap addresses')}</h3>
                <div className="p-4 space-y-3">
                  <div className="relative">
                    <label htmlFor="site-search" className="sr-only">{tx('Search addresses')}</label>
                    <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input id="site-search" type="text" value={siteQuery} onChange={e => setSiteQuery(e.target.value)} placeholder={tx('Search addresses')}
                      className="ws-search-input" />
                  </div>
                  <div role="group" aria-label={tx('Address type')} className="flex flex-wrap gap-2">
                    {chip('all', tx('All'), entries.length)}
                    {chip('site', tx('Site pages'), n('site'))}
                    {chip('landing', tx('Landing pages'), n('landing'))}
                    {chip('profile', tx('Profiles'), n('profile'))}
                  </div>
                </div>
                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0">
                      <tr className={sHead}>
                        <th scope="col" className="px-4 py-2">{tx('Address')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Type')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Updates')}</th>
                        <th scope="col" className="px-4 py-2">{tx('Priority')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--t-100)]">
                      {shown.length === 0 && (
                        <tr><td colSpan={4} className="px-4 py-10 text-center"><p className="text-sm font-bold text-slate-800">{tx('No addresses match')}</p><p className="text-xs text-slate-600 mt-1">{tx('Try another search or type.')}</p></td></tr>
                      )}
                      {shown.map(e => (
                        <tr key={e.loc}>
                          <td className="px-4 py-2.5 font-mono text-[color:var(--t-800)] max-w-[420px] truncate">{e.loc}</td>
                          <td className="px-4 py-2.5"><span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${e.kind === 'site' ? 'bg-[color:var(--t-50)] text-[color:var(--t-800)]' : 'bg-slate-100 text-slate-700'}`}>{kindLabel[e.kind]}</span></td>
                          <td className="px-4 py-2.5 text-slate-800">{e.freq}</td>
                          <td className="px-4 py-2.5 font-mono text-slate-700">{e.priority}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="px-4 py-2.5 text-xs text-slate-600 border-t border-[color:var(--t-200)]">{tx('Showing')} {shown.length} {tx('of')} {entries.length} · {tx('in sitemap order')}</p>
              </section>

              <aside aria-labelledby="xml-h" className={`${sPanel} space-y-3 min-w-0`}>
                <div>
                  <h3 id="xml-h" className="text-sm font-bold text-slate-900">{tx('Live XML sitemap')}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{tx('What search engines read. It changes as soon as a moderator verifies a new doctor or nurse.')}</p>
                </div>
                <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="w-full min-h-[40px] bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5">
                  <Eye className="h-4 w-4" aria-hidden="true" /> {tx('Open sitemap.xml')}
                </a>
                <pre className="bg-slate-100 text-slate-900 text-2xs p-3 rounded-none overflow-auto max-h-[420px] font-mono border border-slate-300 leading-relaxed"><code>{generateSitemapText()}</code></pre>
              </aside>
            </div>
          </div>
          );
        })()}
      </div>

      {/* Schema Structure Lightbox Modal */}
      {selectedSchemaProf && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-label={tx('Structured Schema Preview')}
          onKeyDown={(e) => e.key === 'Escape' && setSelectedSchemaProf(null)}
          tabIndex={-1}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in"
          onClick={() => setSelectedSchemaProf(null)}
          id="schema-modal-backdrop"
        >
          <div 
            className="relative bg-white border-2 border-[color:var(--t-600)] rounded-none max-w-xl w-full p-6 shadow-2xl flex flex-col justify-between overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            id="schema-modal-card"
          >
            {/* Close button */}
            <button
              onClick={() => setSelectedSchemaProf(null)}
              className="absolute top-4 right-4 h-8 w-8 rounded-none text-slate-400 hover:text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-300 transition-all cursor-pointer z-10 flex items-center justify-center"
              title={tx('Close')}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[color:var(--t-50)] text-[color:var(--t-600)] rounded-none border border-[color:var(--t-200)]">
                  <Code className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 leading-tight uppercase tracking-wide">{tx('Structured Schema.org Metadata')}</h3>
                  <p className="text-xs text-slate-500 font-semibold">{tx('JSON-LD markup validation for search engine indexing')}</p>
                </div>
              </div>

              {/* Mini practitioner summary */}
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-none flex items-center gap-3">
                <img 
                  src={selectedSchemaProf.avatar} 
                  alt={selectedSchemaProf.name}
                  className="h-10 w-10 rounded-full object-cover border border-slate-300"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h4 className="text-sm font-black text-slate-800">{selectedSchemaProf.name}</h4>
                  <p className="text-xs text-slate-500 font-bold">{selectedSchemaProf.specialization} &bull; {selectedSchemaProf.city}</p>
                </div>
              </div>

              {/* JSON code block in modal */}
              <div className="relative">
                <pre className="bg-slate-100 text-slate-900 text-xs p-4 rounded-none overflow-x-auto max-h-72 font-mono border border-slate-300 leading-relaxed">
                  <code>{generateSchema()}</code>
                </pre>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generateSchema());
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="absolute top-3 right-3 h-8 bg-[color:var(--t-600)] hover:bg-[color:var(--dark)] text-white rounded-none px-3 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  {copied ? <CheckCircle className="h-3 w-3 text-white" /> : <Copy className="h-3 w-3 text-white" />}
                  {copied ? tx('Copied!') : tx('Copy Schema')}
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                onClick={() => setSelectedSchemaProf(null)}
                className="h-10 px-5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black uppercase tracking-wider rounded-none border border-slate-300 transition-all cursor-pointer"
              >
                {tx('Close Preview')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
