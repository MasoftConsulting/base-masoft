'use client';

/** Case « Confidentiel » : le document n'est alors visible que par les administrateurs. */
export default function CaseConfidentiel({ checked, onChange, disabled, pluriel = false }: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  pluriel?: boolean;
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 ring-1 ring-inset transition ${checked ? 'bg-amber-50 ring-amber-200' : 'ring-slate-200 hover:bg-sand'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-amber-600" />
      <span className="text-sm">
        <span className="font-medium text-ink">🔒 Confidentiel</span>
        <span className="block text-xs text-slate-500">
          {pluriel ? 'Ces documents ne seront visibles' : 'Ce document ne sera visible'} que par les administrateurs. Les membres ne {pluriel ? 'les' : 'le'} verront ni dans la liste, ni dans la recherche.
        </span>
      </span>
    </label>
  );
}
