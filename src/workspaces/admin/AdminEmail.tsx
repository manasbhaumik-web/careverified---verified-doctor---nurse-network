import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, Search, Send } from 'lucide-react';
import { useTr } from '../../locale';

const jreq = (url: string, method = 'GET', body?: unknown) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.json());
const when = (iso?: string | null) =>
  (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

interface Row { id: string; createdAt: string; to: string; template: string; lang: string; subject: string; status: string; attempts: number; error: string | null }
interface Status {
  mode: 'smtp' | 'log' | 'off'; smtpHost: string | null; from: string; appUrl: string | null; problems: string[];
  counts: Record<string, number>; recent: Row[]; keepDays?: number;
}

const TONE: Record<string, string> = {
  sent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  logged: 'bg-sky-50 text-sky-900 border-sky-200',
  failed: 'bg-red-50 text-red-800 border-red-200',
  skipped: 'bg-amber-50 text-amber-900 border-amber-200',
  queued: 'bg-slate-100 text-slate-700 border-slate-300',
};
const STATUS_LABEL: Record<string, string> = { sent: 'Sent', logged: 'Logged only', failed: 'Failed', skipped: 'Skipped', queued: 'Queued' };
const LANG: Record<string, string> = { en: 'English', ms: 'Malay', zh: 'Chinese' };
/** "verification_result" → "Verification result" */
const humanize = (t: string) => t.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

type Filter = 'all' | 'sent' | 'failed' | 'logged';

/** The board's view of email: is it on, what was sent, what failed and why, and a test button for go-live. */
export default function AdminEmail() {
  const tx = useTr();
  const [s, setS] = useState<Status | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const load = useCallback(() => jreq('/api/admin/email/status').then(d => d.status === 'success' && setS(d.data)), []);
  useEffect(() => { load(); }, [load]);

  const test = async () => {
    setBusy(true); setMsg(null);
    const d = await jreq('/api/admin/email/test', 'POST', {});
    setBusy(false);
    if (d.status === 'success') setMsg({ ok: d.data.status === 'sent' || d.data.status === 'logged', text: d.data.status === 'sent' ? tx('Sent. Check your inbox (and spam).') : d.data.status === 'logged' ? tx('Logged only: this server records emails instead of sending them.') : `${d.data.status}: ${d.data.error ?? ''}` });
    else setMsg({ ok: false, text: d.message || tx('Could not send.') });
    load();
  };

  const recent = s?.recent ?? [];
  const count = (f: Filter) => (f === 'all' ? recent.length : recent.filter(r => r.status === f).length);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return recent.filter(r => (filter === 'all' || r.status === filter)
      && (!needle || r.to.toLowerCase().includes(needle) || r.template.toLowerCase().includes(needle) || humanize(r.template).toLowerCase().includes(needle) || (r.subject || '').toLowerCase().includes(needle)));
  }, [recent, filter, q]);

  if (!s) return <p role="status" className="text-xs text-slate-600">{tx('Loading email…')}</p>;

  const sent = s.counts.sent ?? 0;
  const failed = s.counts.failed ?? 0;
  const logged = s.counts.logged ?? 0;
  const keepDays = s.keepDays ?? 90;
  const modeCell: [string, string, string] = s.mode === 'smtp'
    ? [tx('Sending'), s.smtpHost ? tx('Through {host}', { host: s.smtpHost }) : tx('Through the mail server'), 'text-emerald-800']
    : s.mode === 'log'
      ? [tx('Log only'), tx('Emails are recorded, not sent'), 'text-amber-800']
      : [tx('Off'), tx('No email is recorded or sent'), 'text-red-800'];

  const chip = (on: boolean) =>
    `min-h-[36px] px-3.5 rounded-full border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--t-500)]/50 ${
      on ? 'bg-[color:var(--t-700)] border-[color:var(--t-700)] text-white font-bold' : 'bg-white border-[color:var(--t-200)] text-slate-800 font-semibold hover:border-[color:var(--t-400)]'
    }`;
  const testBtn = (
    <button type="button" onClick={test} disabled={busy}
      className="h-10 px-3.5 inline-flex items-center gap-1.5 bg-white border border-[color:var(--t-200)] hover:border-[color:var(--t-400)] text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed">
      <Send className="h-4 w-4 text-slate-500" aria-hidden="true" />{busy ? tx('Sending…') : tx('Send myself a test email')}
    </button>
  );
  const senderLine = (
    <>{tx('Sender')}: {s.from} · {s.appUrl ? tx('links point to {url}', { url: s.appUrl }) : tx('links are off because APP_URL is not set')}.</>
  );

  return (
    <div className="space-y-4">
      {/* Email at a glance */}
      <section aria-label={tx('Email at a glance')} className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[color:var(--t-200)] border border-[color:var(--t-200)]">
        {([
          [tx('Sending mode'), modeCell[0], modeCell[1], modeCell[2]],
          [tx('Sent, last 7 days'), sent, sent ? (logged ? tx('{n} more logged only', { n: logged }) : tx('Delivered to the mail server')) : (logged ? tx('{n} logged only', { n: logged }) : tx('Nothing yet')), ''],
          [tx('Failed, last 7 days'), failed, failed ? tx('See the Detail column below') : tx('No failures'), failed ? 'text-red-800' : ''],
          [tx('Kept for'), tx('{n} days', { n: keepDays }), tx('Message bodies are not kept'), ''],
        ] as [string, React.ReactNode, string, string][]).map(([label, value, note, tone]) => (
          <div key={label} className="bg-white px-4 py-3">
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums ${tone || 'text-slate-900'}`}>{value}</p>
            <p className="text-xs text-slate-600">{note}</p>
          </div>
        ))}
      </section>

      {/* What the mode means, with the go-live test */}
      {s.mode === 'smtp' ? (
        <section className="bg-white border border-[color:var(--t-200)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-700">{tx('Emails are being sent.')} {senderLine}</p>
          {testBtn}
        </section>
      ) : (
        <section className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Mail className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-amber-900">{s.mode === 'log' ? tx('No email leaves the server in log mode') : tx('Email is off')}</p>
              <p className="text-xs text-amber-900">
                {tx('Patients and clinicians get no sign-up, booking or verification emails until a mail provider is connected.')} {senderLine}
              </p>
            </div>
          </div>
          {testBtn}
        </section>
      )}

      {s.problems.length > 0 && (
        <ul className="text-xs bg-red-50 border border-red-200 text-red-900 font-bold p-3 space-y-1 list-disc pl-6">{s.problems.map(p => <li key={p}>{p}</li>)}</ul>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-xs font-bold p-2 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>{msg.text}</p>}

      {/* Outbox */}
      <section aria-labelledby="email-h" className="bg-white border border-[color:var(--t-200)] min-w-0">
        <div className="p-3 sm:p-4 border-b border-[color:var(--t-200)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 id="email-h" className="sr-only">{tx('Emails')}</h3>
          <div role="group" aria-label={tx('Filter emails')} className="flex flex-wrap gap-2">
            {([['all', tx('All')], ['sent', tx('Sent')], ['failed', tx('Failed')], ['logged', tx('Logged only')]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={chip(filter === id)}>
                {label}<span className="tabular-nums opacity-80">{count(id)}</span>
              </button>
            ))}
          </div>
          <div className="relative sm:w-80">
            <label htmlFor="email-search" className="sr-only">{tx('Search emails')}</label>
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input id="email-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Search by recipient or email type')}
              className="w-full h-10 pl-9 pr-3 bg-white border border-[color:var(--t-200)] text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[color:var(--t-600)]" />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-bold text-slate-800">{recent.length ? tx('No emails match these filters') : tx('No email yet')}</p>
            {recent.length ? (
              <button type="button" onClick={() => { setFilter('all'); setQ(''); }} className="text-xs font-bold text-[color:var(--t-700)] underline cursor-pointer">{tx('Show all emails')}</button>
            ) : (
              <p className="text-xs text-slate-600 max-w-md mx-auto">{tx('Each email the platform sends, or would send in log mode, is listed here with its delivery status.')}</p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 [&>th]:normal-case [&>th]:tracking-normal">
                  <th scope="col" className="px-4 py-2">{tx('When')}</th>
                  <th scope="col" className="px-4 py-2">{tx('To')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Email')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Status')}</th>
                  <th scope="col" className="px-4 py-2">{tx('Detail')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--t-100)]">
                {rows.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 align-top">
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">{when(r.createdAt)}</td>
                    <td className="px-4 py-2.5 break-all text-slate-900">{r.to}</td>
                    <td className="px-4 py-2.5 min-w-[180px]">
                      <span className="block text-slate-900">{tx(humanize(r.template))}</span>
                      <span className="block text-xs text-slate-600">{LANG[r.lang] ?? r.lang}</span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-semibold ${TONE[r.status] ?? TONE.queued}`}>{tx(STATUS_LABEL[r.status] ?? humanize(r.status))}</span>
                      {r.attempts > 1 && <span className="block text-xs text-slate-600 mt-0.5">{tx('{n} tries', { n: r.attempts })}</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">{r.error ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-4 py-2.5 border-t border-[color:var(--t-200)] text-xs text-slate-600">
          {recent.length > 0 && <>{tx('Showing the latest {n} emails.', { n: recent.length })} </>}
          {tx('Message bodies are not kept; rows are removed after {d} days.', { d: keepDays })}
        </p>
      </section>
    </div>
  );
}
