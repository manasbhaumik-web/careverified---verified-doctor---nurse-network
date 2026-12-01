import React, { useCallback, useEffect, useState } from 'react';
import { useTr } from '../../locale';

interface Pending { id: string; name: string; kind: string; city: string | null; state: string | null; phone: string | null; email: string | null; licenceNo: string | null; accreditationClaims: { body: string; number: string; validUntil: string }[] }

const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());

/** Facilities that registered themselves and are waiting for the board. Approving makes them public; rejecting needs a reason. */
export default function AdminFacilityApprovals() {
  const tx = useTr();
  const [list, setList] = useState<Pending[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => fetch('/api/admin/facilities/pending').then(r => r.json()).then(r => setList(r.status === 'success' ? r.data : [])).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    setMsg(null);
    const r = await post(`/api/admin/facilities/${id}/approval`, { decision, note: notes[id] ?? '' });
    if (r.status === 'success') load(); else setMsg(r.message || tx('Could not save.'));
  };

  if (!list || list.length === 0) return null;
  return (
    <section aria-labelledby="fa-h" className="bg-white border border-[color:var(--t-200)] border-t-2 border-t-[color:var(--t-600)] shadow-xs mb-4 overflow-hidden">
      <div className="px-5 py-3.5 bg-[color:var(--t-50)]/45 border-b border-[color:var(--t-200)]">
        <div className="text-2xs font-extrabold uppercase tracking-widest text-[color:var(--t-700)]">{tx('Act 586 Licensing')}</div>
        <h2 id="fa-h" className="mt-0.5 font-display text-base font-bold text-slate-900">
          {tx('Facilities Waiting for Approval')} ({list.length})
        </h2>
      </div>
      <div className="p-5 space-y-3">
      {msg && <p role="alert" className="text-xs font-bold p-3 border text-red-900 bg-red-50 border-red-200">{msg}</p>}
      <ul className="divide-y divide-[color:var(--t-100)]">
        {list.map(f => (
          <li key={f.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
            <div className="text-xs space-y-0.5 min-w-0">
              <p className="font-extrabold text-sm">{f.name} <span className="font-normal text-slate-600">({f.kind})</span></p>
              <p>{[f.city, f.state].filter(Boolean).join(', ') || '—'} · {f.email ?? '—'} · {f.phone ?? '—'}</p>
              <p>{tx('Licence number')}: <span className="font-mono">{f.licenceNo ?? '—'}</span> <span className="text-slate-600">({tx('check it with the regulator, then record it under the facility')})</span></p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`fa-n-${f.id}`}>{tx('Reason (needed to reject)')}</label>
              <input id={`fa-n-${f.id}`} className="form-input" placeholder={tx('Reason (needed to reject)')} value={notes[f.id] ?? ''} onChange={e => setNotes({ ...notes, [f.id]: e.target.value })} />
              <button type="button" className="btn btn-sm btn-primary min-h-[44px] sm:min-h-[36px]" onClick={() => decide(f.id, 'approve')}>{tx('Approve')}</button>
              <button type="button" className="btn btn-sm bg-white hover:bg-red-50 text-red-700 border border-red-300 min-h-[44px] sm:min-h-[36px]" onClick={() => decide(f.id, 'reject')}>{tx('Reject')}</button>
            </div>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}
