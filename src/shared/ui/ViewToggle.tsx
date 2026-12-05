import React, { useState } from 'react';
import { LayoutGrid, List as ListIcon } from 'lucide-react';
import { useTr } from '../../locale';

export type DirectoryView = 'grid' | 'list';

/** Grid (default) or list, remembered on this device under `storageKey`. */
export function useDirectoryView(storageKey: string): [DirectoryView, (v: DirectoryView) => void] {
  const [view, setViewState] = useState<DirectoryView>(() => {
    try { return localStorage.getItem(storageKey) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
  });
  const setView = (v: DirectoryView) => {
    setViewState(v);
    try { localStorage.setItem(storageKey, v); } catch { /* ignore */ }
  };
  return [view, setView];
}

/** The Grid / List switch shown at the end of a directory's filter bar. */
export function ViewToggle({ value, onChange, className = '' }: { value: DirectoryView; onChange: (v: DirectoryView) => void; className?: string }) {
  const tx = useTr();
  return (
    <div role="group" aria-label={tx('View')} className={`inline-flex shrink-0 border border-[color:var(--t-200)] bg-white p-[3px] gap-[3px] ${className}`}>
      {([['grid', tx('Grid'), LayoutGrid], ['list', tx('List'), ListIcon]] as const).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={tx('{name} view', { name: label })}
          onClick={() => onChange(id)}
          className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${value === id ? 'bg-[color:var(--t-700)] text-white' : 'text-slate-700 hover:bg-[color:var(--t-50)]'}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
