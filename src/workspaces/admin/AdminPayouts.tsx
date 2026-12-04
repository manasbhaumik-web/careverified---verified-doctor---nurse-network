import React, { useCallback, useEffect, useState } from 'react';
import { formatMoney, useTr } from '../../locale';
import AdminActionModal, { type AdminActionModalConfig } from './AdminActionModal';

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString() : '');
const btn = 'btn btn-sm btn-secondary';
const btnPrimary = 'btn btn-sm btn-primary';
const sen = (n: number) => formatMoney(n, { fromMinor: true });

interface Overview {
  terms: { schedule: string; holdDays: number; minimumPayout: number };
  fourEyes: boolean; bankAvailable: boolean;
  preview: { professionalId: string; name: string; readySen: number; adjustmentsSen: number; netSen: number; waitingSen: number; items: number; willBePaid: boolean; reason: string | null; sandbox: boolean }[];
  accounts: { professionalId: string; practitionerName: string; bankName: string; accountName: string; last4: string; status: string; updatedAt: string; note: string | null; nameMatches: boolean }[];
  batches: { id: string; status: string; note: string | null; totalSen: number; count: number; createdAt: string; approvedAt: string | null; exportedAt: string | null }[];
}
interface Batch {
  id: string; status: string; note: string | null; total: number; createdAt: string; approvedBy: string | null; exportedAt: string | null; refunded: number; fourEyes: boolean;
  payouts: { id: string; name: string; status: string; amount: number; earnings: number; adjustments: number; bank: string; accountName: string; reference: string | null; paidOn: string | null; failureReason: string | null; items: number }[];
}

/** The board's payout desk: verify bank accounts, prepare a batch, approve it, download the bank file, record each transfer. */
export default function AdminPayouts({ compact = false }: { compact?: boolean } = {}) {
  const tx = useTr();
  const [o, setO] = useState<Overview | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState('');
  const [modal, setModal] = useState<AdminActionModalConfig | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => jreq('/api/admin/payouts/overview').then(d => d.status === 'success' && setO(d.data)), []);
  const loadBatch = useCallback((id: string) => jreq(`/api/admin/payout-batches/${id}`).then(d => d.status === 'success' && setBatch(d.data)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (open) loadBatch(open); else setBatch(null); }, [open, loadBatch]);

  const say = (ok: boolean, text: string) => setMsg({ ok, text });
  const act = async (fn: () => Promise<any>, okText?: string) => {
    setBusy(true); const d = await fn(); setBusy(false);
    if (d.status === 'success') { if (okText) say(true, okText); } else say(false, d.message || tx('That did not work.'));
    await load(); if (open) await loadBatch(open);
    return d;
  };

  const prepare = async () => {
    const d = await act(() => jreq('/api/admin/payout-batches', 'POST', { note }));
    if (d.status === 'success') { setNote(''); say(true, `Batch ${d.data.id} prepared: ${d.data.payouts} payout(s), ${formatMoney(d.data.total)}.${d.data.skipped.length ? ` Skipped: ${d.data.skipped.map((s: any) => `${s.professional} (${s.reason})`).join('; ')}.` : ''}`); setOpen(d.data.id); }
  };
  const verify = (pid: string, verified: boolean) => {
    if (verified) {
      setModal({
        title: tx('Verify Bank Account'),
        description: tx("Confirm you have checked that the account holder name matches the practitioner's name."),
        tone: 'brand',
        confirmLabel: tx('Verify Account'),
        onConfirm: async () => {
          await act(() => jreq(`/api/admin/payout-accounts/${pid}/verify`, 'POST', { verified: true, nameChecked: true }), 'Account verified.');
        },
      });
      return;
    }
    setModal({
      title: tx('Reject Bank Account'),
      description: tx('The practitioner will see this explanation in their payout settings.'),
      tone: 'danger',
      inputLabel: tx('Rejection Reason *'),
      inputPlaceholder: tx('e.g. Account holder name does not match MMC/LJM registration'),
      confirmLabel: tx('Reject Account'),
      onConfirm: async (reason) => {
        await act(() => jreq(`/api/admin/payout-accounts/${pid}/verify`, 'POST', { verified: false, note: reason }), 'Account rejected.');
      },
    });
  };
  const markPaid = (id: string) => {
    setModal({
      title: tx('Record Bank Transfer'),
      description: tx('Enter the bank transfer reference so the practitioner receives confirmation.'),
      tone: 'brand',
      inputLabel: tx('Bank Reference Number *'),
      inputPlaceholder: tx('e.g. IBG-20261112-88412'),
      confirmLabel: tx('Mark Paid'),
      onConfirm: async (reference) => {
        await act(() => jreq(`/api/admin/payouts/${id}/paid`, 'POST', { reference }), 'Marked paid. The practitioner has been told.');
      },
    });
  };
  const markFailed = (id: string) => {
    setModal({
      title: tx('Mark Transfer Failed'),
      description: tx('Earnings will be released back to the practitioner for the next payout batch.'),
      tone: 'danger',
      inputLabel: tx('Failure Reason (Visible to Practitioner) *'),
      inputPlaceholder: tx('e.g. Invalid bank account number / dormant account'),
      confirmLabel: tx('Mark Failed'),
      onConfirm: async (reason) => {
        await act(() => jreq(`/api/admin/payouts/${id}/failed`, 'POST', { reason }), 'Marked failed. The earnings are released for the next batch.');
      },
    });
  };

  if (!o) return <p role="status" className="text-xs text-slate-600">{tx('Loading payouts…')}</p>;
  const payable = o.preview.filter(p => p.willBePaid);
  const batchList = (
          <ul className="divide-y divide-slate-100 border border-slate-200 text-xs">
            {o.batches.map(b => (
              <li key={b.id}>
                <button type="button" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? null : b.id)} className="w-full text-left p-3 cursor-pointer hover:bg-slate-50 flex flex-wrap justify-between gap-2">
                  <span><b className="font-mono">{b.id}</b> <span className="ml-1 px-1.5 py-0.5 tag-pill font-extrabold uppercase bg-[color:var(--t-50)] text-[color:var(--t-800)]">{b.status}</span> {b.note ? <span className="text-slate-600">· {b.note}</span> : null}</span>
                  <span className="tabular-nums">{b.count} payout{b.count === 1 ? '' : 's'} · <b>{sen(b.totalSen)}</b> · {when(b.createdAt)}</span>
                </button>
                {open === b.id && batch && batch.id === b.id && (
                  <div className="px-3 pb-4 space-y-3">
                    {batch.refunded > 0 && <p role="alert" className="bg-red-50 border border-red-200 text-red-900 font-bold p-2">{batch.refunded} payment(s) in this batch were refunded since it was prepared. Cancel it and prepare a new one.</p>}
                    <div className="flex flex-wrap gap-2">
                      {batch.status === 'draft' && <button type="button" className={btnPrimary} disabled={busy} onClick={() => act(() => jreq(`/api/admin/payout-batches/${b.id}/approve`, 'POST'), 'Batch approved.')}>{tx('Approve')}</button>}
                      {['approved', 'exported'].includes(batch.status) && <a className={`${btnPrimary} inline-flex items-center`} href={`/api/admin/payout-batches/${b.id}/export.csv`} onClick={() => setTimeout(() => { load(); loadBatch(b.id); }, 1200)}>{tx('Download bank file (contains account numbers)')}</a>}
                      {['draft', 'approved', 'exported'].includes(batch.status) && <button type="button" className={btn} disabled={busy} onClick={() => setModal({ title: tx('Cancel Payout Batch'), description: tx('Cancel this batch? Its earnings go back to the next run.'), tone: 'warning', confirmLabel: tx('Cancel Batch'), onConfirm: async () => { await act(() => jreq(`/api/admin/payout-batches/${b.id}/cancel`, 'POST'), 'Batch cancelled.'); } })}>{tx('Cancel batch')}</button>}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead><tr className="text-left text-xs uppercase text-slate-600"><th className="py-1.5 pr-3">{tx('Practitioner')}</th><th className="pr-3">{tx('To')}</th><th className="pr-3 text-right">{tx('Amount')}</th><th className="pr-3">{tx('Status')}</th><th><span className="sr-only">{tx('Actions')}</span></th></tr></thead>
                        <tbody>
                          {batch.payouts.map(p => (
                            <tr key={p.id} className="border-t border-slate-100 align-top">
                              <td className="py-2 pr-3"><b>{p.name}</b><br /><span className="font-mono text-slate-600">{p.id}</span></td>
                              <td className="pr-3">{p.accountName}<br />{p.bank}</td>
                              <td className="pr-3 text-right tabular-nums"><b>{formatMoney(p.amount)}</b>{p.adjustments ? <><br /><span className="text-slate-600">incl. {formatMoney(p.adjustments)} adjustment</span></> : null}</td>
                              <td className="pr-3">{p.status}{p.reference ? <><br /><span className="font-mono">{p.reference}</span></> : null}{p.failureReason ? <><br /><span className="text-red-800">{p.failureReason}</span></> : null}</td>
                              <td className="text-right">
                                {p.status === 'pending' && ['approved', 'exported'].includes(batch.status) && (
                                  <span className="inline-flex gap-1.5"><button type="button" className={btnPrimary} disabled={busy} onClick={() => markPaid(p.id)}>{tx('Mark paid')}</button><button type="button" className={btn} disabled={busy} onClick={() => markFailed(p.id)}>{tx('Failed')}</button></span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
  );

  if (compact) {
    const needBank = o.preview.filter(p => p.netSen > 0 && !p.willBePaid && p.reason === 'No bank details');
    const toCheck = o.accounts.filter(a => a.status !== 'verified');
    const verifiedCount = o.accounts.length - toCheck.length;
    const blockedOther = o.preview.filter(p => p.netSen > 0 && !p.willBePaid && p.reason !== 'No bank details');
    const waitingOnly = o.preview.filter(p => p.netSen <= 0 && p.waitingSen > 0);
    const openBatches = o.batches.filter(b => ['draft', 'approved', 'exported'].includes(b.status));
    const step1Done = needBank.length === 0 && toCheck.length === 0;
    type State = 'done' | 'todo' | 'off';
    const s1: State = step1Done ? 'done' : 'todo';
    const s2: State = payable.length > 0 ? 'todo' : 'off';
    const s3: State = openBatches.length > 0 ? 'todo' : o.batches.length > 0 ? 'done' : 'off';
    const dot = (n: number, st: State) => (
      <span aria-hidden="true" className={`h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold border-[1.5px] ${
        st === 'done' ? 'bg-emerald-50 text-emerald-800 border-emerald-500' : st === 'todo' ? 'bg-amber-50 text-amber-900 border-amber-500' : 'bg-slate-100 text-slate-500 border-slate-200'
      }`}>{st === 'done' ? '✓' : n}</span>
    );
    const stateText = (st: State) => (st === 'done' ? tx('done') : st === 'todo' ? tx('needs action') : tx('not yet'));
    const step = (n: number, st: State, title: string, body: React.ReactNode) => (
      <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3 border-t border-slate-100 first:border-t-0">
        {dot(n, st)}
        <div className="space-y-2 min-w-0">
          <p className="text-sm font-bold text-slate-900">{title}<span className="sr-only"> ({stateText(st)})</span></p>
          {body}
        </div>
      </li>
    );
    const pill = (cls: string, text: string) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${cls}`}>{text}</span>;

    return (
      <section aria-labelledby="payouts-h" className="bg-white border border-[color:var(--t-200)]">
        <div className="px-4 py-3 border-b border-[color:var(--t-200)] flex items-center justify-between gap-2">
          <h3 id="payouts-h" className="text-base font-bold text-slate-900">{tx('Next payout batch')}</h3>
          <span className="text-xs text-slate-600">{o.batches.length ? tx('{n} batches so far', { n: o.batches.length }) : tx('No batches yet')}</span>
        </div>
        <div className="px-4 pt-3 pb-4 space-y-2">
          <p className="text-xs text-slate-700">
            Bank transfer, {o.terms.schedule}. Earnings become payable {o.terms.holdDays} days after the visit; balances under {formatMoney(o.terms.minimumPayout)} roll over.
          </p>
          {!o.bankAvailable && <p className="text-xs bg-red-50 border border-red-200 text-red-900 font-bold p-2">{tx('Bank details cannot be stored yet because the payout encryption key is not set up. See the operator guide before using payouts for real.')}</p>}
          {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-xs font-bold p-2 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>{msg.text}</p>}

          <ol className="pt-1">
            {step(1, s1, tx('Bank details'), (
              <>
                {step1Done && <p className="text-xs text-slate-700">{o.accounts.length ? tx('Everyone with money ready has verified bank details.') : tx('Nobody has money ready yet.')}</p>}
                {needBank.map(p => (
                  <div key={p.professionalId} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm text-slate-900">{p.name} · <b className="tabular-nums">{sen(p.netSen)}</b> {tx('ready')}</span>
                      {pill('bg-amber-50 text-amber-900 border-amber-200', tx('No bank details'))}
                    </div>
                    {p.sandbox && <p className="text-xs text-sky-900">{tx('From test payments')}</p>}
                  </div>
                ))}
                {needBank.length > 0 && <p className="text-xs text-slate-600">{tx('Ask them to add a bank account in their payout settings; they are paid in the next batch after it is verified.')}</p>}
                {toCheck.map(a => (
                  <div key={a.professionalId} className="border border-slate-200 p-2.5 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b className="text-sm text-slate-900">{a.practitionerName}</b>
                      {pill(a.status === 'rejected' ? 'bg-red-50 text-red-800 border-red-200' : 'bg-amber-50 text-amber-900 border-amber-200', a.status === 'rejected' ? tx('Rejected') : tx('To check'))}
                    </div>
                    <p className="text-slate-700">{a.bankName} ••••{a.last4} · {tx('holder')}: <b>{a.accountName}</b> {a.nameMatches ? <span className="text-emerald-800">{tx('(same as the practitioner’s name)')}</span> : <span className="text-amber-900 font-bold">{tx('(differs from the practitioner’s name: check)')}</span>}</p>
                    {a.note && <p className="text-slate-600">{tx('Note')}: {a.note}</p>}
                    <div className="flex gap-2">
                      <button type="button" className={btnPrimary} disabled={busy} onClick={() => verify(a.professionalId, true)}>{tx('Verify')}</button>
                      <button type="button" className={btn} disabled={busy} onClick={() => verify(a.professionalId, false)}>{tx('Reject')}</button>
                    </div>
                  </div>
                ))}
                {verifiedCount > 0 && <p className="text-xs text-slate-600">{tx('{n} verified bank accounts on file.', { n: verifiedCount })}</p>}
              </>
            ))}

            {step(2, s2, tx('Prepare the batch'), (
              <>
                <p className="text-xs text-slate-700">
                  {tx('{n} payouts · {amount}', { n: payable.length, amount: sen(payable.reduce((s, p) => s + p.netSen, 0)) })}
                  {payable.length > 0 && <>: {payable.map(p => p.name).join(', ')}</>}
                </p>
                {blockedOther.map(p => <p key={p.professionalId} className="text-xs text-slate-600">{p.name}: {p.reason} ({sen(p.netSen)})</p>)}
                {waitingOnly.length > 0 && (
                  <p className="text-xs text-slate-600">
                    {tx('Not yet payable')}: {waitingOnly.map(p => `${p.name} ${sen(p.waitingSen)}`).join(', ')}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="batch-note">{tx('Batch note')}</label>
                  <input id="batch-note" value={note} onChange={e => setNote(e.target.value)} maxLength={300} placeholder={tx('Note, e.g. October run')} className="border border-slate-300 px-3 h-10 text-xs flex-1 min-w-[160px]" />
                  <button type="button" className={btnPrimary} disabled={busy || payable.length === 0 || !o.bankAvailable} onClick={prepare}>{tx('Prepare batch')}</button>
                </div>
              </>
            ))}

            {step(3, s3, tx('Send and confirm'), (
              <>
                <p className="text-xs text-slate-700">
                  {o.fourEyes ? tx('A different admin approves the batch. Then download the bank file, send the transfers in your bank, and record each bank reference here.') : tx('Approve the batch, download the bank file, send the transfers in your bank, then record each bank reference here.')}
                </p>
                {o.batches.length > 0 && batchList}
              </>
            ))}
          </ol>
        </div>
        <AdminActionModal config={modal} onClose={() => setModal(null)} />
      </section>
    );
  }


  return (
    <section aria-labelledby="payouts-h" className={`bg-white border border-[color:var(--t-200)] space-y-5 ${compact ? 'p-4' : 'p-5'}`}>
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 id="payouts-h" className={compact ? 'text-base font-bold text-slate-900' : 'text-sm font-extrabold'}>{compact ? tx('Next payout batch') : tx('Practitioner payouts')}</h3>
          {compact && <span className="text-xs text-slate-600">{o.batches.length ? tx('{n} batches so far', { n: o.batches.length }) : tx('No batches yet')}</span>}
        </div>
        <p className="text-xs text-slate-700 mt-1 max-w-3xl">
          {compact
            ? <>Bank transfer, {o.terms.schedule}. Earnings become payable {o.terms.holdDays} days after the visit; balances under {formatMoney(o.terms.minimumPayout)} roll over.</>
            : <>Paid by bank transfer, {o.terms.schedule}. Earnings are payable {o.terms.holdDays} days after a visit is completed; balances under {formatMoney(o.terms.minimumPayout)} roll over. Nothing is sent automatically: you prepare a batch, approve it{o.fourEyes ? ' (a different admin must approve)' : ''}, download the bank file, send the transfers in your bank, then record each bank reference here.</>}
        </p>
        {compact && (
          <details className="mt-1 text-xs text-slate-700">
            <summary className="cursor-pointer font-semibold text-[color:var(--t-700)]">{tx('How a payout run works')}</summary>
            <ol className="mt-1.5 ml-4 list-decimal space-y-0.5">
              <li>{tx('Prepare a batch from everyone with money ready and verified bank details.')}</li>
              <li>{o.fourEyes ? tx('A different admin approves it.') : tx('Approve it.')}</li>
              <li>{tx('Download the bank file and send the transfers in your bank.')}</li>
              <li>{tx('Record each bank reference here; the practitioner is told.')}</li>
            </ol>
          </details>
        )}
        {!o.bankAvailable && <p className="mt-2 text-xs bg-red-50 border border-red-200 text-red-900 font-bold p-2">{tx('Bank details cannot be stored yet because the payout encryption key is not set up. See the operator guide before using payouts for real.')}</p>}
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-xs font-bold p-2 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>{msg.text}</p>}
      </div>

      {/* Bank accounts */}
      <div>
        <h4 className="text-sm font-bold text-slate-800 mb-2">{tx('Bank accounts')}</h4>
        {o.accounts.length === 0 ? <p className="text-xs text-slate-600">{tx('No practitioner has added bank details yet.')}</p> : (
          <ul className="divide-y divide-slate-100 text-xs border border-slate-200">
            {o.accounts.map(a => (
              <li key={a.professionalId} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{a.practitionerName} <span className={`ml-1 px-1.5 py-0.5 text-2xs font-extrabold uppercase ${a.status === 'verified' ? 'bg-emerald-100 text-emerald-900' : a.status === 'rejected' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>{a.status}</span></p>
                  <p className="text-slate-700">{a.bankName} ••••{a.last4} · holder: <b>{a.accountName}</b> {a.nameMatches ? <span className="text-emerald-800">(same as the practitioner&apos;s name)</span> : <span className="text-amber-900 font-bold">(differs from the practitioner&apos;s name: check)</span>}</p>
                  {a.note && <p className="text-slate-600">Note: {a.note}</p>}
                </div>
                {a.status !== 'verified' && (
                  <div className="flex gap-2 shrink-0">
                    <button type="button" className={btnPrimary} disabled={busy} onClick={() => verify(a.professionalId, true)}>{tx('Verify')}</button>
                    <button type="button" className={btn} disabled={busy} onClick={() => verify(a.professionalId, false)}>{tx('Reject')}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Ready */}
      <div>
        <h4 className="text-sm font-bold text-slate-800 mb-2">{tx('Ready for the next batch')}</h4>
        {o.preview.length === 0 ? <p className="text-xs text-slate-600">{tx('Nothing is waiting to be paid.')}</p> : (
          <ul className="divide-y divide-slate-100 border-y border-slate-100">
            {o.preview.map(p => (
              <li key={p.professionalId} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{p.name}</span>
                  {p.willBePaid
                    ? <span className="inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold bg-emerald-50 text-emerald-800 border-emerald-200">{tx('Will be paid')}</span>
                    : <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold ${p.netSen > 0 ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>{p.reason}</span>}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                  <span>{tx('Ready')} <b className="text-slate-900 tabular-nums">{sen(p.netSen)}</b>{p.adjustmentsSen ? <> ({tx('incl. {a} adjustment', { a: sen(p.adjustmentsSen) })})</> : null}</span>
                  <span>{tx('Not yet payable')} <b className="text-slate-900 tabular-nums">{sen(p.waitingSen)}</b></span>
                  {p.sandbox && <span className="text-sky-900">{tx('From test payments')}</span>}
                </div>
                {!p.willBePaid && p.netSen > 0 && p.reason === 'No bank details' && (
                  <p className="text-xs text-amber-950">{tx('Ask them to add a bank account in their payout settings; they are paid in the next batch after it is verified.')}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="batch-note">{tx('Batch note')}</label>
          <input id="batch-note" value={note} onChange={e => setNote(e.target.value)} maxLength={300} placeholder={tx('Note, e.g. October run')} className="border border-slate-300 px-3 h-10 text-xs flex-1 min-w-[180px]" />
          <button type="button" className={btnPrimary} disabled={busy || payable.length === 0 || !o.bankAvailable} onClick={prepare}>Prepare batch ({payable.length} payout{payable.length === 1 ? '' : 's'}, {sen(payable.reduce((s, p) => s + p.netSen, 0))})</button>
        </div>
        {payable.length === 0 && o.preview.some(p => p.netSen > 0) && (
          <p className="mt-1.5 text-xs text-slate-600">{tx('Nobody with money ready has verified bank details yet.')}</p>
        )}
      </div>

      {/* Batches */}
      <div>
        <h4 className="text-sm font-bold text-slate-800 mb-2">{tx('Batches')}</h4>
        {o.batches.length === 0 ? <p className="text-xs text-slate-600">{tx('No batches yet.')}</p> : (
          batchList
        )}
      </div>
      <AdminActionModal config={modal} onClose={() => setModal(null)} />
    </section>
  );
}
