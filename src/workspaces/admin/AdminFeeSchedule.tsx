import React, { useCallback, useEffect, useState } from 'react';
import { useTr } from '../../locale';

interface FeeLine { kind: 'booking' | 'consult' | 'care'; model: string; flatMyr: number; percent: number; enabled: boolean; payer: string; updatedAt: string; updatedBy: string | null; reason: string | null }
interface Data { schedule: FeeLine[]; platformFeeTaxPct: number; professionalsKeepFull: boolean; history: { kind: string; model: string; flatMyr: number; percent: number; enabled: boolean; changedAt: string; reason: string | null }[] }
type Draft = { model: string; amount: string; enabled: boolean; reason: string };

const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());

const KIND_LABEL: Record<string, string> = { consult: 'Instant consultations', booking: 'Booked appointments', care: 'Home care visits' };
const KIND_ORDER = ['booking', 'care', 'consult'];
const MODEL_LABEL: Record<string, string> = {
  flat_service_fee: 'Fixed amount, charged to the patient',
  percent_service_fee: 'Percentage, charged to the patient',
  legacy_percent_of_professional_fee: 'Share of the professional fee (old)',
};
const EXAMPLE_MYR = 100;
const rm = (n: number) => `RM ${n.toFixed(2)}`;

/**
 * Platform fees per kind of payment. The platform's own fee is charged to the patient and shown as its own line; the professional is paid
 * in full. The old model (a share of the professional's fee) can no longer be chosen. Each change needs a reason and is kept in the history.
 */
export default function AdminFeeSchedule() {
  const tx = useTr();
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [editing, setEditing] = useState<string>('booking');
  const [saving, setSaving] = useState(false);

  const fromLine = (l: FeeLine): Draft => ({ model: l.model, amount: String(l.model === 'flat_service_fee' ? l.flatMyr : l.percent), enabled: l.enabled, reason: '' });
  const load = useCallback(async () => {
    const r = await send('/api/admin/fee-schedule', 'GET');
    if (r.status !== 'success') return;
    setD(r.data);
    const next: Record<string, Draft> = {};
    for (const l of r.data.schedule as FeeLine[]) next[l.kind] = fromLine(l);
    setDraft(next);
  }, []);
  useEffect(() => { load().catch(() => setMsg({ ok: false, text: tx('Could not load.') })); }, [load]);
  if (!d) return <p role="status" className="text-xs text-slate-600 p-4">{tx('Loading…')}</p>;

  const lines = [...d.schedule].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  const line = lines.find(l => l.kind === editing) || lines[0];
  const x = line ? draft[line.kind] : undefined;
  const tax = d.platformFeeTaxPct / 100;

  const save = async () => {
    if (!line || !x) return;
    const body: Record<string, unknown> = { model: x.model, enabled: x.enabled, reason: x.reason };
    if (x.model === 'flat_service_fee') body.flatMyr = Number(x.amount); else if (x.model === 'percent_service_fee') body.percent = Number(x.amount);
    setSaving(true);
    try {
      const r = await send(`/api/admin/fee-schedule/${line.kind}`, 'PUT', body);
      if (r.status === 'success') { setMsg({ ok: true, text: tx('Fee for {kind} saved.', { kind: tx(KIND_LABEL[line.kind]) }) }); load(); }
      else setMsg({ ok: false, text: r.message || tx('Could not save.') });
    } finally { setSaving(false); }
  };
  const set = (patch: Partial<Draft>) => line && setDraft({ ...draft, [line.kind]: { ...draft[line.kind], ...patch } });
  const reset = () => line && setDraft({ ...draft, [line.kind]: fromLine(line) });

  const feeNow = (l: FeeLine) => {
    if (l.model === 'legacy_percent_of_professional_fee') return { text: tx('{pct}% of the professional fee', { pct: l.percent }), cls: 'bg-amber-50 text-amber-900 border-amber-200' };
    const amount = l.model === 'flat_service_fee' ? rm(l.flatMyr) : `${l.percent}%`;
    if (!l.enabled) return { text: tx('No fee'), cls: 'bg-slate-100 text-slate-700 border-slate-300', note: (l.model === 'flat_service_fee' ? l.flatMyr : l.percent) > 0 ? tx('{amount} set, switched off', { amount }) : '' };
    return { text: amount, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  };

  // What one example payment looks like with the fee as drafted.
  const preview = (() => {
    if (!x) return null;
    const n = Number(x.amount) || 0;
    if (x.model === 'legacy_percent_of_professional_fee') {
      const keep = x.enabled ? (EXAMPLE_MYR * n) / 100 : 0;
      return { pays: EXAMPLE_MYR, keeps: keep, tax: 0, gets: EXAMPLE_MYR - keep };
    }
    const fee = !x.enabled ? 0 : x.model === 'flat_service_fee' ? n : (EXAMPLE_MYR * n) / 100;
    const t = fee * tax;
    return { pays: EXAMPLE_MYR + fee + t, keeps: fee, tax: t, gets: EXAMPLE_MYR };
  })();
  const dirty = !!(line && x && (x.model !== line.model || x.enabled !== line.enabled || Number(x.amount) !== (line.model === 'flat_service_fee' ? line.flatMyr : line.percent)));

  const field = 'w-full h-10 px-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 focus:outline-none focus:border-[color:var(--t-600)]';
  const radio = (value: string, label: string) => (
    <label className={`flex items-center gap-2.5 px-3 py-2.5 border text-sm cursor-pointer ${x?.model === value ? 'border-[color:var(--t-700)] bg-[color:var(--t-50)] font-bold text-slate-900' : 'border-[color:var(--t-200)] bg-white font-medium text-slate-800'}`}>
      <input type="radio" name="fee-model" value={value} checked={x?.model === value} onChange={() => set({ model: value })} />
      {label}
    </label>
  );

  return (
    <div className="space-y-4">
      <section aria-label={tx('Fee policy')} className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-semibold text-slate-600">{tx('Who pays the fee')}</p>
          <p className="text-base font-bold text-slate-900">{tx('The patient, as a separate line')}</p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-semibold text-slate-600">{tx('Professionals receive')}</p>
          <p className={`text-base font-bold ${d.professionalsKeepFull ? 'text-slate-900' : 'text-amber-800'}`}>
            {d.professionalsKeepFull ? tx('100% of their fee') : tx('Not 100% on every kind of payment')}
          </p>
        </div>
        <div className="bg-white px-4 py-3">
          <p className="text-xs font-semibold text-slate-600">{tx('Service tax on the platform fee')}</p>
          <p className="text-base font-bold text-slate-900 tabular-nums">{d.platformFeeTaxPct}%</p>
        </div>
      </section>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-xs font-bold p-3 border ${msg.ok ? 'text-emerald-900 bg-emerald-50 border-emerald-200' : 'text-red-900 bg-red-50 border-red-200'}`}>{msg.text}</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] items-start">
        <div className="space-y-4 min-w-0">
          <section aria-labelledby="fs-h" className="bg-white border border-[color:var(--t-200)]">
            <div className="px-4 py-3 border-b border-[color:var(--t-200)]">
              <h3 id="fs-h" className="text-base font-bold text-slate-900">{tx('Fee for each kind of payment')}</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-[color:var(--t-200)] text-xs text-slate-600 font-semibold [&>th]:normal-case [&>th]:tracking-normal">
                    <th scope="col" className="px-4 py-2.5">{tx('Service')}</th>
                    <th scope="col" className="px-4 py-2.5">{tx('Fee model')}</th>
                    <th scope="col" className="px-4 py-2.5">{tx('Fee now')}</th>
                    <th scope="col" className="px-4 py-2.5">{tx('Last changed')}</th>
                    <th scope="col" className="px-4 py-2.5"><span className="sr-only">{tx('Actions')}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--t-100)]">
                  {lines.map(l => {
                    const f = feeNow(l);
                    const on = l.kind === line?.kind;
                    return (
                      <tr key={l.kind} className={on ? 'bg-[color:var(--t-50)]' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-3 font-bold text-slate-900">{tx(KIND_LABEL[l.kind])}</td>
                        <td className="px-4 py-3 text-slate-700">{tx(MODEL_LABEL[l.model] || l.model)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${f.cls}`}>{f.text}</span>
                          {f.note && <span className="block text-xs text-slate-600 mt-0.5">{f.note}</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                          {l.updatedBy ? new Date(l.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : tx('Never')}
                          {l.reason && <span className="block text-slate-600 max-w-[220px] truncate" title={l.reason}>{l.reason}</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => { setEditing(l.kind); setMsg(null); }}
                            className={`h-9 px-3 text-xs font-semibold border cursor-pointer ${on ? 'bg-[color:var(--t-700)] border-[color:var(--t-800)] text-white' : 'bg-white border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-slate-800'}`}
                          >
                            {on ? tx('Editing') : tx('Edit')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-2.5 border-t border-[color:var(--t-200)] text-xs text-slate-600">{tx('Until a fee is switched on, nothing is charged. Which fee model is lawful is for counsel to confirm.')}</p>
          </section>

          {d.history.length > 0 && (
            <details className="bg-white border border-[color:var(--t-200)]">
              <summary className="px-4 py-3 cursor-pointer text-sm font-semibold text-slate-900">{tx('Change history ({n})', { n: d.history.length })}</summary>
              <ul className="divide-y divide-[color:var(--t-100)] border-t border-[color:var(--t-200)] text-xs">
                {d.history.map((h, i) => (
                  <li key={i} className="px-4 py-2.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <b className="text-slate-900">{tx(KIND_LABEL[h.kind] ?? h.kind)}</b>
                      {' · '}{h.model === 'flat_service_fee' ? rm(h.flatMyr) : `${h.percent}%`}
                      {' · '}{h.enabled ? tx('charged') : tx('switched off')}
                      {h.reason && <span className="text-slate-600"> · {h.reason}</span>}
                    </span>
                    <span className="text-slate-600 tabular-nums">{new Date(h.changedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {line && x && preview && (
          <form
            aria-labelledby="fs-edit-h"
            className="bg-white border border-[color:var(--t-200)] xl:sticky xl:top-4"
            onSubmit={e => { e.preventDefault(); save(); }}
          >
            <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
              <h3 id="fs-edit-h" className="text-base font-bold text-slate-900">{tx(KIND_LABEL[line.kind])}</h3>
              <span className="text-xs text-slate-600">{tx('Editing')}</span>
            </div>
            <div className="p-4 space-y-4">
              {line.model === 'legacy_percent_of_professional_fee' && (
                <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 font-semibold p-2.5">
                  {tx('Old model: {pct}% is taken from the professional fee. Choose a service fee to change it.', { pct: line.percent })}
                </p>
              )}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-bold text-slate-900 mb-1.5">{tx('Fee model')}</legend>
                {line.model === 'legacy_percent_of_professional_fee' && radio('legacy_percent_of_professional_fee', tx('Share of the professional fee (old)'))}
                {radio('flat_service_fee', tx('Fixed amount (RM)'))}
                {radio('percent_service_fee', tx('Percentage of the fee'))}
              </fieldset>
              {x.model !== 'legacy_percent_of_professional_fee' && (
                <div className="space-y-1.5">
                  <label htmlFor="fs-amount" className="text-xs font-bold text-slate-900 block">{x.model === 'flat_service_fee' ? tx('Amount (RM)') : tx('Percent')}</label>
                  <input id="fs-amount" type="number" min={0} max={x.model === 'flat_service_fee' ? 500 : 50} step="0.01" className={field} value={x.amount} onChange={e => set({ amount: e.target.value })} required />
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-sm" aria-live="polite">
                <p className="text-xs font-bold text-slate-600">{tx('For a {amount} {kind}', { amount: rm(EXAMPLE_MYR), kind: tx(line.kind === 'consult' ? 'consultation' : line.kind === 'care' ? 'home care visit' : 'appointment') })}</p>
                <div className="flex justify-between"><span>{tx('Patient pays')}</span><b className="tabular-nums">{rm(preview.pays)}</b></div>
                <div className="flex justify-between"><span>{tx('Platform keeps')}</span><b className="tabular-nums">{rm(preview.keeps)}</b></div>
                {preview.tax > 0 && <div className="flex justify-between text-slate-700"><span>{tx('Service tax on the fee')}</span><b className="tabular-nums">{rm(preview.tax)}</b></div>}
                <div className="flex justify-between"><span>{tx('Professional receives')}</span><b className="tabular-nums">{rm(preview.gets)}</b></div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer">
                <input type="checkbox" checked={x.enabled} onChange={e => set({ enabled: e.target.checked })} />
                {tx('Charge this fee')}
              </label>

              <div className="space-y-1.5">
                <label htmlFor="fs-reason" className="text-xs font-bold text-slate-900 block">{tx('Reason for the change (required)')}</label>
                <input id="fs-reason" className={field} value={x.reason} onChange={e => set({ reason: e.target.value })} required minLength={5} maxLength={300} placeholder={tx('e.g. Board decision of 1 Dec 2026')} />
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={reset} disabled={!dirty && !x.reason} className="h-10 px-4 text-sm font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">{tx('Cancel')}</button>
                <button type="submit" disabled={saving} className="h-10 px-4 text-sm font-bold bg-[color:var(--t-700)] border border-[color:var(--t-800)] text-white hover:bg-[color:var(--t-800)] cursor-pointer disabled:opacity-60">{saving ? tx('Saving…') : tx('Save fee')}</button>
              </div>
              <p className="text-xs text-slate-600">
                {line.updatedBy ? tx('Last changed {date}', { date: new Date(line.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }) : tx('Default: no platform fee until set')}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
