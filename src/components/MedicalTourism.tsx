import { CustomSelect } from '../shared/ui/CustomSelect';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plane, Search, FolderOpen, Info, BadgeCheck, Languages, Utensils, Car, HeartHandshake, Building2, Download, Trash2, Copy, Printer, AlertCircle, X } from 'lucide-react';
import DashboardHeader, { FilterSelect } from '../shared/ui/DashboardHeader';
import { formatMoney, formatDate, useTr } from '../locale';
import { useDialogA11y } from '../shared/ui/useDialogA11y';
import { ViewToggle, useDirectoryView } from '../shared/ui/ViewToggle';

const jget = (url: string) => fetch(url).then(r => r.json());
const jsend = (method: string, url: string, body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());

export type MedicalTourismTab = 'find' | 'cases' | 'info';

/** The words for where a request is. The Assistance & Quotes page uses the same ones. */
export const CASE_STATUS_LABEL: Record<string, string> = { enquiry: 'Request sent', quoted: 'Quote received', accepted: 'Quote accepted', in_treatment: 'In treatment', completed: 'Completed', closed: 'Closed' };
const NEXT_STEP: Record<string, string> = {
  enquiry: 'Waiting for the hospital to send a quote. It will appear here and you will get a notification.',
  quoted: 'A quote is ready. Read it under Quotes, then accept or decline it.',
  accepted: 'You accepted the quote. The hospital will contact you about dates and payment.',
  in_treatment: 'Your treatment is under way. Use Messages for any questions.',
  completed: 'Treatment is finished. Your discharge summary is under Discharge.',
  closed: 'This request is closed.',
};
const CATEGORY_LABEL: Record<string, string> = {
  procedure: 'Procedure', doctor_fees: 'Doctor fees', hospital_stay: 'Hospital stay', tests: 'Tests', medication: 'Medication', follow_up: 'Follow-up', interpreter: 'Interpreter', transport: 'Transport', accommodation: 'Accommodation', other: 'Other',
};
const SERVICE_LABEL: Record<string, string> = { interpreter: 'Interpreter', airportPickup: 'Airport pickup', halalFood: 'Halal food', prayerRoom: 'Prayer room' };
const COUNTRIES: [string, string][] = [['MY', 'Malaysia'], ['ID', 'Indonesia'], ['SG', 'Singapore'], ['CN', 'China'], ['IN', 'India'], ['AU', 'Australia'], ['GB', 'United Kingdom'], ['US', 'United States'], ['SA', 'Saudi Arabia'], ['AE', 'United Arab Emirates'], ['JP', 'Japan'], ['XX', 'Other']];

const field = 'w-full border border-slate-300 bg-white px-3 h-11 min-h-[44px] text-xs text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] focus:ring-1 focus:ring-[color:var(--t-600)]';
const selectField = 'form-select w-full border border-slate-300 bg-white px-3 h-11 min-h-[44px] text-xs text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] focus:ring-1 focus:ring-[color:var(--t-600)]';
const label = 'block text-xs font-bold text-slate-800';
const primaryBtn = 'min-h-[44px] px-4 inline-flex items-center justify-center gap-2 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] disabled:bg-slate-300 disabled:text-slate-700 text-white text-xs font-bold cursor-pointer';
const plainBtn = 'min-h-[44px] px-4 inline-flex items-center justify-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold cursor-pointer';
const card = 'bg-white border border-[color:var(--t-200)] p-5';

interface MedicalTourismProps {
  onOpenProfessional?: (id: string) => void;
  embedded?: boolean;
  activeTab?: MedicalTourismTab;
  onTabChange?: (tab: MedicalTourismTab) => void;
}

/** Find a licensed hospital, ask it for a quote, follow the request. For patients in Malaysia and from abroad. */
export default function MedicalTourism({
  onOpenProfessional,
  embedded = false,
  activeTab: controlledActiveTab,
  onTabChange: setControlledActiveTab,
}: MedicalTourismProps) {
  const tx = useTr();
  const [internalTab, setInternalTab] = useState<MedicalTourismTab>('find');
  const [openCase, setOpenCase] = useState<string | null>(null);
  const tab = controlledActiveTab !== undefined ? controlledActiveTab : internalTab;
  const setTab = (t: MedicalTourismTab) => {
    if (setControlledActiveTab) setControlledActiveTab(t);
    setInternalTab(t);
    setOpenCase(null);
  };
  return (
    <div className={embedded ? "w-full space-y-4" : "w-full space-y-0"}>
      {!embedded && (
        <DashboardHeader
          icon={Plane}
          eyebrow={tx('Hospitals and medical travel')}
          title={tx('Global patient care')}
          description={tx('Find licensed hospitals in Malaysia, ask one for an itemised quote, and follow your request. For patients in Malaysia and from abroad.')}
          tabs={[{ id: 'find', label: tx('Find a hospital'), icon: Search }, { id: 'cases', label: tx('My requests'), icon: FolderOpen }, { id: 'info', label: tx('Travel information'), icon: Info }]}
          activeTab={tab}
          onTabChange={t => setTab(t as MedicalTourismTab)}
        />
      )}
      <div className={embedded ? "space-y-5" : "page-w mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5"}>
        {tab === 'find' && <Facilities onSent={id => { setTab('cases'); setOpenCase(id); }} />}
        {tab === 'cases' && <MyCases openId={openCase} onOpen={setOpenCase} onOpenProfessional={onOpenProfessional} onFind={() => setTab('find')} />}
        {tab === 'info' && <TravelInfo />}
      </div>
    </div>
  );
}

// ───────── hospitals ─────────
function Facilities({ onSent }: { onSent: (caseId: string) => void }) {
  const tx = useTr();
  const [all, setAll] = useState<any[] | null>(null);
  const [f, setF] = useState({ q: '', specialty: '', language: '', accreditation: '', service: '', abroad: '' });
  const [enquire, setEnquire] = useState<any | null>(null);
  const [hospitalView, setHospitalView] = useDirectoryView('tourism_hospitals_view');
  useEffect(() => { jget('/api/tourism/facilities').then(d => setAll(d.status === 'success' ? d.data : [])).catch(() => setAll([])); }, []);

  const options = useMemo(() => {
    const uniq = (pick: (x: any) => string[]): string[] => [...new Set<string>((all ?? []).flatMap(pick))].sort((a, b) => a.localeCompare(b));
    return { specialties: uniq(x => x.specialties), languages: uniq(x => x.languages) };
  }, [all]);

  const shown = useMemo(() => (all ?? []).filter(x =>
    (!f.q || `${x.name} ${x.city} ${x.state}`.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.specialty || x.specialties.includes(f.specialty)) &&
    (!f.language || x.languages.includes(f.language)) &&
    (!f.accreditation || x.accreditations.some((a: any) => a.body === f.accreditation)) &&
    (!f.service || x.services[f.service]) &&
    (!f.abroad || x.acceptsInternational)), [all, f]);
  const filtering = Object.values(f).some(Boolean);

  if (!all) return <p className="text-xs text-slate-700">{tx('Loading hospitals…')}</p>;
  return (
    <div className="space-y-4">
      {all.length > 0 && (
        <div className="bg-white border border-[color:var(--t-200)] p-3.5 space-y-2.5">
          <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                aria-label={tx('Name or city')}
                className="form-input pl-10 pr-9 h-10 text-xs"
                value={f.q}
                onChange={e => setF({ ...f, q: e.target.value })}
                placeholder={tx('Search hospital name, city, or state (e.g. Kuala Lumpur)...')}
              />
              {f.q && (
                <button
                  type="button"
                  onClick={() => setF({ ...f, q: '' })}
                  aria-label={tx('Clear search')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect
                label={tx('Specialty')}
                value={f.specialty || 'ALL'}
                onChange={v => setF({ ...f, specialty: v === 'ALL' ? '' : v })}
                options={[
                  { value: 'ALL', label: tx('Any specialty') },
                  ...options.specialties.map(s => ({ value: s, label: tx(s) })),
                ]}
              />
              <FilterSelect
                label={tx('Language')}
                value={f.language || 'ALL'}
                onChange={v => setF({ ...f, language: v === 'ALL' ? '' : v })}
                options={[
                  { value: 'ALL', label: tx('Any language') },
                  ...options.languages.map(s => ({ value: s, label: tx(s) })),
                ]}
              />
              <FilterSelect
                label={tx('Accreditation')}
                value={f.accreditation || 'ALL'}
                onChange={v => setF({ ...f, accreditation: v === 'ALL' ? '' : v })}
                options={[
                  { value: 'ALL', label: tx('Any') },
                  { value: 'JCI', label: 'JCI' },
                  { value: 'MSQH', label: 'MSQH' },
                ]}
              />
              <FilterSelect
                label={tx('Service')}
                value={f.service || 'ALL'}
                onChange={v => setF({ ...f, service: v === 'ALL' ? '' : v })}
                options={[
                  { value: 'ALL', label: tx('Any service') },
                  ...Object.entries(SERVICE_LABEL).map(([k, l]) => ({ value: k, label: tx(l) })),
                ]}
              />
              <FilterSelect
                label={tx('International')}
                value={f.abroad || 'ALL'}
                onChange={v => setF({ ...f, abroad: v === 'ALL' ? '' : v })}
                options={[
                  { value: 'ALL', label: tx('All hospitals') },
                  { value: '1', label: tx('Welcomes international patients') },
                ]}
              />
              {filtering && (
                <button
                  type="button"
                  onClick={() => setF({ q: '', specialty: '', language: '', accreditation: '', service: '', abroad: '' })}
                  className="h-10 px-3 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                >
                  {tx('Clear filters')}
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
            <p role="status" className="font-bold text-slate-800">
              {tx(shown.length === 1 ? '{n} hospital' : '{n} hospitals', { n: shown.length })}
            </p>
            <span className="text-xs font-medium text-slate-500 flex-1 min-w-0">
              {tx('Licensed Malaysian hospitals with verified international patient desks')}
            </span>
            <ViewToggle value={hospitalView} onChange={setHospitalView} />
          </div>
        </div>
      )}

      {all.length === 0 && (
        <div className="bg-white border border-dashed border-slate-300 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">{tx('No hospitals are listed right now.')}</p>
          <p className="text-xs text-slate-700">{tx('We list a hospital only while it is switched on and its licence is current, so this list can change. Please check again later, or contact support if you expected to see one.')}</p>
        </div>
      )}
      {all.length > 0 && shown.length === 0 && (
        <div className="bg-white border border-dashed border-slate-300 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">{tx('No hospital matches these filters.')}</p>
          <button type="button" className={plainBtn} onClick={() => setF({ q: '', specialty: '', language: '', accreditation: '', service: '', abroad: '' })}>{tx('Clear filters')}</button>
        </div>
      )}

      {hospitalView === 'list' ? (
      <ul aria-label={tx('Hospitals')} className={shown.length ? 'bg-white border border-[color:var(--t-200)] divide-y divide-[color:var(--t-100)]' : 'hidden'}>
        {shown.map(fa => (
          <li key={fa.id} className="p-4 sm:px-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1.7fr)_auto] gap-x-5 gap-y-2.5 lg:items-center">
            <div className="min-w-0 space-y-1.5">
              <h3 className="font-extrabold text-base flex items-center gap-2 text-slate-900"><Building2 className="h-4 w-4 text-[color:var(--t-600)] shrink-0" aria-hidden="true" />{fa.name}</h3>
              <p className="text-xs text-slate-700">{[fa.city, fa.state].filter(Boolean).join(', ')}</p>
              <div className="flex flex-wrap gap-1.5">
                {fa.licenceChecked && <span className="text-2xs font-bold px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-900 inline-flex items-center gap-1"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />{tx('Licence checked')}</span>}
                {fa.accreditations.map((a: any) => <span key={a.body} className="text-2xs font-bold px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-900">{tx('{body} checked, valid to {date}', { body: a.body, date: formatDate(a.validUntil) })}</span>)}
                {fa.mhtcMember && <span className="text-2xs font-bold px-2 py-0.5 border border-sky-300 bg-sky-50 text-sky-900">{tx('MHTC member')}</span>}
                {fa.acceptsInternational && <span className="text-2xs font-bold px-2 py-0.5 border border-slate-300 bg-slate-50 text-slate-800">{tx('Welcomes international patients')}</span>}
              </div>
            </div>
            <dl className="min-w-0 text-xs text-slate-800 space-y-1">
              <div className="flex gap-2"><dt className="font-bold shrink-0">{tx('Specialties')}</dt><dd className="line-clamp-1">{fa.specialties.map((x: string) => tx(x)).join(', ') || tx('Not listed')}</dd></div>
              <div className="flex gap-2"><dt className="font-bold shrink-0 inline-flex items-center gap-1"><Languages className="h-3.5 w-3.5" aria-hidden="true" />{tx('Languages')}</dt><dd className="line-clamp-1">{fa.languages.map((x: string) => tx(x)).join(', ') || tx('Not listed')}</dd></div>
              {Object.entries(SERVICE_LABEL).some(([k]) => fa.services[k]) && (
                <div className="flex gap-2"><dt className="font-bold shrink-0">{tx('Services')}</dt><dd className="line-clamp-1">{Object.entries(SERVICE_LABEL).filter(([k]) => fa.services[k]).map(([, l]) => tx(l)).join(', ')}</dd></div>
              )}
            </dl>
            <div className="lg:justify-self-end"><button onClick={() => setEnquire(fa)} className={primaryBtn}>{tx('Request a quote')}</button></div>
          </li>
        ))}
      </ul>
      ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {shown.map(fa => (
          <article key={fa.id} className={`${card} space-y-3 flex flex-col`}>
            <div>
              <h3 className="font-extrabold text-lg flex items-center gap-2 text-slate-900"><Building2 className="h-5 w-5 text-[color:var(--t-600)]" aria-hidden="true" />{fa.name}</h3>
              <p className="text-xs text-slate-700">{[fa.city, fa.state].filter(Boolean).join(', ')}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {fa.licenceChecked && <span className="text-2xs font-bold px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-900 inline-flex items-center gap-1"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />{tx('Licence checked')}</span>}
              {fa.accreditations.map((a: any) => <span key={a.body} className="text-2xs font-bold px-2 py-0.5 border border-emerald-300 bg-emerald-50 text-emerald-900">{tx('{body} checked, valid to {date}', { body: a.body, date: formatDate(a.validUntil) })}</span>)}
              {fa.mhtcMember && <span className="text-2xs font-bold px-2 py-0.5 border border-sky-300 bg-sky-50 text-sky-900">{tx('MHTC member')}</span>}
              {fa.acceptsInternational && <span className="text-2xs font-bold px-2 py-0.5 border border-slate-300 bg-slate-50 text-slate-800">{tx('Welcomes international patients')}</span>}
              {fa.accreditations.length === 0 && <span className="text-xs text-slate-700 py-0.5">{tx('No accreditation checked by us yet')}</span>}
            </div>
            {fa.description && <p className="text-xs text-slate-800 leading-relaxed">{fa.description}</p>}
            <dl className="text-xs text-slate-800 space-y-1">
              <div className="flex gap-2"><dt className="font-bold shrink-0">{tx('Specialties')}</dt><dd>{fa.specialties.map((x: string) => tx(x)).join(', ') || tx('Not listed')}</dd></div>
              <div className="flex gap-2"><dt className="font-bold shrink-0 inline-flex items-center gap-1"><Languages className="h-3.5 w-3.5" aria-hidden="true" />{tx('Languages')}</dt><dd>{fa.languages.map((x: string) => tx(x)).join(', ') || tx('Not listed')}</dd></div>
              {fa.practitioners.length > 0 && <div className="flex gap-2"><dt className="font-bold shrink-0">{tx('Doctors')}</dt><dd>{fa.practitioners.map((p: any) => `${p.name} (${tx(p.specialization)})`).join(' · ')}</dd></div>}
            </dl>
            <div className="text-xs text-slate-800 flex flex-wrap gap-x-4 gap-y-1">
              {Object.entries(SERVICE_LABEL).filter(([k]) => fa.services[k]).map(([k, l]) => <span key={k} className="inline-flex items-center gap-1">{k === 'halalFood' ? <Utensils className="h-4 w-4" aria-hidden="true" /> : k === 'airportPickup' ? <Car className="h-4 w-4" aria-hidden="true" /> : <HeartHandshake className="h-4 w-4" aria-hidden="true" />}{tx(l)}</span>)}
              {fa.services.accommodationPartners?.length > 0 && <span>{tx('Stay: ')}{fa.services.accommodationPartners.join(', ')}</span>}
            </div>
            <div className="pt-1 mt-auto"><button onClick={() => setEnquire(fa)} className={primaryBtn}>{tx('Request a quote')}</button></div>
          </article>
        ))}
      </div>
      )}
      {enquire && <EnquiryForm facility={enquire} onClose={() => setEnquire(null)} onSent={onSent} />}
    </div>
  );
}

function EnquiryForm({ facility, onClose, onSent }: { facility: any; onClose: () => void; onSent: (id: string) => void }) {
  const tx = useTr();
  const [v, setV] = useState({ summary: '', specialty: '', homeCountry: '', preferredFrom: '', preferredTo: '', interpreterLanguage: '', consent: false, shareDocuments: false, practitionerId: '' });
  const [needs, setNeeds] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // Focus moves into the form, Tab stays inside, Escape closes, focus returns to the button that opened it
  const dialogRef = useDialogA11y(true, onClose);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const d = await jsend('POST', '/api/tourism/cases', { facilityId: facility.id, ...v, practitionerId: v.practitionerId || undefined, preferredFrom: v.preferredFrom || undefined, preferredTo: v.preferredTo || undefined, needs: { ...needs, interpreterLanguage: v.interpreterLanguage } });
      if (d.status === 'success') onSent(d.data.id); else setErr(d.message || tx('The request could not be sent.'));
    } catch { setErr(tx('Network error. Please try again.')); } finally { setBusy(false); }
  };
  return (
    <div ref={dialogRef} className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="enq-title">
      <form onSubmit={submit} className="bg-white w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 space-y-4 border border-slate-300 shadow-2xl">
        <div>
          <h3 id="enq-title" className="text-lg font-extrabold text-slate-900">{tx('Request a quote from {name}', { name: facility.name })}</h3>
          <p className="text-xs text-slate-700">{tx('Free, and it does not commit you. The hospital replies with an itemised quote.')}</p>
        </div>
        <label className={label}>{tx('What treatment are you looking for? *')}
          <textarea className="w-full border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/40 focus:border-[color:var(--t-600)] focus:ring-1 focus:ring-[color:var(--t-600)] mt-1" rows={4} required minLength={20} maxLength={2000} placeholder={tx('Your diagnosis, any previous treatment, and what you want to ask the hospital.')} value={v.summary} onChange={e => setV({ ...v, summary: e.target.value })} />
          <span className="block text-xs font-normal text-slate-700 mt-1">{tx('At least 20 characters. Do not write passport, card or bank numbers here.')}</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className={label}>{tx('Country you live in')}
            <CustomSelect className={`${selectField} mt-1`} value={v.homeCountry} onChange={e => setV({ ...v, homeCountry: e.target.value })}>
              <option value="">{tx('Choose a country')}</option>
              {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{tx(n)}</option>)}
            </CustomSelect>
          </label>
          <label className={label}>{tx('Earliest date you could start')}
            <input type="date" className={`${field} mt-1`} value={v.preferredFrom} min={new Date().toISOString().slice(0, 10)} onChange={e => setV({ ...v, preferredFrom: e.target.value })} />
          </label>
        </div>

        <details className="border border-slate-200 p-3">
          <summary className="min-h-[44px] flex items-center text-xs font-bold text-slate-900 cursor-pointer">{tx('More options (specialty, dates, doctor, help you need)')}</summary>
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className={label}>{tx('Specialty')}
                <CustomSelect className={`${selectField} mt-1`} value={v.specialty} onChange={e => setV({ ...v, specialty: e.target.value })}>
                  <option value="">{tx('Not sure yet')}</option>
                  {facility.specialties.map((s: string) => <option key={s} value={s}>{tx(s)}</option>)}
                </CustomSelect>
              </label>
              <label className={label}>{tx('Leave by')}
                <input type="date" className={`${field} mt-1`} value={v.preferredTo} min={v.preferredFrom || new Date().toISOString().slice(0, 10)} onChange={e => setV({ ...v, preferredTo: e.target.value })} />
              </label>
            </div>
            {facility.practitioners.length > 0 && (
              <label className={label}>{tx('Preferred doctor')}
                <CustomSelect className={`${selectField} mt-1`} value={v.practitionerId} onChange={e => setV({ ...v, practitionerId: e.target.value })}>
                  <option value="">{tx('No preference')}</option>
                  {facility.practitioners.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {tx(p.specialization)}</option>)}
                </CustomSelect>
              </label>
            )}
            <fieldset className="space-y-1">
              <legend className={label}>{tx('Help you would like arranged')}</legend>
              {[['interpreter', 'Interpreter'], ['airportPickup', 'Airport pickup'], ['halalFood', 'Halal food'], ['prayerRoom', 'Prayer room'], ['accommodation', 'Help finding accommodation']].map(([k, l]) => (
                <label key={k} className="flex items-center gap-3 min-h-[44px] text-xs text-slate-900 cursor-pointer"><input type="checkbox" className="h-5 w-5 accent-[color:var(--t-600)]" checked={!!needs[k]} onChange={e => setNeeds({ ...needs, [k]: e.target.checked })} />{tx(l)}</label>
              ))}
              {needs.interpreter && <input className={field} aria-label={tx('Interpreter language')} placeholder={tx('Language')} value={v.interpreterLanguage} onChange={e => setV({ ...v, interpreterLanguage: e.target.value })} />}
            </fieldset>
          </div>
        </details>

        <label className="flex items-start gap-3 text-xs text-slate-900 cursor-pointer"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--t-600)]" checked={v.shareDocuments} onChange={e => setV({ ...v, shareDocuments: e.target.checked })} /><span>{tx('The hospital may open the passport copy and medical records I upload for this request. I can change this later.')}</span></label>
        <label className="flex items-start gap-3 text-xs text-slate-900 cursor-pointer"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--t-600)]" required checked={v.consent} onChange={e => setV({ ...v, consent: e.target.checked })} /><span>{tx('I agree that MediCred sends this request, with my name, email and country, to {name}. It is not a booking and does not create a doctor-patient relationship. *', { name: facility.name })}</span></label>
        {err && <p role="alert" className="text-xs font-bold text-rose-900 bg-rose-50 border border-rose-200 p-3">{err}</p>}
        <div className="flex flex-wrap gap-3 justify-end">
          <button type="button" onClick={onClose} className={plainBtn}>{tx('Cancel')}</button>
          <button disabled={busy} className={primaryBtn}>{busy ? tx('Sending…') : tx('Send request')}</button>
        </div>
      </form>
    </div>
  );
}

// ───────── my requests (also used by the Assistance & Quotes page for signed-in patients) ─────────
export function MyCases({ openId, onOpen, onOpenProfessional, onFind }: { openId: string | null; onOpen: (id: string | null) => void; onOpenProfessional?: (id: string) => void; onFind?: () => void }) {
  return openId
    ? <CaseDetail id={openId} onBack={() => onOpen(null)} onOpenProfessional={onOpenProfessional} />
    : <CaseList onOpen={onOpen} onFind={onFind} />;
}

function CaseList({ onOpen, onFind }: { onOpen: (id: string) => void; onFind?: () => void }) {
  const tx = useTr();
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { jget('/api/tourism/cases').then(d => setList(d.status === 'success' ? d.data : [])).catch(() => setList([])); }, []);
  if (!list) return <p className="text-xs text-slate-700">{tx('Loading…')}</p>;
  if (list.length === 0) return (
    <div className="bg-white border border-dashed border-slate-300 p-8 text-center space-y-3">
      <p className="text-sm font-bold text-slate-900">{tx('You have no requests yet.')}</p>
      <p className="text-xs text-slate-700">{tx('Pick a hospital and ask it for a quote. Your request and its quote appear here.')}</p>
      {onFind && <button type="button" onClick={onFind} className={primaryBtn}>{tx('Find a hospital')}</button>}
    </div>
  );
  return (
    <ul className="space-y-2">
      {list.map(c => (
        <li key={c.id}>
          <button onClick={() => onOpen(c.id)} className={`w-full text-left bg-white border hover:border-[color:var(--t-600)] p-4 cursor-pointer min-h-[44px] ${c.status === 'quoted' ? 'border-amber-400' : 'border-slate-200'}`}>
            <p className="text-base font-bold text-slate-900">{c.facility} <span className="text-[color:var(--t-700)] text-xs font-bold">· {tx(CASE_STATUS_LABEL[c.status] ?? c.status)}</span></p>
            {c.status === 'quoted' && <p className="text-xs font-bold text-amber-900">{tx('A quote is waiting for your answer')}</p>}
            <p className="text-xs text-slate-800">{c.summary}</p>
            <p className="text-xs text-slate-700 mt-1">{tx('Updated {date}', { date: formatDate(c.updatedAt) })}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}

type CaseTab = 'quotes' | 'itinerary' | 'documents' | 'messages' | 'discharge' | 'help';

function CaseDetail({ id, onBack, onOpenProfessional }: { id: string; onBack: () => void; onOpenProfessional?: (id: string) => void }) {
  const tx = useTr();
  const [c, setC] = useState<any | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [text, setText] = useState('');
  const [kind, setKind] = useState('passport');
  const [problem, setProblem] = useState('');
  const [shareLink, setShareLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<CaseTab | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: 'cancel' } | { kind: 'file'; id: string; name: string }>(null);
  const load = useCallback(() => { jget(`/api/tourism/cases/${id}`).then(d => d.status === 'success' && setC(d.data)).catch(() => {}); }, [id]);
  useEffect(() => { load(); }, [load]);
  const say = (d: any, ok = 'Done.') => { setMsg({ ok: d.status === 'success', text: (d.status === 'success' ? d.message || tx(ok) : d.message) || tx('Something went wrong.') }); if (d.status === 'success') load(); };

  if (!c) return <p className="text-xs text-slate-700">{tx('Loading…')}</p>;
  const open = ['enquiry', 'quoted', 'accepted', 'in_treatment'].includes(c.status);
  const active: CaseTab = tab ?? (c.status === 'completed' && c.discharge ? 'discharge' : 'quotes');
  const upload = async (file: File) => {
    const fd = new FormData(); fd.append('kind', kind); fd.append('file', file);
    say(await fetch(`/api/tourism/cases/${id}/files`, { method: 'POST', body: fd }).then(r => r.json()), 'Uploaded.');
  };
  const sh = (p: Record<string, unknown>) => jsend('POST', `/api/tourism/cases/${id}/share`, p);
  const tabs: { id: CaseTab; text: string; count?: number }[] = [
    { id: 'quotes', text: tx('Quotes'), count: c.quotes.length },
    ...(c.itinerary.length > 0 ? [{ id: 'itinerary' as CaseTab, text: tx('Itinerary'), count: c.itinerary.length }] : []),
    { id: 'documents', text: tx('Documents'), count: c.files.length },
    { id: 'messages', text: tx('Messages'), count: c.messages.length },
    ...(c.discharge ? [{ id: 'discharge' as CaseTab, text: tx('Discharge') }] : []),
    { id: 'help', text: tx('Help') },
  ];
  const copy = async () => { try { await navigator.clipboard.writeText(shareLink); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt(tx('Copy this link:'), shareLink); } };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="min-h-[44px] px-1 text-xs font-bold underline cursor-pointer">{tx('← All requests')}</button>

      {/* Where it stands and what to do next */}
      <section className={`border p-5 space-y-1.5 ${c.status === 'quoted' ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200'}`}>
        <h2 className="text-xl font-extrabold text-slate-900">{c.facility?.name}</h2>
        <p className="text-base font-bold text-[color:var(--t-700)]">{tx(CASE_STATUS_LABEL[c.status] ?? c.status)}</p>
        <p className="text-xs text-slate-900">{NEXT_STEP[c.status] ? tx(NEXT_STEP[c.status]) : ''}</p>
        <p className="text-xs text-slate-800"><b>{tx('Your request:')}</b> {c.summary}</p>
        <p className="text-xs text-slate-700">{[c.facility?.phone, c.facility?.email].filter(Boolean).join(' · ')}{c.practitioner ? ` · ${tx('Doctor: ')}${c.practitioner.name}` : ''}</p>
        {c.practitioner && onOpenProfessional && <button className="min-h-[44px] text-xs font-bold underline cursor-pointer" onClick={() => onOpenProfessional(c.practitioner.id)}>{tx('Book a video consultation with {name}', { name: c.practitioner.name })}</button>}
      </section>

      {msg && <p role="status" className={`text-xs font-bold border p-3 ${msg.ok ? 'text-sky-950 bg-sky-50 border-sky-200' : 'text-rose-900 bg-rose-50 border-rose-200'}`}>{msg.text}</p>}

      <div role="tablist" aria-label={tx('Request sections')} className="flex flex-wrap gap-1.5">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={active === t.id} onClick={() => { setTab(t.id); setConfirm(null); }}
            className={`min-h-[44px] px-4 text-xs font-bold cursor-pointer border ${active === t.id ? 'bg-[color:var(--t-600)] text-white border-[color:var(--t-700)]' : 'bg-white text-slate-900 border-slate-300 hover:bg-slate-50'}`}>
            {t.text}{t.count !== undefined && t.count > 0 ? ` (${t.count})` : ''}
          </button>
        ))}
      </div>

      {active === 'quotes' && (
        <section className={`${card} space-y-3`}>
          {c.quotes.length === 0 && <p className="text-xs text-slate-800">{tx('No quote yet. The hospital will send an itemised price.')}</p>}
          {c.quotes.map((q: any) => (
            <div key={q.id} className={`border p-4 text-xs space-y-3 ${q.status === 'sent' ? 'border-[color:var(--t-600)]' : 'border-slate-200 bg-slate-50'}`}>
              <p className="font-bold text-slate-900">{tx('Quote {n}', { n: q.version })} · {q.status === 'sent' ? tx('waiting for your answer') : tx(q.status)} · {tx('valid until {date}', { date: formatDate(q.validUntil) })}</p>
              <table className="w-full"><tbody>
                {q.items.map((i: any, k: number) => <tr key={k} className="border-b border-slate-100"><td className="py-1.5">{i.label} <span className="text-slate-700">({tx(CATEGORY_LABEL[i.category] ?? i.category)})</span></td><td className="text-right tabular-nums">{formatMoney(i.amountSen / 100)}</td></tr>)}
                {q.tax > 0 && <tr><td className="py-1.5">{tx('Service tax (SST) {pct}% on healthcare services', { pct: q.taxRatePct })}</td><td className="text-right tabular-nums">{formatMoney(q.tax)}</td></tr>}
                <tr className="font-extrabold text-base"><td className="pt-2">{tx('Total')}</td><td className="text-right tabular-nums pt-2">{formatMoney(q.total)}</td></tr>
              </tbody></table>
              {q.inclusions && <p><b>{tx('Included:')}</b> {q.inclusions}</p>}
              <p className="bg-amber-50 border border-amber-200 p-2.5"><b>{tx('Not included:')}</b> {q.exclusions}</p>
              <p><b>{tx('Cancellation and refunds:')}</b> {q.cancellationTerms}</p>
              {q.paymentTerms && <p><b>{tx('Payment:')}</b> {q.paymentTerms}</p>}
              {q.status === 'sent' && c.status === 'quoted' && <QuoteDecision caseId={id} quoteId={q.id} total={formatMoney(q.total)} onDone={d => say(d, 'Recorded.')} />}
            </div>
          ))}
<p className="text-xs text-slate-700">{tx('Payment is arranged directly with the hospital. MediCred does not take your package payment.')}</p>
        </section>
      )}

      {active === 'itinerary' && (
        <section className={card}>
          <ol className="space-y-2 text-xs text-slate-900">{c.itinerary.map((i: any) => <li key={i.id}><b>{formatDate(i.date)}</b> · {i.title}{i.note ? ` — ${i.note}` : ''}</li>)}</ol>
        </section>
      )}

      {active === 'documents' && (
        <section className={`${card} space-y-3 text-xs`}>
          {c.files.length === 0 && <p className="text-slate-800">{tx('No documents yet.')}</p>}
          <ul className="space-y-1">{c.files.map((f: any) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-slate-900">{tx(f.kind.replace('_', ' '))} · {f.name}</span>
              <a href={`/api/tourism/cases/${id}/files/${f.id}`} className="min-h-[44px] inline-flex items-center gap-1 font-bold underline"><Download className="h-4 w-4" aria-hidden="true" />{tx('Download')}</a>
              <button onClick={() => setConfirm({ kind: 'file', id: f.id, name: f.name })} className="min-h-[44px] inline-flex items-center gap-1 text-rose-800 font-bold cursor-pointer"><Trash2 className="h-4 w-4" aria-hidden="true" />{tx('Delete')}</button>
            </li>))}</ul>
          {confirm?.kind === 'file' && (
            <div role="alertdialog" aria-label={tx('Delete this file')} className="bg-rose-50 border border-rose-300 p-3 space-y-2">
              <p className="font-bold text-rose-950">{tx('Delete "{name}"? This cannot be undone.', { name: confirm.name })}</p>
              <div className="flex gap-2">
                <button className="min-h-[44px] px-4 bg-rose-800 text-white font-bold cursor-pointer" onClick={async () => { const fid = confirm.id; setConfirm(null); say(await jsend('DELETE', `/api/tourism/cases/${id}/files/${fid}`), 'Deleted.'); }}>{tx('Yes, delete')}</button>
                <button className={plainBtn} onClick={() => setConfirm(null)}>{tx('Keep it')}</button>
              </div>
            </div>
          )}
          {open && (
            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect className={`${selectField} sm:w-64`} value={kind} onChange={e => setKind(e.target.value)} aria-label={tx('Document type')}><option value="passport">{tx('Passport copy')}</option><option value="medical_records">{tx('Medical records')}</option><option value="visa_letter">{tx('Visa / support letter')}</option><option value="other">{tx('Other')}</option></CustomSelect>
              <input type="file" accept="application/pdf,image/jpeg,image/png" aria-label={tx('Choose a file')} className="text-xs min-h-[44px]" onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
            </div>
          )}
          <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--t-600)]" checked={c.shareDocuments} onChange={async e => say(await jsend('POST', `/api/tourism/cases/${id}/sharing`, { shareDocuments: e.target.checked }), 'Updated.')} /><span className="text-slate-900">{tx('The hospital may open these files. Untick to stop sharing at any time.')}</span></label>
        </section>
      )}

      {active === 'messages' && (
        <section className={`${card} space-y-3 text-xs`}>
          {c.messages.length === 0 && <p className="text-slate-800">{tx('No messages yet.')}</p>}
          <ul className="space-y-2">{c.messages.map((m: any) => <li key={m.id} className={`p-3 border ${m.mine ? 'bg-[color:var(--t-50)] border-[color:var(--t-200)]' : 'bg-slate-50 border-slate-200'}`}><b>{m.mine ? tx('You') : m.senderName}</b> <span className="text-slate-700">· {formatDate(m.ts)}</span><br />{m.text}</li>)}</ul>
          {c.status !== 'closed' && (
            <form onSubmit={async e => { e.preventDefault(); const d = await jsend('POST', `/api/tourism/cases/${id}/messages`, { text }); if (d.status === 'success') setText(''); say(d, 'Sent.'); }} className="flex gap-2">
              <input className={`${field} flex-1`} aria-label={tx('Message to the hospital')} value={text} onChange={e => setText(e.target.value)} placeholder={tx('Write to the hospital')} maxLength={2000} />
              <button className={primaryBtn} disabled={!text.trim()}>{tx('Send')}</button>
            </form>
          )}
        </section>
      )}

      {active === 'discharge' && c.discharge && (
        <section className="bg-white border border-emerald-300 p-5 space-y-3 text-xs">
          <h3 className="text-base font-extrabold text-slate-900">{tx('Discharge summary')}</h3>
          <p className="whitespace-pre-wrap text-slate-900">{c.discharge.summary}</p>
          {c.discharge.followUpPlan && <p><b>{tx('Follow-up plan:')}</b> {c.discharge.followUpPlan}</p>}
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <p className="font-bold text-slate-900">{tx('Share with your doctor at home')}</p>
            <form onSubmit={async e => { e.preventDefault(); const f = e.currentTarget; const d = await sh({ consent: true, days: Number((f.elements.namedItem('days') as HTMLSelectElement).value), recipientLabel: (f.elements.namedItem('who') as HTMLInputElement).value }); if (d.status === 'success') setShareLink(window.location.origin + d.data.path); say(d, 'Link created.'); }} className="flex flex-wrap gap-2 items-center">
              <input name="who" className={`${field} sm:w-64`} aria-label={tx('Doctor\'s name')} placeholder={tx("Doctor's name (optional)")} maxLength={80} />
              <CustomSelect name="days" aria-label={tx('Link lasts')} className={`${selectField} sm:w-32`} defaultValue="14"><option value="7">{tx('7 days')}</option><option value="14">{tx('14 days')}</option><option value="30">{tx('30 days')}</option></CustomSelect>
              <label className="flex items-center gap-3 min-h-[44px]"><input type="checkbox" required className="h-5 w-5 accent-[color:var(--t-600)]" /> {tx('I agree to share this summary with whoever receives the link')}</label>
              <button className={primaryBtn}>{tx('Create link')}</button>
            </form>
            {shareLink && (
              <div className="bg-amber-50 border border-amber-200 p-3 space-y-2">
                <p className="[overflow-wrap:anywhere]">{tx('Copy this link now. It is shown only once: ')}<b>{shareLink}</b></p>
                <div className="flex gap-2"><button type="button" onClick={copy} className={plainBtn}><Copy className="h-4 w-4" aria-hidden="true" />{copied ? tx('Copied') : tx('Copy link')}</button><button type="button" onClick={() => window.print()} className={plainBtn}><Printer className="h-4 w-4" aria-hidden="true" />{tx('Print')}</button></div>
              </div>
            )}
            <ul className="space-y-1">{(c.shares ?? []).map((s: any) => <li key={s.id}>{s.label || tx('Link')} · {tx('expires {date}', { date: formatDate(s.expiresAt) })} · {tx('{n} view(s)', { n: s.views })}{s.revokedAt ? ` · ${tx('revoked')}` : <> · <button className="min-h-[44px] text-rose-800 font-bold cursor-pointer" onClick={async () => say(await jsend('POST', `/api/tourism/cases/${id}/share/${s.id}/revoke`), 'Revoked.')}>{tx('Revoke')}</button></>}</li>)}</ul>
          </div>
        </section>
      )}

      {active === 'help' && (
        <section className={`${card} space-y-4 text-xs`}>
          <p className="text-slate-800">{tx('A video consultation with a Malaysian doctor from your home country is possible before or after treatment. The doctor cannot give emergency care or issue e-prescriptions to you abroad.')}</p>
          <details open={false}>
            <summary className="min-h-[44px] flex items-center font-bold text-slate-900 cursor-pointer">{tx('Report a problem with this hospital or package')}</summary>
            <form onSubmit={async e => { e.preventDefault(); const d = await jsend('POST', `/api/tourism/cases/${id}/problem`, { details: problem }); if (d.status === 'success') setProblem(''); say(d, 'Reported. We will reply by email.'); }} className="space-y-2 mt-2">
              <textarea className={`${field} py-2`} rows={3} required minLength={10} maxLength={3000} aria-label={tx('What went wrong')} placeholder={tx('What went wrong?')} value={problem} onChange={e => setProblem(e.target.value)} />
              <button className="min-h-[44px] px-4 bg-rose-800 text-white font-bold cursor-pointer">{tx('Report to MediCred')}</button>
            </form>
          </details>
          {['enquiry', 'quoted', 'accepted'].includes(c.status) && (
            confirm?.kind === 'cancel' ? (
              <div role="alertdialog" aria-label={tx('Cancel this request')} className="bg-rose-50 border border-rose-300 p-3 space-y-2">
                <p className="font-bold text-rose-950">{tx('Cancel this request? Check the cancellation terms on the quote first.')}</p>
                <div className="flex gap-2">
                  <button className="min-h-[44px] px-4 bg-rose-800 text-white font-bold cursor-pointer" onClick={async () => { setConfirm(null); say(await jsend('POST', `/api/tourism/cases/${id}/cancel`, {}), 'Cancelled.'); }}>{tx('Yes, cancel it')}</button>
                  <button className={plainBtn} onClick={() => setConfirm(null)}>{tx('Keep it')}</button>
                </div>
              </div>
            ) : <button className="min-h-[44px] text-rose-800 font-bold underline cursor-pointer" onClick={() => setConfirm({ kind: 'cancel' })}>{tx('Cancel this request')}</button>
          )}
        </section>
      )}
    </div>
  );
}

function QuoteDecision({ caseId, quoteId, total, onDone }: { caseId: string; quoteId: string; total: string; onDone: (d: any) => void }) {
  const tx = useTr();
  const [ack, setAck] = useState(false);
  const decide = async (decision: 'accept' | 'decline') => onDone(await jsend('POST', `/api/tourism/cases/${caseId}/quotes/${quoteId}/decision`, { decision, acknowledge: ack }));
  return (
    <div className="space-y-2 pt-1">
      <label className="flex items-start gap-3 min-h-[44px] cursor-pointer"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--t-600)]" checked={ack} onChange={e => setAck(e.target.checked)} /><span className="text-slate-900">{tx('I have read what is included, what is not included, and the cancellation terms.')}</span></label>
      <p className="text-xs text-slate-800">{tx('Accepting {total} tells the hospital you want to go ahead. It does not charge you.', { total })}</p>
      <div className="flex flex-wrap gap-2"><button disabled={!ack} onClick={() => decide('accept')} className={primaryBtn}>{tx('Accept quote')}</button><button onClick={() => decide('decline')} className={plainBtn}>{tx('Decline')}</button></div>
    </div>
  );
}

function TravelInfo() {
  const tx = useTr();
  const [info, setInfo] = useState<any>(null);
  useEffect(() => { jget('/api/tourism/info').then(d => d.status === 'success' && setInfo(d.data)).catch(() => {}); }, []);
  return (
    <div className={`${card} space-y-4`}>
      {info?.draft && <p className="text-xs bg-amber-50 border border-amber-200 text-amber-950 p-3 font-semibold flex gap-2"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />{tx('Draft information for legal review. Entry rules change: always confirm with the Malaysian embassy or Immigration.')}</p>}
      {info?.sections.map((s: any) => <section key={s.heading}><h3 className="text-base font-extrabold text-slate-900">{s.heading}</h3><p className="text-xs text-slate-800 leading-relaxed mt-1">{s.body}</p></section>)}
    </div>
  );
}
