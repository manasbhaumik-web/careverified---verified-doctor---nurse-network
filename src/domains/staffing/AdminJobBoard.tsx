import React, { useMemo, useState } from 'react';
import { Search, Briefcase, ShieldCheck, ChevronDown } from 'lucide-react';
import { useTr } from '../../locale';
import { JobPost } from '../../types';
import { MY_STATES } from '../../identity';
import { blankFilter, matchesFilter, type JobFilter } from './JobMarketMy';

const CONTRACTS = ['Full-time', 'Part-time', 'Contract', 'Shift-based', 'Locum'] as const;
const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;
const chipCls = (on: boolean) =>
  `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
    on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
  }`;
function Pick({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="inline-flex items-center gap-2">
      <label htmlFor={id} className="text-xs font-semibold text-slate-600">{label}</label>
      <div className="relative">
        <select id={id} value={value} onChange={e => onChange(e.target.value)}
          className="h-9 pl-3 pr-8 bg-white border border-[color:var(--t-200)] text-sm font-medium text-slate-900 cursor-pointer hover:border-[color:var(--t-400)]">
          {children}
        </select>
        <ChevronDown className="h-4 w-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      </div>
    </div>
  );
}
const licenceOk = (j: JobPost) => Boolean((j as any).employer?.licenceOk);

/** The board's view of the shift marketplace: every listing in one table, employer licence problems first. No applying from here. */
export default function AdminJobBoard({ jobs, onView }: { jobs: JobPost[]; onView: (job: JobPost) => void }) {
  const tx = useTr();
  const [q, setQ] = useState('');
  const [contract, setContract] = useState<string>('all');
  const [city, setCity] = useState('all');
  const [filter, setFilter] = useState<JobFilter>(blankFilter);

  const employers = new Set(jobs.map(j => j.hospitalName)).size;
  const applicants = jobs.reduce((s, j) => s + (j.applicantsCount || 0), 0);
  const withApplicants = jobs.filter(j => (j.applicantsCount || 0) > 0).length;
  const shiftJobs = jobs.filter(j => ((j as any).shifts?.length ?? 0) > 0);
  const shifts = shiftJobs.reduce((s, j) => s + ((j as any).shifts?.length ?? 0), 0);
  const unchecked = Array.from(new Set(jobs.filter(j => !licenceOk(j)).map(j => j.hospitalName)));
  const cities = Array.from(new Set(jobs.map(j => j.city).filter(Boolean))).sort();

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return jobs
      .filter(j => (contract === 'all' || j.type === contract) && (city === 'all' || j.city === city) && matchesFilter(j, filter)
        && (!n || [j.title, j.hospitalName, j.specialtyRequired, j.city].some(v => (v || '').toLowerCase().includes(n))))
      .sort((a, b) => Number(licenceOk(a)) - Number(licenceOk(b)) || (b.applicantsCount || 0) - (a.applicantsCount || 0));
  }, [jobs, q, contract, city, filter]);
  const filtered = q.trim() !== '' || contract !== 'all' || city !== 'all' || JSON.stringify(filter) !== JSON.stringify(blankFilter);
  const reset = () => { setQ(''); setContract('all'); setCity('all'); setFilter(blankFilter); };

  return (
    <div className="space-y-4">
      <section aria-label={tx('Marketplace at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Open listings'), jobs.length, tx('From {n} employers', { n: employers }), ''],
          [tx('Applicants'), applicants, tx('On {n} of the listings', { n: withApplicants }), ''],
          [tx('Shifts to fill'), shifts, tx('On {n} shift-based and locum listings', { n: shiftJobs.length }), ''],
          [tx('Employer licence not checked'), unchecked.length, unchecked.length ? unchecked.slice(0, 2).join(', ') + (unchecked.length > 2 ? ` +${unchecked.length - 2}` : '') : tx('Every employer is checked'), unchecked.length ? 'text-red-800' : 'text-emerald-800'],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, sub, tone]) => (
          <div key={label} className="bg-white px-4 py-3 min-w-0">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600 truncate">{sub}</p>
          </div>
        ))}
      </section>

      <section aria-label={tx('Listings')} className="bg-white border border-[color:var(--t-200)]">
        <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[color:var(--t-100)]">
          <div role="group" aria-label={tx('Contract type')} className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={contract === 'all'} onClick={() => setContract('all')} className={chipCls(contract === 'all')}>
              {tx('All')}<span className="tabular-nums opacity-80">{jobs.length}</span>
            </button>
            {CONTRACTS.map(c => {
              const n = jobs.filter(j => j.type === c).length;
              return n === 0 ? null : (
                <button key={c} type="button" aria-pressed={contract === c} onClick={() => setContract(c)} className={chipCls(contract === c)}>
                  {tx(c)}<span className="tabular-nums opacity-80">{n}</span>
                </button>
              );
            })}
          </div>
          <div className="relative lg:w-80">
            <label htmlFor="admin-job-search" className="sr-only">{tx('Search listings')}</label>
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input id="admin-job-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Search role, hospital or specialty')}
              className="w-full h-9 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
          </div>
        </div>
        <div className="px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[color:var(--t-100)] bg-slate-50/60">
          <Pick id="ajb-role" label={tx('Role')} value={filter.role} onChange={v => setFilter({ ...filter, role: v })}>
            <option value="all">{tx('Doctors & Nurses')}</option>
            <option value="doctor">{tx('Doctors Only')}</option>
            <option value="nurse">{tx('Nurses Only')}</option>
          </Pick>
          <Pick id="ajb-city" label={tx('City')} value={city} onChange={setCity}>
            <option value="all">{tx('All cities')}</option>
            {cities.map(c => <option key={c} value={c}>{tx(c)}</option>)}
          </Pick>
          <Pick id="ajb-state" label={tx('State')} value={filter.state} onChange={v => setFilter({ ...filter, state: v })}>
            <option value="all">{tx('All States')}</option>
            {MY_STATES.map(s => <option key={s} value={s}>{tx(s)}</option>)}
          </Pick>
          <Pick id="ajb-sector" label={tx('Sector')} value={filter.sector} onChange={v => setFilter({ ...filter, sector: v })}>
            <option value="all">{tx('Public & Private')}</option>
            <option value="private">{tx('Private Sector')}</option>
            <option value="public">{tx('Public Sector')}</option>
            <option value="other">{tx('Other Sector')}</option>
          </Pick>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={filter.foreign} onChange={e => setFilter({ ...filter, foreign: e.target.checked })} className="h-4 w-4 accent-[color:var(--t-600)]" />
            {tx('Accepts foreign-registered')}
          </label>
          <span className="ml-auto text-xs text-slate-600 whitespace-nowrap" aria-live="polite">
            {tx('{a} of {b} listings', { a: rows.length, b: jobs.length })}
            {filtered && <> · <button type="button" onClick={reset} className="font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Reset')}</button></>}
          </span>
        </div>
        <div className="overflow-x-auto">
        {rows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Briefcase className="h-8 w-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-800">{jobs.length ? tx('No listings match these filters') : tx('No open listings')}</p>
            {jobs.length > 0 && <button type="button" onClick={reset} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Reset filters')}</button>}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                <th scope="col" className="px-4 py-2">{tx('Role and employer')}</th>
                <th scope="col" className="px-4 py-2">{tx('Contract')}</th>
                <th scope="col" className="px-4 py-2">{tx('Location')}</th>
                <th scope="col" className="px-4 py-2">{tx('Pay')}</th>
                <th scope="col" className="px-4 py-2 text-right">{tx('Applicants')}</th>
                <th scope="col" className="px-4 py-2">{tx('Employer licence')}</th>
                <th scope="col" className="px-2 py-2"><span className="sr-only">{tx('Details')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--t-100)]">
              {rows.map(j => {
                const emp = (j as any).employer;
                const nShifts = (j as any).shifts?.length ?? 0;
                return (
                  <tr key={j.id} className={`align-top hover:bg-slate-50 ${!licenceOk(j) ? 'bg-red-50/40' : ''}`}>
                    <td className={`px-4 py-3 min-w-[260px] border-l-[3px] ${licenceOk(j) ? 'border-l-transparent' : 'border-l-red-500'}`}>
                      <span className="block font-semibold text-slate-900">{j.title}</span>
                      <span className="block text-xs text-slate-600">{j.hospitalName} · {tx(j.specialtyRequired)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {pill('bg-slate-100 text-slate-700 border-slate-300', tx(j.type))}
                      {nShifts > 0 && <span className="block text-xs text-slate-600 mt-0.5">{tx(nShifts === 1 ? '{n} shift' : '{n} shifts', { n: nShifts })}</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="block">{tx(j.city)}</span>
                      {(j as any).state && <span className="block text-xs text-slate-600">{tx((j as any).state)}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-900 tabular-nums min-w-[140px]">{j.salaryRange}</td>
                    <td className={`px-4 py-3 text-right font-bold tabular-nums ${j.applicantsCount ? 'text-slate-900' : 'text-slate-500'}`}>{j.applicantsCount || 0}</td>
                    <td className="px-4 py-3 min-w-[150px]">
                      {licenceOk(j) ? (
                        <>
                          {pill('bg-emerald-50 text-emerald-800 border-emerald-200', tx('Checked'))}
                          {emp?.licenceExpiry && <span className="block text-xs text-slate-600 mt-0.5">{tx('to {date}', { date: emp.licenceExpiry })}</span>}
                        </>
                      ) : (
                        <>
                          {pill('bg-red-50 text-red-800 border-red-200', tx('Not checked'))}
                          <span className="block text-xs text-slate-600 mt-0.5 max-w-[200px]">{emp?.problem || tx('Not a registered facility')}</span>
                        </>
                      )}
                    </td>
                    <td className="px-2 py-3 text-right">
                      <button type="button" onClick={() => onView(j)} aria-label={tx('View {title}', { title: j.title })}
                        className="h-9 px-3 inline-flex items-center bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer">
                        {tx('View')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        </div>
      </section>

      <p className="text-xs text-slate-600 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-[color:var(--t-600)] shrink-0" aria-hidden="true" />
        <span><b>{tx('Credential-verified only.')}</b> {tx('Every applicant is checked against MMC and LJM registries before a hospital sees the application.')}</span>
      </p>
    </div>
  );
}
