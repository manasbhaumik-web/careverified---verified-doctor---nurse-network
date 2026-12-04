import React, { useEffect, useState } from 'react';
import { ChevronDown, CheckCircle2, Circle, AlertTriangle, Loader, Plus, X, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useTr } from '../../locale';
import { JobPost } from '../../types';
import { MY_STATES } from '../../identity';
import { blankExtras, extrasPayload, type JobExtras } from './JobMarketMy';

type Employer = { id: string; name: string; city?: string; state?: string; licenceChecked: boolean; licenceExpiry: string | null; licenceOk: boolean };
type Contract = 'Full-time' | 'Part-time' | 'Contract' | 'Shift-based' | 'Locum';

const CONTRACTS: [Contract, string][] = [
  ['Full-time', 'Full-time'], ['Part-time', 'Part-time'], ['Contract', 'Contract'], ['Shift-based', 'Shift-based'], ['Locum', 'Locum cover'],
];
const SPECIALTIES = ['ICU & Critical Care', 'Emergency Medicine', 'General Practice', 'Geriatric & Eldercare', 'Pediatric & Neonatal Care', 'Cardiology', 'Dermatology', 'Obstetrics & Gynaecology', 'Surgery', 'Ward Nursing'];
const PAY_CAP: Record<string, number> = { month: 100_000, day: 20_000, hour: 2_000, shift: 20_000 };
const todayIso = () => new Date().toISOString().slice(0, 10);

const lbl = 'block text-xs font-semibold text-slate-700 mb-1.5';
const box = 'h-10 px-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 hover:border-[color:var(--t-400)]';
const ctl = `w-full ${box}`;
const area = 'w-full px-3 py-2.5 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 hover:border-[color:var(--t-400)] leading-relaxed';
const segCls = (on: boolean) =>
  `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
    on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
  }`;

function Select({ id, value, onChange, children, label }: { id: string; value: string; onChange: (v: string) => void; children: React.ReactNode; label?: string }) {
  return (
    <div className="relative">
      <select id={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={`${ctl} pr-9 cursor-pointer`}>{children}</select>
      <ChevronDown className="h-4 w-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
    </div>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`vac-step-${n}`} className="px-6 py-5 border-t border-[color:var(--t-100)] first:border-t-0">
      <div className="flex items-baseline gap-3 mb-4">
        <span className="h-6 w-6 shrink-0 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-xs font-bold text-[color:var(--t-700)] inline-flex items-center justify-center" aria-hidden="true">{n}</span>
        <div>
          <h4 id={`vac-step-${n}`} className="text-sm font-bold text-slate-900">{title}</h4>
          {hint && <p className="text-xs text-slate-600 mt-0.5">{hint}</p>}
        </div>
      </div>
      <div className="pl-9 space-y-4">{children}</div>
    </section>
  );
}

/** The "Post Hospital Vacancy" form: employer first (licence decides whether a private post may go live), then the role, place, pay and shifts, details, and foreign applicants. */
export default function VacancyForm({ onCreated, onClose }: { onCreated: (job: JobPost) => void; onClose: () => void }) {
  const tx = useTr();
  const [employers, setEmployers] = useState<Employer[]>([]);
  const [hospitalName, setHospitalName] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Contract>('Full-time');
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [requirementText, setRequirementText] = useState('');
  const [extras, setExtras] = useState<JobExtras>(blankExtras);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const set = (p: Partial<JobExtras>) => setExtras(e => ({ ...e, ...p }));

  useEffect(() => {
    fetch('/api/jobs/employers').then(r => r.json()).then(d => d.status === 'success' && setEmployers(d.data)).catch(() => {});
  }, []);

  const emp = employers.find(e => e.id === extras.facilityId);
  const pickEmployer = (id: string) => {
    const e = employers.find(x => x.id === id);
    set({ facilityId: id, ...(e?.state && MY_STATES.includes(e.state) ? { state: e.state } : {}) });
    if (e) { setHospitalName(e.name); if (e.city) setCity(e.city); }
  };

  const needsShift = type === 'Locum';
  const showShifts = type === 'Locum' || type === 'Shift-based';
  const min = extras.salaryMin === '' ? null : Number(extras.salaryMin);
  const max = extras.salaryMax === '' ? min : Number(extras.salaryMax);
  const payProblem = min == null ? '' : !(min > 0) || max == null || !(max >= min) ? tx('The maximum cannot be below the minimum.')
    : max > PAY_CAP[extras.salaryPeriod] ? tx('That pay looks too high for this period.') : '';
  const badShift = extras.shifts.some(s => !s.date || s.date < todayIso() || !s.start || !s.end);
  const requirements = requirementText.split('\n').map(r => r.trim()).filter(Boolean);

  const checks: { ok: boolean; text: string; why?: string }[] = [
    extras.sector === 'private'
      ? { ok: !!emp?.licenceOk, text: tx('Employer licence checked'), why: !emp ? tx('Private posts must be linked to a facility in the register.') : !emp.licenceOk ? tx('This facility’s licence is not checked or has expired.') : undefined }
      : { ok: !!hospitalName.trim(), text: tx('Employer named'), why: tx('Government and other employers are shown as not checked.') },
    { ok: !!title.trim() && !!specialty.trim(), text: tx('Job title and specialty') },
    { ok: !!description.trim(), text: tx('Description of the role') },
    { ok: requirements.length > 0, text: tx('At least one requirement') },
    { ok: !payProblem, text: min == null ? tx('Pay (optional, shown as Negotiable)') : tx('Pay range') , why: payProblem || undefined },
    ...(showShifts ? [{ ok: !badShift && (!needsShift || extras.shifts.length > 0), text: needsShift ? tx('At least one future shift') : tx('Shifts have future dates'), why: badShift ? tx('Each shift needs a date from today and start and end times.') : undefined }] : []),
  ];
  const ready = checks.every(c => c.ok);

  const money = (n: number) => `RM ${n.toLocaleString('en-MY', { maximumFractionDigits: 2 })}`;
  const payText = min == null || payProblem ? tx('Negotiable') : `${min === max ? money(min) : `${money(min)} – ${money(max!)}`} / ${tx(extras.salaryPeriod)}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true); setError('');
    try {
      const r = await fetch('/api/jobs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hospitalName: hospitalName.trim(), title: title.trim(), type, location, city, specialtyRequired: specialty.trim(), description, ...extrasPayload(extras), requirements }),
      });
      const d = await r.json();
      if (d.status !== 'success') { setError(d.message || tx('Could not publish the listing.')); return; }
      onCreated(d.data);
      setDone(true);
      setTimeout(onClose, 1500);
    } catch {
      setError(tx('Could not publish the listing.'));
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div role="status" className="bg-emerald-50 border border-emerald-200 px-5 py-4 text-sm text-emerald-900 font-semibold flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />{tx('Listing published. It now shows in the marketplace.')}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start animate-slide-down">
      <div className="bg-white border border-[color:var(--t-200)]">
        <div className="px-6 py-4 border-b border-[color:var(--t-200)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[color:var(--ink)]">{tx('Publish Shift Openings & Vacancies')}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{tx('Verified practitioners see it as soon as it is published.')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={tx('Close the form')} className="h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <Step n={1} title={tx('Employer')} hint={tx('Private facilities must hold a checked, unexpired licence to advertise.')}>
          <div role="radiogroup" aria-label={tx('Sector')} className="flex flex-wrap gap-2">
            {([['private', tx('Private')], ['public', tx('Public (government)')], ['other', tx('Other')]] as const).map(([v, t]) => (
              <button key={v} type="button" role="radio" aria-checked={extras.sector === v} onClick={() => set({ sector: v })} className={segCls(extras.sector === v)}>{t}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vac-employer" className={lbl}>{tx('Facility register')}</label>
              <Select id="vac-employer" value={extras.facilityId} onChange={pickEmployer}>
                <option value="">{extras.sector === 'private' ? tx('Choose a facility…') : tx('Not in the register')}</option>
                {employers.map(e => <option key={e.id} value={e.id}>{e.name}{e.licenceOk ? '' : ` · ${tx('licence not checked')}`}</option>)}
              </Select>
            </div>
            <div>
              <label htmlFor="vac-hospital" className={lbl}>{tx('Name shown on the listing')}</label>
              <input id="vac-hospital" className={ctl} value={hospitalName} onChange={e => setHospitalName(e.target.value)} placeholder={tx('Kuala Lumpur Specialist Hospital')} maxLength={120} />
            </div>
          </div>
          {emp && (
            <p className={`text-xs flex items-center gap-1.5 ${emp.licenceOk ? 'text-emerald-800' : 'text-red-800'}`}>
              {emp.licenceOk ? <ShieldCheck className="h-4 w-4" aria-hidden="true" /> : <ShieldAlert className="h-4 w-4" aria-hidden="true" />}
              {emp.licenceOk
                ? (emp.licenceExpiry ? tx('Licence checked, valid until {d}.', { d: emp.licenceExpiry }) : tx('Licence checked.'))
                : tx('This facility’s licence has not been checked or has expired, so it cannot advertise yet.')}
            </p>
          )}
          {extras.sector === 'private' && employers.length === 0 && (
            <p className="text-xs text-amber-800">{tx('No licensed facilities are available to you. A facility must be added to the register (and you assigned to it) before it can post.')}</p>
          )}
        </Step>

        <Step n={2} title={tx('The role')}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vac-title" className={lbl}>{tx('Job title')}</label>
              <input id="vac-title" className={ctl} value={title} onChange={e => setTitle(e.target.value)} placeholder={tx('ICU Nurse Night Duty Focus')} maxLength={120} />
            </div>
            <div>
              <label htmlFor="vac-specialty" className={lbl}>{tx('Specialty')}</label>
              <input id="vac-specialty" list="vac-specialties" className={ctl} value={specialty} onChange={e => setSpecialty(e.target.value)} placeholder={tx('Pick or type a specialty')} maxLength={100} />
              <datalist id="vac-specialties">{SPECIALTIES.map(s => <option key={s} value={s} />)}</datalist>
            </div>
          </div>
          <div>
            <span className={lbl} id="vac-contract-l">{tx('Contract')}</span>
            <div role="radiogroup" aria-labelledby="vac-contract-l" className="flex flex-wrap gap-2">
              {CONTRACTS.map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)} className={segCls(type === v)}>{tx(t)}</button>
              ))}
            </div>
          </div>
          <div className="md:w-1/2 md:pr-2">
            <label htmlFor="vac-who" className={lbl}>{tx('Who can apply')}</label>
            <Select id="vac-who" value={extras.roleRequired} onChange={v => set({ roleRequired: v })}>
              <option value="any">{tx('Doctors and nurses')}</option>
              <option value="doctor">{tx('Doctors only')}</option>
              <option value="nurse">{tx('Nurses only')}</option>
            </Select>
          </div>
        </Step>

        <Step n={3} title={tx('Where')}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="vac-location" className={lbl}>{tx('Department or ward')}</label>
              <input id="vac-location" className={ctl} value={location} onChange={e => setLocation(e.target.value)} placeholder={tx('ICU, Ground Floor')} maxLength={120} />
            </div>
            <div>
              <label htmlFor="vac-city" className={lbl}>{tx('City or town')}</label>
              <input id="vac-city" className={ctl} value={city} onChange={e => setCity(e.target.value)} placeholder={tx('Petaling Jaya')} maxLength={80} />
            </div>
            <div>
              <label htmlFor="vac-state" className={lbl}>{tx('State')}</label>
              <Select id="vac-state" value={extras.state} onChange={v => set({ state: v })}>
                {MY_STATES.map(s => <option key={s} value={s}>{tx(s)}</option>)}
              </Select>
            </div>
          </div>
        </Step>

        <Step n={4} title={showShifts ? tx('Pay and shifts') : tx('Pay')} hint={tx('Leave pay empty to show it as Negotiable.')}>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="vac-min" className={lbl}>{tx('From (RM)')}</label>
              <input id="vac-min" className={`${box} w-32`} type="number" min={0} step="0.01" value={extras.salaryMin} onChange={e => set({ salaryMin: e.target.value })} />
            </div>
            <div>
              <label htmlFor="vac-max" className={lbl}>{tx('To (RM)')}</label>
              <input id="vac-max" className={`${box} w-32`} type="number" min={0} step="0.01" value={extras.salaryMax} onChange={e => set({ salaryMax: e.target.value })} />
            </div>
            <div className="w-40">
              <label htmlFor="vac-period" className={lbl}>{tx('Per')}</label>
              <Select id="vac-period" value={extras.salaryPeriod} onChange={v => set({ salaryPeriod: v })}>
                <option value="month">{tx('month')}</option><option value="day">{tx('day')}</option><option value="hour">{tx('hour')}</option><option value="shift">{tx('shift')}</option>
              </Select>
            </div>
          </div>
          {payProblem && <p className="text-xs text-red-800">{payProblem}</p>}

          {showShifts && (
            <div>
              <span className={lbl}>{needsShift ? tx('Shifts (at least one)') : tx('Shifts (optional)')}</span>
              {extras.shifts.length > 0 && (
                <ul className="border border-[color:var(--t-200)] divide-y divide-[color:var(--t-100)] mb-2">
                  {extras.shifts.map((s, i) => {
                    const upd = (p: Partial<typeof s>) => set({ shifts: extras.shifts.map((x, k) => (k === i ? { ...x, ...p } : x)) });
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-2 px-3 py-2">
                        <span className="text-xs font-semibold text-slate-600 w-14">{tx('Shift {n}', { n: i + 1 })}</span>
                        <input type="date" min={todayIso()} aria-label={tx('Shift {n} date', { n: i + 1 })} className={`${box} !h-9`} value={s.date} onChange={e => upd({ date: e.target.value })} />
                        <input type="time" aria-label={tx('Shift {n} start', { n: i + 1 })} className={`${box} !h-9`} value={s.start} onChange={e => upd({ start: e.target.value })} />
                        <span className="text-xs text-slate-600">{tx('to')}</span>
                        <input type="time" aria-label={tx('Shift {n} end', { n: i + 1 })} className={`${box} !h-9`} value={s.end} onChange={e => upd({ end: e.target.value })} />
                        <button type="button" onClick={() => set({ shifts: extras.shifts.filter((_, k) => k !== i) })} aria-label={tx('Remove shift {n}', { n: i + 1 })}
                          className="ml-auto h-9 w-9 inline-flex items-center justify-center text-slate-500 hover:text-red-800 hover:bg-red-50 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button type="button" disabled={extras.shifts.length >= 31} onClick={() => set({ shifts: [...extras.shifts, { date: '', start: '08:00', end: '20:00' }] })}
                className="h-9 px-3 border border-dashed border-[color:var(--t-300)] text-xs font-bold text-[color:var(--t-700)] inline-flex items-center gap-1.5 hover:bg-[color:var(--t-50)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />{tx('Add a shift')}
              </button>
            </div>
          )}
        </Step>

        <Step n={5} title={tx('Details')}>
          <div>
            <label htmlFor="vac-desc" className={lbl}>{tx('What the role involves')}</label>
            <textarea id="vac-desc" rows={4} maxLength={2000} className={area} value={description} onChange={e => setDescription(e.target.value)}
              placeholder={tx('Outline shift schedules, clinical assignments, equipment operation needed, and team scope...')} />
          </div>
          <div>
            <label htmlFor="vac-req" className={lbl}>{tx('Requirements, one per line')}</label>
            <textarea id="vac-req" rows={3} className={area} value={requirementText} onChange={e => setRequirementText(e.target.value)}
              placeholder={tx('e.g. Registered with state nursing council with active license')} />
          </div>
        </Step>

        <Step n={6} title={tx('Applicants registered abroad')} hint={tx('Their Malaysian registration and work permit are the employer’s responsibility.')}>
          <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[color:var(--t-600)]" checked={extras.acceptsForeign} onChange={e => set({ acceptsForeign: e.target.checked, ...(e.target.checked ? {} : { visaSupport: false }) })} />
            {tx('Also consider practitioners registered outside Malaysia')}
          </label>
          {extras.acceptsForeign && (
            <>
              <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[color:var(--t-600)]" checked={extras.visaSupport} onChange={e => set({ visaSupport: e.target.checked })} />
                {tx('We help with MMC/LJM registration and the work permit')}
              </label>
              <textarea rows={2} maxLength={500} aria-label={tx('Notes for foreign applicants')} className={area} value={extras.foreignNotes} onChange={e => set({ foreignNotes: e.target.value })}
                placeholder={tx('Notes for foreign applicants (what you can sponsor, timelines)')} />
            </>
          )}
        </Step>
      </div>

      <aside className="lg:sticky lg:top-4 space-y-4" aria-label={tx('Before you publish')}>
        <div className="bg-white border border-[color:var(--t-200)]">
          <p className="px-4 py-3 border-b border-[color:var(--t-100)] text-xs font-semibold text-slate-600">{tx('How it will appear')}</p>
          <div className="px-4 py-3 space-y-1.5">
            <p className="text-sm font-bold text-slate-900 break-words">{title.trim() || <span className="text-slate-400">{tx('Job title')}</span>}</p>
            <p className="text-xs text-slate-600 break-words">{hospitalName.trim() || tx('Employer')}{specialty.trim() ? ` · ${specialty.trim()}` : ''}</p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="inline-flex px-2.5 py-0.5 rounded-full border border-[color:var(--t-200)] bg-[color:var(--t-50)] text-xs font-semibold text-[color:var(--t-800)]">{tx(type)}</span>
              {showShifts && extras.shifts.length > 0 && <span className="inline-flex px-2.5 py-0.5 rounded-full border border-sky-200 bg-sky-50 text-xs font-semibold text-sky-900">{tx(extras.shifts.length === 1 ? '{n} shift' : '{n} shifts', { n: extras.shifts.length })}</span>}
            </div>
            <p className="text-xs text-slate-700">{[city.trim(), tx(extras.state)].filter(Boolean).join(', ')}</p>
            <p className="text-sm font-bold text-slate-900">{payText}</p>
          </div>
        </div>

        <div className="bg-white border border-[color:var(--t-200)]">
          <p className="px-4 py-3 border-b border-[color:var(--t-100)] text-xs font-semibold text-slate-600">{tx('Before you publish')}</p>
          <ul className="px-4 py-3 space-y-2.5">
            {checks.map(c => (
              <li key={c.text} className="flex items-start gap-2 text-xs">
                {c.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" /> : c.why ? <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 text-slate-300 shrink-0" aria-hidden="true" />}
                <span>
                  <span className={c.ok ? 'text-slate-900 font-semibold' : 'text-slate-700'}>{c.text}</span>
                  <span className="sr-only">{c.ok ? tx(' (done)') : tx(' (to do)')}</span>
                  {!c.ok && c.why && <span className="block text-slate-600 mt-0.5">{c.why}</span>}
                </span>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="mx-4 mb-3 text-xs font-semibold text-red-900 bg-red-50 border border-red-200 px-3 py-2">{error}</p>}
          <div className="px-4 py-3 border-t border-[color:var(--t-100)] flex gap-2">
            <button type="button" onClick={onClose} className="h-10 px-4 border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">{tx('Cancel')}</button>
            <button type="submit" disabled={!ready || saving}
              className="flex-1 h-10 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
              {saving && <Loader className="h-4 w-4 animate-spin" aria-hidden="true" />}{tx('Publish Job Vacancy')}
            </button>
          </div>
        </div>
      </aside>
    </form>
  );
}
