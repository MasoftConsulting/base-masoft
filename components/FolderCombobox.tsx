'use client';
import { useId, useMemo, useRef, useState } from 'react';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Liste déroulante dans laquelle on peut aussi écrire : choisir un dossier existant
 * ou taper le nom d'un nouveau dossier.
 */
export default function FolderCombobox({ id, value, onChange, options, className = '', disabled = false }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [filtre, setFiltre] = useState(false); // vrai dès qu'on tape : on filtre la liste
  const [actif, setActif] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const tous = useMemo(() => [...new Set(options.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')), [options]);
  const saisi = value.trim();
  const visibles = useMemo(
    () => (filtre && saisi ? tous.filter((o) => norm(o).includes(norm(saisi))) : tous),
    [tous, filtre, saisi],
  );
  const nouveau = !!saisi && !tous.some((o) => norm(o) === norm(saisi));
  const items = [...visibles.map((v) => ({ v, nouveau: false })), ...(nouveau ? [{ v: saisi, nouveau: true }] : [])];

  const ouvrir = () => { setOpen(true); setFiltre(false); setActif(Math.max(0, tous.indexOf(value))); };
  const choisir = (v: string) => { onChange(v); setOpen(false); setFiltre(false); };

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return ouvrir();
      setActif((i) => (items.length ? (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (items[actif]) choisir(items[actif].v);
      else setOpen(false);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        value={value}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={ouvrir}
        onClick={() => !open && ouvrir()}
        onBlur={() => setOpen(false)}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setFiltre(true); setActif(0); }}
        onKeyDown={onKeyDown}
        placeholder="Choisir ou créer un dossier"
        className={`input pr-10 ${className}`}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label="Afficher les dossiers"
        onMouseDown={(e) => {
          e.preventDefault();
          if (open) setOpen(false);
          else { inputRef.current?.focus(); ouvrir(); }
        }}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-700"
      >
        <svg aria-hidden className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
        </svg>
      </button>

      {open && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 max-h-64 w-full overflow-auto rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-black/5"
        >
          {items.map((it, i) => (
            <li
              key={(it.nouveau ? '+' : '') + it.v}
              role="option"
              aria-selected={!it.nouveau && it.v === value}
              onMouseDown={(e) => { e.preventDefault(); choisir(it.v); }}
              onMouseEnter={() => setActif(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm ${
                i === actif ? 'bg-sand' : ''
              } ${it.nouveau ? 'font-medium text-brand-600' : 'text-slate-700'}`}
            >
              <span className="truncate">{it.nouveau ? `+ Créer le dossier « ${it.v} »` : it.v}</span>
              {!it.nouveau && it.v === value && <span aria-hidden className="text-brand-600">✓</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
